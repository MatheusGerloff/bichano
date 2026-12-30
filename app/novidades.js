document.getElementById('v').textContent = 'Bichano atualizado para a versão ' + new URLSearchParams(location.search).get('v');
document.getElementById('ok').onclick = () => close();
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
