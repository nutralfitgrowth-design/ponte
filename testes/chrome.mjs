// Acha um Chrome que aceite carregar extensões em teste, em qualquer computador.
// Ordem: variável CHROME, Chrome for Testing já baixado (Puppeteer ou Playwright).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

export function acharChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const casa = os.homedir(), achados = [];
  const procurar = (dir, fim) => { try { for (const d of fs.readdirSync(dir)) { const f = path.join(dir, d, ...fim); if (fs.existsSync(f)) achados.push(f); } } catch {} };
  if (process.platform === 'darwin') {
    const app = ['Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'];
    procurar(path.join(casa, '.cache/puppeteer/chrome'), ['chrome-mac-arm64', ...app]);
    procurar(path.join(casa, '.cache/puppeteer/chrome'), ['chrome-mac-x64', ...app]);
    procurar(path.join(casa, 'Library/Caches/ms-playwright'), ['chrome-mac-arm64', ...app]);
    procurar(path.join(casa, 'Library/Caches/ms-playwright'), ['chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium']);
  } else if (process.platform === 'win32') {
    procurar(path.join(casa, '.cache/puppeteer/chrome'), ['chrome-win64', 'chrome.exe']);
    procurar(path.join(casa, 'AppData/Local/ms-playwright'), ['chrome-win', 'chrome.exe']);
  } else {
    procurar(path.join(casa, '.cache/puppeteer/chrome'), ['chrome-linux64', 'chrome']);
    procurar(path.join(casa, '.cache/ms-playwright'), ['chrome-linux', 'chrome']);
  }
  if (achados.length) return achados.sort().at(-1);
  console.error('Não achei um Chrome para testes. Rode: npx @puppeteer/browsers install chrome@stable\nOu defina CHROME com o caminho do executável.');
  process.exit(1);
}
