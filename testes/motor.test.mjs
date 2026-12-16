import test from 'node:test';
import assert from 'node:assert/strict';
import { criar, PROJETO, VERDE } from './simulado.mjs';
import { GitHub } from '../extensao/lib/github.js';
import { conectar } from '../extensao/lib/ia.js';
import { propor, interpretar, trocarTrecho, aplicar, caminhoValido } from '../extensao/lib/agente.js';
import { diff } from '../extensao/lib/diff.js';

const repo = 'estudio-teste/clinica-sorriso', branch = 'main';
function cena(ias, arquivos = PROJETO) {
  const S = criar(arquivos); S.ias = ias;
  globalThis.fetch = async (u, o = {}) => { o.signal?.throwIfAborted(); const r = S.responder(u, o.method, o.body, o.headers?.Authorization); return new Response(r.bruto ?? JSON.stringify(r.json), { status: r.status }); };
  return { S, gh: new GitHub('token-teste') };
}
const gem = (n = '') => ({ gemini: { chave: 'k', modelos: [{ id: `gemini-a${n}`, visao: true }, { id: `gemini-b${n}`, visao: true }] } });
const rodar = (gh, o = {}) => propor({ gh, repo, branch, pedido: 'Deixe o botão "Agendar" verde.', conexoes: gem(Math.random()), escolha: 'auto', aoPasso() {}, ...o });
const salvar = (gh, r) => gh.gravar(repo, branch, r.mudancas.map((m) => ({ path: m.path, baseSha: m.baseSha, ...(m.depois == null ? { apagar: true } : { conteudo: m.depois }) })), 'teste');

test('altera, grava um commit e desfaz', async () => {
  const { S, gh } = cena([VERDE]); const r = await rodar(gh);
  assert.equal(r.tipo, 'proposta'); assert.equal(S.ler('src/components/Hero.tsx'), PROJETO['src/components/Hero.tsx'], 'não grava antes da hora');
  const c = await salvar(gh, r);
  assert.equal(S.ler('src/components/Hero.tsx'), PROJETO['src/components/Hero.tsx'].replace('blue-600', 'green-600'));
  assert.equal(S.ler('src/App.tsx'), PROJETO['src/App.tsx']);
  await gh.desfazer(repo, branch, { titulo: 'x', arquivos: c.arquivos });
  assert.equal(S.ler('src/components/Hero.tsx'), PROJETO['src/components/Hero.tsx']);
});
test('.env e arquivos de lock nunca vão para a IA', async () => {
  const { S, gh } = cena([VERDE]); await rodar(gh); const t = JSON.stringify(S.pedidos);
  assert.ok(!t.includes('nao-pode-vazar')); assert.ok(!t.includes('.env\\n')); assert.ok(t.includes('Seu sorriso em boas mãos'));
});
test('cria e apaga arquivo; desfazer reverte os dois', async () => {
  const { S, gh } = cena(['<resumo>ok</resumo><arquivo caminho="src/pages/Planos.tsx">\n```tsx\nexport default 1;\n```\n</arquivo><apagar caminho="src/components/ui/button.tsx"/>']);
  const c = await salvar(gh, await rodar(gh));
  assert.equal(S.ler('src/pages/Planos.tsx'), 'export default 1;\n'); assert.equal(S.ler('src/components/ui/button.tsx'), null);
  await gh.desfazer(repo, branch, { titulo: 'x', arquivos: c.arquivos });
  assert.equal(S.ler('src/pages/Planos.tsx'), null); assert.equal(S.ler('src/components/ui/button.tsx'), PROJETO['src/components/ui/button.tsx']);
});
test('limite gratuito atingido passa para o próximo modelo', async () => {
  const { gh } = cena([{ status: 429 }, VERDE]); assert.match((await rodar(gh)).modelo, /gemini-b/);
});
test('resposta cortada não é aproveitada', async () => {
  const { gh } = cena([{ texto: VERDE, fim: 'length' }, VERDE]); assert.match((await rodar(gh)).modelo, /gemini-b/);
});
test('trecho errado: devolve o erro à IA e aceita a correção', async () => {
  const { S, gh } = cena([VERDE.replace('bg-blue-600', 'bg-red-600'), VERDE]); const r = await rodar(gh);
  assert.equal(r.tipo, 'proposta'); assert.match(S.pedidos[1].messages.at(-1).content, /não existe no arquivo/);
});
test('IA que insiste no erro não altera nada', async () => {
  const ruim = VERDE.replace('bg-blue-600', 'bg-red-600'); const { gh } = cena([ruim, ruim, ruim, ruim]);
  await assert.rejects(rodar(gh), /Nada foi gravado/);
});
test('pedido de arquivo extra num modelo pequeno', async () => {
  const grande = { ...PROJETO, 'src/lib/zzz.ts': `export const z = 1;\n${'// x\n'.repeat(1500)}`, 'src/lib/yyy.ts': `export const y = 1;\n${'// agendar\n'.repeat(700)}` };
  const { S, gh } = cena(['<preciso caminho="src/lib/zzz.ts"/>', '<resumo>ok</resumo><editar caminho="src/lib/zzz.ts"><buscar>export const z = 1;</buscar><trocar>export const z = 2;</trocar></editar>'], grande);
  const r = await rodar(gh, { conexoes: { groq: { chave: 'k', modelos: [{ id: 'g' }] } } });
  assert.ok(!S.pedidos[0].messages[1].content.includes('export const z = 1')); assert.equal(r.mudancas[0].path, 'src/lib/zzz.ts');
  assert.ok(S.pedidos.every((p) => JSON.stringify(p.messages).length < 22000));
});
test('Lovable mudou o mesmo arquivo: recusa; outro arquivo: aceita', async () => {
  let { S, gh } = cena([VERDE]); let r = await rodar(gh); S.commitExterno('src/components/Hero.tsx', 'novo');
  await assert.rejects(salvar(gh, r), /mudou enquanto isso/); assert.equal(S.ler('src/components/Hero.tsx'), 'novo');
  ({ S, gh } = cena([VERDE])); r = await rodar(gh); S.commitExterno('src/App.tsx', 'outro'); await salvar(gh, r);
  assert.equal(S.ler('src/App.tsx'), 'outro'); assert.match(S.ler('src/components/Hero.tsx'), /green-600/);
});
test('commit que entra no último instante não é perdido', async () => {
  const { S, gh } = cena([VERDE]); const r = await rodar(gh); S.antesDoRef = () => S.commitExterno('src/App.tsx', 'outro'); await salvar(gh, r);
  assert.equal(S.ler('src/App.tsx'), 'outro'); assert.match(S.ler('src/components/Hero.tsx'), /green-600/);
});
test('desfazer recusa quando o arquivo mudou depois', async () => {
  const { S, gh } = cena([VERDE]); const c = await salvar(gh, await rodar(gh)); S.commitExterno('src/components/Hero.tsx', 'mais novo');
  await assert.rejects(gh.desfazer(repo, branch, { titulo: 'x', arquivos: c.arquivos }), (e) => e.status === 409); assert.equal(S.ler('src/components/Hero.tsx'), 'mais novo');
});
test('arquivos protegidos e caminhos perigosos', () => {
  const arqs = new Map(Object.keys(PROJETO).map((p) => [p, { sha: p }])), vistos = new Map(Object.entries(PROJETO));
  for (const p of ['.env', '.github/workflows/x.yml', 'package-lock.json', 'src/integrations/supabase/client.ts', '../fora.ts', '/etc/x', 'a/../../b'])
    assert.equal(aplicar([{ tipo: 'arquivo', path: p, conteudo: 'x' }], arqs, vistos).erros.length, 1, p);
  assert.ok(caminhoValido('src/pages/[id].tsx'));
  assert.equal(aplicar([{ tipo: 'arquivo', path: 'src/App.tsx', conteudo: 'x' }], arqs, new Map()).erros.length, 1, 'não lido');
  assert.equal(aplicar([{ tipo: 'editar', path: 'package.json', trocas: [{ de: '"name"', para: '"name' }] }], arqs, vistos).erros.length, 1, 'json');
});
test('troca de trecho', () => {
  assert.equal(trocarTrecho('a $1 b', 'a', "$& $'").ok, "$& $' $1 b");
  assert.match(trocarTrecho('x\nx', 'x', 'y').erro, /mais de uma vez/);
  assert.equal(trocarTrecho('  <a>\n    <b/>\n  </a>', '<a>\n  <b/>\n</a>', '<a>\n  <c/>\n</a>').ok, '  <a>\n    <c/>\n  </a>');
  const v = new Map([['a.ts', 'um\r\ndois\r\n']]);
  assert.equal(aplicar([{ tipo: 'editar', path: 'a.ts', trocas: [{ de: 'um\ndois', para: 'um\ntres' }] }], new Map([['a.ts', { sha: 1 }]]), v).mudancas[0].depois, 'um\r\ntres\r\n');
});
test('marcação cortada é percebida', () => assert.ok(interpretar('<resumo>x</resumo><arquivo caminho="a.ts">abc').cortado));
test('pergunta vira resposta, sem mudança', async () => { const { gh } = cena(['<resposta>Há uma página.</resposta>']); assert.equal((await rodar(gh)).tipo, 'resposta'); });
test('modelos: só os gratuitos e de texto', async () => {
  cena([]); assert.deepEqual((await conectar('gemini', { chave: 'k' })).map((m) => m.id), ['gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite']);
  assert.deepEqual((await conectar('openrouter', { chave: 'k' })).map((m) => m.id), ['z-ai/glm-5.3:free']);
  await assert.rejects(conectar('gemini', { chave: 'ruim' }), /recusou a chave/);
});
test('parar interrompe', async () => { const { gh } = cena([VERDE]); const a = new AbortController(); a.abort(); await assert.rejects(rodar(gh, { signal: a.signal }), { name: 'AbortError' }); });
test('diff', () => { const d = diff('a\nb\nc', 'a\nB\nc\nd'); assert.deepEqual([d.mais, d.menos], [2, 1]); });

test('reconhece projeto do Lovable e recusa outro repositório', async () => {
  const { pareceLovable } = await import('../extensao/lib/agente.js');
  assert.ok(pareceLovable(['vite.config.ts', 'src/App.tsx', 'index.html']));
  assert.ok(!pareceLovable(['extensao/manifest.json', 'README.md', 'package.json']));
});

test('lê o projeto num pacote só, com caminho longo e acentos', async () => {
  const { lerTar } = await import('../extensao/lib/github.js');
  const { tarGz } = await import('./simulado.mjs');
  const { gunzipSync } = await import('node:zlib');
  const longo = `src/${'pasta-bem-comprida/'.repeat(6)}Ação.tsx`;
  const arqs = lerTar(new Uint8Array(gunzipSync(tarGz({ 'src/App.tsx': 'oi', [longo]: 'Promoção válida' }, 'dono-repo-abc1234'))));
  assert.deepEqual([...arqs.keys()], ['src/App.tsx', longo]);
  assert.equal(new TextDecoder().decode(arqs.get(longo)), 'Promoção válida');
});

test('usa o pacote e não pede arquivo por arquivo; sem pacote, continua funcionando', async () => {
  for (const semPacote of [false, true]) {
    const S = criar(PROJETO); S.semPacote = semPacote; S.ias = [VERDE];
    globalThis.fetch = async (u, o = {}) => { const r = S.responder(u, o.method, o.body, o.headers?.Authorization); return new Response(r.bruto ?? JSON.stringify(r.json), { status: r.status }); };
    const r = await propor({ gh: new GitHub('token-teste'), repo: 'estudio-teste/clinica-sorriso', branch: 'main', pedido: 'Deixe o botão "Agendar" verde.', conexoes: { gemini: { chave: 'k', modelos: [{ id: 'gemini-3.5-flash', visao: true }] } }, escolha: 'auto', aoPasso: () => {} });
    assert.equal(r.tipo, 'proposta');
    if (semPacote) assert.ok(S.blobsLidos > 3); else { assert.equal(S.pacotes, 1); assert.equal(S.blobsLidos, 0); }
    assert.equal(S.pedidos[0].reasoning_effort, 'low');
  }
});
