// Provedores de IA. Todos falam o formato "chat completions".
// A lista de modelos vem sempre da API, porque os modelos gratuitos mudam com frequência.
export const PROVEDORES = {
  gemini: {
    nome: 'Gemini', dono: 'Google', base: 'https://generativelanguage.googleapis.com/v1beta/openai',
    chaveUrl: 'https://aistudio.google.com/apikey', limite: 240000,
    nota: 'A melhor opção para começar: lê projetos inteiros e entende imagens.',
  },
  openrouter: {
    nome: 'OpenRouter', dono: 'Vários modelos', base: 'https://openrouter.ai/api/v1',
    chaveUrl: 'https://openrouter.ai/settings/keys', limite: 200000,
    nota: 'Uma chave para vários modelos. A Ponte só usa os que têm preço zero.',
  },
  groq: {
    nome: 'Groq', dono: 'Modelos abertos', base: 'https://api.groq.com/openai/v1',
    chaveUrl: 'https://console.groq.com/keys', limite: 18000,
    nota: 'Muito rápido, mas o plano grátis lê poucos arquivos por vez. Bom como reserva.',
  },
  outro: {
    nome: 'Outra IA', dono: 'Ollama ou API compatível', limite: 60000,
    nota: 'Qualquer serviço compatível com a API da OpenAI, inclusive modelos no seu computador.',
  },
};
export const ORDEM = ['gemini', 'openrouter', 'groq', 'outro'];

export class ErroIA extends Error {
  constructor(msg, status) { super(msg); this.status = status; }
}

const versao = (id) => parseFloat(id.match(/(\d+(?:\.\d+)?)/)?.[1] || '0');

export function escolherModelos(prov, lista) {
  if (prov === 'gemini') {
    return lista.map((m) => ({ id: m.id.replace(/^models\//, ''), visao: true }))
      .filter((m) => /^gemini-[\d.]+-flash/.test(m.id) && !/image|tts|live|audio|embed|thinking|native|computer/.test(m.id))
      .sort((a, b) => (/lite/.test(a.id) - /lite/.test(b.id)) || (/preview|exp/.test(a.id) - /preview|exp/.test(b.id))
        || versao(b.id) - versao(a.id) || a.id.length - b.id.length);
  }
  if (prov === 'openrouter') {
    const pref = [/glm/, /coder|codestral|devstral/, /deepseek/, /qwen/, /nemotron.*(ultra|super)/, /gpt-oss-120/, /gemma/];
    const nota = (id) => { const i = pref.findIndex((r) => r.test(id)); return i < 0 ? 99 : i; };
    return lista.filter((m) => Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0
        && (m.context_length || 0) >= 64000 && !m.id.startsWith('~') && !/guard|safety|embed|toolcall|router|\/free$/.test(m.id)
        && (m.architecture?.output_modalities || ['text']).every((x) => x === 'text'))
      .map((m) => ({ id: m.id, visao: !!m.architecture?.input_modalities?.includes('image') }))
      .sort((a, b) => nota(a.id) - nota(b.id) || a.id.localeCompare(b.id));
  }
  if (prov === 'groq') {
    const pref = [/gpt-oss-120/, /kimi/, /qwen/, /llama.*70b/, /gpt-oss/, /llama/];
    const nota = (id) => { const i = pref.findIndex((r) => r.test(id)); return i < 0 ? 99 : i; };
    return lista.filter((m) => m.active !== false && !/whisper|guard|tts|orpheus|compound|safeguard|embed/.test(m.id))
      .map((m) => ({ id: m.id, visao: false })).sort((a, b) => nota(a.id) - nota(b.id));
  }
  return lista.filter((m) => !/embed|whisper|tts/.test(m.id)).map((m) => ({ id: m.id, visao: true }));
}

function cabecalhos(prov, chave) {
  const h = { 'Content-Type': 'application/json' };
  if (chave) h.Authorization = `Bearer ${chave}`;
  if (prov === 'openrouter') h['X-Title'] = 'Ponte';
  return h;
}

async function lerErro(r, prov) {
  let j = await r.json().catch(() => null);
  if (Array.isArray(j)) j = j[0];
  const msg = j?.error?.message || j?.message || '';
  const nome = PROVEDORES[prov].nome;
  const s = r.status;
  if (s === 401 || (s === 400 && /api key/i.test(msg))) return new ErroIA(`${nome} recusou a chave.`, 401);
  if (s === 402) return new ErroIA(`${nome} pediu créditos para este modelo.`, s);
  if (s === 403) return new ErroIA(prov === 'outro' ? 'Acesso negado. No Ollama, libere a extensão com OLLAMA_ORIGINS=chrome-extension://*' : `${nome} negou o acesso.`, s);
  if (s === 404 && /data policy|privacy/i.test(msg)) return new ErroIA('OpenRouter: libere os modelos gratuitos em Settings > Privacy.', s);
  if (s === 404) return new ErroIA('Este modelo não está mais disponível.', s);
  if (s === 413 || (s === 400 && /context|too (long|large)|token/i.test(msg))) return new ErroIA('O projeto não coube neste modelo.', 413);
  if (s === 429) return new ErroIA('Limite gratuito atingido por agora.', s);
  if (s >= 500) return new ErroIA(`${nome} está instável no momento.`, s);
  return new ErroIA(`${nome} respondeu ${s}${msg ? `: ${msg.slice(0, 160)}` : ''}`, s);
}

// Confere a chave e devolve os modelos que podem ser usados.
export async function conectar(prov, { chave, base }) {
  const url = base || PROVEDORES[prov].base;
  const pegar = async (c) => {
    let r;
    try { r = await fetch(url + c, { headers: cabecalhos(prov, chave), signal: AbortSignal.timeout(20000) }); }
    catch { throw new ErroIA(`Não consegui falar com ${PROVEDORES[prov].nome}. Confira o endereço e sua internet.`, 0); }
    if (!r.ok) throw await lerErro(r, prov);
    return r.json();
  };
  if (prov === 'openrouter') await pegar('/key'); // a lista de modelos é pública e não testa a chave
  const lista = (await pegar('/models')).data || [];
  const modelos = escolherModelos(prov, lista);
  if (!modelos.length) throw new ErroIA('A chave funcionou, mas não há modelo gratuito compatível nesta conta.', 0);
  return modelos;
}

// Pede pouco raciocínio antes de responder: a alteração sai bem mais rápido.
function pensarPouco(prov, modelo) {
  if (prov === 'gemini') return { reasoning_effort: 'low' };
  if (prov === 'openrouter') return { reasoning: { effort: 'low' } };
  if (prov === 'groq' && /gpt-oss/.test(modelo)) return { reasoning_effort: 'low' };
  return {};
}
const semPensarPouco = new Set(); // modelos que recusaram o ajuste

async function chamar(prov, con, modelo, mensagens, signal) {
  const k = `${prov}|${modelo}`;
  try { return await chamarUma(prov, con, modelo, mensagens, signal, !semPensarPouco.has(k)); }
  catch (e) {
    if (!(e instanceof ErroIA) || e.status !== 400 || semPensarPouco.has(k) || !pensarPouco(prov, modelo).reasoning_effort && !pensarPouco(prov, modelo).reasoning) throw e;
    semPensarPouco.add(k);
    return chamarUma(prov, con, modelo, mensagens, signal, false);
  }
}

async function chamarUma(prov, con, modelo, mensagens, signal, curto) {
  const limite = AbortSignal.timeout(240000);
  let r, j;
  try {
    r = await fetch((con.base || PROVEDORES[prov].base) + '/chat/completions', {
      method: 'POST', headers: cabecalhos(prov, con.chave), signal: signal ? AbortSignal.any([signal, limite]) : limite,
      body: JSON.stringify({ model: modelo, messages: mensagens, temperature: 0.2, ...(curto ? pensarPouco(prov, modelo) : {}) }),
    });
    if (!r.ok) throw await lerErro(r, prov);
    j = await r.json();
  } catch (e) {
    if (e instanceof ErroIA) throw e;
    if (signal?.aborted) throw new DOMException('Parado', 'AbortError');
    if (limite.aborted) throw new ErroIA('Demorou demais para responder.', 0);
    throw new ErroIA('A conexão falhou.', 0);
  }
  if (j.error) throw new ErroIA(j.error.message?.slice(0, 160) || 'O modelo falhou.', j.error.code || 500);
  const c = j.choices?.[0];
  if (c?.finish_reason === 'length') throw new ErroIA('A resposta veio cortada.', 0);
  const texto = (typeof c?.message?.content === 'string' ? c.message.content : '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!texto) throw new ErroIA('O modelo devolveu uma resposta vazia.', 0);
  return texto;
}

const descanso = new Map(); // modelos que bateram no limite ficam no fim da fila por um minuto

export function candidatos(conexoes, escolha, comImagem) {
  if (escolha && escolha !== 'auto') {
    const i = escolha.indexOf('|');
    const prov = escolha.slice(0, i), id = escolha.slice(i + 1);
    const m = conexoes[prov]?.modelos?.find((x) => x.id === id);
    return m ? [{ prov, ...m }] : [];
  }
  const lista = ORDEM.filter((p) => conexoes[p]?.modelos?.length)
    .flatMap((prov) => conexoes[prov].modelos.filter((m) => !comImagem || m.visao).slice(0, 3).map((m) => ({ prov, ...m })));
  const frio = (c) => (descanso.get(`${c.prov}|${c.id}`) || 0) > Date.now();
  return [...lista.filter((c) => !frio(c)), ...lista.filter(frio)];
}

/**
 * Tenta os modelos em ordem até um responder.
 * `montar(limite)` devolve as mensagens no tamanho que cada provedor aguenta.
 */
export async function perguntar({ conexoes, escolha, comImagem, montar, signal, aoTentar }) {
  const fila = candidatos(conexoes, escolha, comImagem);
  if (!fila.length) {
    throw new ErroIA(comImagem ? 'Nenhuma IA conectada entende imagens. Conecte o Gemini ou tire a imagem.' : 'Conecte uma IA gratuita em Conexões.', 0);
  }
  const falhas = [];
  const recusados = new Set();
  for (const c of fila) {
    if (recusados.has(c.prov)) continue;
    const mensagens = montar(PROVEDORES[c.prov].limite);
    if (!mensagens) { falhas.push(`${c.id}: os arquivos necessários não cabem neste modelo.`); continue; }
    aoTentar?.(c, falhas.length);
    try {
      return { texto: await chamar(c.prov, conexoes[c.prov], c.id, mensagens, signal), prov: c.prov, modelo: c.id };
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      if (e.status === 429) descanso.set(`${c.prov}|${c.id}`, Date.now() + 60000);
      if (e.status === 401) recusados.add(c.prov);
      falhas.push(`${c.id}: ${e.message}`);
    }
  }
  const erro = new ErroIA(falhas.length > 1 ? 'Nenhuma das IAs conectadas conseguiu responder.' : falhas[0], 0);
  erro.detalhes = falhas.length > 1 ? falhas : [];
  throw erro;
}
