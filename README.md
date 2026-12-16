# Ponte

Extensão do Chrome que usa IAs gratuitas para alterar projetos do Lovable pelo GitHub. "Ponte" é um nome provisório.

## Instalar em qualquer computador

1. Nesta página do GitHub, clique em **Code > Download ZIP** e descompacte. Quem usa git pode clonar o repositório.
2. Abra `chrome://extensions` no Chrome.
3. Ligue o **Modo do desenvolvedor**, no canto superior direito.
4. Clique em **Carregar sem compactação** e escolha a pasta `extensao`.
5. Clique no ícone de quebra-cabeça do Chrome e depois em **Ponte**. O painel abre na lateral.

Cada computador guarda as próprias conexões. Em um computador novo, refaça a aba Conexões.

### Atualizar

Baixe o ZIP de novo, troque a pasta `extensao` pela nova e clique em recarregar no cartão da Ponte em `chrome://extensions`. As conexões continuam salvas se a pasta ficar no mesmo lugar.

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
```

O teste no navegador usa GitHub e IAs simulados e salva as telas numa pasta temporária. Se ele não achar o Chrome for Testing, rode `npx @puppeteer/browsers install chrome@stable` ou defina `CHROME` com o caminho do executável.

`npm run pacote` gera o `ponte-extensao.zip`.
