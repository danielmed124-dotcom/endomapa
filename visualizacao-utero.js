(()=>{
 'use strict';
 const mapa=document.querySelector('[data-mapa-editor="coronal"]');if(!mapa)return;
 const linha=mapa.querySelector('.mapa-editor__orgaos-linha'),mov=linha.querySelector('[data-movimentar-utero-coronal]'),img=mapa.querySelector('[data-mapa-base]');
 const bases={aberto:{visitante:img.dataset.srcVisitante,clinica:img.dataset.srcClinica},fechado:{visitante:'assets/mapa-base-coronal-fechado-visitante.png?v=coronal-fechado-20261205',clinica:'assets/mapa-base-coronal-fechado.png?v=coronal-fechado-20261205'}};
 let modo='aberto',desejado='aberto',transicao=null;const fontes=new Map();
 const box=document.createElement('div');box.style.cssText='display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:6px 0;color:#10251c;';box.innerHTML='<button type="button" class="botao botao--secundario" data-visualizacao-utero="aberto">Com cavidade</button><button type="button" class="botao botao--secundario" data-visualizacao-utero="fechado">Sem cavidade</button><span role="status" style="font-size:12px;width:100%;display:none"></span>';linha.after(box);box.prepend(mov);linha.classList.remove('com-utero');linha.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';
 const buttons=[...box.querySelectorAll('[data-visualizacao-utero]')],status=box.querySelector('[role=status]');for(const b of box.querySelectorAll('button'))b.style.cssText='width:auto;flex:1 1 0;min-width:0;padding:8px 4px;font-size:12px;line-height:1.15;min-height:34px;overflow-wrap:normal;';
 function atualizar(){for(const b of buttons){const atual=b.dataset.visualizacaoUtero===modo;b.setAttribute('aria-pressed',String(atual));b.style.background=atual?'#acbb8d':'';b.style.color=atual?'#10251c':'';b.disabled=Boolean(transicao)||atual;b.style.opacity=atual?'1':''}}
 function preparar(m){if(!fontes.has(m)){const tarefa=(async()=>{const {visitante,clinica}=bases[m];const imagens=await Promise.all([visitante,clinica].map(async url=>{const i=new Image();i.src=url;await i.decode();return i}));const [u,o,t]=await Promise.all([endomapaUteroCoronal.prepararFonte(visitante),endomapaOrgaos.prepararFonte(visitante),endomapaTubas.prepararFonte('coronal',visitante)]);return {imagens,u,o,t}})().catch(e=>{fontes.delete(m);throw e});fontes.set(m,tarefa)}return fontes.get(m)}
 // Carregamento em segundo plano, aproveitando as texturas existentes.
 const inicial=Promise.all([endomapaUteroCoronal.pronto,endomapaOrgaos.ureteresProntos]);
 inicial.then(async()=>{await preparar('aberto');await preparar('fechado')}).catch(()=>{});
 function restaurar(novo){desejado=novo==='fechado'?'fechado':'aberto';if(transicao)return transicao;if(modo===desejado)return Promise.resolve();status.style.display='block';status.textContent='Alterando visualização…';
  transicao=(async()=>{try{await inicial;while(modo!==desejado){const alvo=desejado;await preparar('aberto');const {u,o,t}=await preparar(alvo);await endomapaTubas.aguardar();if(alvo!==desejado)continue;
   const clinicaAtiva=img.getAttribute('src')===img.dataset.srcClinica;img.dataset.srcVisitante=bases[alvo].visitante;img.dataset.srcClinica=bases[alvo].clinica;img.src=clinicaAtiva?bases[alvo].clinica:bases[alvo].visitante;o();u();t();modo=alvo;window.endocartaAtualizarLogoCoronal?.();}
   status.textContent='';status.style.display='none';}catch(e){desejado=modo;status.textContent='Não foi possível alterar a visualização. Tente novamente.';console.error(e)}finally{transicao=null;atualizar()}})();atualizar();return transicao}
 window.endocartaVisualizacaoUtero={estado:()=>desejado,restaurar,ocupado:()=>Boolean(transicao),aguardar:()=>transicao||Promise.resolve()};
 atualizar();for(const b of buttons)b.onclick=()=>{if(window.endomapaEditorManual?.ocupado()||window.endomapaHistoricoManual?.ocupado())return;restaurar(b.dataset.visualizacaoUtero)};
})();
