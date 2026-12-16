// GitHub e IAs de mentira, em memória, para testar sem chaves reais.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
// Monta um .tar.gz como o do GitHub: cabeçalho global, pasta de cima e um caminho longo em cabeçalho pax.
export function tarGz(arquivos, topo) {
  const blocos = [], bloco = (nome, tam, tipo) => {
    const h = Buffer.alloc(512); h.write(nome.slice(0, 99)); h.write('0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116);
    h.write(tam.toString(8).padStart(11, '0') + '\0', 124); h.write('00000000000\0', 136); h.write(tipo, 156); h.write('ustar\0' + '00', 257);
    h.fill(32, 148, 156); let s = 0; for (const x of h) s += x; h.write(s.toString(8).padStart(6, '0') + '\0 ', 148); return h;
  };
  const dados = (b) => Buffer.concat([b, Buffer.alloc((512 - (b.length % 512)) % 512)]);
  const g = Buffer.from('52 comment=0000000000000000000000000000000000000000\n');
  blocos.push(bloco('pax_global_header', g.length, 'g'), dados(g), bloco(`${topo}/`, 0, '5'));
  for (const [p, c] of Object.entries(arquivos)) {
    const nome = `${topo}/${p}`, b = Buffer.from(c);
    if (nome.length > 99) { const r = ` path=${nome}\n`; let n = r.length; n += String(n + String(n).length).length; const x = Buffer.from(`${n}${r}`); blocos.push(bloco('PaxHeader', x.length, 'x'), dados(x)); }
    blocos.push(bloco(nome, b.length, '0'), dados(b));
  }
  return gzipSync(Buffer.concat([...blocos, Buffer.alloc(1024)]));
}
const sha = (s) => createHash('sha1').update(s).digest('hex');
export function criar(arquivos) {
  const S = { blobs: new Map(), trees: new Map(), commits: new Map(), refs: {}, ias: [], pedidos: [], n: 0, pacotes: 0, blobsLidos: 0, semPacote: false };
  const blob = (c) => { const k = sha('b' + c); S.blobs.set(k, c); return k; };
  const tree = (m) => { const k = sha(JSON.stringify([...m].sort())); S.trees.set(k, m); return k; };
  const commit = (t, p, msg) => { const k = sha(`c${t}${p}${S.n++}`); S.commits.set(k, { tree: t, parents: p, msg }); return k; };
  S.refs.main = commit(tree(new Map(Object.entries(arquivos).map(([p, c]) => [p, { sha: blob(c), mode: '100644', size: c.length }]))), [], 'inicio');
  S.ler = (p, b = 'main') => { const f = S.trees.get(S.commits.get(S.refs[b]).tree).get(p); return f ? S.blobs.get(f.sha) : null; };
  S.commitExterno = (p, c) => { const m = new Map(S.trees.get(S.commits.get(S.refs.main).tree)); m.set(p, { sha: blob(c), mode: '100644', size: c.length }); S.refs.main = commit(tree(m), [S.refs.main], 'lovable'); };
  S.responder = (url, metodo = 'GET', corpo, auth = '') => {
    const u = new URL(url), b = corpo ? JSON.parse(corpo) : null, ok = (json, status = 200) => ({ status, json });
    if (u.host === 'api.github.com') {
      if (!auth.includes('token-teste')) return ok({ message: 'Bad credentials' }, 401);
      if (u.pathname === '/user') return ok({ login: 'estudio-teste' });
      if (u.pathname === '/user/repos') return ok(auth.includes('vazia') ? [] : ['clinica-sorriso', 'loja-aurora', 'agenda-studio'].map((n, i) => ({ full_name: `estudio-teste/${n}`, name: n, default_branch: 'main', private: i < 2, pushed_at: `2026-12-1${5 - i}T12:00:00Z`, permissions: { push: true }, archived: false })));
      const p = u.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, ''); let m;
      if (p === '/branches') return ok([{ name: 'main' }, { name: 'teste' }]);
      if ((m = p.match(/^\/git\/ref\/heads\/(.+)/))) return S.refs[m[1]] ? ok({ object: { sha: S.refs[m[1]] } }) : ok({ message: 'Not Found' }, 404);
      if (metodo === 'GET' && (m = p.match(/^\/git\/commits\/(.+)/))) return ok({ sha: m[1], tree: { sha: S.commits.get(m[1]).tree } });
      if (metodo === 'GET' && (m = p.match(/^\/git\/trees\/(.+)/))) return ok({ truncated: false, tree: [...S.trees.get(m[1])].map(([path, f]) => ({ path, type: 'blob', ...f })) });
      if ((m = p.match(/^\/tarball\/(.+)/))) {
        if (S.semPacote) return ok({ message: 'Not Found' }, 404);
        S.pacotes++; const t = S.trees.get(S.commits.get(m[1]).tree);
        return { status: 200, bruto: tarGz(Object.fromEntries([...t].map(([path, f]) => [path, S.blobs.get(f.sha)])), `estudio-teste-repo-${m[1].slice(0, 7)}`) };
      }
      if (metodo === 'GET' && (m = p.match(/^\/git\/blobs\/(.+)/))) S.blobsLidos++;
      if (metodo === 'GET' && (m = p.match(/^\/git\/blobs\/(.+)/))) return ok({ content: Buffer.from(S.blobs.get(m[1])).toString('base64').replace(/(.{60})/g, '$1\n') });
      if (p === '/git/blobs') return ok({ sha: blob(b.content) }, 201);
      if (p === '/git/trees') { const t = new Map(S.trees.get(b.base_tree)); for (const x of b.tree) x.sha === null ? t.delete(x.path) : t.set(x.path, { sha: x.sha, mode: x.mode, size: S.blobs.get(x.sha).length }); return ok({ sha: tree(t) }, 201); }
      if (p === '/git/commits') return ok({ sha: commit(b.tree, b.parents, b.message) }, 201);
      if (metodo === 'PATCH') { S.antesDoRef?.(); S.antesDoRef = null; if (S.commits.get(b.sha).parents[0] !== S.refs.main) return ok({ message: 'Update is not a fast forward' }, 422); S.refs.main = b.sha; return ok({}); }
      return ok({ message: `sem rota ${p}` }, 404);
    }
    if (u.pathname.endsWith('/models')) {
      if (u.host.includes('google')) return auth.includes('ruim') ? ok([{ error: { message: 'API key not valid.' } }], 400) : ok({ data: ['models/gemini-2.5-flash', 'models/gemini-3.5-flash', 'models/gemini-3.5-flash-lite', 'models/gemini-3.5-flash-image', 'models/gemini-3.5-pro'].map((id) => ({ id })) });
      if (u.host.includes('openrouter')) return ok({ data: [{ id: 'z-ai/glm-5.3:free', context_length: 1048576, pricing: { prompt: '0', completion: '0' } }, { id: 'x/pago', context_length: 1e6, pricing: { prompt: '0.1', completion: '0.1' } }] });
      return ok({ data: [{ id: 'openai/gpt-oss-120b' }, { id: 'whisper-large-v3' }] });
    }
    if (u.pathname.endsWith('/auth/keys')) return b.code === 'codigo' && b.code_verifier ? ok({ key: 'sk-or-v1-teste' }) : ok({}, 403);
    if (u.pathname.endsWith('/key')) return ok({ data: {} });
    S.pedidos.push({ host: u.host, ...b });
    const r = S.ias.shift(); if (!r) return ok({ error: { message: 'sem resposta preparada' } }, 500);
    return r.status ? ok({ error: { message: r.msg || 'x' } }, r.status) : ok({ choices: [{ finish_reason: r.fim || 'stop', message: { content: r.texto ?? r } }] });
  };
  return S;
}
export const PROJETO = {
  'package.json': '{\n  "name": "clinica-sorriso",\n  "dependencies": { "react": "^18.3.1" }\n}\n',
  'index.html': '<div id="root"></div>\n',
  'vite.config.ts': 'import { defineConfig } from "vite";\nexport default defineConfig({});\n',
  '.env': 'SEGREDO=nao-pode-vazar\n',
  'package-lock.json': '{}\n',
  'src/App.tsx': 'import Index from "./pages/Index";\n\nexport default function App() {\n  return <Index />;\n}\n',
  'src/pages/Index.tsx': 'import Hero from "../components/Hero";\n\nexport default function Index() {\n  return (\n    <main>\n      <Hero />\n    </main>\n  );\n}\n',
  'src/components/Hero.tsx': 'export default function Hero() {\n  return (\n    <section className="py-20 text-center">\n      <h1 className="text-5xl font-bold">Seu sorriso em boas mãos</h1>\n      <p className="mt-4">Atendimento de segunda a sábado.</p>\n      <a href="#agenda" className="mt-8 bg-blue-600 text-white px-6 py-3 rounded">\n        Agendar\n      </a>\n    </section>\n  );\n}\n',
  'src/components/ui/button.tsx': 'export const Button = () => null;\n',
  'src/integrations/supabase/client.ts': 'export const supabase = {};\n',
};
export const VERDE = `<resumo>O botão "Agendar" da página inicial agora está verde. O restante não foi alterado.</resumo>
<editar caminho="src/components/Hero.tsx">
<buscar>
      <a href="#agenda" className="mt-8 bg-blue-600 text-white px-6 py-3 rounded">
</buscar>
<trocar>
      <a href="#agenda" className="mt-8 bg-green-600 text-white px-6 py-3 rounded">
</trocar>
</editar>`;
