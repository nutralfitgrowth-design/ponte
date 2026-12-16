// Abre a extensão no Chromium, com GitHub e IAs simulados, e percorre o fluxo como uma pessoa.
// Uso: npm run teste:navegador [pasta-das-imagens]
import puppeteer from 'puppeteer-core'; import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs'; import assert from 'node:assert/strict';
import { criar, PROJETO, VERDE } from './simulado.mjs';
import { acharChrome } from './chrome.mjs';
const bin = acharChrome(), out = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'ponte-telas'));
const ext = path.resolve(import.meta.dirname, '../extensao');
fs.mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: bin, headless: true, pipe: true, enableExtensions: [ext], args: ['--no-first-run'] });
try {
  const sw = await b.waitForTarget((t) => t.type() === 'service_worker' && t.url().endsWith('background.js'), { timeout: 10000 });
  const id = new URL(sw.url()).host;
  const S = criar(PROJETO), p = await b.newPage(), erros = [];
  p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
  await p.setViewport({ width: 400, height: 860, deviceScaleFactor: 2 });
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await p.setRequestInterception(true);
  let espera = 0;
  p.on('request', async (r) => {
    if (!r.url().startsWith('http')) return r.continue();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
    const corpo = r.postData() ?? await r.fetchPostData().catch(() => undefined);
    if (r.url().endsWith('/chat/completions') && espera) await new Promise((f) => setTimeout(f, espera));
    const x = S.responder(r.url(), r.method(), corpo, r.headers().authorization); r.respond(x.bruto ? { status: 200, headers: cors, contentType: 'application/gzip', body: x.bruto } : { status: x.status, headers: cors, contentType: 'application/json', body: JSON.stringify(x.json) }).catch(() => {});
  });
  const foto = (n) => p.screenshot({ path: `${out}/${n}.png` });
  const tocar = async (t, dentro = 'body') => { const h = await p.waitForFunction((t, d) => [...document.querySelectorAll(`${d} button`)].find((e) => e.offsetParent && !e.disabled && e.textContent.trim().startsWith(t)), { timeout: 5000 }, t, dentro); await h.asElement().click(); };
  const ver = (t) => p.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 8000 }, t);
  const semRolagem = async (n) => { const r = await p.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth - m.clientWidth; }); assert.ok(r <= 0, `${n}: rolagem lateral de ${r}px`); };

  await p.goto(`chrome-extension://${id}/painel.html`); await ver('Falta para começar'); await foto('01-inicio');
  await tocar('Ligar o Lovable'); await ver('Add account'); await foto('02-guia-lovable');
  await tocar('Já conectei'); await ver('Only select repositories'); await foto('02-guia-github');
  assert.match(await p.$eval('#con-github .ir', (a) => a.href), /^https:\/\/github\.com\/settings\/personal-access-tokens\/new\?.*contents=write/);
  const gitChave = '[aria-label="Cole o token do GitHub"]', preencher = async (s, v) => { await p.$eval(s, (e) => { e.value = ''; }); await p.type(s, v); await p.keyboard.press('Enter'); };
  await preencher(gitChave, 'gsk_abc'); await ver('Esta chave é do Groq');
  await preencher(gitChave, 'errado'); await ver('O GitHub recusou o token');
  await preencher(gitChave, 'token-teste-vazia'); await ver('ainda sem projetos'); await tocar('Projetos', '#doca'); await ver('ainda não tem projetos'); await tocar('Conexões', '#doca'); await p.click('[aria-label="Desconectar GitHub"]');
  await preencher(gitChave, 'token-teste'); await ver('Conta estudio-teste'); await ver('Abrir o Google AI Studio'); await foto('02-guia-gemini');
  await preencher('[aria-label="Cole a chave do Gemini"]', 'k'); await ver('Preferido: gemini-3.5-flash'); await ver('Tudo conectado');
  await p.click('#con-openrouter > summary'); await p.evaluate(() => document.querySelector('#con-openrouter').scrollIntoView()); await foto('02-guia-openrouter');
  await p.evaluate(() => { chrome.identity.launchWebAuthFlow = async () => { throw new Error('fechou'); }; }); await tocar('Entrar com OpenRouter'); await ver('O login não foi concluído');
  await p.evaluate(() => { chrome.identity.launchWebAuthFlow = async ({ url }) => { const q = new URL(url).searchParams; if (q.get('code_challenge').length !== 43) throw 0; return `${q.get('callback_url')}?code=codigo&state=${q.get('state')}`; }; }); await tocar('Entrar com OpenRouter'); await ver('Preferido: glm-5.3:free');
  await p.click('#con-groq > summary'); await ver('Clique em Create API Key');
  await p.click('#con-outro > summary'); await ver('ollama pull'); assert.equal(await p.$eval('#con-groq', (e) => e.open), false); await semRolagem('guias'); await p.evaluate(() => document.querySelector('#con-outro').scrollIntoView()); await foto('02-guia-ollama');
  await p.evaluate(() => document.querySelector('main').scrollTo(0, 0)); await foto('03-conectado');
  await tocar('Projetos', '#doca'); await ver('loja-aurora'); await foto('04-projetos'); await tocar('clinica-sorriso', '#v-projetos'); await ver('2 IAs em rodízio');
  await p.type('#pedido', 'Deixe o botão "Agendar" verde.'); await foto('05-comando');
  await tocar('Skills'); await ver('Celular primeiro'); await foto('06-skills'); await p.click('#folha .item input'); await p.click('#folha [aria-label="Fechar"]');
  await tocar('Mapa do projeto'); await ver('Hero.tsx'); assert.ok(!(await p.$eval('#folha', (e) => e.innerText)).includes('.env')); await foto('07-mapa'); await tocar('Hero.tsx', '#folha'); await p.click('#folha [aria-label="Fechar"]');
  S.ias = [{ status: 429 }, VERDE]; espera = 700; const antes = S.ler('src/components/Hero.tsx');
  await tocar('Executar'); await ver('(reserva)'); await foto('08-trabalhando');
  await ver('Pronto para revisar'); assert.equal(S.ler('src/components/Hero.tsx'), antes); await semRolagem('revisar'); await foto('09-revisar');
  await tocar('Ver alterações'); await ver('bg-green-600'); await foto('10-diff'); await p.click('#folha [aria-label="Fechar"]');
  await tocar('Salvar no GitHub'); await ver('Commit '); assert.match(S.ler('src/components/Hero.tsx'), /green-600/); await foto('11-salvo');
  await p.click('#tema'); await foto('12-salvo-white');
  await tocar('Desfazer'); await ver('Alteração desfeita'); assert.equal(S.ler('src/components/Hero.tsx'), antes);
  S.ias = ['Deixe verde o botão "Agendar" da página inicial.']; await p.type('#pedido', 'botao verde'); await tocar('Melhorar pedido'); await ver('Voltar ao original'); await foto('13-comando-white'); await tocar('Voltar ao original'); assert.equal(await p.$eval('#pedido', (e) => e.value), 'botao verde');
  S.ias = []; espera = 0; await tocar('Executar'); await ver('Não deu certo'); await foto('14-erro-white');
  espera = 3000; S.ias = [VERDE]; await tocar('Executar'); await ver('Escrevendo'); await tocar('Parar'); await ver('Nada foi gravado');
  for (const n of ['Projetos', 'Conexões', 'Histórico']) { await tocar(n, '#doca'); if (n === 'Conexões') await p.click('#con-groq > summary'); await new Promise((f) => setTimeout(f, 300)); await semRolagem(n); await foto(`15-white-${n}`); }
  await p.setViewport({ width: 320, height: 700, deviceScaleFactor: 2 }); for (const n of ['Histórico', 'Conexões', 'Projetos', 'Comando']) { await tocar(n, '#doca'); await new Promise((f) => setTimeout(f, 200)); await semRolagem(`${n} 320`); } await foto('16-estreito');
  await p.reload(); await ver('clinica-sorriso'); assert.equal(await p.evaluate(() => document.documentElement.dataset.tema), 'white');
  // contraste dos textos nas duas versões
  for (const t of ['black', 'white']) {
    const ruins = await p.evaluate((t) => { document.documentElement.dataset.tema = t; const g = getComputedStyle(document.documentElement), L = (h) => { const c = h.trim().match(/\w\w/g).map((x) => { x = parseInt(x, 16) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }; const out = [];
      for (const f of ['--texto', '--texto-2', '--ok', '--erro', '--link']) for (const b of ['--fundo', '--no', '--miolo', '--campo', '--campo-2']) { const a = L(g.getPropertyValue(f)), c = L(g.getPropertyValue(b)), r = (Math.max(a, c) + .05) / (Math.min(a, c) + .05); if (r < 4.5) out.push(`${f}/${b} ${r.toFixed(2)}`); } return out; }, t); console.log('contraste', t, ruins);
  }
  // gera a configuração para a creator, usada depois por testes/gerenciado.mjs
  await p.evaluate(() => { document.documentElement.dataset.tema = 'black'; window.__cfg = null; HTMLAnchorElement.prototype.click = function () { if (this.download) fetch(this.href).then((r) => r.text()).then((t) => { window.__cfg = t; }); }; });
  await tocar('Conexões', '#doca'); await p.type('[aria-label="Nome de quem vai usar"]', 'Ana Souza');
  await p.evaluate(() => document.querySelector('#con-entrega').scrollIntoView()); await foto('17-entrega');
  await tocar('Baixar configuracao.json');
  const cfg = JSON.parse(await (await p.waitForFunction(() => window.__cfg, { timeout: 5000 })).jsonValue());
  assert.equal(cfg.para, 'Ana Souza'); assert.equal(cfg.github.token, 'token-teste'); assert.equal(cfg.githubDono, 'estudio-teste');
  assert.equal(cfg.ias.gemini.chave, 'k'); assert.equal(cfg.ias.openrouter.chave, 'sk-or-v1-teste'); assert.ok(cfg.ias.gemini.modelos.length);
  fs.writeFileSync(`${out}/configuracao.json`, JSON.stringify(cfg));
  assert.deepEqual(erros, []); console.log(`FLUXO OK. Telas em ${out}`);
} catch (e) { const ps = await b.pages(); await ps.at(-1).screenshot({ path: `${out}/falha.png` }); throw e; } finally { await b.close(); }
