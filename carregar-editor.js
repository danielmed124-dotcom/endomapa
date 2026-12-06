(() => {
  'use strict';
  const scripts = [
  "orgaos-deformar.js?v=1",
  "orgaos-motor.js?v=vagina-lote-20261202",
  "ovarios-histerectomia.js?v=vagina-lote-20261202",
  "orgaos-editor.js?v=coronal-fechado-20261205",
  "utero-motor.js?v=ordem-lesoes-20261118",
  "utero-editor.js?v=ordem-lesoes-20261118",
  "mapa-visual.js?v=20260803-adenomiose3",
  "pdf-manual.js?v=paisagem-20261206",
  "editor-documento.js?v=borracha-textos-20261206",
  "tubas/modelos.js?v=utero-20261112",
  "tubas/hidrosalpinge.js?v=utero-20261112",
  "tubas/obstrucao.js?v=utero-20261112",
  "tubas/espessamento.js?v=utero-20261112",
  "tubas/movimento.js?v=utero-20261112",
  "tubas/motor.js?v=vagina-lote-20261202",
  "tubas/editor.js?v=coronal-fechado-20261205",
  "utero-coronal-motor.js?v=coronal-fechado-20261205",
  "utero-coronal-editor.js?v=coronal-fechado-20261205",
  "visualizacao-utero.js?v=coronal-fechado-20261205",
  "parede-abdominal.js?v=20261206-inline",
  "abdome-folha.js?v=20261104",
  "istmocele.js?v=20261105",
  "anastomoses-motores.js?v=20261124g",
  "anastomoses-editor.js?v=20261206-inline",
  "falha-peritoneal-proporcional.js?v=20261125-60",
  "editor-manual.js?v=config-editor-20261206-v2",
  "historico-manual.js?v=identidade-posicoes-20261206",
  "ordem-lesoes.js?v=ordem-lesoes-20261118",
  "personalizar-editor.js?v=3"
];
  let indice=0, trabalho=null, pronto=false, destino=null, sequencia=0;
  const aviso=document.createElement('div');aviso.className='entrada-editor-carregando';aviso.hidden=true;aviso.setAttribute('role','status');aviso.setAttribute('aria-live','polite');document.body.append(aviso);
  function carregarScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.async=false;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Falha ao carregar ferramenta'));};document.body.append(s);});}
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
    catch{if(pedido!==sequencia)return;aviso.textContent='Não foi possível carregar o editor. Toque novamente na opção desejada.';}
  }
  window.endocartaCarregarEditor={pronto:()=>pronto,abrir};
  document.addEventListener('click',e=>{const b=e.target.closest?.('[data-novo-manual],[data-alternar-mapa]');if(pronto||!b)return;e.preventDefault();e.stopImmediatePropagation();abrir(null,b);},true);
  // Entrada direta via link para o editor após a confirmação de acesso.
  const abrirAtalho=()=>{if(location.hash==='#editor-manual'&&!pronto)abrir('editor-manual');};
  window.addEventListener('endomapa:perfil-carregado',abrirAtalho);if(window.endomapaMedico)abrirAtalho();
})();
