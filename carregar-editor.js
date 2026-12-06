(() => {
  'use strict';
  // A lista fica no HTML inerte: a publicação inclui cada arquivo sem executá-lo na entrada.
  const scripts=[...document.querySelector('#scripts-editor').content.querySelectorAll('script[src]')].map(s=>s.getAttribute('src'));

  let indice=0, trabalho=null, pronto=false, destino=null, sequencia=0;
  const aviso=document.createElement('div');aviso.className='entrada-editor-carregando';aviso.hidden=true;aviso.setAttribute('role','status');aviso.setAttribute('aria-live','polite');document.body.append(aviso);
  function carregarScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.async=false;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Falha ao carregar '+src));};document.body.append(s);});}
  function carregar(){
    if(pronto)return Promise.resolve();if(trabalho)return trabalho;
    for(const src of scripts.slice(indice)){if(!document.querySelector(`link[data-preparar-editor="${src}"]`)){const l=document.createElement('link');l.rel='preload';l.as='script';l.href=src;l.dataset.prepararEditor=src;document.head.append(l);}}
    trabalho=(async()=>{while(indice<scripts.length){await carregarScript(scripts[indice]);indice++;}if(!window.endomapaEditorManual||!window.endomapaHistoricoManual)throw Error('Editor incompleto');pronto=true;
      // Os módulos que acabaram de nascer recebem a configuração autenticada, sem nova consulta.
      if(window.endomapaMedico)window.dispatchEvent(new CustomEvent('endomapa:perfil-carregado',{detail:window.endomapaMedico}));
    })().finally(()=>{trabalho=null;});return trabalho;
  }
  async function abrir(tela,botao){
    if(!window.endomapaMedico)return;const pedido=++sequencia;destino={tela,botao};aviso.hidden=false;aviso.textContent='Preparando as ferramentas do editor…';
    try{await carregar();if(pedido!==sequencia)return;aviso.hidden=true;destino=null;if(botao)botao.click();else window.endomapaAbrirTela(tela);}
    catch(erro){console.error('Endocarta: carregamento do editor',erro);if(pedido!==sequencia)return;aviso.textContent='Não foi possível carregar o editor. Toque novamente na opção desejada.';}
  }
  window.endocartaCarregarEditor={pronto:()=>pronto,abrir};
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-novo-manual],[data-alternar-mapa],[data-atalho-exportacao]');if(pronto||!b)return;e.preventDefault();e.stopImmediatePropagation();abrir(null,b);},true);
  // Entrada direta via link para o editor após a confirmação de acesso.
  const abrirAtalho=()=>{if(location.hash==='#editor-manual'&&!pronto)abrir('editor-manual');};
  window.addEventListener('endomapa:perfil-carregado',abrirAtalho);if(window.endomapaMedico)abrirAtalho();
})();
