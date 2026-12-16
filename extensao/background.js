// Clicar no ícone abre o painel lateral.
const abrirNoClique = () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
chrome.runtime.onInstalled.addListener(abrirNoClique);
chrome.runtime.onStartup.addListener(abrirNoClique);
