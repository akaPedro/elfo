/* Motor da agulha: onde ela passa, o decalque vira tinta.
   Duas versões com a mesma interface { passa, levanta, limpa, termina }:
   agulhaGL  WebGL2, a tinta sangra pelo grão da pele e a pele fica vermelha em volta (abertura e obra aberta)
   agulha2D  canvas comum, só revela (parede, e onde não houver WebGL2)
   Posições sempre em 0..1 da imagem, com a origem no canto de cima à esquerda. passa() devolve o trecho riscado. */

const VERT = `#version 300 es
out vec2 v;
void main(){ v = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(v*2.-1., 0, 1); }`;

const COMUM = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
`;

// r = tinta (só cresce), g = pele molhada (seca em uns 3 s)
const PELE = COMUM + `
uniform sampler2D u; uniform vec4 s; uniform vec2 px; uniform float raio, asp, risca;
void main(){
  vec2 c = texture(u, v).rg;
  float viz = max(max(texture(u, v+vec2(px.x,0)).r, texture(u, v-vec2(px.x,0)).r),
                  max(texture(u, v+vec2(0,px.y)).r, texture(u, v-vec2(0,px.y)).r));
  float grao = n(v/px*.31)*.6 + n(v/px*.9)*.4;
  float tinta = max(c.r, viz - mix(.02, .2, grao));
  vec2 k = vec2(1, asp), p = v*k, a = s.xy*k, d = s.zw*k-a;
  float e = length(p-a-d*clamp(dot(p-a, d)/max(dot(d, d), 1e-7), 0., 1.));
  float r = raio*(.65+.7*n(v/px*.09));
  float m = risca*smoothstep(r, r*.55, e);
  o = vec4(max(tinta, m), max(c.g*.975, m), 0, 1);
}`;

const LUZ = COMUM + `
uniform sampler2D u, antes, depois; uniform float asp, fim;
void main(){
  vec2 q = vec2(v.x, 1.-v.y), s = texture(u, v).rg;
  float grao = n(v*vec2(1, asp)*430.), mancha = n(v*vec2(1, asp)*7.);
  float t = smoothstep(.3, .72, s.r+(grao-.5)*.4*step(.02, s.r));
  t = max(t, smoothstep(0., .25, fim*1.25-mancha));
  vec3 a = texture(antes, q).rgb, b = texture(depois, q).rgb, c = mix(a, b, t);
  float luz = dot(b, vec3(.3, .59, .11));
  c += vec3(.62, .02, .05)*luz*s.g*(.3+t*(1.-t)*2.4);
  c += luz*luz*.55*pow(s.g, 2.)*smoothstep(.55, 1., grao*.5+n(v*vec2(1, asp)*46.)*.6);
  o = vec4(c, 1);
}`;

function agulhaGL(tela, antes, depois, raio) {
  const gl = tela.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;
  const prog = frag => {
    const p = gl.createProgram(), u = {};
    for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, fonte); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
      const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name);
    }
    return [p, u];
  };
  const textura = (fonte, w, h) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fonte ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (fonte) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte); gl.generateMipmap(gl.TEXTURE_2D); }
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };

  const W = 512;
  let pele, luz, fotos = [], lados = [], H, asp;
  const prepara = (a, d) => {
    [...fotos, ...lados.map(l => l.t)].forEach(t => gl.deleteTexture(t));
    lados.forEach(l => gl.deleteFramebuffer(l.f));
    antes = a; depois = d;
    asp = a.naturalHeight / a.naturalWidth; H = Math.round(W * asp);
    fotos = [textura(a), textura(d)];
    lados = [0, 1].map(() => {
      const t = textura(null, W, H), f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    });
  };
  const monta = () => { fotos = []; lados = []; pele = prog(PELE); luz = prog(LUZ); prepara(antes, depois); };
  try { monta(); }                                         // em file:// a textura lança erro
  catch (e) { console.warn('Agulha em modo simples:', e.message); return null; }

  let fila = [], ultimo = null, vivo = 0, quadro = 0, fim = 0, acabando = false, visivel = true, teto = 2, lentos = 0, relogio = 0;

  const passo = (x0, y0, x1, y1, risca) => {
    const [p, u] = pele;
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lados[1].f);
    gl.viewport(0, 0, W, H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lados[0].t);
    gl.uniform4f(u.s, x0, 1 - y0, x1, 1 - y1);
    gl.uniform2f(u.px, 1 / W, 1 / H);
    gl.uniform1f(u.raio, raio); gl.uniform1f(u.asp, asp); gl.uniform1f(u.risca, risca);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    lados.reverse();
  };
  const mostra = () => {
    const [p, u] = luz;
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, tela.width, tela.height);
    [lados[0].t, ...fotos].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform1i(u.u, 0); gl.uniform1i(u.antes, 1); gl.uniform1i(u.depois, 2);
    gl.uniform1f(u.asp, asp); gl.uniform1f(u.fim, fim);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const roda = t => {
    quadro = 0;
    if (!visivel) return;
    lentos = t - relogio > 40 && t - relogio < 250 ? lentos + 1 : Math.max(0, lentos - .25); relogio = t;   // 40 e não 33: iPhone em economia de bateria roda a 30 quadros
    if (lentos > 9 && teto > 1) { teto /= 1.5; lentos = 0; mede(); }   // celular fraco: menos pixels, a agulha não engasga
    if (fila.length) { for (const s of fila) passo(...s, 1); fila = []; vivo = 190; }
    else passo(0, 0, 0, 0, 0);
    if (acabando) { fim = Math.min(1, fim + .014); vivo = Math.max(vivo, 2); if (fim === 1) acabando = false; }
    mostra();
    if (--vivo > 0) quadro = requestAnimationFrame(roda);
  };
  const acorda = () => { vivo = Math.max(vivo, 2); quadro ||= requestAnimationFrame(roda); };
  const mede = () => {
    const dpr = Math.min(devicePixelRatio || 1, teto), w = Math.min(1440, Math.round(tela.clientWidth * dpr));
    if (!w || Math.abs(w - tela.width) < 8) return;
    tela.width = w; tela.height = Math.round(w * asp); acorda();
  };
  new ResizeObserver(mede).observe(tela);
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) acorda(); }).observe(tela);
  mede(); mostra();
  // o celular pode derrubar o WebGL quando a pessoa vai pro WhatsApp; na volta, monta de novo
  tela.addEventListener('webglcontextlost', e => e.preventDefault());
  tela.addEventListener('webglcontextrestored', () => { monta(); acorda(); });

  return {
    passa(x, y) {
      const trecho = [...(ultimo || [x, y]), x, y];
      if (fila.length < 24) fila.push(trecho);
      ultimo = [x, y]; acorda();
      return trecho;
    },
    levanta() { ultimo = null; },
    limpa() {
      fila = []; ultimo = null; fim = 0; acabando = false;
      for (const { f } of lados) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      acorda();
    },
    termina(ja) { if (ja) fim = 1; else acabando = true; acorda(); },
    troca(a, d) { prepara(a, d); fila = []; ultimo = null; fim = 0; acabando = false; tela.width = 0; mede(); },
  };
}

/* Carimbo da agulha simples: miolo cheio e borda em pontinhos. */
const carimbo = document.createElement('canvas');
carimbo.width = carimbo.height = 160;
{
  const c = carimbo.getContext('2d');
  c.beginPath(); c.arc(80, 80, 40, 0, 7); c.fill();
  for (let i = 0; i < 1500; i++) {
    const a = Math.random() * 7, d = 34 + 46 * Math.random() ** 1.7;
    c.beginPath(); c.arc(80 + Math.cos(a) * d, 80 + Math.sin(a) * d, .7 + Math.random() * 1.5, 0, 7); c.fill();
  }
}

function agulha2D(tela, antes, raio) {
  const c = tela.getContext('2d');
  let ultimo = null;
  tela.width = Math.min(antes.naturalWidth, 760);
  tela.height = Math.round(tela.width * antes.naturalHeight / antes.naturalWidth);
  const W = tela.width, H = tela.height, r = raio * W;
  const limpa = () => {
    c.globalCompositeOperation = 'source-over';
    c.drawImage(antes, 0, 0, W, H);
    c.globalCompositeOperation = 'destination-out';
    ultimo = null;
  };
  limpa();
  return {
    limpa,
    levanta() { ultimo = null; },
    passa(x, y) {
      const [a, b] = ultimo || [x, y], dx = (x - a) * W, dy = (y - b) * H, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * .4)));
      for (let i = 1; i <= n; i++) {
        const g = Math.random() * 7, cos = Math.cos(g), sen = Math.sin(g);
        c.setTransform(cos, sen, -sen, cos, a * W + dx * i / n, b * H + dy * i / n);
        c.drawImage(carimbo, -r * 1.5, -r * 1.5, r * 3, r * 3);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      ultimo = [x, y];
      return [a, b, x, y];
    },
    termina() { c.clearRect(0, 0, W, H); },
    raioX(x, y, raio) {                           // mostra o decalque só em volta do ponteiro
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
      if (raio < .01) return;
      const g = c.createRadialGradient(x * W, y * H, 0, x * W, y * H, raio * W);
      g.addColorStop(0, '#000'); g.addColorStop(.72, '#000'); g.addColorStop(1, '#0000');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-in'; c.drawImage(antes, 0, 0, W, H);
    },
  };
}

/* Carrega e decodifica uma imagem. */
const carrega = src => { const i = new Image(); i.src = src; return i.decode().then(() => i); };

/* Vai e vem da agulha entre dois pontos: devolve pontos em 0..1 da imagem. */
function vaivem(de, ate, asp, passes, meia) {
  const dx = ate[0] - de[0], dy = (ate[1] - de[1]) * asp, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
  return Array.from({ length: passes + 1 }, (_, i) => {
    const s = i / passes, a = meia(s) * (i % 2 ? 1 : -1);
    return [de[0] + dx * s + nx * a, (de[1] * asp + dy * s + ny * a) / asp];
  });
}
