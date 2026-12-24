/* Ficha: junta as respostas numa mensagem e abre a conversa com o Elfo no WhatsApp. */
const ZAP = '558994446716';   // número do Elfo com 55 e DDD. Mudou aqui, muda também nos links wa.me do index.html

function mensagem(d) {
  const arruma = s => (s || '').trim().replace(/\n{2,}/g, '\n');
  const lista = v => (v || []).join(', ');
  const monta = linhas => linhas.filter(([, v]) => v).map(([k, v]) => `*${k}:* ${v}`).join('\n');
  const n = d.tattoos.length;
  const blocos = [
    monta([
      ['Nome', `${arruma(d.nome)}, ${d.idade} anos${d.idade < 18 ? ' (menor de idade)' : ''}`],
      ['De', arruma(d.cidade)],
    ]),
    ...d.tattoos.map((x, i) => (n > 1 ? `*Tattoo ${i + 1}*\n` : '') + monta([
      ['Ideia', arruma(x.ideia)],
      ['Flash do caderno', lista(x.flash)],
      ['Na pegada de', lista(x.pegada)],
      ['Estilo', x.estilo],
      ['Lugar', x.lugar],
      ['Tamanho', x.tamanho],
      ['Cobertura', x.cobertura],
    ])),
    monta([
      ['Primeira tattoo', d.primeira],
      ['Quando', [d.quando, arruma(d.horario)].filter(Boolean).join(', ')],
    ]),
  ];
  return `Salve, Elfo! Vim pelo site e quero fazer ${n > 1 ? `${n} tattoos` : 'uma tattoo'}.\n\n`
    + blocos.filter(Boolean).join(n > 1 ? '\n\n' : '\n');
}

/* A ficha anda em linha: ideia e lugar de cada uma das n tattoos, depois a pessoa e a conferência. Devolve [passo, tattoo]. */
const onde = (pos, n) => pos < 2 * n ? [pos % 2, pos >> 1] : [pos - 2 * n + 2, n - 1];

/* Campos que impedem sair de cada passo. */
function faltando(passo, d) {
  if (passo === 0) return d.ideia?.trim() || d.flash?.length || d.pegada?.length ? [] : ['ideia'];
  if (passo === 1) return d.lugar ? [] : ['lugar'];
  if (passo === 2) return [!d.nome?.trim() && 'nome', !/^[1-9]\d$/.test(d.idade?.trim()) && 'idade'].filter(Boolean);
  return [];
}

const linkZap = texto => `https://wa.me/${ZAP}?text=${encodeURIComponent(texto)}`;

if (typeof module !== 'undefined') module.exports = { mensagem, faltando, onde, linkZap };
else {
  const f = $('#f'), passos = $$('.passo', f), refs = $('.refs', f);
  const ORDEM = ['primeira', 'segunda', 'terceira', 'quarta', 'quinta'];   // o fim da lista é o limite de tattoos por ficha
  const DA_TATTOO = ['ideia', 'estilo', 'lugar', 'tamanho', 'cobertura'];  // o resto é da pessoa e vale pra todas
  const tattoos = [{}];                                    // na tela tem uma por vez, a tattoos[t]
  let pos = 0, passo = 0, t = 0, texto = '';
  const refsDe = x => $$('[name=flash]:checked, [name=pegada]').filter(i => i.dona === x);
  const dados = () => {                                    // guarda a que está na tela e devolve a ficha inteira
    const d = Object.fromEntries(new FormData(f)), valores = (x, nome) => refsDe(x).filter(i => i.name === nome).map(i => i.value);
    for (const k of DA_TATTOO) tattoos[t][k] = d[k];
    return { ...d, tattoos: tattoos.map(x => ({ ...x, flash: valores(x, 'flash'), pegada: valores(x, 'pegada') })) };
  };

  /* ----- referências: desenhos do caderno e trabalhos da parede, cada um de uma tattoo ----- */
  const solta = i => { if (i.name === 'flash') i.checked = false; else i.remove(); };
  const mostraRefs = () => {
    const marcados = $$('[name=flash]:checked, [name=pegada]'), n = $$('[name=flash]:checked').length, conta = $('.c-conta');
    $$('[name=flash]:not(:checked)').forEach(i => { i.dona = null; });
    marcados.forEach(i => { i.dona ||= tattoos[t]; });     // marcou agora, é da que está na tela
    const minhas = refsDe(tattoos[t]);
    // as das outras também aparecem, pra trazer pra essa com um toque, menos quando a outra ia ficar sem nada
    const outras = tattoos.filter(x => x !== tattoos[t]).flatMap(x => { const r = refsDe(x); return x.ideia?.trim() || r.length > 1 ? r : []; })
      .filter(i => !minhas.some(m => m.value === i.value));
    $$('.alvo').forEach(a => a.classList.toggle('marcado', a.control.checked));
    $('.fixo a').textContent = marcados.length ? `Bora tatuar (${marcados.length})` : 'Bora tatuar';
    conta.textContent = n ? `${n === 1 ? 'Um desenho' : n + ' desenhos'} na sua ficha. ` : '';
    if (n) conta.append(Object.assign(document.createElement('a'), { className: 'risco', href: '#ficha', textContent: 'Ir pra ficha' }));
    refs.hidden = !minhas.length && !outras.length;
    $('ul', refs).replaceChildren(...[...minhas, ...outras].map(i => {
      const li = document.createElement('li'), b = document.createElement('button'), minha = minhas.includes(i);
      b.type = 'button'; b.textContent = i.value; b.classList.toggle('de-outra', !minha);
      b.setAttribute('aria-label', minha ? `Tirar ${i.value}` : `Usar ${i.value} nessa tattoo`);
      b.onclick = () => { if (minha) solta(i); else i.dona = tattoos[t]; mostraRefs(); ($('button', refs) || $('legend', f)).focus({ preventScroll: true }); };
      li.append(b); return li;
    }));
    if (minhas.length) erro('ideia', false);
  };
  window.poePegada = titulo => {
    if (!refsDe(tattoos[t]).some(i => i.name === 'pegada' && i.value === titulo))
      f.append(Object.assign(document.createElement('input'), { type: 'hidden', name: 'pegada', value: titulo }));
    mostraRefs(); vai(2 * t, false);
  };
  $('.flashes').addEventListener('change', () => { mostraRefs(); if (passo === 3) vai(pos, false); });   // na conferência a mensagem acompanha

  /* ----- mapa do corpo: o mesmo dado desenha o boneco e enche a lista ----- */
  const espelha = d => { let i = 0; return d.replace(/[MCLZ]|-?[\d.]+/g, t => /[A-Z]/.test(t) ? (i = 0, t) : (i++ % 2 ? t + ' ' : +(200 - t).toFixed(1) + ' ')); };
  const CABECA = 'M100 9C110 9 116 17 115.500 29C115 40 108 49 100 49C92 49 85 40 84.500 29C84 17 90 9 100 9Z';
  const PESCOCO = 'M91.500 47C92 53 91 58 87.500 61.500C95 64 105 64 112.500 61.500C109 58 108 53 108.500 47C105 51.500 95 51.500 91.500 47Z';
  const M = {
    ombro: 'M113 64C122 66 133 68 139 76C144 83 145.500 92 144 101C138 98 132 91 128 84C126 77 121 70 113 64Z',
    braco: 'M129.500 90C133 96 138 101 144.500 104C147.500 114 149.500 126 150 140C147 144 140 145 136 142C133 130 131 118 130.500 106C130.500 100 130 95 129.500 90Z',
    antebraco: 'M151 144C155 156 157.500 170 158 186C156 190 150 191 147 189C142 176 138 162 136.500 146C141 148.500 147 148 151 144Z',
    mao: 'M158 191C161 197 163.500 204 163.500 211C163.500 219 161 227 157 228C153 228 150.500 222 149.500 215C148 208 147.500 199 147.500 193C151 194.500 155 193.500 158 191Z',
    costela: 'M128 113C129 124 127 136 124.500 148C121 150 118.500 151 116.500 150.500C116.500 140 117 128 118 118.500C122 117.500 126 116 128 113Z',
    coxa: 'M134 202C136 222 134 246 128 268C124 274 112 274 108 268C104 250 102 232 102 219C111 209 122 203 134 202Z',
    canela: 'M108 276C113 279 123 279 128 275C131.500 288 131 302 127 320C125 334 123 346 122 358C119 361 114 361 112 358C111 342 108 326 106 310C105 298 106 286 108 276Z',
    pe: 'M112 362C115 364 119 364 122 362C123 370 127 378 131 385C132 390 126 392 119 391C114 390 111 388 111 382C111 375 111 369 112 362Z',
  };
  const FRENTE = [['Rosto ou cabeça', CABECA], ['Pescoço', PESCOCO],
    ['Peito', 'M100 66C95 66 90 65 87 64C79 70 74 77 72 84C70 94 70 102 72 110C80 118 92 119 100 114C108 119 120 118 128 110C130 102 130 94 128 84C126 77 121 70 113 64C110 65 105 66 100 66Z'],
    ['Barriga', 'M100 118C105 121 110 121.500 115 120C114 131 113.500 142 113.500 153C117 154 121 152.500 124.500 151C124.500 158 125.500 163 127 169C118 177 109 181 100 181C91 181 82 177 73 169C74.500 163 75.500 158 75.500 151C79 152.500 83 154 86.500 153C86.500 142 86 131 85 120C90 121.500 95 121 100 118Z'],
    ['Quadril', 'M73 172.500C82 180 91 184 100 184C109 184 118 180 127 172.500C131 181 133 190 134 198.500C122 200 110 206 100 216C90 206 78 200 66 198.500C67 190 69 181 73 172.500Z'],
    ['Ombro@o', M.ombro], ['Braço@o', M.braco], ['Antebraço@o', M.antebraco], ['Mão@a', M.mao], ['Costela@a', M.costela], ['Coxa@a', M.coxa], ['Canela@a', M.canela], ['Pé@o', M.pe]];
  const COSTAS = [['Cabeça, atrás', CABECA], ['Nuca', PESCOCO],
    ['Costas', 'M100 66C95 66 90 65 87 64C79 70 74 77 72 84C70 96 71 108 73 120C82 126 92 128 100 128C108 128 118 126 127 120C129 108 130 96 128 84C126 77 121 70 113 64C110 65 105 66 100 66Z'],
    ['Lombar', 'M73.500 123.500C82 129 92 131 100 131C108 131 118 129 126.500 123.500C126 134 124.500 144 124.500 151C124.500 158 125.500 163 127 169C118 174 109 176 100 176C91 176 82 174 73 169C74.500 163 75.500 158 75.500 151C75.500 144 74 134 73.500 123.500Z'],
    ['Glúteo', 'M73 172.500C82 177 91 179 100 179C109 179 118 177 127 172.500C131 181 133 190 134 198.500C131 208 122 213 112 213C107 213 103 212 100 210C97 212 93 213 88 213C78 213 69 208 66 198.500C67 190 69 181 73 172.500Z'],
    ['Ombro@o, atrás', M.ombro], ['Tríceps@o', M.braco], ['Antebraço@o, atrás', M.antebraco], ['Mão@a, dorso', M.mao], ['Coxa@a, atrás', M.coxa], ['Panturrilha@a', M.canela], ['Calcanhar@o', M.pe]];
  const lugar = $('#lugar');
  $$('.mapa svg', f).forEach((svg, costas) => {
    const grupo = document.createElement('optgroup'); grupo.label = costas ? 'De costas' : 'De frente';
    const poe = (nome, d) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d); p.dataset.lugar = nome; svg.append(p); grupo.append(new Option(nome, nome));
    };
    for (const [nome, d] of costas ? COSTAS : FRENTE) {
      const g = nome.match(/@([oa])/)?.[1];
      if (!g) { poe(nome, d); continue; }
      // de frente pra quem olha, o lado direito da pessoa fica à esquerda da tela; de costas, à direita
      poe(nome.replace(/@./, ` direit${g}`), costas ? d : espelha(d));
      poe(nome.replace(/@./, ` esquerd${g}`), costas ? espelha(d) : d);
    }
    lugar.append(grupo);
  });
  lugar.append(new Option('Mais de um lugar, na mesma tattoo'), new Option('Ainda não sei', 'Ainda não sei'));
  const pinta = () => {
    const ja = tattoos.filter((x, i) => i !== t).map(x => x.lugar);
    $$('.mapa path', f).forEach(p => { p.classList.toggle('on', p.dataset.lugar === lugar.value); p.classList.toggle('ja', ja.includes(p.dataset.lugar)); });
    $('.ja-tem', f).hidden = !$('.mapa .ja', f);
  };
  lugar.addEventListener('change', pinta);
  $('.mapa', f).addEventListener('click', e => {           // o dedo é grosso: se errar por pouco, vale a parte do lado
    const p = [[0, 0], [-10, 0], [10, 0], [0, -10], [0, 10]].map(([x, y]) => document.elementFromPoint(e.clientX + x, e.clientY + y)).find(a => a?.dataset.lugar);
    if (p) { lugar.value = p.dataset.lugar; erro('lugar', false); pinta(); }
  });

  /* ----- passos ----- */
  function erro(id, tem) {
    $(`#e-${id}`).hidden = !tem;
    const c = document.getElementById(id); tem ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid');
  }
  function abre(n) {                                       // põe na tela o que a tattoo n já tem
    t = n;
    for (const c of $$(DA_TATTOO.map(k => `[name=${k}]`).join(), f)) {
      const v = tattoos[t][c.name] || '';
      if (c.type === 'radio') c.checked = c.value === v; else c.value = v;
    }
    erro('ideia', false); erro('lugar', false); pinta(); mostraRefs();
  }
  function vai(p, foca = true) {
    const d = dados(), ultima = tattoos.length - 1;
    if (ultima && p < 2 * ultima && !refsDe(tattoos[ultima]).length && !DA_TATTOO.some(k => tattoos[ultima][k])) tattoos.pop();   // abriu outra e voltou sem preencher nada
    const n = tattoos.length;
    pos = Math.min(p, 2 * n + (faltando(2, d).length ? 0 : 1));   // sem nome e idade não chega na conferência, nem pelo avançar do navegador
    const [novo, qual] = onde(pos, n);
    passo = novo;
    if (qual !== t) abre(qual);
    passos.forEach((x, i) => { x.hidden = i !== passo; });
    ['A ideia', 'O lugar'].forEach((l, i) => { $('legend', passos[i]).textContent = n > 1 ? `${l} da ${ORDEM[t]}` : l; });
    $('#d-ideia').hidden = n > 1; $('.tira', f).hidden = n < 2;
    $$('.outra', f).forEach(o => { o.hidden = t < n - 1 || n === ORDEM.length; });
    $$('.pontas use').forEach((u, i) => u.classList.toggle('feita', i <= passo));
    $('.progresso b').textContent = passo + 1;
    $('.volta', f).hidden = !pos;
    const fim = passo === 3;
    $('.vai', f).hidden = fim; $('.manda', f).hidden = !fim;
    if (fim) {                                             // na prévia o *negrito* do WhatsApp já aparece como negrito
      texto = mensagem(dados()); $('.manda', f).href = linkZap(texto);
      $('.mensagem', f).replaceChildren(...texto.split(/\*(.+?:|Tattoo \d)\*/).map((t, i) => i % 2 ? Object.assign(document.createElement('b'), { textContent: t }) : t));
    }
    if (foca) { $('legend', passos[passo]).focus({ preventScroll: true }); f.scrollIntoView(); }
  }
  const completo = () => {
    const d = dados(), ruins = faltando(passo, { ...d, ...d.tattoos[t] });
    ruins.forEach(id => erro(id, true));
    if (ruins.length) document.getElementById(ruins[0]).focus();
    return !ruins.length;
  };
  const anda = p => { history.pushState({ p }, ''); vai(p); };
  f.addEventListener('submit', e => { e.preventDefault(); if (passo < 3 && completo()) anda(pos + 1); });
  $$('.nova', f).forEach(b => b.addEventListener('click', () => { if (completo()) { tattoos.push({}); anda(2 * tattoos.length - 2); } }));
  $('.tira', f).addEventListener('click', () => {
    const p = Math.max(0, 2 * t - 1);
    refsDe(tattoos[t]).forEach(solta); tattoos.splice(t, 1);
    abre(p >> 1); vai(p); history.replaceState({ p }, '');
  });
  const campos = $$('input:not([type=radio])', f);
  f.addEventListener('keydown', e => {                     // "próximo" no teclado do celular pula de campo, só o último avança
    const n = campos.indexOf(e.target);
    if (e.key === 'Enter' && n >= 0 && campos[n + 1]) { e.preventDefault(); campos[n + 1].focus(); }
  });
  f.addEventListener('input', e => { if (['ideia', 'lugar', 'nome', 'idade'].includes(e.target.id)) erro(e.target.id, false); });
  $('.volta', f).addEventListener('click', () => { vai(pos - 1); history.replaceState({ p: pos }, ''); });
  history.replaceState({ p: 0 }, '');                      // cada passo é uma parada: o voltar do celular volta um passo
  addEventListener('popstate', ({ state }) => {
    if (!state) history.replaceState({ p: pos }, '');      // link interno da página: a ficha continua onde estava
    else if (state.p !== pos) vai(state.p);
  });
  $('.copia', f).addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(texto); e.target.textContent = 'Copiado'; }
    catch { getSelection().selectAllChildren($('.mensagem', f)); e.target.textContent = 'Selecionei o texto, agora é só copiar'; }
    setTimeout(() => { e.target.textContent = 'Copiar a ficha'; }, 2500);
  });
  vai(0, false);
  addEventListener('pageshow', mostraRefs);                // o navegador pode devolver os flashes marcados ao recarregar
}
