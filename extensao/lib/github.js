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
