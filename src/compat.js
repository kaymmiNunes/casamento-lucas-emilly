/*
 * Script clássico (não-módulo), executado antes de tudo:
 *  1. Marca o documento como "com JavaScript" (o envelope só aparece com JS).
 *  2. Se o site for aberto direto do disco (file://), módulos ES são bloqueados
 *     pelo navegador. Mostramos instruções em vez de uma tela vazia.
 */
(function () {
  var root = document.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');

  function showHelp(reason) {
    if (document.getElementById('boot-help')) return;
    var box = document.createElement('div');
    box.id = 'boot-help';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;background:#fbf5ec;font:15px/1.6 system-ui,sans-serif;color:#3c2c33;text-align:center';
    box.innerHTML = '<div style="max-width:30rem"><p style="font:italic 2rem Georgia,serif;color:#a51b60;margin:0 0 12px">Quase lá</p>'
      + '<p style="margin:0 0 12px"></p>'
      + '<pre style="background:#fff;border:1px solid #e7d7d2;padding:12px;text-align:left;white-space:pre-wrap">npm start\n\nou\n\npython3 -m http.server 8080</pre>'
      + '<p style="margin:12px 0 0">Depois acesse <strong>http://localhost:8080</strong>. Veja o README.md.</p></div>';
    box.querySelector('p:nth-child(2)').textContent = reason;
    document.body.appendChild(box);
    document.body.classList.remove('is-gated');
  }

  if (location.protocol === 'file:') {
    document.addEventListener('DOMContentLoaded', function () {
      showHelp('Por segurança, os navegadores não executam este site aberto diretamente do arquivo. Inicie um servidor local na pasta do projeto:');
    });
    return;
  }

  // Rede de segurança: se o módulo principal não iniciar (navegador muito antigo
  // ou erro de carregamento), libera o conteúdo em vez de deixar o envelope travado.
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (window.__appReady) return;
      if (!('noModule' in HTMLScriptElement.prototype)) {
        showHelp('Seu navegador é antigo demais para este convite. Atualize-o ou use outro navegador.');
        return;
      }
      var gate = document.getElementById('gate');
      var site = document.getElementById('site');
      if (gate) gate.classList.add('is-closed');
      if (site) site.removeAttribute('inert');
      document.body.classList.remove('is-gated');
    }, 6000);
  });
})();
