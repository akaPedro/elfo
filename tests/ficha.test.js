// roda com: node --test
const test = require('node:test'), assert = require('node:assert/strict');
const { readFileSync } = require('node:fs'), { join } = require('node:path');
const { mensagem, faltando, linkZap } = require('../js/ficha.js');

const pedido = { nome: ' Maria ', idade: '24', cidade: '', ideia: 'Serpente\n\n\ncom flores & folhas', flash: ['Âncora', 'Trevo'], pegada: [], lugar: 'Costas', quando: 'Esse mês', horario: 'sábado' };

test('a mensagem leva só o que foi preenchido', () => {
  assert.equal(mensagem(pedido), [
    'Salve, Elfo! Vim pelo site e quero fazer uma tattoo.', '',
    '*Nome:* Maria, 24 anos', '*Ideia:* Serpente', 'com flores & folhas', '*Flash do caderno:* Âncora, Trevo', '*Lugar:* Costas', '*Quando:* Esse mês, sábado',
  ].join('\n'));
});

test('menor de idade vai avisado', () => {
  assert.match(mensagem({ ...pedido, idade: '17' }), /17 anos \(menor de idade\)/);
  assert.doesNotMatch(mensagem({ ...pedido, idade: '18' }), /menor/);
});

test('o link carrega o texto inteiro, com acento, & e quebra de linha', () => {
  const link = new URL(linkZap(mensagem(pedido)));
  assert.equal(link.host, 'wa.me');
  assert.equal(link.searchParams.get('text'), mensagem(pedido));
});

test('cada passo cobra só o necessário', () => {
  assert.deepEqual(faltando(0, { ideia: '  ', flash: [], pegada: [] }), ['ideia']);
  assert.deepEqual(faltando(0, { ideia: '', flash: ['Âncora'], pegada: [] }), []);
  assert.deepEqual(faltando(0, { ideia: '', flash: [], pegada: ['Carpa'] }), []);
  assert.deepEqual(faltando(1, { lugar: '' }), ['lugar']);
  assert.deepEqual(faltando(2, { nome: ' ', idade: 'vinte' }), ['nome', 'idade']);
  assert.deepEqual(faltando(2, { nome: 'Zé', idade: '30' }), []);
});

test('o número é o mesmo na ficha e nos links do index.html', () => {
  const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
  const numeros = new Set([...html.matchAll(/wa\.me\/(\d+)/g)].map(m => m[1]));
  assert.deepEqual([...numeros], [linkZap('').match(/\d+/)[0]]);
});
