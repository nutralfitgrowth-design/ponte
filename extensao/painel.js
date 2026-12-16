import { GitHub } from './lib/github.js';
import { PROVEDORES, ORDEM, conectar } from './lib/ia.js';
import { propor, melhorar, legivel, pareceLovable, NAO_LOVABLE } from './lib/agente.js';
import { diff } from './lib/diff.js';
import { GUIAS, chaveTrocada, entrarOpenRouter, guiaLovableGerenciado } from './lib/guias.js';

/* ---------- utilidades ---------- */
const $ = (s) => document.querySelector(s);
function h(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat(9).filter((f) => f != null && f !== false));
  return e;
}
const ICONES = {
  comando: 'M4 5h16v11H11l-4 4v-4H4zM8 9l2 1.7L8 12.4M12.5 12.5H16', projetos: 'M3 7V5h6l2 2h10v12H3z', conexoes: 'M9 12h6M10 7H8a5 5 0 0 0 0 10h2M14 7h2a5 5 0 0 1 0 10h-2',
  historico: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4.5l3 1.7', sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v1.5M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100',
  lua: 'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z', anexo: 'M19 11l-7.500 7.500a4.500 4.500 0 0 1-6.400-6.400l8-8a3 3 0 0 1 4.300 4.300l-7.800 7.700a1.500 1.500 0 0 1-2.100-2.100L14.500 7',
  mic: 'M12 4a2.500 2.500 0 0 0-2.500 2.500v5a2.500 2.500 0 0 0 5 0v-5A2.500 2.500 0 0 0 12 4M6.500 11.500a5.500 5.500 0 0 0 11 0M12 17v3', skills: 'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4',
  brilho: 'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM18.500 15.500v4M16.500 17.500h4', fechar: 'M6 6l12 12M18 6L6 18', fora: 'M9 6h9v9M18 6L7 17', copiar: 'M9 9h10v11H9zM5 15V4h10', abaixo: 'M6 9l6 6 6-6', parar: 'M7 7h10v10H7z', seta: 'M9 6l6 6-6 6', mais: 'M12 5v14M5 12h14', cadeado: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
};
function ic(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', ICONES[n]); s.append(p); return s;
}
const ponto = (c = '') => h('i', { class: `ponto ${c}` });
const externo = (url, t) => h('a', { href: url, target: '_blank', rel: 'noopener' }, t);
const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
const curto = (id) => id.split('/').pop();
let tRecado;
function recado(t, ms = 3500) { const r = $('#recado'); r.textContent = t; r.classList.add('visivel'); clearTimeout(tRecado); tRecado = setTimeout(() => r.classList.remove('visivel'), ms); }

/* ---------- dados (ficam só neste navegador) ---------- */
const D = {
  tema: matchMedia('(prefers-color-scheme: light)').matches ? 'white' : 'black',
  github: null, ias: {}, projeto: null, vinculos: {}, historico: [], revisar: true, modelo: 'auto', skills: [], rascunho: '', lovableOk: false,
};
const guardar = (...ks) => chrome.storage.local.set(Object.fromEntries(ks.map((k) => [k, D[k]])));
let gh = null, repos = null;

const SKILLS = [
  { nome: 'Celular primeiro', instrucao: 'Confira e ajuste o resultado para telas de 360 px de largura, sem rolagem lateral e com botões fáceis de tocar.' },
  { nome: 'Acessibilidade', instrucao: 'Garanta contraste de texto, foco visível, rótulos em campos e botões, e textos alternativos em imagens nas partes alteradas.' },
  { nome: 'SEO', instrucao: 'Cuide de title, meta description, um único h1, hierarquia de títulos e textos alternativos nas páginas alteradas.' },
  { nome: 'Nova página', instrucao: 'Se criar uma página, registre a rota, adicione o link no menu e reutilize cabeçalho, rodapé e estilos existentes.' },
  { nome: 'Só textos', instrucao: 'Altere apenas textos visíveis. Não mude layout, classes, lógica nem nomes de variáveis.' },
  { nome: 'Animação leve', instrucao: 'Use transições curtas e discretas, só com recursos que o projeto já tem, e respeite prefers-reduced-motion.' },
];
const todasSkills = () => [...SKILLS, ...D.skills];

/* ---------- estado da tela ---------- */
let vista = 'assistente', abaLovable = null;
let sel = { skills: new Set(), fixados: [], anexos: [] };
let exe = { fase: 'nada', passos: [] };
let parar = null, reconhecimento = null, originalMelhorado = null, melhorando = false;
const ocupado = () => ['rodando', 'salvando'].includes(exe.fase);
const iasOk = () => ORDEM.filter((p) => D.ias[p]?.modelos?.length);

/* ---------- navegação ---------- */
const VISTAS = [['assistente', 'Comando', 'comando'], ['projetos', 'Projetos', 'projetos'], ['conexoes', 'Conexões', 'conexoes'], ['historico', 'Histórico', 'historico']];
function ir(v) {
  vista = v;
  for (const [id] of VISTAS) $(`#v-${id}`).hidden = id !== v;
  $('#doca').replaceChildren(...VISTAS.map(([id, nome, icone]) => h('button', { type: 'button', 'aria-current': id === v ? 'page' : null, onclick: () => ir(id) }, ic(icone), nome)));
  ({ assistente: desenharAssistente, projetos: desenharProjetos, conexoes: desenharConexoes, historico: desenharHistorico })[v]();
  $('#palco').scrollTop = 0;
}
function aplicarTema() {
  document.documentElement.dataset.tema = D.tema;
  const b = $('#tema'); b.replaceChildren(ic(D.tema === 'black' ? 'sol' : 'lua'));
  b.setAttribute('aria-label', D.tema === 'black' ? 'Mudar para a versão white' : 'Mudar para a versão black'); b.title = b.getAttribute('aria-label');
}
function folha(titulo, ...corpo) {
  const d = $('#folha');
  d.replaceChildren(h('div', { class: 'folha-topo' }, h('h2', {}, titulo), h('button', { class: 'quadro', type: 'button', 'aria-label': 'Fechar', onclick: () => d.close() }, ic('fechar'))), h('div', { class: 'folha-corpo' }, corpo));
  if (!d.open) d.showModal(); d.scrollTop = 0;
}

/* ---------- comando ---------- */
function desenharAssistente() {
  const p = D.projeto, n = iasOk().length;
  const porta = (nome, cor, destino) => h('li', {}, h('button', { type: 'button', onclick: () => ir(destino) }, nome, ponto(cor)));
  $('#portas').replaceChildren(
    porta(D.github ? 'GitHub' : 'GitHub desconectado', D.github ? 'verde' : 'vermelho', 'conexoes'),
    porta(n ? (n === 1 ? PROVEDORES[iasOk()[0]].nome : `${n} IAs em rodízio`) : 'Nenhuma IA', n ? 'verde' : 'vermelho', 'conexoes'),
    porta(!p ? 'Lovable' : p.branch === p.padrao ? `Lovable lê a ${p.branch}` : 'Confira a branch no Lovable', !p ? 'vazio' : p.branch === p.padrao ? 'verde' : 'amarelo', 'projetos'));
  $('#abrir-projetos').replaceChildren(h('span', {}, h('b', {}, p ? p.full.split('/')[1] : 'Escolher projeto'), h('small', {}, p ? `branch ${p.branch}` : 'Repositório do GitHub')), ic('seta'));
  const m = $('#modelo');
  m.replaceChildren(h('option', { value: 'auto' }, 'Automático'), ...iasOk().map((prov) => h('optgroup', { label: PROVEDORES[prov].nome },
    D.ias[prov].modelos.slice(0, 20).map((x) => h('option', { value: `${prov}|${x.id}` }, curto(x.id))))));
  m.value = D.modelo; if (!m.value) { m.value = 'auto'; D.modelo = 'auto'; }
  $('#abrir-mapa').hidden = !p || !gh;
  desenharFichas(); desenharFerramentas(); desenharResultado(); desenharAviso();
}

function desenharFichas() {
  const ficha = (t, tirar) => h('span', { class: 'ficha' }, h('span', {}, t), h('button', { type: 'button', 'aria-label': `Tirar ${t}`, onclick: () => { tirar(); desenharFichas(); fios(); } }, ic('fechar')));
  $('#fichas').replaceChildren(
    ...[...sel.skills].map((s) => ficha(s, () => sel.skills.delete(s))),
    ...sel.fixados.map((f) => ficha(curto(f), () => { sel.fixados = sel.fixados.filter((x) => x !== f); })),
    ...sel.anexos.map((a) => ficha(a.nome, () => { sel.anexos = sel.anexos.filter((x) => x !== a); })));
}

function desenharFerramentas() {
  const vazio = !$('#pedido').value.trim();
  const anexo = h('button', { type: 'button', 'aria-label': 'Anexar imagem ou texto de referência', title: 'Anexar imagem ou texto de referência', onclick: () => $('#arquivo').click() }, ic('anexo'));
  const mic = h('button', { type: 'button', class: reconhecimento ? 'ouvindo' : '', 'aria-label': reconhecimento ? 'Parar de ditar' : 'Ditar', title: reconhecimento ? 'Parar de ditar' : 'Ditar', onclick: ditar }, ic('mic'));
  const skills = h('button', { type: 'button', onclick: folhaSkills }, ic('skills'), 'Skills');
  const mel = originalMelhorado != null
    ? h('button', { type: 'button', onclick: () => { $('#pedido').value = originalMelhorado; originalMelhorado = null; mudouPedido(); } }, 'Voltar ao original')
    : h('button', { type: 'button', disabled: vazio || melhorando || ocupado(), onclick: melhorarPedido }, ic('brilho'), melhorando ? 'Melhorando' : 'Melhorar pedido');
  $('#ferramentas').replaceChildren(anexo, mic, skills, mel);
  const ex = $('#executar');
  ex.className = exe.fase === 'rodando' ? 'gerar parar' : 'gerar';
  ex.disabled = exe.fase === 'salvando' || (exe.fase !== 'rodando' && vazio);
  ex.replaceChildren(ic(exe.fase === 'rodando' ? 'parar' : 'brilho'), exe.fase === 'rodando' ? 'Parar' : 'Executar');
}
let tRascunho;
function mudouPedido() { D.rascunho = $('#pedido').value; clearTimeout(tRascunho); tRascunho = setTimeout(() => guardar('rascunho'), 400); desenharFerramentas(); }

async function melhorarPedido() {
  if (!iasOk().length) return ir('conexoes');
  const antes = $('#pedido').value; melhorando = true; desenharFerramentas();
  try {
    const novo = await melhorar({ pedido: antes, conexoes: D.ias, escolha: D.modelo });
    if ($('#pedido').value === antes) { $('#pedido').value = novo; originalMelhorado = antes; }
  } catch (e) { recado(e.message); }
  melhorando = false; mudouPedido();
}

function ditar() {
  if (reconhecimento) return reconhecimento.stop();
  const R = globalThis.webkitSpeechRecognition;
  if (!R) return recado('Este navegador não tem ditado por voz.');
  const r = new R(); r.lang = 'pt-BR'; r.continuous = true;
  r.onresult = (ev) => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) {
      const c = $('#pedido'); c.value = `${c.value.trimEnd()} ${ev.results[i][0].transcript.trim()}`.trim(); mudouPedido();
    }
  };
  r.onerror = (ev) => {
    if (ev.error === 'not-allowed') chrome.tabs.create({ url: chrome.runtime.getURL('microfone.html') });
    else if (ev.error !== 'no-speech' && ev.error !== 'aborted') recado('O ditado falhou. Tente de novo.');
  };
  r.onend = () => { reconhecimento = null; desenharFerramentas(); };
  reconhecimento = r; r.start(); desenharFerramentas();
}

async function anexar(arquivos) {
  for (const f of arquivos) {
    try {
      if (f.type.startsWith('image/')) {
        const bmp = await createImageBitmap(f), k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
        const c = h('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
        sel.anexos.push({ tipo: 'imagem', nome: f.name || 'imagem colada', dados: c.toDataURL('image/jpeg', 0.85) });
      } else if (f.size > 60000) recado(`${f.name} é grande demais. O limite é 60 KB.`);
      else sel.anexos.push({ tipo: 'texto', nome: f.name, dados: await f.text() });
    } catch { recado(`Não consegui ler ${f.name}.`); }
  }
  desenharFichas(); fios();
}

function folhaSkills() {
  const lista = h('div', { class: 'lista' }, todasSkills().map((s) => h('div', { class: 'item' },
    h('label', { class: 'interruptor', style: 'flex:1;min-width:0' }, h('span', {}, h('b', { style: 'white-space:normal' }, s.nome), h('small', {}, s.instrucao)),
      h('input', { type: 'checkbox', checked: sel.skills.has(s.nome), onchange: (e) => { e.target.checked ? sel.skills.add(s.nome) : sel.skills.delete(s.nome); desenharFichas(); fios(); } })),
    D.skills.includes(s) && h('button', { type: 'button', class: 'quadro', 'aria-label': `Excluir ${s.nome}`, onclick: () => { D.skills = D.skills.filter((x) => x !== s); sel.skills.delete(s.nome); guardar('skills'); desenharFichas(); folhaSkills(); } }, ic('fechar')))));
  const nome = h('input', { class: 'campo', required: true, maxlength: '40', placeholder: 'Ex.: Tom da marca' });
  const instr = h('textarea', { class: 'campo', required: true, rows: '3', placeholder: 'Ex.: Escreva de forma próxima, sem exclamações.' });
  folha('Skills', h('p', { class: 'fraco' }, 'Orientações que vão junto com o seu pedido.'), lista,
    h('form', { class: 'miolo', onsubmit: (e) => {
      e.preventDefault(); const n = nome.value.trim(), i = instr.value.trim();
      if (!n || !i) return;
      if (todasSkills().some((s) => s.nome === n)) return recado('Já existe uma skill com esse nome.');
      D.skills.push({ nome: n, instrucao: i }); sel.skills.add(n); guardar('skills'); desenharFichas(); folhaSkills();
    } }, h('label', { class: 'campo-rot' }, 'Nome', nome), h('label', { class: 'campo-rot' }, 'Orientação', instr), h('button', { class: 'bot' }, 'Criar skill')));
}

async function folhaMapa() {
  folha('Mapa do projeto', h('p', { class: 'fraco' }, 'Lendo os arquivos…'));
  try {
    const est = await gh.estado(D.projeto.full, D.projeto.branch);
    const arqs = [...est.arquivos.values()].filter(legivel).map((f) => f.path).sort();
    const corpo = h('div', { class: 'lista densa' });
    const busca = h('input', { class: 'campo', type: 'search', placeholder: 'Buscar arquivo', 'aria-label': 'Buscar arquivo', oninput: () => listar() });
    const listar = () => {
      const q = busca.value.toLowerCase(); let pasta = null; const out = [];
      for (const p of arqs.filter((x) => x.toLowerCase().includes(q)).slice(0, 400)) {
        const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : 'raiz';
        if (dir !== pasta) { pasta = dir; out.push(h('div', { class: 'pasta' }, dir)); }
        out.push(h('button', { type: 'button', class: 'item', 'aria-current': sel.fixados.includes(p) ? 'true' : null, onclick: () => {
          sel.fixados = sel.fixados.includes(p) ? sel.fixados.filter((x) => x !== p) : [...sel.fixados, p]; desenharFichas(); fios(); listar();
        } }, h('code', {}, curto(p)), sel.fixados.includes(p) && ponto('verde')));
      }
      corpo.replaceChildren(...(out.length ? out : [h('p', { class: 'fraco' }, 'Nenhum arquivo com esse nome.')]));
    };
    folha('Mapa do projeto', h('p', { class: 'fraco' }, 'Toque nos arquivos que a IA deve ler com prioridade. É opcional.'), busca, corpo); listar();
  } catch (e) { folha('Mapa do projeto', h('p', { class: 'erro' }, e.message)); }
}

/* ---------- execução ---------- */
function passo(t) { if (exe.passos.at(-1) !== t) exe.passos.push(t); desenharResultado(); }

async function executar() {
  if (exe.fase === 'rodando') return parar?.abort();
  const pedido = $('#pedido').value.trim(); if (!pedido || ocupado()) return;
  if (!D.github || !iasOk().length) { recado(!D.github ? 'Conecte o GitHub primeiro.' : 'Conecte uma IA primeiro.'); return ir('conexoes'); }
  if (!D.projeto) { recado('Escolha o projeto primeiro.'); return ir('projetos'); }
  reconhecimento?.stop();
  const { full: repo, branch } = D.projeto, t0 = performance.now();
  parar = new AbortController(); exe = { fase: 'rodando', passos: [] }; desenharFerramentas(); desenharResultado();
  try {
    const r = await propor({
      gh, repo, branch, pedido, skills: todasSkills().filter((s) => sel.skills.has(s.nome)), fixados: sel.fixados, anexos: sel.anexos,
      conexoes: D.ias, escolha: D.modelo, signal: parar.signal, aoPasso: passo,
    });
    r.tempo = (performance.now() - t0) / 1000;
    if (r.tipo === 'resposta') exe = { fase: 'resposta', passos: [], r };
    else {
      r.mudancas.forEach((m) => Object.assign(m, contar(m.antes, m.depois)));
      exe = { fase: 'revisar', passos: exe.passos, r };
      if (!D.revisar) return salvar();
    }
  } catch (e) {
    exe = e.name === 'AbortError' ? { fase: 'nada', passos: [] } : { fase: 'erro', passos: [], erro: e };
    if (e.name === 'AbortError') recado('Parado. Nada foi gravado.');
  }
  desenharFerramentas(); desenharResultado();
}
const contar = (a, b) => { const d = diff(a, b); return { mais: d.mais, menos: d.menos }; };

async function salvar() {
  const r = exe.r; exe = { ...exe, fase: 'salvando' }; desenharFerramentas(); passo('Gravando no GitHub');
  try {
    const titulo = r.resumo.split('\n')[0].slice(0, 72);
    const c = await gh.gravar(r.repo, r.branch, r.mudancas.map((m) => ({ path: m.path, baseSha: m.baseSha, ...(m.depois == null ? { apagar: true } : { conteudo: m.depois }) })), `${titulo}\n\nPedido: ${r.pedido.slice(0, 600)}\nFeito pela Ponte com ${r.modelo}.`);
    const ent = { id: c.sha, sha: c.sha, repo: r.repo, branch: r.branch, titulo, resumo: r.resumo, pedido: r.pedido, modelo: r.modelo, em: Date.now(), tempo: r.tempo,
      arquivos: c.arquivos.map((a) => { const m = r.mudancas.find((x) => x.path === a.path); return { ...a, mais: m.mais, menos: m.menos }; }) };
    D.historico = [ent, ...D.historico].slice(0, 100); await guardar('historico');
    if ($('#pedido').value.trim() === r.pedido) { $('#pedido').value = ''; originalMelhorado = null; sel = { skills: sel.skills, fixados: [], anexos: [] }; D.rascunho = ''; guardar('rascunho'); }
    exe = { fase: 'feito', passos: [], ent };
  } catch (e) { exe = { fase: 'erro', passos: [], erro: e }; }
  desenharFichas(); desenharFerramentas(); desenharResultado();
}

async function desfazer(ent, depois) {
  if (ocupado()) return;
  try {
    const c = await gh.desfazer(ent.repo, ent.branch, ent);
    ent.desfeito = c.sha; await guardar('historico'); recado('Desfeito. O GitHub já tem a versão anterior.');
  } catch (e) { recado(e.status === 409 ? 'Esses arquivos mudaram depois. Para não apagar trabalho mais novo, nada foi desfeito.' : e.message); }
  depois();
}

const botaoDesfazer = (ent, depois) => h('button', { type: 'button', class: 'bot perigo', disabled: !gh, onclick: (e) => { e.currentTarget.disabled = true; e.currentTarget.textContent = 'Desfazendo'; desfazer(ent, depois); } }, 'Desfazer');
const listaArquivos = (l) => h('ul', { class: 'arquivos' }, l.map((m) => h('li', {}, h('code', {}, m.path), h('small', { class: 'soma' }, `+${m.mais}`), h('small', { class: 'resta' }, `−${m.menos}`))));

function desenharResultado() {
  const alvo = $('#resultado'), no = (titulo, cor, brilho, ...c) => alvo.replaceChildren(h('article', { class: `no${brilho ? ' brilho' : ''}`, id: 'no-resultado' }, h('h2', { class: 'rotulo' }, ponto(cor), titulo), h('div', { class: 'miolo' }, c)));
  const { fase, r, ent, erro } = exe;
  if (fase === 'nada') {
    const falta = [[!lovablePronto() && (!D.github || gerenciado), 'Ligar o Lovable ao GitHub', 'conexoes', 'lovable'], [!D.github, 'Conectar o GitHub', 'conexoes', 'github'], [!iasOk().length, 'Conectar uma IA gratuita', 'conexoes', 'gemini'], [!D.projeto, 'Escolher o projeto', 'projetos']].filter((x) => x[0]);
    if (falta.length) no('Falta para começar', 'amarelo', false, h('div', { class: 'lista' }, falta.map(([, t, v, qual]) => h('button', { type: 'button', class: 'campo seletor', onclick: () => { if (qual) aberta = qual; ir(v); if (qual) $(`#con-${qual}`)?.scrollIntoView({ block: 'start' }); } }, h('span', {}, t), ic('seta')))));
    else alvo.replaceChildren();
  } else if (fase === 'rodando' || fase === 'salvando') {
    no('Trabalhando', 'rosa', true, h('ul', { class: 'passos' }, exe.passos.map((p, i) => h('li', { class: i === exe.passos.length - 1 ? 'agora' : '' }, ponto(i === exe.passos.length - 1 ? 'rosa' : 'verde'), p))));
  } else if (fase === 'revisar') {
    no('Pronto para revisar', 'azul', true, h('p', { class: 'texto-ia' }, r.resumo), listaArquivos(r.mudancas),
      r.mudancas.some((m) => /^supabase\/migrations\//.test(m.path)) && h('p', { class: 'fraco' }, 'Há mudança no banco de dados. O GitHub só guarda o arquivo: depois, peça ao Lovable para aplicar a migração.'),
      h('div', { class: 'medidas' }, h('span', {}, `${r.tempo.toFixed(1).replace('.', ',')} s`), h('span', {}, `${plural(r.lidos, 'arquivo')} lido${r.lidos === 1 ? '' : 's'}`), h('span', {}, curto(r.modelo))),
      h('div', { class: 'linha-botoes' }, h('button', { type: 'button', class: 'gerar', onclick: salvar }, 'Salvar no GitHub'), h('button', { type: 'button', class: 'bot', onclick: () => folhaDiff(r.mudancas) }, 'Ver alterações')),
      h('button', { type: 'button', class: 'link', style: 'margin:0 auto', onclick: () => { exe = { fase: 'nada', passos: [] }; desenharResultado(); } }, 'Descartar'));
  } else if (fase === 'feito') {
    no(ent.desfeito ? 'Alteração desfeita' : 'Salvo no GitHub', ent.desfeito ? 'vazio' : 'verde', false, h('p', { class: 'texto-ia' }, ent.resumo), h('small', {}, externo(`https://github.com/${ent.repo}/commit/${ent.sha}`, `Commit ${ent.sha.slice(0, 7)}`), ` na branch ${ent.branch}`), listaArquivos(ent.arquivos),
      !ent.desfeito && h('p', { class: 'fraco' }, 'O Lovable puxa a mudança pela sincronização com o GitHub. Confira o preview e clique em Publish lá para colocar no ar.'),
      h('div', { class: 'linha-botoes' }, h('button', { type: 'button', class: 'bot', onclick: () => diffHistorico(ent) }, 'Ver alterações'), !ent.desfeito && botaoDesfazer(ent, desenharResultado)));
  } else if (fase === 'resposta') {
    no('Resposta', 'azul', false, h('p', { class: 'texto-ia' }, r.texto), h('small', {}, `${curto(r.modelo)}. Nada foi alterado.`));
  } else if (fase === 'erro') {
    no('Não deu certo', 'vermelho', false, h('p', { class: 'texto-ia' }, erro.message),
      gerenciado && /token|chave|recusou/i.test(erro.message) && h('p', { class: 'fraco' }, 'Avise a Nutralfit: a conexão precisa ser renovada por lá.'), erro.detalhes?.length > 0 && h('ul', { class: 'detalhes' }, erro.detalhes.slice(0, 8).map((d) => h('li', {}, d))),
      h('div', { class: 'linha-botoes' }, h('button', { type: 'button', class: 'bot', onclick: executar }, 'Tentar de novo')));
  }
  fios();
  if ((fase !== faseMostrada || ocupado()) && fase !== 'nada') alvo.scrollIntoView({ block: 'nearest' });
  faseMostrada = fase;
}
let faseMostrada = 'nada';

function folhaDiff(mudancas) {
  folha('Alterações', mudancas.map((m) => {
    const d = diff(m.antes, m.depois);
    return h('section', { class: 'diff' }, h('header', {}, h('code', {}, m.path), h('small', {}, m.antes == null ? 'novo' : m.depois == null ? 'apagado' : ''), h('small', { class: 'soma' }, `+${d.mais}`), h('small', { class: 'resta' }, `−${d.menos}`)),
      h('pre', { class: 'codigo' }, d.linhas.slice(0, 900).map((l) => h('div', { class: { '+': 'm', '-': 'n', '…': 's' }[l.t] || '' }, h('span', { class: 't' }, l.t), l.l ?? ''))));
  }));
}
async function diffHistorico(ent) {
  folha('Alterações', h('p', { class: 'fraco' }, 'Buscando no GitHub…'));
  try { folhaDiff(await Promise.all(ent.arquivos.map(async (a) => ({ path: a.path, antes: a.antes ? await gh.blob(ent.repo, a.antes) : null, depois: a.depois ? await gh.blob(ent.repo, a.depois) : null })))); }
  catch (e) { folha('Alterações', h('p', { class: 'erro' }, gh ? e.message : 'Conecte o GitHub para ver as alterações.')); }
}

/* Fios que ligam os nós */
function fios() {
  const svg = $('#fios'); if (vista !== 'assistente') return;
  const o = $('#v-assistente').getBoundingClientRect(), NS = svg.namespaceURI, pos = (e) => { const r = e.getBoundingClientRect(); return { d: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, m: r.top - o.top + r.height / 2 }; };
  const com = pos($('#no-comando')), alvo = com.t + 22, res = $('#no-resultado'), vivo = ocupado();
  const curva = (x1, y1, x2, y2, folga, c) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', `M${x1} ${y1}C${x1 + folga} ${y1} ${x2 + folga} ${y2} ${x2} ${y2}`); if (c) p.setAttribute('class', 'vivo'); return p; };
  const ls = [...document.querySelectorAll('#portas .ponto')].map((e, i) => { const p = pos(e); return curva(p.d, p.m, com.d, alvo, 46 - i * 6, vivo); });
  if (res) { const r = pos(res); ls.push(curva(com.d, com.b - 34, r.d, r.t + 22, 24, vivo)); }
  svg.replaceChildren(...ls);
}
new ResizeObserver(fios).observe($('#v-assistente'));

/* ---------- projetos ---------- */
function usarProjeto(p) {
  if (ocupado()) return recado('Espere a alteração atual terminar.');
  if (D.projeto?.full !== p.full || D.projeto?.branch !== p.branch) { sel.fixados = []; if (exe.fase !== 'revisar') exe = { fase: 'nada', passos: [] }; }
  D.projeto = { full: p.full, branch: p.branch || p.padrao, padrao: p.padrao }; guardar('projeto');
  conferirProjeto(D.projeto);
}
// Avisa na hora quando o repositório escolhido não é um projeto do Lovable
// e já baixa o projeto, para a alteração começar sem esperar.
let conferido = 0;
async function conferirProjeto(p, calado) {
  if (!gh || !p) return;
  conferido = Date.now();
  try {
    const e = await gh.estado(p.full, p.branch);
    if (D.projeto?.full !== p.full) return;
    if (!pareceLovable(e.arquivos.keys())) { if (!calado) recado(NAO_LOVABLE(p.full), 12000); return; }
    gh.carregar(p.full, e, [...e.arquivos.keys()].filter((c) => legivel(e.arquivos.get(c)))).catch(() => {});
  } catch { /* o erro aparece ao executar */ }
}
async function desenharProjetos(recarregar) {
  const v = $('#v-projetos');
  if (!gh) return v.replaceChildren(h('h1', { class: 'titulo' }, 'Projetos'), h('p', { class: 'fraco' }, 'Seus projetos aparecem aqui quando o GitHub estiver conectado.'), h('button', { type: 'button', class: 'gerar', onclick: () => ir('conexoes') }, 'Conectar o GitHub'));
  const cab = h('h1', { class: 'titulo' }, 'Projetos');
  if (!repos || recarregar === true) {
    v.replaceChildren(cab, h('p', { class: 'fraco' }, 'Buscando seus repositórios…'));
    try { repos = await gh.repositorios(); } catch (e) { return v.replaceChildren(cab, h('p', { class: 'erro' }, e.message), h('button', { type: 'button', class: 'bot', onclick: () => desenharProjetos(true) }, 'Tentar de novo')); }
  }
  const atual = h('div'), lista = h('div', { class: 'lista' });
  const busca = h('input', { class: 'campo', type: 'search', placeholder: 'Buscar projeto', 'aria-label': 'Buscar projeto', oninput: () => listar() });
  const listar = () => {
    const q = busca.value.toLowerCase(), f = repos.filter((r) => r.full.toLowerCase().includes(q)).slice(0, 80);
    lista.replaceChildren(...(f.length ? f.map((r) => h('button', { type: 'button', class: 'item', 'aria-current': D.projeto?.full === r.full ? 'true' : null, onclick: () => { usarProjeto(r); ir('assistente'); } },
      h('span', {}, h('b', {}, r.nome), h('small', {}, `${r.full.split('/')[0]}, atualizado em ${new Date(r.em).toLocaleDateString('pt-BR')}`)), r.privado && ic('cadeado')))
      : [h('p', { class: 'fraco' }, repos.length ? 'Nenhum projeto com esse nome.' : gerenciado ? `Ainda não há projetos na conta ${gerenciado.dono}. Ligue o seu projeto do Lovable a ela (veja Conexões) e toque em Atualizar lista.` : `A conta ${D.github.login} ainda não tem projetos que este token alcance. Conecte o projeto a ela no Lovable e toque em Atualizar lista. Se o token foi criado só para alguns repositórios, inclua o novo nele.`)]));
  };
  if (D.projeto) {
    const s = h('select', { class: 'campo', 'aria-label': 'Branch', onchange: () => { usarProjeto({ ...D.projeto, branch: s.value }); s.value = D.projeto.branch; aviso(); } }, h('option', { value: D.projeto.branch }, D.projeto.branch));
    const av = h('p', { class: 'fraco' }), aviso = () => { av.textContent = D.projeto.branch === D.projeto.padrao ? 'O Lovable lê esta branch por padrão.' : `O Lovable lê a ${D.projeto.padrao} por padrão. Para ver as mudanças lá, escolha a branch ${D.projeto.branch} em More > Developer > Git > GitHub.`; };
    aviso();
    atual.append(h('div', { class: 'miolo' }, h('label', { class: 'campo-rot' }, `Branch de ${D.projeto.full.split('/')[1]}`, s), av));
    gh.branches(D.projeto.full).then((bs) => s.replaceChildren(...[...new Set([D.projeto.branch, ...bs])].map((b) => h('option', { value: b, selected: b === D.projeto.branch }, b)))).catch(() => {});
  }
  v.replaceChildren(cab, atual, busca, lista, h('button', { type: 'button', class: 'bot', onclick: () => desenharProjetos(true) }, 'Atualizar lista')); listar();
}

/* ---------- conexões ---------- */
let aberta; // cartão com o guia aberto
const lovablePronto = () => D.lovableOk || !!D.projeto;
const proximaConexao = () => (!lovablePronto() ? 'lovable' : !D.github ? 'github' : !iasOk().length ? 'gemini' : null);

function desenharConexoes() {
  if (aberta === undefined) aberta = proximaConexao();
  if (gerenciado) return desenharConexoesGerenciado();
  const pronto = D.github && iasOk().length;
  $('#v-conexoes').replaceChildren(h('h1', { class: 'titulo' }, 'Conexões'),
    pronto && !D.projeto ? h('div', { class: 'faixa' }, h('span', {}, 'Tudo conectado. Agora escolha o projeto que quer alterar.'), h('button', { type: 'button', class: 'gerar', onclick: () => ir('projetos') }, 'Escolher projeto')) : '',
    h('h2', { class: 'grupo' }, 'Seu projeto'), cartaoLovable(), cartaoGitHub(),
    h('h2', { class: 'grupo' }, 'Inteligência artificial', h('small', {}, 'Conecte pelo menos uma')), ...ORDEM.map(cartaoIA),
    h('h2', { class: 'grupo' }, 'Segurança'),
    h('div', { class: 'miolo' }, h('label', { class: 'interruptor' }, h('span', {}, h('b', { style: 'font-weight:600' }, 'Revisar antes de salvar'), h('br'), h('small', {}, 'Mostra as alterações e só grava no GitHub quando você confirmar.')), h('input', { type: 'checkbox', checked: D.revisar, onchange: (e) => { D.revisar = e.target.checked; guardar('revisar'); } }))),
    h('p', { class: 'fraco' }, 'As chaves ficam só neste navegador, sem criptografia própria. O código do projeto é enviado à IA que você usar, e planos gratuitos podem usar esse conteúdo para treinar modelos. Arquivos .env nunca são enviados.'),
    ...(pronto ? [h('h2', { class: 'grupo' }, 'Entregar para outra pessoa'), cartaoEntrega()] : []));
}

/* ---------- modo gerenciado: quem recebe a Ponte só liga o Lovable ---------- */
let gerenciado = null; // { para, dono } quando a pasta traz configuracao.json

async function lerConfiguracao() {
  try { const r = await fetch(chrome.runtime.getURL('configuracao.json'), { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; }
}
function aplicarConfiguracao(c) {
  if (!c?.github?.token || !c.ias || !ORDEM.some((p) => c.ias[p])) return;
  gerenciado = { para: c.para || '', dono: c.githubDono || c.github.login || 'Nutralfit' };
  if (D.github?.token !== c.github.token) { D.github = { token: c.github.token, login: c.github.login || gerenciado.dono }; D.projeto = null; }
  for (const p of ORDEM) {
    const k = c.ias[p];
    if (!k) { delete D.ias[p]; continue; }
    if (D.ias[p]?.chave !== k.chave || D.ias[p]?.base !== k.base) D.ias[p] = { chave: k.chave, base: k.base, modelos: k.modelos || [], em: 0 };
  }
  if (D.modelo !== 'auto' && !D.ias[D.modelo.split('|')[0]]) D.modelo = 'auto';
  guardar('github', 'ias', 'projeto', 'modelo');
}
function desenharConexoesGerenciado() {
  const g = gerenciado, nomes = iasOk().map((p) => PROVEDORES[p].nome).join(', ');
  $('#v-conexoes').replaceChildren(h('h1', { class: 'titulo' }, 'Conexões'),
    h('div', { class: 'faixa' }, h('span', {}, `Esta Ponte foi preparada pela Nutralfit${g.para ? ` para ${g.para}` : ''}. Você só precisa ligar o seu projeto do Lovable.`)),
    lovablePronto() && !D.projeto ? h('div', { class: 'faixa' }, h('span', {}, 'Agora escolha o projeto que quer alterar.'), h('button', { type: 'button', class: 'gerar', onclick: () => ir('projetos') }, 'Escolher projeto')) : '',
    h('h2', { class: 'grupo' }, 'Seu projeto'), cartaoLovable(),
    h('h2', { class: 'grupo' }, 'Preparado pela Nutralfit'),
    cartaoPronto('github', 'GitHub', `Conta ${g.dono}`),
    cartaoPronto('ias', 'Inteligência artificial', nomes || 'Nenhuma IA na configuração'),
    h('div', { class: 'miolo' }, h('label', { class: 'interruptor' }, h('span', {}, h('b', { style: 'font-weight:600' }, 'Revisar antes de salvar'), h('br'), h('small', {}, 'Mostra as alterações e só grava quando você confirmar.')), h('input', { type: 'checkbox', checked: D.revisar, onchange: (e) => { D.revisar = e.target.checked; guardar('revisar'); } }))),
    h('p', { class: 'fraco' }, 'Se aparecer erro de token ou de chave, avise a Nutralfit: a conexão precisa ser renovada por lá.'));
}

function cartaoEntrega() {
  const para = h('input', { class: 'campo', maxlength: '60', placeholder: 'Ex.: Ana Souza', 'aria-label': 'Nome de quem vai usar' });
  const dono = h('input', { class: 'campo', value: D.github.login, spellcheck: 'false', 'aria-label': 'Conta do GitHub onde ela vai ligar o Lovable' });
  const baixar = () => {
    const cfg = { versao: 1, para: para.value.trim(), githubDono: dono.value.trim() || D.github.login, geradoEm: new Date().toISOString(),
      github: { token: D.github.token, login: D.github.login },
      ias: Object.fromEntries(iasOk().map((p) => [p, { chave: D.ias[p].chave, base: D.ias[p].base, modelos: D.ias[p].modelos }])) };
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' })), download: 'configuracao.json' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    recado('Arquivo gerado. Coloque dentro da pasta extensao de quem vai usar.');
  };
  return h('article', { class: 'no', id: 'con-entrega' }, h('h3', { class: 'rotulo' }, ponto('azul'), 'Configuração pronta'),
    h('div', { class: 'miolo' },
      h('p', { class: 'fraco' }, 'Gera um arquivo com este GitHub e estas IAs. Na Ponte de quem receber, só falta ligar o Lovable.'),
      h('label', { class: 'campo-rot' }, 'Nome de quem vai usar', para),
      h('label', { class: 'campo-rot' }, 'Conta do GitHub onde ela vai ligar o Lovable', dono),
      h('ol', { class: 'guia' },
        h('li', {}, h('b', {}, 'Baixe o arquivo'), h('button', { type: 'button', class: 'gerar', onclick: baixar }, 'Baixar configuracao.json')),
        h('li', {}, h('b', {}, 'Coloque dentro da pasta extensao'), h('p', {}, 'Junto do manifest.json, na pasta que ela vai carregar no Chrome.')),
        h('li', {}, h('b', {}, 'Entregue por um canal privado'), h('p', {}, 'O arquivo tem o token e as chaves. Nunca coloque no GitHub nem em grupos.'))),
      h('p', { class: 'fraco' }, 'Para cancelar o acesso dela, apague o token e as chaves no site de cada serviço. O ideal é criar chaves só para ela.')));
}

function conectou() {
  aberta = proximaConexao(); desenharConexoes();
  (aberta ? $(`#con-${aberta}`) : $('#v-conexoes .faixa'))?.scrollIntoView({ block: aberta ? 'start' : 'nearest' });
}

const cartaoPronto = (id, nome, texto, botao, acao) => h('article', { class: 'no', id: `con-${id}` }, h('h3', { class: 'rotulo' }, ponto('verde'), nome, h('span', { class: 'estado ok' }, id === 'lovable' ? 'Feito' : 'Conectado')),
  h('div', { class: 'miolo feito' }, h('p', {}, texto), botao && h('button', { type: 'button', class: 'link', 'aria-label': `${botao} ${nome}`, onclick: acao }, botao)));
const cartaoAberto = (id, nome, sub, ...c) => h('details', { class: 'no', id: `con-${id}`, name: 'conexao', open: aberta === id, ontoggle: (e) => { if (e.target.open) aberta = id; else if (aberta === id) aberta = null; } },
  h('summary', { class: 'rotulo' }, ponto('vazio'), nome, h('span', { class: 'estado' }, sub), ic('abaixo')), h('div', { class: 'miolo' }, c));

async function copiar(t, b) {
  try { await navigator.clipboard.writeText(t); b.replaceChildren('Copiado'); } catch { recado('Não consegui copiar. Selecione o texto e copie.'); return; }
  setTimeout(() => b.replaceChildren(ic('copiar'), 'Copiar'), 1800);
}
const guia = (id, fim) => h('ol', { class: 'guia' }, (Array.isArray(id) ? id : GUIAS[id]).map((p, i, l) => {
  const cmd = p.copiar?.();
  return h('li', {}, h('b', {}, p.t), p.d && h('p', {}, p.d),
    p.link && h('a', { class: 'ir', href: p.link[1], target: '_blank', rel: 'noopener' }, p.link[0], ic('fora')),
    cmd && h('div', { class: 'comando' }, h('code', {}, cmd), h('button', { type: 'button', class: 'bot', onclick: (e) => copiar(cmd, e.currentTarget) }, ic('copiar'), 'Copiar')),
    i === l.length - 1 && fim);
}));

function formulario(campos, acao, chave) {
  const erro = h('p', { class: 'erro', role: 'alert', hidden: true }), b = h('button', { class: 'gerar' }, 'Conectar');
  const f = h('form', { class: 'lista', style: 'gap:10px', onsubmit: async (e) => {
    e.preventDefault(); if (b.disabled) return; erro.hidden = true; b.disabled = true; b.textContent = 'Conferindo';
    try { await acao(); conectou(); } catch (x) { erro.textContent = x.message; erro.hidden = false; b.disabled = false; b.textContent = 'Conectar'; }
  } }, campos, erro, b);
  // Colou a chave: já tenta conectar.
  if (chave) chave.addEventListener('paste', () => setTimeout(() => { if (chave.value.trim().length > 20) f.requestSubmit(); }));
  return f;
}
const campoChave = (rot) => h('input', { class: 'campo', type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: rot, 'aria-label': rot });
function conferirChave(id, chave) {
  if (!chave) throw new Error(id === 'github' ? 'Cole o token para conectar.' : 'Cole a chave para conectar.');
  const t = chaveTrocada(id, chave); if (t) throw new Error(t);
}

function cartaoLovable() {
  const passos = gerenciado ? guiaLovableGerenciado(gerenciado.dono) : 'lovable';
  if (lovablePronto()) return cartaoPronto('lovable', 'Lovable', 'Projeto ligado ao GitHub', 'Ver passos', () => folha('Ligar o Lovable ao GitHub', h('div', { class: 'miolo' }, guia(passos))));
  return cartaoAberto('lovable', 'Lovable', gerenciado ? 'Seu único passo' : 'Passo 1', guia(passos, h('button', { type: 'button', class: 'gerar', onclick: () => { D.lovableOk = true; guardar('lovableOk'); conectou(); } }, 'Já conectei')));
}
function cartaoGitHub() {
  if (D.github) return cartaoPronto('github', 'GitHub', `Conta ${D.github.login}`, 'Desconectar', () => { if (ocupado()) return recado('Espere a alteração atual terminar.'); D.lovableOk = lovablePronto(); D.github = null; gh = null; repos = null; D.projeto = null; guardar('github', 'projeto', 'lovableOk'); aberta = 'github'; desenharConexoes(); });
  const i = campoChave('Cole o token do GitHub');
  return cartaoAberto('github', 'GitHub', 'Passo 2', guia('github', formulario(i, async () => {
    const t = i.value.trim(); conferirChave('github', t);
    const novo = new GitHub(t), u = await novo.usuario(), lista = await novo.repositorios();
    gh = novo; repos = lista; D.github = { token: t, login: u.login }; guardar('github');
    if (!lista.length) recado('Conectado, mas ainda sem projetos. Ligue o Lovable a esta conta do GitHub.');
  }, i)));
}
async function ligarIA(prov, chave, base) { const modelos = await conectar(prov, { chave, base }); D.ias[prov] = { chave, base, modelos, em: Date.now() }; guardar('ias'); }
function cartaoIA(prov) {
  const P = PROVEDORES[prov], con = D.ias[prov];
  if (con) return cartaoPronto(prov, P.nome, `${plural(con.modelos.length, 'modelo')}. Preferido: ${curto(con.modelos[0].id)}`, 'Desconectar', () => { delete D.ias[prov]; if (D.modelo.startsWith(`${prov}|`)) D.modelo = 'auto'; guardar('ias', 'modelo'); desenharConexoes(); });
  const i = campoChave(prov === 'outro' ? 'Chave (se houver)' : `Cole a chave do ${P.nome}`);
  const end = prov === 'outro' && h('input', { class: 'campo', type: 'url', value: 'http://localhost:11434/v1', 'aria-label': 'Endereço da API', spellcheck: 'false' });
  const passos = guia(prov, formulario([end, i], async () => {
    const chave = i.value.trim(); let base;
    if (end) {
      base = end.value.trim().replace(/\/+$/, ''); let u; try { u = new URL(base); } catch { throw new Error('O endereço não é válido.'); }
      if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('Use um endereço https ou localhost.');
      if (!await chrome.permissions.request({ origins: [`${u.protocol}//${u.hostname}/*`] })) throw new Error('A Ponte precisa dessa permissão para falar com o endereço.');
    } else conferirChave(prov, chave);
    await ligarIA(prov, chave, base);
  }, !end && i));
  const nota = h('p', { class: 'fraco' }, P.nota), sub = prov === 'gemini' && !iasOk().length ? 'Recomendado' : P.dono;
  if (prov !== 'openrouter') return cartaoAberto(prov, P.nome, sub, nota, passos);

  const erro = h('p', { class: 'erro', role: 'alert', hidden: true });
  const entrar = h('button', { type: 'button', class: 'gerar', onclick: async () => {
    erro.hidden = true; entrar.disabled = true; entrar.textContent = 'Esperando sua autorização';
    try { await ligarIA(prov, await entrarOpenRouter()); conectou(); } catch (x) { erro.textContent = x.message; erro.hidden = false; entrar.disabled = false; entrar.textContent = 'Entrar com OpenRouter'; }
  } }, 'Entrar com OpenRouter');
  return cartaoAberto(prov, P.nome, sub, nota, h('p', {}, 'Entre na sua conta e autorize. A chave chega aqui sozinha.'), entrar, erro,
    h('details', { class: 'alternativa' }, h('summary', {}, 'Prefiro colar uma chave'), passos),
    h('p', { class: 'fraco' }, 'Se um modelo gratuito for recusado depois, libere o uso em ', externo('https://openrouter.ai/settings/privacy', 'Privacy'), '.'));
}

/* ---------- histórico ---------- */
function desenharHistorico() {
  const v = $('#v-historico'), cab = h('h1', { class: 'titulo' }, 'Histórico');
  if (!D.historico.length) return v.replaceChildren(cab, h('p', { class: 'fraco' }, 'As alterações que você salvar aparecem aqui e podem ser desfeitas.'));
  v.replaceChildren(cab, ...D.historico.map((e) => h('article', { class: 'no' }, h('h2', { class: 'rotulo' }, ponto(e.desfeito ? 'vazio' : 'verde'), e.repo.split('/')[1], h('span', { class: 'estado' }, e.desfeito ? 'Desfeita' : new Date(e.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))),
    h('div', { class: 'miolo' }, h('p', { class: 'texto-ia' }, e.resumo), h('small', {}, externo(`https://github.com/${e.repo}/commit/${e.sha}`, `Commit ${e.sha.slice(0, 7)}`), `, ${plural(e.arquivos.length, 'arquivo')}, ${curto(e.modelo)}`),
      h('div', { class: 'linha-botoes' }, h('button', { type: 'button', class: 'bot', onclick: () => diffHistorico(e) }, 'Ver alterações'), !e.desfeito && botaoDesfazer(e, desenharHistorico))))));
}

/* ---------- aba do Lovable ---------- */
async function olharAba() {
  const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
  abaLovable = t?.url?.match(/^https:\/\/lovable\.dev\/projects\/([\w-]+)/)?.[1] || null;
  const v = abaLovable && D.vinculos[abaLovable];
  if (v && v.full !== D.projeto?.full && !ocupado() && exe.fase !== 'revisar' && gh) { usarProjeto(v); if (vista === 'assistente') desenharAssistente(); }
  desenharAviso();
}
function desenharAviso() {
  const a = $('#aviso-aba');
  if (!abaLovable || D.vinculos[abaLovable] || !D.projeto) return a.replaceChildren();
  a.replaceChildren(h('div', { class: 'faixa' }, h('span', {}, 'Esta aba é o projeto ', h('b', {}, D.projeto.full.split('/')[1]), '?'), h('button', { type: 'button', class: 'bot', onclick: () => { D.vinculos[abaLovable] = D.projeto; guardar('vinculos'); desenharAviso(); recado('Vinculado. A Ponte abre este projeto sozinha nesta página.'); } }, 'Sim, vincular')));
  fios();
}

/* ---------- início ---------- */
async function atualizarModelos() {
  for (const p of iasOk()) if (Date.now() - D.ias[p].em > 864e5) {
    try { const m = await conectar(p, D.ias[p]); if (D.ias[p]) { D.ias[p] = { ...D.ias[p], modelos: m, em: Date.now() }; await guardar('ias'); } } catch { /* mantém a lista anterior */ }
  }
  if (vista === 'assistente') desenharAssistente();
}
Object.assign(D, await chrome.storage.local.get(Object.keys(D)));
aplicarConfiguracao(await lerConfiguracao());
if (D.github) gh = new GitHub(D.github.token);
$('#pedido').value = D.rascunho;
$('#tema').onclick = () => { D.tema = D.tema === 'black' ? 'white' : 'black'; guardar('tema'); aplicarTema(); };
$('#pedido').onfocus = () => { if (Date.now() - conferido > 30000) conferirProjeto(D.projeto, true); };
conferirProjeto(D.projeto, true);
$('#pedido').oninput = () => { originalMelhorado = null; mudouPedido(); };
$('#pedido').onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && exe.fase !== 'rodando') executar(); };
$('#pedido').onpaste = (e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); anexar(f); } };
$('#arquivo').onchange = (e) => { anexar([...e.target.files]); e.target.value = ''; };
$('#modelo').onchange = (e) => { D.modelo = e.target.value; guardar('modelo'); };
$('#executar').onclick = executar;
$('#abrir-projetos').onclick = () => ir('projetos');
$('#abrir-mapa').onclick = folhaMapa;
$('#folha').onclick = (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); };
aplicarTema(); ir('assistente');
chrome.tabs.onActivated.addListener(olharAba);
chrome.tabs.onUpdated.addListener((_, c) => { if (c.url || c.status === 'complete') olharAba(); });
olharAba(); atualizarModelos(); document.fonts.ready.then(fios);
