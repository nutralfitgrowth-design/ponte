// Gera os ícones da extensão. Uso: npm run icones
import puppeteer from 'puppeteer-core'; import path from 'node:path';
import { acharChrome } from './chrome.mjs';
const ext = path.resolve(import.meta.dirname, '../extensao');
const b = await puppeteer.launch({ executablePath: acharChrome(), headless: true });
  // ícones
  const ico = await b.newPage();
  for (const n of [16, 32, 48, 128]) {
    await ico.setViewport({ width: n, height: n });
    await ico.setContent(`<style>*{margin:0}svg{display:block}</style><svg width="${n}" height="${n}" viewBox="0 0 28 28"><rect width="28" height="28" rx="7" fill="#1b1b1b"/><path d="M7.500 19C7.500 9 20.500 19 20.500 9" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="7.500" cy="19" r="3.400" fill="#fff"/><circle cx="20.500" cy="9" r="3.400" fill="#5fea92"/></svg>`);
    await ico.screenshot({ path: `${ext}/icones/${n}.png`, omitBackground: true });
  }
  await ico.close();
await b.close();
