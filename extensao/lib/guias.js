// Passo a passo de cada conexão. Nomes de botões conferidos na documentação oficial em dezembro de 2026.
// { t: título, d: explicação, link: [texto, url], copiar: () => comando }
const plataforma = globalThis.navigator?.platform || '';
const mac = /Mac/.test(plataforma), win = /Win/.test(plataforma);

function liberarOllama() {
  const o = `chrome-extension://${chrome.runtime.id}`;
  if (mac) return `launchctl setenv OLLAMA_ORIGINS "${o}" && launchctl setenv OLLAMA_CONTEXT_LENGTH 24000`;
  if (win) return `setx OLLAMA_ORIGINS "${o}" & setx OLLAMA_CONTEXT_LENGTH 24000`;
  return `OLLAMA_ORIGINS="${o}" OLLAMA_CONTEXT_LENGTH=24000 ollama serve`;
}

export const GUIAS = {
  lovable: [
    { t: 'Abra seu projeto no Lovable', link: ['Abrir o Lovable', 'https://lovable.dev/dashboard'] },
    { t: 'Entre na área do GitHub', d: 'Dentro do projeto, siga More > Developer > Git > GitHub.' },
    { t: 'Autorize sua conta do GitHub', d: 'Na primeira vez, clique em Add account, escolha sua conta e clique em Install & Authorize. Se sua conta já aparecer, pule este passo.' },
    { t: 'Clique em Connect ao lado da sua conta', d: 'O Lovable cria o repositório sozinho. Quando aparecer Connected, está pronto.' },
  ],
  github: [
    { t: 'Abra a página do token', d: 'O nome, a validade de 90 dias e a permissão já vêm preenchidos.', link: ['Criar token no GitHub', 'https://github.com/settings/personal-access-tokens/new?name=Ponte&description=Editar+projetos+do+Lovable&expires_in=90&contents=write'] },
    { t: 'Escolha quais projetos a Ponte pode editar', d: 'Em Repository access, marque Only select repositories e selecione os projetos do Lovable. Se essa opção não aparecer, sua conta ainda não tem projetos: deixe All repositories. Se eles estão numa organização, escolha antes a organização em Resource owner.' },
    { t: 'Confira a permissão', d: 'Em Permissions, Contents precisa estar como Read and write.' },
    { t: 'Clique em Generate token e copie', d: 'Copie antes de sair da página: depois o GitHub não mostra o token de novo.' },
    { t: 'Cole aqui' },
  ],
  gemini: [
    { t: 'Abra a página de chaves do Google', d: 'Entre com sua conta Google e aceite os termos, se aparecerem.', link: ['Abrir o Google AI Studio', 'https://aistudio.google.com/apikey'] },
    { t: 'Copie a chave', d: 'Contas novas já recebem uma pronta. Se não houver nenhuma, clique em Create API key.' },
    { t: 'Cole aqui', d: 'Uma chave recém-criada pode levar até um minuto para funcionar.' },
  ],
  openrouter: [
    { t: 'Abra a página de chaves', d: 'Entre ou crie sua conta.', link: ['Abrir o OpenRouter', 'https://openrouter.ai/settings/keys'] },
    { t: 'Crie uma chave e copie', d: 'Dê o nome Ponte. Os modelos gratuitos não exigem créditos.' },
    { t: 'Cole aqui' },
  ],
  groq: [
    { t: 'Abra a página de chaves do Groq', d: 'Entre ou crie sua conta.', link: ['Abrir o Groq', 'https://console.groq.com/keys'] },
    { t: 'Clique em Create API Key e copie', d: 'Dê o nome Ponte.' },
    { t: 'Cole aqui' },
  ],
  outro: [
    { t: 'Instale o Ollama', d: 'Ele roda a IA no seu computador, de graça e sem enviar o código para fora.', link: ['Baixar o Ollama', 'https://ollama.com/download'] },
    { t: 'Baixe um modelo de programação', d: 'Cole no Terminal. São cerca de 5 GB.', copiar: () => 'ollama pull qwen2.5-coder:7b' },
    { t: 'Libere a Ponte no Ollama', d: mac ? 'Cole no Terminal, depois feche e abra o Ollama.' : win ? 'Cole no Prompt de Comando, depois feche e abra o Ollama.' : 'Feche o Ollama e abra por este comando no Terminal.', copiar: liberarOllama },
    { t: 'Conecte', d: 'No Ollama, deixe o endereço como está e a chave vazia. Para outro serviço, troque os dois.' },
  ],
};

// Guia do Lovable para quem recebeu a Ponte já configurada.
export function guiaLovableGerenciado(dono) {
  return [
    GUIAS.lovable[0], GUIAS.lovable[1],
    { t: `Escolha a conta ${dono}`, d: `Clique em Add account e escolha ${dono}. Se ela não aparecer, ou se o GitHub pedir aprovação, avise a Nutralfit e espere a liberação.` },
    { t: `Clique em Connect ao lado de ${dono}`, d: 'O Lovable cria o repositório sozinho. Quando aparecer Connected, está pronto.' },
  ];
}

// Percebe quando a chave colada é de outro serviço.
const FORMATOS = [['github', 'GitHub', /^(github_pat_|gh[pousr]_)/], ['openrouter', 'OpenRouter', /^sk-or-/], ['groq', 'Groq', /^gsk_/], ['gemini', 'Gemini', /^AIza/]];
export function chaveTrocada(servico, chave) {
  const f = FORMATOS.find(([, , r]) => r.test(chave));
  return f && f[0] !== servico && servico !== 'outro' ? `Esta chave é do ${f[1]}. Cole no cartão do ${f[1]}.` : null;
}

// Login direto no OpenRouter (OAuth com PKCE): a pessoa autoriza e a chave chega sozinha.
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function entrarOpenRouter() {
  const aleatorio = () => b64(crypto.getRandomValues(new Uint8Array(32)));
  const segredo = aleatorio(), state = aleatorio();
  const desafio = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(segredo))));
  const q = new URLSearchParams({ callback_url: chrome.identity.getRedirectURL('openrouter'), code_challenge: desafio, code_challenge_method: 'S256', key_label: 'Ponte', state });
  let volta;
  try { volta = await chrome.identity.launchWebAuthFlow({ url: `https://openrouter.ai/auth?${q}`, interactive: true }); }
  catch { throw new Error('O login não foi concluído. Tente de novo ou cole uma chave.'); }
  const p = new URL(volta).searchParams;
  if (!p.get('code') || p.get('state') !== state) throw new Error('O OpenRouter não autorizou a conexão. Tente de novo ou cole uma chave.');
  const r = await fetch('https://openrouter.ai/api/v1/auth/keys', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: p.get('code'), code_verifier: segredo, code_challenge_method: 'S256' }),
  }).catch(() => null);
  const { key } = (await r?.json().catch(() => null)) || {};
  if (!r?.ok || !key) throw new Error('O OpenRouter não entregou a chave. Tente de novo ou cole uma chave.');
  return key;
}
