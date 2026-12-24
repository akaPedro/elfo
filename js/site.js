const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const raiz = document.documentElement;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const comMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;   // só hover não basta: há Samsung que diz ter mouse
const preso = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const treme = e => { if (e.pointerType === 'touch' && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(14); };   // o celular vibra que nem a máquina

// no celular os links ficam na mesma aba: é o jeito que sempre chama o app do WhatsApp e do Instagram
if (comMouse) $$('a[href^=http]:not(.obra), .insta').forEach(a => { a.target = '_blank'; });

/* Divide a imagem em quadradinhos, 20 por linha, e devolve o centro dos que têm linha roxa, medido em larguras da imagem. */
function roxos(img) {
  const n = 20, z = 5, w = n * z, h = Math.round(n * img.naturalHeight / img.naturalWidth) * z;   // 5x5 amostras em cada um: na média a linha fina some
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d'), conta = Array(n * h / z).fill(0);
  c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, w, h);
  try {
    const d = c.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) if (d[i * 4 + 2] - d[i * 4 + 1] > 40) conta[Math.floor(i / w / z) * n + Math.floor(i % w / z)]++;
  } catch { conta.fill(9); }                               // em file:// o navegador não deixa ler os pixels: vale tudo
  return conta.flatMap((q, i) => q > 2 ? [[(i % n + .5) / n, (Math.floor(i / n) + .5) / n]] : []);
}

/* Cada trecho riscado tira os quadradinhos que cobriu; devolve true quando já dá pra terminar. O que passa de `ate` não conta. */
function porFazer(img, raio, ate = Infinity) {
  const asp = img.naturalHeight / img.naturalWidth;
  let falta = roxos(img).filter(p => p[1] < ate);
  const total = falta.length;
  return ([a, b, x, y]) => {
    const dx = x - a, dy = (y - b) * asp, l = dx * dx + dy * dy || 1;
    falta = falta.filter(([px, py]) => {
      const qx = px - a, qy = py - b * asp, t = preso((qx * dx + qy * dy) / l);
      return Math.hypot(qx - dx * t, qy - dy * t) > raio;
    });
    return falta.length <= total * .2;
  };
}

/* Monta a agulha numa tela; sem WebGL2 troca pela versão simples. */
function ligaAgulha(tela, img, antes, depois, raio, velha) {
  if (velha?.troca) { velha.troca(antes, depois); return velha; }
  const gl = !velha && agulhaGL(tela, antes, depois, raio);
  if (gl) return gl;
  const nova = tela.cloneNode();
  tela.replaceWith(nova);
  img.removeAttribute('srcset'); img.src = depois.src;
  return agulha2D(nova, antes, raio);
}

/* ---------- rolagem ---------- */
const liga = (classe, alvo, dentro, rootMargin) =>
  new IntersectionObserver(([e]) => raiz.classList.toggle(classe, e.isIntersecting === dentro), { rootMargin }).observe($(alvo));
liga('rolou', '.abre', false, '-50% 0px 0px');             // o texto da abertura chegou no menu
liga('passou', '.abre', false, '0px');                     // a abertura saiu: entra o botão fixo
liga('na-ficha', '#ficha', true, '0px 0px -30%');

let ultimoY = scrollY;                                     // o menu some descendo e volta subindo
addEventListener('scroll', () => {
  if (Math.abs(scrollY - ultimoY) < 6) return;
  raiz.classList.toggle('desce', scrollY > ultimoY); ultimoY = scrollY;
}, { passive: true });

if (!calmo && !CSS.supports('animation-timeline: view()')) {
  const els = $$('.rola').map(e => {
    const c = getComputedStyle(e);
    return [e, +c.getPropertyValue('--de') || 0, +c.getPropertyValue('--ate') || 1];
  });
  const anda = () => {
    for (const [e, de, ate] of els) {
      const r = e.getBoundingClientRect(), p = (innerHeight - r.top) / (innerHeight + r.height);
      if (p > -.3 && p < 1.3) e.style.setProperty('--v', preso((p - de) / (ate - de)));
    }
  };
  addEventListener('scroll', anda, { passive: true }); addEventListener('resize', anda); anda();
}

document.addEventListener('pointerover', e => {            // a tinta do botão nasce onde o ponteiro entrou
  const b = e.target.closest('.bora'); if (!b || b.contains(e.relatedTarget)) return;
  const r = b.getBoundingClientRect();
  b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px');
});

$('.topo nav').addEventListener('click', e => e.currentTarget.togglePopover?.(false));   // escolheu a seção, o menu do celular fecha

/* ---------- som da máquina ---------- */
let audio, ronca = () => {};
document.addEventListener('visibilitychange', () => { if (document.hidden) audio?.suspend(); else audio?.resume(); });
$('.som').addEventListener('click', e => {
  if (audio) { audio.close(); audio = null; ronca = () => {}; e.target.textContent = 'Ligar o som'; return; }
  audio = new AudioContext();
  const filtro = audio.createBiquadFilter(), volume = audio.createGain();
  filtro.type = 'bandpass'; filtro.frequency.value = 820; filtro.Q.value = .5; volume.gain.value = 0;
  const vozes = [['sawtooth', 112], ['square', 56]].map(([type, hz]) => {
    const o = audio.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(filtro); o.start(); return [o, hz];
  });
  filtro.connect(volume).connect(audio.destination);
  ronca = forte => {
    volume.gain.setTargetAtTime(forte ? .11 : 0, audio.currentTime, .04);
    vozes.forEach(([o, hz]) => o.frequency.setTargetAtTime(forte ? hz * .9 : hz, audio.currentTime, .05));
  };
  ronca(true);
  e.target.textContent = 'Desligar o som';
  if (!$('.abre .refaz').hidden) $('.abre .refaz').click();   // já tinha acabado: recomeça, senão não tem o que ouvir
});

/* ---------- abertura: a agulha tatua a água-viva sozinha e larga na mão de quem chegar ---------- */
if (!calmo) (async () => {
  const abre = $('.abre'), arte = $('.arte'), foto = $('img', arte), maquina = $('.maquina'), texto = $('.abre-texto');
  await foto.decode();
  const decalque = await carrega(foto.currentSrc), depois = await carrega(foto.currentSrc.replace('-decalque', ''));
  const raio = .075, agulha = ligaAgulha($('canvas', arte), foto, decalque, depois, raio);
  const asp = depois.naturalHeight / depois.naturalWidth, emPe = matchMedia('(max-aspect-ratio: 1/1)');

  // de cima pra baixo em zigue-zague, só onde tem desenho, mais devagar nas pontas de cada traço
  const linhas = roxos(decalque), trilho = [];
  for (let y = 0; y < asp; y += raio) {
    const xs = linhas.filter(p => Math.abs(p[1] - y) < .05).map(p => p[0]);
    if (xs.length) trilho.push([trilho.length % 2 ? Math.max(...xs) : Math.min(...xs), y / asp]);
  }
  const pontos = trilho.slice(1).flatMap((b, i) => Array.from({ length: 24 }, (_, k) => {
    const a = trilho[i], f = (1 - Math.cos(Math.PI * k / 24)) / 2;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }));

  let sozinha, antes, espera, acabou, chamou, i = 0, sobra = 0, marca, visivel = true, naMao = false;
  const caixa = () => {
    const r = arte.getBoundingClientRect(), a = abre.getBoundingClientRect();
    return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height, a };
  };
  // em pé, o que fica atrás do texto não conta: riscou tudo que vê, terminou
  const conta = () => { const b = caixa(); return porFazer(decalque, raio, emPe.matches ? (texto.offsetTop - b.y) / b.w : asp); };
  const poe = (x, y) => { maquina.style.translate = `${x}px ${y}px`; };
  const risca = (u, v) => { const feito = marca(agulha.passa(u, v)); if (feito && !sozinha && !acabou) pronto(); };   // sozinha, ela vai até o fim do caminho

  const quadro = t => {
    if (!sozinha || !visivel) return;
    sobra += Math.min(60, t - antes) * .066; antes = t;
    while (sobra >= 1 && i < pontos.length) { risca(...pontos[i++]); sobra--; }
    if (i >= pontos.length && !acabou) pronto();
    if (acabou) return;
    const b = caixa(), x = b.x + pontos[i][0] * b.w, y = b.y + pontos[i][1] * b.h;
    if (emPe.matches && y > texto.offsetTop) return pronto();   // no celular a ponta dos tentáculos fica atrás do texto
    poe(x, y);
    if (emPe.matches && !chamou && y > texto.offsetTop * .5 && Math.abs(x / b.a.width - .5) < .12) return convida();
    requestAnimationFrame(quadro);
  };
  const convida = () => {                                  // em pé, ela para no meio e oferece a agulha; se ninguém pegar, termina sozinha
    chamou = true; sozinha = false; agulha.levanta(); ronca(false);
    maquina.classList.replace('risca', 'chama'); espera = setTimeout(larga, 2500);
  };
  const larga = () => {                                    // a agulha volta a trabalhar sozinha
    maquina.classList.remove('chama');
    if (acabou) return maquina.classList.remove('risca');
    naMao = false; agulha.levanta(); sozinha = true; antes = performance.now();
    maquina.classList.add('liga', 'risca'); ronca(visivel); requestAnimationFrame(quadro);
  };
  const avisa = fim => { $('.d-agulha').hidden = fim; $('.d-pronto').hidden = $('.refaz', abre).hidden = !fim; };
  const pronto = () => {
    acabou = true; sozinha = false; agulha.termina(); ronca(false);
    maquina.classList.remove('risca'); if (!naMao) maquina.classList.remove('liga');
    avisa(true);
  };
  const comeca = () => {
    acabou = chamou = false; i = sobra = 0; clearTimeout(espera); marca = conta(); agulha.levanta();
    avisa(false); larga();
  };

  const naPele = e => {
    if (e.target.closest('a, button')) { maquina.classList.toggle('liga', sozinha); return agulha.levanta(); }
    const b = caixa(), todos = e.getCoalescedEvents?.() ?? [], acima = e.pointerType === 'touch' ? 46 : 0;   // no dedo a ponta fica acima, senão a mão tapa o desenho
    sozinha = false; naMao = chamou = true; clearTimeout(espera); maquina.classList.remove('chama');
    for (const p of todos.length ? todos : [e]) risca((p.clientX - b.a.left - b.x) / b.w, (p.clientY - acima - b.a.top - b.y) / b.h);
    poe(e.clientX - b.a.left, e.clientY - acima - b.a.top);
    maquina.classList.add('liga'); maquina.classList.toggle('risca', !acabou);
    if (!acabou) { ronca(true); treme(e); }
    espera = setTimeout(() => { ronca(false); larga(); }, 2600);
  };
  const solta = () => { naMao = false; agulha.levanta(); ronca(false); if (acabou) maquina.classList.remove('liga'); };
  let dedo;                                                // onde o dedo encostou: até andar pro lado, pode ser só rolagem
  abre.addEventListener('pointerdown', e => { agulha.levanta(); dedo = e.pointerType === 'mouse' ? null : e; if (!dedo) naPele(e); });
  abre.addEventListener('pointermove', e => {
    if (dedo && Math.abs(e.clientX - dedo.clientX) < Math.abs(e.clientY - dedo.clientY)) return;
    dedo = null; naPele(e);
  });
  for (const t of ['pointerleave', 'pointercancel']) abre.addEventListener(t, solta);
  abre.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') { naPele(e); solta(); } });
  $('.refaz', abre).addEventListener('click', () => { agulha.limpa(); comeca(); });
  new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting; ronca(visivel && sozinha);
    if (visivel && sozinha) { antes = performance.now(); requestAnimationFrame(quadro); }
  }).observe(abre);

  marca = conta(); abre.classList.add('com-agulha'); $('.dica').hidden = false;
  setTimeout(() => { if (!naMao) comeca(); }, 900);
})().catch(() => { const i = $('.arte img'); i.srcset = ''; i.src = 'img/hero.webp'; });

/* ---------- parede: cada trabalho chega como decalque e é tatuado na sua frente ---------- */
const obras = $$('.obra[data-nome]');
obras.forEach(o => o.setAttribute('aria-haspopup', 'dialog'));
const decalqueDe = nome => carrega(`img/obras/${nome}-decalque.webp`);

if (!calmo) {
  const termina = el => { el.agulha.termina(); el.pronta = true; if (!comMouse) $('canvas', el).remove(); };   // no celular a tela só serve uma vez
  const tatua = el => {
    const asp = $('canvas', el).height / $('canvas', el).width, dura = 800 + asp * 550;
    const p = vaivem([.5, -.03], [.5, 1.03], asp, Math.ceil(asp * 8), () => .56);
    let t0, k = 0;
    requestAnimationFrame(function quadro(t) {
      const s = preso((t - (t0 ??= t)) / dura) * (p.length - 1), n = Math.min(Math.floor(s), p.length - 2);
      while (k < n) el.agulha.passa(...p[++k]);
      el.agulha.passa(p[n][0] + (p[n + 1][0] - p[n][0]) * (s - n), p[n][1] + (p[n + 1][1] - p[n][1]) * (s - n));
      if (s < p.length - 1) requestAnimationFrame(quadro); else termina(el);
    });
  };
  const chegou = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { chegou.unobserve(e.target); tatua(e.target); } }), { threshold: .3 });
  const perto = new IntersectionObserver(es => es.forEach(async ({ isIntersecting, target: el }) => {
    if (!isIntersecting) return;
    perto.unobserve(el);
    const antes = await decalqueDe(el.dataset.nome).catch(() => null);
    if (!antes) return;
    const tela = document.createElement('canvas'), r = el.getBoundingClientRect();
    el.agulha = agulha2D(tela, antes, .11);
    $('img', el).after(tela);
    if (r.top < innerHeight * .85 && r.bottom > 0) termina(el);   // não cobre o que a pessoa já está vendo
    else chegou.observe(el);
  }), { rootMargin: '900px 0px' });
  obras.forEach(o => perto.observe(o));

  // com mouse: raio-x do decalque em volta do ponteiro
  if (comMouse) obras.forEach(el => {
    let x = .5, y = .5, ax = .5, ay = .5, r = 0, alvo = 0, q = 0;
    const quadro = () => {
      x += (ax - x) * .28; y += (ay - y) * .28; r += (alvo - r) * .16;
      el.agulha.raioX(x, y, r);
      q = Math.abs(alvo - r) + Math.abs(ax - x) + Math.abs(ay - y) > .004 ? requestAnimationFrame(quadro) : 0;
      if (!q && !alvo) el.agulha.termina();
    };
    el.addEventListener('pointermove', e => {
      if (!el.pronta) return;
      const c = el.getBoundingClientRect(), tela = $('canvas', el), s = Math.max(c.width / tela.width, c.height / tela.height);
      const foco = parseFloat(getComputedStyle(tela).objectPosition.split(' ')[1]) / 100;
      ax = (e.clientX - c.left - (c.width - tela.width * s) / 2) / (tela.width * s);
      ay = (e.clientY - c.top - (c.height - tela.height * s) * foco) / (tela.height * s);
      if (!alvo && r < .02) { x = ax; y = ay; }
      alvo = .21; q ||= requestAnimationFrame(quadro);
    });
    el.addEventListener('pointerleave', () => { if (el.pronta) { alvo = 0; q ||= requestAnimationFrame(quadro); } });
  });
}

/* ---------- obra aberta ---------- */
const vitrine = $('.vitrine'), palco = $('.v-palco'), grande = $('img', palco), recado = $('.v-recado'), refaz = $('.refaz', palco);
const raioV = comMouse ? .05 : .085;                       // no dedo a ponta é mais grossa, senão some embaixo da mão
let aberta, agulhaV, marcaV, riscando = false, parada = false, toque;

const preenche = el => {
  const mini = $('img', el), grd = `img/obras/${el.dataset.nome}.webp`;
  aberta = el; riscando = refaz.hidden = false;
  palco.classList.remove('risca', 'feita');
  palco.style.setProperty('--prop', mini.getAttribute('width') / mini.getAttribute('height'));
  grande.src = mini.currentSrc || grd; grande.alt = mini.alt;
  if (mini.clientWidth < palco.clientWidth * .9) carrega(grd).then(() => { if (aberta === el) grande.src = grd; }, () => {});
  $('#v-titulo').textContent = $('b', el).textContent;
  $('.v-meta').textContent = $('.legenda span', el).textContent;
  $('.v-fala').textContent = el.dataset.fala || '';
  $('.insta', vitrine).href = el.href;
  recado.textContent = '';
  vitrine.scrollTop = 0;
  return grande.decode().catch(() => {});
};
const passagem = (de, para, faz) => {                      // a foto cresce da parede pra tela e volta
  if (calmo || !document.startViewTransition) return faz();
  de.style.viewTransitionName = 'obra';
  document.startViewTransition(async () => { de.style.viewTransitionName = ''; await faz(); para.style.viewTransitionName = 'obra'; })
    .finished.finally(() => { para.style.viewTransitionName = ''; });
};
// abrir uma obra cria uma parada no histórico: o voltar do celular fecha a obra em vez de sair do site
const fecha = () => { if (parada) { parada = false; history.back(); } };
addEventListener('popstate', e => {
  parada = false;
  if (!vitrine.open) return;
  if (e.hasUAVisualTransition) vitrine.close();            // o gesto de voltar do celular já fez a animação dele
  else passagem(palco, $('img', aberta), () => vitrine.close());
});

obras.forEach(el => el.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  history.pushState(history.state, ''); parada = true;
  passagem($('img', el), palco, () => { vitrine.showModal(); return preenche(el); });
}));
$('.v-fecha').addEventListener('click', fecha);
vitrine.addEventListener('cancel', e => { e.preventDefault(); fecha(); });
vitrine.addEventListener('close', fecha);                 // o Android pode fechar direto, sem passar pelo histórico
const anda = n => {                                        // a obra sai pelo lado do dedo e a próxima entra pelo outro
  const faz = () => { palco.style.translate = ''; return preenche(obras[(obras.indexOf(aberta) + n + obras.length) % obras.length]); };
  if (calmo || !document.startViewTransition) return faz();
  raiz.style.setProperty('--lado', n); raiz.classList.add('trocando');
  document.startViewTransition(faz).finished.finally(() => raiz.classList.remove('trocando'));
};
$$('[data-anda]', vitrine).forEach(b => b.addEventListener('click', () => anda(+b.dataset.anda)));
vitrine.addEventListener('keydown', e => { if (e.key === 'ArrowRight') anda(1); if (e.key === 'ArrowLeft') anda(-1); });

refaz.addEventListener('click', async () => {
  const el = aberta, nome = el.dataset.nome;
  recado.textContent = 'Carregando o decalque…'; refaz.hidden = true;
  try {
    const [antes, depois] = await Promise.all([decalqueDe(nome), carrega(grande.src)]);
    if (aberta !== el) return;
    agulhaV = ligaAgulha($('canvas', palco), grande, antes, depois, raioV, agulhaV);
    marcaV = porFazer(antes, raioV); riscando = true;
    palco.classList.remove('feita'); palco.classList.add('risca'); recado.textContent = `Agora passa ${comMouse ? 'a agulha' : 'o dedo'} por cima.`;
    palco.scrollIntoView({ block: 'nearest' });
  } catch { recado.textContent = 'Não deu pra carregar o decalque. Tenta de novo.'; refaz.hidden = false; }
});
const riscaV = e => {
  if (!riscando || (e.pointerType !== 'mouse' && !e.buttons)) return;   // buttons e não pressure: iPhone sem 3D Touch informa pressão 0
  treme(e);
  const r = palco.getBoundingClientRect(), todos = e.getCoalescedEvents?.() ?? [];
  for (const p of todos.length ? todos : [e]) {
    const u = (p.clientX - r.left) / r.width, v = (p.clientY - r.top) / r.height;
    if (marcaV(agulhaV.passa(u, v))) { riscando = refaz.hidden = false; palco.classList.add('feita'); agulhaV.termina(); recado.textContent = 'Ficou foda. Agora faz na pele.'; return; }
  }
};
palco.addEventListener('pointerdown', e => { toque = riscando ? NaN : e.clientX; if (riscando) { agulhaV.levanta(); riscaV(e); } });
palco.addEventListener('pointermove', e => {               // sem agulha na mão, a foto acompanha o dedo
  riscaV(e);
  if (e.pointerType === 'touch' && toque) palco.style.translate = `${e.clientX - toque}px`;
});
for (const t of ['pointerup', 'pointerleave', 'pointercancel']) palco.addEventListener(t, e => {
  agulhaV?.levanta();
  const d = toque && parseFloat(palco.style.translate); toque = NaN;
  if (!d) return;
  if (t === 'pointerup' && Math.abs(d) > 45) return anda(d < 0 ? 1 : -1);
  palco.animate({ translate: [`${d}px`, '0px'] }, { duration: 260, easing: 'cubic-bezier(.16,.84,.3,1)' }); palco.style.translate = '';
});

$('.bora', vitrine).addEventListener('click', e => {
  e.preventDefault(); poePegada($('#v-titulo').textContent); parada = false; vitrine.close(); location.replace('#ficha');
});
