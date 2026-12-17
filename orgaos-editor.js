(() => {
 'use strict';
 const instancias=new Map();
 const vazio=()=>({esquerdo:{x:0,y:0},direito:{x:0,y:0}});
 const ladosUreteres=['esquerdo','direito'];
 const limiteX=160,limiteY=18;
 const vazioUreteres=()=>Object.fromEntries(ladosUreteres.map(lado=>[lado,Array.from({length:4},()=>({x:0,y:0}))]));
 function criar(vista,lados){
  const mapa=document.querySelector(`[data-mapa-editor="${vista}"]`);if(!mapa)return;
  const desenho=mapa.querySelector('.mapa-editor__desenho');let barra=mapa.querySelector('.mapa-editor__barra');
  if(!barra){barra=document.createElement('div');barra.className='mapa-editor__barra';desenho.before(barra)}
  const acoes=document.createElement('div');acoes.className='mapa-editor__orgaos-acoes';
  acoes.innerHTML='<div class="mapa-editor__orgaos-linha"><button type="button" class="botao botao--secundario" data-movimentar-ovarios aria-pressed="false" disabled>Movimentar ovários</button><button type="button" class="botao botao--secundario" data-inserir-ureteres aria-pressed="false" disabled>Inserir ureteres</button></div><button type="button" class="botao botao--secundario" data-restaurar-ovarios disabled>Restaurar posições originais</button>';
  barra.append(acoes);
  const botao=acoes.querySelector('[data-movimentar-ovarios]'),restaurar=acoes.querySelector('[data-restaurar-ovarios]'),botaoUreteres=acoes.querySelector('[data-inserir-ureteres]');
  const histerectomia=vista.startsWith('histerectomia-');if(histerectomia)botaoUreteres.hidden=true;
  let tela=Object.assign(document.createElement('canvas'),{width:1086,height:1448,className:'mapa-editor__orgaos'});desenho.querySelector('[data-mapa-base]').after(tela);
  const toque=document.createElement('div');toque.className='mapa-editor__orgaos-toque';toque.hidden=true;toque.tabIndex=0;
  toque.setAttribute('aria-label','Arraste o ovário para movê-lo. As setas movem o último ovário selecionado.');desenho.append(toque);
  const fontes=new Map();let urlAtual;let motor,ativo=false,arraste=null,selecionado=lados[0],conta,pendente,ureteres=false,ureteresCarregados=false,carregando=false,preparo,preparoUreteres;
  const editarTrajeto=Object.assign(document.createElement('button'),{type:'button',className:'botao botao--secundario',textContent:'Alterar trajeto',hidden:true});
  editarTrajeto.dataset.alterarTrajetoUreteres='';
  editarTrajeto.setAttribute('aria-pressed','false');
  acoes.append(editarTrajeto);
  const pontos=document.createElement('div');
  pontos.className='mapa-editor__pontos-ureteres';pontos.hidden=true;
  desenho.append(pontos);
  let trajeto,arrasteUreter;
  const botoesPontos=ladosUreteres.flatMap(lado=>Array.from({length:4},(_,i)=>{
   const botaoPonto=Object.assign(document.createElement('button'),{type:'button'});
   botaoPonto.setAttribute('aria-label',`Ureter ${lado}, ponto ${i+1}. Use as setas para mover.`);
   pontos.append(botaoPonto);
   botaoPonto.onpointerdown=e=>{
    if(e.button!==0||e.isPrimary===false||arrasteUreter||ocupado())return;
    arrasteUreter={id:e.pointerId,inicio:ponto(e,pontos),ajuste:trajeto?.[lado][i]||{x:0,y:0}};
    botaoPonto.setPointerCapture(e.pointerId);e.preventDefault();
   };
   botaoPonto.onpointermove=e=>{
    if(arrasteUreter?.id!==e.pointerId)return;
    const {inicio,ajuste}=arrasteUreter,p=ponto(e,pontos);
    moverPonto(lado,i,ajuste.x+p.x-inicio.x,ajuste.y+p.y-inicio.y);
   };
   botaoPonto.onpointerup=botaoPonto.onpointercancel=botaoPonto.onlostpointercapture=e=>{
    if(arrasteUreter?.id===e.pointerId)arrasteUreter=null;
   };
   botaoPonto.onkeydown=e=>{
    const d={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key];
    if(!d)return;
    e.preventDefault();e.stopPropagation();
    const ajuste=trajeto?.[lado][i]||{x:0,y:0};
    moverPonto(lado,i,ajuste.x+d[0],ajuste.y+d[1]);
   };
   return {botaoPonto,lado,i};
  }));
  const estado=()=>motor?.estado()||structuredClone(pendente||vazio());
  const ocupado=()=>window.endomapaEditorManual?.ocupado()||window.endomapaHistoricoManual?.ocupado();
  const notificar=()=>window.dispatchEvent(new CustomEvent('endomapa:orgaos-redesenhados',{detail:{vista}}));
  function atualizar(){
   restaurar.disabled=!motor||!(trajeto||Object.values(estado()).some(g=>g.x||g.y));
   editarTrajeto.hidden=!ureteres||!ureteresCarregados;
   if(pontos.hidden)return;
   for(const {botaoPonto,lado,i} of botoesPontos){
    const guia=motor.guiasUreteres[lado][i],ajuste=trajeto?.[lado][i]||{x:0,y:0};
    botaoPonto.style.left=`${(guia.x+ajuste.x)*100/1086}%`;
    botaoPonto.style.top=`${(guia.y+ajuste.y)*100/1448}%`;
   }
  }
  function modoTrajeto(valor){pontos.hidden=!valor;arrasteUreter=null;editarTrajeto.setAttribute('aria-pressed',String(valor));atualizar()}
  function moverPonto(lado,i,x,y){
   if(ocupado()||pontos.hidden)return;
   const novo=trajeto?structuredClone(trajeto):vazioUreteres();
   const ajuste={x:Math.max(-limiteX,Math.min(limiteX,x)),y:Math.max(-limiteY,Math.min(limiteY,y))};
   if(ajuste.x===(trajeto?.[lado][i].x||0)&&ajuste.y===(trajeto?.[lado][i].y||0))return;
   novo[lado][i]=ajuste;
   definirTrajeto(novo);
  }
  function definirTrajeto(valor){
   trajeto=valor&&ladosUreteres.some(lado=>valor[lado].some(p=>p.x||p.y))?valor:undefined;
   motor?.definirUreteres(ureteres,trajeto);atualizar();notificar();
  }
  function validarTrajeto(valor){
   if(valor===undefined)return;
   for(const lado of ladosUreteres){
    const lista=valor?.[lado];
    if(!Array.isArray(lista)||lista.length!==4||Array.from(lista).some(p=>!Number.isFinite(p?.x)||Math.abs(p.x)>limiteX||!Number.isFinite(p?.y)||Math.abs(p.y)>limiteY))throw Error('Trajeto dos ureteres inválido.');
   }
  }
  function definirUreteres(valor){ureteres=valor===true;if(!ureteres)modoTrajeto(false);motor?.definirUreteres(ureteres,trajeto);atualizar();botaoUreteres.textContent=ureteres?'Remover ureteres':'Inserir ureteres';botaoUreteres.setAttribute('aria-pressed',String(ureteres));notificar()}
  function validarUreteres(valor){if((histerectomia&&valor===true)||(valor!==undefined&&typeof valor!=='boolean'))throw Error('Estado dos ureteres inválido. O mapa aberto foi preservado.')}
  function modo(valor){ativo=Boolean(valor)&&Boolean(motor);arraste=null;toque.hidden=!ativo;botao.setAttribute('aria-pressed',String(ativo));if(ativo){modoTrajeto(false);for(const outra of instancias.values())if(outra!==api)outra.desativar();window.dispatchEvent(new CustomEvent('endomapa:movimentar-ovarios',{detail:{vista}}));toque.focus({preventScroll:true})}}
  function mover(lado,x,y){if(!motor||ocupado()||!lados.includes(lado))return;const antes=estado()[lado];motor.mover(lado,x,y);const depois=estado()[lado];window.dispatchEvent(new CustomEvent('endomapa:ovario-movido',{detail:{vista,lado,antes,depois}}));atualizar()}
  function validar(valores){
   if(valores===undefined)return;
   for(const [lado,min,max] of [['esquerdo',-90,530],['direito',-530,90]]){const p=valores?.[lado];if(!p||!Number.isFinite(p.x)||p.x<min||p.x>max||!Number.isFinite(p.y)||p.y< -360||p.y>200||(!lados.includes(lado)&&(p.x||p.y)))throw Error('Posições dos ovários inválidas. O mapa aberto foi preservado.')}
  }
  function iniciar(){
   if(preparo)return preparo;carregando=true;
   preparo=(histerectomia?window.endocartaCriarOvariosHisterectomia:window.endomapaCriarOrgaos)(tela,undefined,{lados,base:mapa.querySelector('[data-mapa-base]').dataset.srcVisitante}).then(m=>{motor=m;if(pendente)motor.restaurar(pendente);motor.definirUreteres(ureteres,trajeto);botao.disabled=false;atualizar();notificar();return m}).catch(()=>{preparo=null;botao.disabled=true;botao.title='Não foi possível carregar os ovários. Recarregue a página.'}).finally(()=>{carregando=false});
   return preparo;
  }
  function iniciarUreteres(){if(!preparoUreteres)preparoUreteres=iniciar().then(m=>m?.ureteresProntos).then(()=>{if(!motor)return;ureteresCarregados=true;botaoUreteres.disabled=false;atualizar();notificar()}).catch(()=>{preparoUreteres=null;botaoUreteres.title='Não foi possível carregar os ureteres. Recarregue a página.'});return preparoUreteres}
  const api={vista,lados,
   async prepararFonte(url){if(!urlAtual){await iniciarUreteres();urlAtual=mapa.querySelector("[data-mapa-base]").dataset.srcVisitante;fontes.set(urlAtual,Promise.resolve({c:tela,m:motor}))}if(!fontes.has(url)){const c=Object.assign(document.createElement("canvas"),{width:1086,height:1448,className:tela.className});fontes.set(url,window.endomapaCriarOrgaos(c,undefined,{lados,base:url}).then(async m=>{await m.ureteresProntos;return {c,m}}).catch(e=>{fontes.delete(url);throw e}))}const {c,m}=await fontes.get(url);return ()=>{const valores=estado(),incluir=ureteres;tela.replaceWith(c);tela=c;motor=m;urlAtual=url;preparo=Promise.resolve(m);preparoUreteres=Promise.resolve();ureteresCarregados=true;motor.restaurar(valores);motor.definirUreteres(incluir,trajeto);atualizar()}},
   fotografarFrente:()=>motor?.fotografarFrente?.(),
   fotografarCombinacao:(transformar,apenasUreteres)=>motor?.fotografarCombinacao(transformar,apenasUreteres),
   fotografarParaTubas:()=>motor?.fotografarParaTubas(),transformarTuba:(lado,p)=>motor?.transformarTuba(lado,p)||p,
   estado,validar,validarUreteres,validarTrajeto,ureteres:()=>ureteres,trajetoUreteres:()=>trajeto&&structuredClone(trajeto),desativar:()=>{modo(false);modoTrajeto(false)},carregando:()=>carregando,
   alterado:v=>v===vista&&(ureteres||Object.values(estado()).some(g=>g.x||g.y)),
   restaurar(valores,incluirUreteres=false,ajustes){validar(valores);validarUreteres(incluirUreteres);validarTrajeto(ajustes);api.desativar();trajeto=ajustes&&structuredClone(ajustes);pendente=structuredClone(valores||vazio());motor?.restaurar(pendente);definirUreteres(incluirUreteres);atualizar();if(ureteres||Object.values(pendente).some(p=>p.x||p.y))iniciarUreteres()},
   localizar:(x,y)=>motor?.localizar(x*1086/100,y*1448/100,selecionado)||null,
   fotografar(v){if(!histerectomia&&!api.alterado(v))return null;if(!motor)throw Error('Aguarde o carregamento dos ovários.');if(ureteres&&!ureteresCarregados)throw Error('Aguarde o carregamento dos ureteres.');const c=Object.assign(document.createElement('canvas'),{width:1086,height:1448});c.getContext('2d').drawImage(tela,0,0);return c}
  };
  Object.defineProperties(api,{pronto:{get:iniciar},ureteresProntos:{get:iniciarUreteres}});
  botao.onclick=()=>{if(!ocupado())modo(!ativo)};botaoUreteres.onclick=()=>{if(!ocupado()&&ureteresCarregados)definirUreteres(!ureteres)};
  editarTrajeto.onclick=()=>{
   if(ocupado()||!ureteres||!ureteresCarregados)return;
   if(!pontos.hidden){modoTrajeto(false);return;}
   for(const outra of instancias.values())outra.desativar();
   window.endomapaTubas?.desativar();
   window.endomapaUtero?.desativar();
   window.endomapaUteroCoronal?.desativar();
   window.dispatchEvent(new CustomEvent('endomapa:alterar-trajeto-ureteres',{detail:{vista}}));
   modoTrajeto(true);
  };
  restaurar.onclick=()=>{if(ocupado())return;arraste=null;arrasteUreter=null;for(const lado of lados)mover(lado,0,0);if(trajeto)definirTrajeto(undefined)};
  const ponto=(e,alvo=toque)=>{const r=alvo.getBoundingClientRect();return{x:(e.clientX-r.left)*1086/r.width,y:(e.clientY-r.top)*1448/r.height}};
  toque.onpointerdown=e=>{if(!ativo||arraste||e.button!==0||e.isPrimary===false||ocupado())return;const p=ponto(e),lado=motor.localizar(p.x,p.y,selecionado);if(!lado)return;selecionado=lado;arraste={id:e.pointerId,lado,p,...estado()[lado]};toque.setPointerCapture(e.pointerId);e.preventDefault()};
  toque.onpointermove=e=>{if(arraste?.id!==e.pointerId)return;const p=ponto(e),a=arraste;mover(a.lado,a.x+p.x-a.p.x,a.y+p.y-a.p.y);e.preventDefault()};
  toque.onpointerup=toque.onpointercancel=toque.onlostpointercapture=e=>{if(arraste?.id===e.pointerId)arraste=null};
  toque.onkeydown=e=>{const d={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];if(!ativo||!d)return;e.preventDefault();e.stopPropagation();const g=estado()[selecionado];mover(selecionado,g.x+d[0],g.y+d[1])};
  window.addEventListener('endomapa:vistas-alteradas',()=>{api.desativar();queueMicrotask(()=>{if(!mapa.closest('[data-vista-manual]')?.hidden)iniciarUreteres()})});
  for(const evento of ['endomapa:alterar-tubas','endomapa:movimentar-utero'])window.addEventListener(evento,api.desativar);
  window.addEventListener('endomapa:perfil-carregado',e=>{if(conta!==e.detail.id)api.restaurar();conta=e.detail.id});
  if(vista==='coronal')iniciarUreteres();return api;
 }
 for(const [vista,lados] of [['coronal',['esquerdo','direito']],['ooforectomia-direita',['esquerdo']],['ooforectomia-esquerda',['direito']]]){const api=criar(vista,lados);if(api)instancias.set(vista,api)}
 for(const m of window.endocartaHisterectomias.modelos){const lados=['esquerdo','direito'].filter(l=>!window.endocartaHisterectomias.semOvario(m.id,l));if(lados.length){const api=criar(m.id,lados);if(api)instancias.set(m.id,api)}}
 const principal=instancias.get('coronal');if(!principal)return;
 principal.paraVista=v=>instancias.get(v)||null;
 principal.ocupado=()=>[...instancias.values()].some(a=>a.carregando());
 principal.restaurarTodas=vistas=>{for(const [v,a] of instancias)a.restaurar(vistas?.[v]?.ovarios,vistas?.[v]?.ureteres,vistas?.[v]?.trajetoUreteres)};
 window.endomapaOrgaos=principal;
})();
