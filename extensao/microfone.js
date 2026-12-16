// O painel lateral não consegue pedir o microfone; esta aba pede por ele.
const msg = document.getElementById('msg');
navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => {
  s.getTracks().forEach((t) => t.stop());
  msg.textContent = 'Pronto. Pode fechar esta aba e tocar no microfone de novo.';
}).catch(() => { msg.textContent = 'O microfone continua bloqueado. Clique no ícone ao lado do endereço desta página, permita o microfone e recarregue.'; });
