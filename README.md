# ELEVA

O ELEVA é um simulador de resiliência patrimonial da **NORDEN Sistemas**, para micro e pequenos negócios. Ele ajuda a entender como cenários de enchente, chuva forte, vendaval, granizo e tempestade podem expor bens e a organizar ações antes de um evento.

O painel mostra condições e alertas hipotéticos. O valor exposto é o valor cadastrado dos bens em risco no cenário. Use os canais oficiais da Defesa Civil para alertas e orientações em situações reais.

[Abrir o ELEVA no GitHub Pages](https://da0602766-byte.github.io/eleva/). Essa versão apresenta o simulador e o assistente em modo de análise local.

## Executar

A interface foi adaptada do layout fornecido em `eleva-projeto.zip`, com painéis de vidro, navegação responsiva, régua hidrométrica e controles de cenário. Os efeitos climáticos originais em Canvas, o inventário, os backups e o assistente foram preservados. O botão **Pausar animações** também pausa os efeitos em CSS. As imagens das simulações usam o caminho base da publicação no GitHub Pages.

Use Node.js 24 ou superior.

```bash
npm ci
npm run dev
```

Abra http://localhost:3000. O aplicativo inicia com uma empresa fictícia para demonstrar o fluxo. Na aba **Configurações**, personalize a empresa, limpe o inventário de exemplo ou importe um backup do ELEVA.

1. No **Painel**, selecione um cenário ou ajuste os parâmetros climáticos.
2. Em **Bens**, cadastre o inventário e confira a altura vulnerável, os fatores de risco e a exposição por item.
3. No **Assistente**, escolha interpretar o cenário, priorizar os bens ou revisar o checklist. Revise as sugestões e adicione ao **Checklist** as ações que fizerem sentido.
4. Em **Configurações**, exporte o backup JSON e a planilha CSV. Os dados são guardados no armazenamento local do navegador e ficam vinculados ao endereço em que o aplicativo foi aberto.

## Ativar a IA

Copie `.env.example` para `.env.local`, preencha `GEMINI_API_KEY` no computador ou no servidor e reinicie a aplicação. O modelo padrão é `gemini-3.5-flash-lite` e pode ser alterado em `GEMINI_MODEL`. Obtenha a chave no [Google AI Studio](https://aistudio.google.com/apikey).

A análise local fica disponível mesmo sem chave ou quando uma consulta falha. Ao escolher **Analisar com IA**, o navegador envia ao servidor indicadores do cenário, contagens e códigos de ações padrão. O Gemini recebe esses mesmos dados e o catálogo de ações aplicáveis. Nomes, empresas, notas, valores e descrições de bens ou de tarefas cadastradas ficam no navegador. A solicitação e a resposta da IA não são persistidas pelo ELEVA. O provedor processa a consulta conforme os [termos do Gemini API](https://ai.google.dev/gemini-api/terms).

O modelo interpreta o cenário e prioriza até três ações do catálogo. O aplicativo valida os códigos e adiciona uma ação ao checklist mediante escolha do usuário. O servidor aplica limite de requisições por hora e encerra consultas demoradas. Para habilitar a IA fora do próprio computador, configure `ELEVA_AI_ACCESS_CODE` com um segredo forte e sirva a aplicação por HTTPS. Nesse modo o operador informa o código na interface. A chave do Gemini fica no servidor.

## Verificar e iniciar o servidor

```bash
npm run lint
npm test
npm run build
npm start
```

`npm start` serve o frontend compilado e a API do assistente na mesma origem. O padrão é http://127.0.0.1:3000. Configure `HOST` e `PORT` no servidor se necessário. O modo local também pode ser usado com os arquivos de `dist` servidos de forma estática. A consulta ao Gemini usa a API Node.js, que precisa estar em execução na mesma origem.

O simulador usa visualizações 2D de Canvas e SVG. Esta versão cobre cenários climáticos, exposição dos bens e planejamento por checklist. Os cálculos usam os parâmetros definidos no aplicativo e os valores e alturas cadastrados.
