// Cliente mínimo da API do GitHub.
const API = 'https://api.github.com';

export class ErroGitHub extends Error {
  constructor(msg, status) { super(msg); this.status = status; }
}

function explicar(status, msg, headers) {
  if (status === 401) return 'O GitHub recusou o token. Ele pode ter vencido: gere outro em Conexões.';
  if (headers?.get('x-ratelimit-remaining') === '0') return 'Você atingiu o limite de uso da API do GitHub. Tente de novo em até uma hora.';
  if (status === 403) return 'O token não tem permissão para isso. Ele precisa de "Contents: Read and write" neste repositório.';
  if (status === 404) return 'Repositório, branch ou arquivo não encontrado. Confira se o token tem acesso a este repositório.';
  if (status === 409) return 'Este repositório ainda está vazio.';
  return `GitHub respondeu ${status}: ${msg || 'erro desconhecido'}`;
}

// Lê um .tar já descompactado. Devolve caminho -> bytes, sem a pasta de cima que o GitHub acrescenta.
export function lerTar(b) {
  const arqs = new Map(), dec = new TextDecoder();
  const str = (a, n) => { const s = b.subarray(a, a + n), z = s.indexOf(0); return dec.decode(z < 0 ? s : s.subarray(0, z)); };
  let i = 0, longo = null;
  while (i + 512 <= b.length && b[i] !== 0) {
    const tam = parseInt(str(i + 124, 12).trim() || '0', 8) || 0, tipo = String.fromCharCode(b[i + 156] || 48), ini = i + 512;
    const pre = str(i + 257, 5) === 'ustar' ? str(i + 345, 155) : '';
    const nome = pre ? `${pre}/${str(i, 100)}` : str(i, 100);
    if (tipo === 'x') longo = dec.decode(b.subarray(ini, ini + tam)).match(/(?:^|\n)\d+ path=([^\n]*)\n/)?.[1] ?? null;
    else if (tipo === 'L') longo = str(ini, tam);
    else if (tipo === 'g') { /* cabeçalho global do pacote */ }
    else { if (tipo === '0') arqs.set((longo || nome).replace(/^[^/]+\//, ''), b.subarray(ini, ini + tam)); longo = null; }
    i = ini + Math.ceil(tam / 512) * 512;
  }
  return arqs;
}

const ref = (b) => b.split('/').map(encodeURIComponent).join('/');

export class GitHub {
  constructor(token) { this.token = token; this.cache = new Map(); }

  async req(caminho, { method = 'GET', body, signal } = {}) {
    let r;
    try {
      r = await fetch(API + caminho, {
        method, signal, cache: 'no-store',
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new ErroGitHub('Não consegui falar com o GitHub. Confira sua internet.', 0);
    }
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw new ErroGitHub(explicar(r.status, dados.message, r.headers), r.status);
    return dados;
  }

  usuario() { return this.req('/user'); }

  async repositorios() {
    const todos = [];
    for (let p = 1; p <= 5; p++) {
      const pag = await this.req(`/user/repos?per_page=100&sort=pushed&page=${p}`);
      todos.push(...pag);
      if (pag.length < 100) break;
    }
    return todos.filter((r) => r.permissions?.push && !r.archived)
      .map((r) => ({ full: r.full_name, nome: r.name, padrao: r.default_branch, privado: r.private, em: r.pushed_at }));
  }

  async branches(repo) {
    return (await this.req(`/repos/${repo}/branches?per_page=100`)).map((b) => b.name);
  }

  // Estado atual da branch: commit, árvore e lista de arquivos.
  async estado(repo, branch, signal) {
    const { object } = await this.req(`/repos/${repo}/git/ref/heads/${ref(branch)}`, { signal });
    const commit = await this.req(`/repos/${repo}/git/commits/${object.sha}`, { signal });
    const arvore = await this.req(`/repos/${repo}/git/trees/${commit.tree.sha}?recursive=1`, { signal });
    if (arvore.truncated) throw new ErroGitHub('Este repositório é grande demais para ser lido de uma vez.', 0);
    const arquivos = new Map(arvore.tree.filter((t) => t.type === 'blob')
      .map((t) => [t.path, { path: t.path, sha: t.sha, size: t.size || 0, mode: t.mode }]));
    return { commit: object.sha, tree: commit.tree.sha, arquivos };
  }

  // Baixa o projeto inteiro numa só requisição e guarda os arquivos no cache.
  // Bem mais rápido que pedir arquivo por arquivo. Se falhar, o chamador usa blob().
  async carregar(repo, estado, caminhos, signal) {
    const faltam = caminhos.filter((p) => estado.arquivos.has(p) && !this.cache.has(`${repo}:${estado.arquivos.get(p).sha}`));
    if (faltam.length < 4) return;
    const k = `pacote:${repo}:${estado.commit}`;
    if (!this.cache.has(k)) {
      const p = (async () => {
        // Se o pacote demorar, desiste e lê arquivo por arquivo, para nunca ficar mais lento que antes.
        const prazo = AbortSignal.timeout(20000), sinal = signal ? AbortSignal.any([signal, prazo]) : prazo;
        const r = await fetch(`${API}/repos/${repo}/tarball/${estado.commit}`, { signal: sinal, headers: { Authorization: `Bearer ${this.token}` } });
        if (!r.ok) throw new ErroGitHub(explicar(r.status, '', r.headers), r.status);
        if (+(r.headers.get('content-length') || 0) > 60e6) throw new ErroGitHub('Pacote grande demais.', 0);
        return lerTar(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
      })();
      this.cache.set(k, p); p.catch(() => this.cache.delete(k));
    }
    const arqs = await this.cache.get(k), dec = new TextDecoder('utf-8', { ignoreBOM: true });
    for (const p of faltam) { const b = arqs.get(p); if (b) this.cache.set(`${repo}:${estado.arquivos.get(p).sha}`, dec.decode(b)); }
  }

  async blob(repo, sha, signal) {
    const chave = `${repo}:${sha}`;
    if (this.cache.has(chave)) return this.cache.get(chave);
    const b = await this.req(`/repos/${repo}/git/blobs/${sha}`, { signal });
    const bytes = Uint8Array.from(atob(b.content.replace(/\s/g, '')), (c) => c.charCodeAt(0));
    const texto = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
    this.cache.set(chave, texto);
    return texto;
  }

  /**
   * Grava um único commit. `mudancas`: [{ path, baseSha|null, conteudo?|sha?|apagar }]
   * baseSha é a versão que foi lida. Se o arquivo mudou desde então, nada é gravado.
   */
  async gravar(repo, branch, mudancas, mensagem) {
    for (let tentativa = 0; ; tentativa++) {
      const atual = await this.estado(repo, branch);
      const mudou = mudancas.filter((m) => (atual.arquivos.get(m.path)?.sha ?? null) !== m.baseSha);
      if (mudou.length) {
        throw new ErroGitHub(`O projeto mudou enquanto isso (${mudou.map((m) => m.path).join(', ')}). Nada foi gravado.`, 409);
      }
      const registro = [];
      for (const m of mudancas) {
        let sha = null;
        if (!m.apagar) {
          sha = m.sha ?? (await this.req(`/repos/${repo}/git/blobs`, { method: 'POST', body: { content: m.conteudo, encoding: 'utf-8' } })).sha;
        }
        registro.push({ path: m.path, antes: m.baseSha, depois: sha, mode: atual.arquivos.get(m.path)?.mode || m.mode || '100644' });
      }
      const tree = await this.req(`/repos/${repo}/git/trees`, {
        method: 'POST',
        body: { base_tree: atual.tree, tree: registro.map((r) => ({ path: r.path, mode: r.mode, type: 'blob', sha: r.depois })) },
      });
      const commit = await this.req(`/repos/${repo}/git/commits`, {
        method: 'POST', body: { message: mensagem, tree: tree.sha, parents: [atual.commit] },
      });
      try {
        await this.req(`/repos/${repo}/git/refs/heads/${ref(branch)}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
      } catch (e) {
        // Outro commit entrou no meio: relê tudo e confere de novo.
        if (e.status === 422 && tentativa < 2) continue;
        if (e.status === 422) throw new ErroGitHub('A branch recusou o commit. Ela pode estar protegida ou recebendo outras mudanças.', 422);
        throw e;
      }
      return { sha: commit.sha, arquivos: registro };
    }
  }

  // Volta os arquivos para a versão anterior, com um novo commit.
  desfazer(repo, branch, entrada) {
    const mudancas = entrada.arquivos.map((a) => ({
      path: a.path, baseSha: a.depois, mode: a.mode,
      ...(a.antes ? { sha: a.antes } : { apagar: true }),
    }));
    return this.gravar(repo, branch, mudancas, `Desfaz: ${entrada.titulo}`);
  }
}
