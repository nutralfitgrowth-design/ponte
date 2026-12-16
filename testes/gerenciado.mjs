// O computador da creator: a pasta da extensão traz configuracao.json, e ela só liga o Lovable.
// Uso: npm run teste:gerenciado [pasta-das-imagens]  (depois de teste:navegador, que gera a configuração)
import puppeteer from 'puppeteer-core'; import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs'; import assert from 'node:assert/strict';
import { criar, PROJETO, VERDE } from './simulado.mjs';
import { acharChrome } from './chrome.mjs';
const out = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'ponte-telas'));
const cfgArq = `${out}/configuracao.json`;
if (!fs.existsSync(cfgArq)) { console.error('Rode antes: npm run teste:navegador'); process.exit(1); }
const ext = path.join(out, 'extensao-da-creator');
fs.rmSync(ext, { recursive: true, force: true });
fs.cpSync(path.resolve(import.meta.dirname, '../extensao'), ext, { recursive: true });
fs.copyFileSync(cfgArq, `${ext}/configuracao.json`);

const b = await puppeteer.launch({ executablePath: acharChrome(), headless: true, pipe: true, enableExtensions: [ext], args: ['--no-first-run'] });
try {
  const sw = await b.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('background.js'), { timeout: 10000 });
  const id = new URL(sw.url()).host;
  const S = criar(PROJETO), p = await b.newPage(), erros = [];
  p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
  await p.setViewport({ width: 400, height: 860, deviceScaleFactor: 2 });
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await p.setRequestInterception(true);
  p.on('request', async (r) => {
    if (!r.url().startsWith('http')) return r.continue();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
    const corpo = r.postData() ?? await r.fetchPostData().catch(() => undefined);
    const x = S.responder(r.url(), r.method(), corpo, r.headers().authorization); r.respond(x.bruto ? { status: 200, headers: cors, contentType: 'application/gzip', body: x.bruto } : { status: x.status, headers: cors, contentType: 'application/json', body: JSON.stringify(x.json) }).catch(() => {});
  });
  const foto = (n) => p.screenshot({ path: `${out}/${n}.png` });
  const tocar = async (t, dentro = 'body') => { const h = await p.waitForFunction((t, d) => [...document.querySelectorAll(`${d} button`)].find((e) => e.offsetParent && !e.disabled && e.textContent.trim().startsWith(t)), { timeout: 5000 }, t, dentro); await h.asElement().click(); };
  const ver = (t) => p.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 8000 }, t);
  const texto = () => p.evaluate(() => document.body.innerText);

  await p.goto(`chrome-extension://${id}/painel.html`); await ver('Falta para começar');
  let t = await texto();
  assert.ok(t.includes('Ligar o Lovable ao GitHub')); assert.ok(!t.includes('Conectar o GitHub')); assert.ok(!t.includes('Conectar uma IA'));
  await foto('20-creator-inicio');
  await tocar('Ligar o Lovable'); await ver('preparada pela Nutralfit para Ana Souza'); await ver('Escolha a conta estudio-teste');
  assert.equal(await p.$$eval('input[type=password]', (l) => l.length), 0, 'a creator não vê campo de chave');
  t = await texto(); assert.ok(t.includes('Conta estudio-teste')); assert.ok(/Gemini/.test(t) && /OpenRouter/.test(t)); assert.ok(!t.includes('Desconectar')); assert.ok(!t.includes('Entregar para outra pessoa'));
  await foto('21-creator-conexoes');
  await tocar('Já conectei'); await ver('Agora escolha o projeto'); await tocar('Escolher projeto'); await ver('clinica-sorriso'); await tocar('clinica-sorriso', '#v-projetos');
  await p.type('#pedido', 'Deixe o botão "Agendar" verde.'); S.ias = [VERDE];
  await tocar('Executar'); await ver('Pronto para revisar'); await tocar('Salvar no GitHub'); await ver('Salvo no GitHub');
  assert.match(S.ler('src/components/Hero.tsx'), /green-600/); await foto('22-creator-salvo');
  // com a configuração, a Ponte da creator usa a chave da Nutralfit
  assert.ok(S.pedidos.length && S.pedidos.every((x) => x.host.includes('google') || x.host.includes('openrouter')));
  assert.deepEqual(erros, []); console.log('GERENCIADO OK');
} catch (e) { const ps = await b.pages(); await ps.at(-1).screenshot({ path: `${out}/falha-gerenciado.png` }); throw e; } finally { await b.close(); }
