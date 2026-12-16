# Ponte

Extensão do Chrome que usa IAs gratuitas para alterar projetos do Lovable pelo GitHub. "Ponte" é um nome provisório.

## Instalar em qualquer computador

1. Nesta página do GitHub, clique em **Code > Download ZIP** e descompacte. Quem usa git pode clonar o repositório.
2. Abra `chrome://extensions` no Chrome.
3. Ligue o **Modo do desenvolvedor**, no canto superior direito.
4. Clique em **Carregar sem compactação** e escolha a pasta `extensao`.
5. Clique no ícone de quebra-cabeça do Chrome e depois em **Ponte**. O painel abre na lateral.

Cada computador guarda as próprias conexões. Em um computador novo, refaça a aba Conexões.

### Entregar pronta para outra pessoa

Para quem só vai ligar o Lovable, como uma afiliada ou creator:

1. Na sua Ponte, conecte o GitHub e as IAs.
2. Em **Conexões > Entregar para outra pessoa**, preencha o nome dela e clique em **Baixar configuracao.json**.
3. Coloque o `configuracao.json` dentro da pasta `extensao` dela, junto do `manifest.json`, antes de carregar no Chrome.
4. Na Ponte dela, GitHub e IAs aparecem como "Preparado pela Nutralfit". Ela só segue o passo do Lovable.

O Lovable dela precisa ser ligado à conta do GitHub indicada no arquivo. Convide a conta dela para essa organização ou conta no GitHub.

O arquivo tem o token e as chaves: entregue só por canal privado e nunca coloque no GitHub (o `.gitignore` já bloqueia). Prefira criar token e chaves só para ela. Para cortar o acesso, apague-os no site de cada serviço.

## Atualizar

As conexões ficam guardadas no Chrome e continuam depois da atualização, desde que a pasta seja a mesma:

1. Baixe o ZIP de novo e descompacte.
2. Abra a pasta `extensao` nova, selecione tudo e copie.
3. Cole dentro da pasta `extensao` que já está instalada, substituindo os arquivos. Não carregue uma pasta nova no Chrome: em outro lugar, a Ponte vira outra extensão e perde as conexões.
4. Em `chrome://extensions`, clique em recarregar (a seta circular) no cartão da Ponte.

A versão aparece no cartão da Ponte em `chrome://extensions`.

![Versão black](previa/black.png)
![Versão white](previa/white.png)

## Conectar

A aba **Conexões** tem um passo a passo com link direto em cada serviço:

1. **Lovable:** ligar o projeto ao GitHub.
2. **GitHub:** criar o token. O link já abre com a permissão e a validade de 90 dias preenchidas.
3. **IA:** pelo menos uma. O OpenRouter conecta por login, sem copiar chave. Com mais de uma, a Ponte passa para a próxima quando uma atinge o limite gratuito.

Os textos dos guias ficam em `extensao/lib/guias.js`.

## Como funciona

1. Lê os arquivos do projeto na branch escolhida.
2. Envia à IA os arquivos mais ligados ao pedido.
3. Confere se cada trecho alterado existe mesmo no arquivo. Se não existir, pede correção à IA.
4. Mostra as alterações e grava um único commit quando você confirma.
5. O Lovable puxa o commit. Publicar continua sendo feito no Lovable.

## Limites

- O Lovable sincroniza uma branch por vez: a principal, por padrão, ou a escolhida nas configurações do projeto.
- A Ponte não compila o projeto. Confira o preview do Lovable antes de publicar.
- Migrações de banco são gravadas como arquivo, mas precisam ser aplicadas no Lovable.
- Os limites gratuitos são definidos por cada provedor e mudam.
- As chaves ficam no navegador, sem criptografia própria.
- Planos gratuitos podem usar o código enviado para treinar modelos. Arquivos `.env` nunca são enviados.

## Testes

Precisa de Node 20 ou mais novo.

```sh
npm install
npm run teste                 # motor, sem navegador
npm run teste:navegador       # percorre a extensão no Chrome for Testing
npm run teste:gerenciado      # a Ponte de quem recebe a configuração
```

O teste no navegador usa GitHub e IAs simulados e salva as telas numa pasta temporária. Se ele não achar o Chrome for Testing, rode `npx @puppeteer/browsers install chrome@stable` ou defina `CHROME` com o caminho do executável.

`npm run pacote` gera o `ponte-extensao.zip`.
