window.endocartaPontoMaisProximo = (trajeto, x, y) => {
 const distancia = p => (p.x-x)**2 + (p.y-y)**2;
 return trajeto.reduce((melhor,p) => distancia(p)<distancia(melhor)?p:melhor);
};
(() => {
 'use strict';
 const M=window.endomapaTubasModelos,entradas=new Map();let conta,motorHisterectomias,restaurando=false;
 const pares={esquerda:'esquerdo',direita:'direito'};
 const ocupado=()=>window.endomapaEditorManual?.ocupado()||window.endomapaHistoricoManual?.ocupado();
 const ativo=e=>JSON.stringify(e.estado)!==JSON.stringify(M.inicial(e.vista));
 const ladosInseridos=e=>e.config.lados.filter(l=>M.presente(e.config,e.estado[l]));
 const ladosSelecionados=e=>ladosInseridos(e).filter(l=>e.lado==='ambos'||e.lado===l);
 const orgaosDaVista=v=>window.endomapaOrgaos?.paraVista?.(v)||(v==='coronal'?window.endomapaOrgaos:null);
 function transformacao(e,l){const o=orgaosDaVista(e.vista),u=window.endomapaUteroCoronal;return e.vista==='coronal'&&u?.alterado('coronal')?u.ligar(M.normal[l],o?.estado()[pares[l]]):(x,y)=>o?.transformarTuba(pares[l],{x,y})||{x,y};}
 const transformar=(e,l,p)=>transformacao(e,l)(p.x,p.y);
 function inverter(e,l,alvo,origem){const p={...origem};for(let i=0;i<30;i++){const q=transformar(e,l,p);p.x+=alvo.x-q.x;p.y+=alvo.y-q.y;}return p;}
 const notificar=e=>window.dispatchEvent(new CustomEvent('endomapa:tubas-redesenhadas',{detail:{vista:e.vista}}));
 function mensagem(e,texto){e.msg.textContent=texto}
 function renderizar(e){
  if(!e.motor)return;
  const g=e.tela.getContext('2d');g.clearRect(0,0,1086,1448);
  if(!ativo(e)){e.valido=true;posicionar(e);notificar(e);return}
  if(e.config.opcionais){
   if(ladosInseridos(e).some(l=>!e.estado[l].removida)){
    const camadas=e.motor.sobrepor(e.estado,lado=>transformacao(e,lado),orgaosDaVista(e.vista)?.estado());
    for(const camada of Object.values(camadas))g.drawImage(camada,0,0);
   }
   e.valido=true;posicionar(e);notificar(e);return;
  }
  // Na combinação, a imagem final é montada pelo útero; não renderizar uma cópia oculta.
  if(e.vista==='coronal'&&window.endomapaUteroCoronal?.alterado('coronal')){e.valido=true;posicionar(e);notificar(e);return}
  const orgaos=orgaosDaVista(e.vista);
  const comOrgaos=orgaos?.alterado(e.vista);let final;
  if(comOrgaos){
   const partes=e.motor.renderizar(e.estado,true);final=partes.fundo;const f=final.getContext('2d');
   const camada=orgaos.fotografarParaTubas();if(camada)f.drawImage(camada,0,0);
   for(const [lado,tela] of Object.entries(partes.camadas)){
    const p=orgaos.estado()[pares[lado]];
    if(!p.x&&!p.y){f.drawImage(tela,0,0);continue}
    const deformar=window.criarDeformador(tela,{x:80,y:420,w:930,h:570});
    f.drawImage(deformar((x,y)=>transformar(e,lado,{x,y})),0,0);
   }
   f.drawImage(partes.raizes,0,0);
  }else final=e.motor.renderizar(e.estado);
  // Apenas a região anatômica: cabeçalho, marca e assinatura vêm da conta.
  g.drawImage(final,80,420,930,720,80,420,930,720);e.valido=true;posicionar(e);notificar(e);
 }
 function agendar(e,mostrarSelecao=false){if(!e.quadro){const executar=()=>{e.quadro=0;renderizar(e)};e.quadro=requestAnimationFrame(()=>{if(mostrarSelecao)e.quadro=requestAnimationFrame(executar);else executar()})}}
 async function preparar(e){
  if(e.motor)return e.motor;if(e.carregando)return e.carregando;
  e.abrir.disabled=true;mensagem(e,'Preparando as tubas…');
  const criar=()=>window.endomapaCriarTubas(e.vista,e.fonte);
  const preparo=e.config.opcionais
   ? (motorHisterectomias ||= criar().catch(erro=>{motorHisterectomias=null;throw erro}))
   : criar();
  e.carregando=preparo.then(m=>{e.motor=m;renderizar(e);mensagem(e,'Escolha a alteração e o lado.');for(const outra of entradas.values())if(outra!==e&&outra.vista!=='coronal'&&!outra.carregando){outra.motor=null;selecionar(outra,null)}return m}).catch(err=>{mensagem(e,err.message);throw err}).finally(()=>{e.carregando=null;e.abrir.disabled=false});
  return e.carregando;
 }
 function fechar(e){e.painel.hidden=true;e.abrir.setAttribute('aria-expanded','false');selecionar(e,null)}
 function selecionar(e,tipo){
  if(e.tipo!==tipo)e.alternancia={};
  e.tipo=tipo;e.arraste=null;e.marcadores.replaceChildren();
  const inseridos=ladosInseridos(e);
  if(e.config.opcionais&&!inseridos.includes(e.lado))e.lado=inseridos.length===1?inseridos[0]:'ambos';
  const ativos=ladosSelecionados(e);
  for(const b of e.painel.querySelectorAll('[data-tuba-presenca]')){
   const valor=inseridos.length===2?'ambos':inseridos[0]||'nenhuma';
   b.setAttribute('aria-pressed',String(b.dataset.tubaPresenca===valor));
  }
  for(const b of e.painel.querySelectorAll('[data-tuba-acao]')){
   b.disabled=!ativos.length;
   b.setAttribute('aria-pressed',String(b.dataset.tubaAcao===tipo));
  }
  for(const b of e.painel.querySelectorAll('[data-tuba-lado]')){
   const lado=b.dataset.tubaLado;
   b.disabled=lado==='ambos'?inseridos.length!==2:!inseridos.includes(lado);
   b.setAttribute('aria-pressed',String(!b.disabled&&lado===e.lado));
  }
  if(tipo&&tipo!=='salpingectomia')for(const l of ativos){
   if(e.estado[l].removida)continue;
   if(tipo==='hidro'&&!e.estado[l].inserida)continue;
   if(tipo==='espessamento'&&!e.estado[l].espessamento.ativo)continue;
   for(const chave of tipo==='posicao'?[0,1,2,3]:['inicio','fim'])marcador(e,l,String(chave));
  }
  e.remover.hidden=!tipo;e.remover.textContent=tipo==='salpingectomia'?'Restaurar tuba':tipo==='posicao'?'Restaurar posição':`Remover ${{hidro:'hidrosalpinge',tubas:'obstrução',espessamento:'espessamento'}[tipo]||''}`;
  mensagem(e,({posicao:'Arraste 1, 2, 3 e 4. As pontas acompanham as ligações com o útero e o ovário.',hidro:'Hidrosalpinge: arraste I/T para definir o início e o término.',tubas:'Obstrução: arraste A/B para delimitar o trecho.',espessamento:'Espessamento: arraste I/T para delimitar o trecho.',salpingectomia:'Salpingectomia: tuba retirada no lado selecionado, com o ovário preservado.'})[tipo]||'Escolha a alteração e o lado.');
  if(tipo&&tipo!=='salpingectomia'&&ativos.every(l=>e.estado[l].removida))mensagem(e,'Tuba retirada. Selecione Salpingectomia e Restaurar tuba para voltar a editá-la.');
  if(e.config.opcionais){
   if(!inseridos.length)mensagem(e,'Escolha quais tubas inserir neste mapa.');
   else if(tipo==='posicao')mensagem(e,'Arraste os pontos 1, 2, 3 e 4 para ajustar o trajeto da tuba.');
  }
  posicionar(e);
 }
 function inserirTubas(e,escolha){
  if(!e.motor||ocupado())return;
  for(const l of e.config.lados){
   if(escolha==='ambos'||escolha===l)e.estado[l].presente=true;
   else delete e.estado[l].presente;
  }
  e.lado=escolha==='nenhuma'?'ambos':escolha;
  orgaosDaVista(e.vista)?.desativar();
  selecionar(e,null);
  renderizar(e);
 }
 function executar(e,tipo){
  if(!e.motor||ocupado())return;
  const antes=JSON.stringify(e.estado);
  orgaosDaVista(e.vista)?.desativar();window.endomapaUtero?.desativar();
  window.dispatchEvent(new Event('endomapa:alterar-tubas'));
  for(const l of ladosSelecionados(e)){
   const s=e.estado[l];
   if(tipo==='salpingectomia'){s.removida=true;continue}
   if(s.removida)continue;
   if(tipo==='hidro'&&!s.inserida){s.tubaAnterior=structuredClone(s.tuba);s.inserida=true;s.inicio=0;s.fim=100}
   if(tipo==='espessamento')s.espessamento.ativo=true;
  }
  selecionar(e,tipo);if(JSON.stringify(e.estado)!==antes){e.valido=false;agendar(e,true)}
 }
 function alternarLado(e,lado){
  if(ocupado()||e.lado===lado)return;
  const antes=JSON.stringify(e.estado);
  const tipo=e.tipo,anteriores=ladosSelecionados(e);
  e.lado=lado;
  if(!tipo||tipo==='posicao'){selecionar(e,tipo);return}
  const campos={hidro:['inserida','inicio','fim','tubaAnterior'],tubas:['tuba'],espessamento:['espessamento'],salpingectomia:['removida']}[tipo];
  const copiar=s=>Object.fromEntries(campos.map(k=>[k,structuredClone(s[k])]));
  const aplicar=(s,dados)=>{for(const k of campos){if(dados[k]===undefined)delete s[k];else s[k]=structuredClone(dados[k])}};
  const memoria=e.alternancia||(e.alternancia={});
  for(const l of anteriores)memoria[l]=copiar(e.estado[l]);
  const temAlteracao=s=>tipo==='hidro'?s.inserida:tipo==='tubas'?s.tuba.ativo:tipo==='espessamento'?s.espessamento.ativo:s.removida;
  const exemplo=memoria[anteriores.find(l=>temAlteracao(memoria[l]))||anteriores[0]];
  const novos=ladosSelecionados(e);
  for(const l of ladosInseridos(e)){const s=e.estado[l];
   if(novos.includes(l)){
    if(tipo!=='salpingectomia'&&s.removida)continue;
    if(!anteriores.includes(l)||(!temAlteracao(s)&&temAlteracao(exemplo))){
     const anterior=structuredClone(s.tuba);aplicar(s,memoria[l]&&temAlteracao(memoria[l])?memoria[l]:exemplo);
     if(tipo==='hidro')s.tubaAnterior=anterior;
    }
   }else if(tipo==='hidro'){s.inserida=false;s.inicio=0;s.fim=100;s.tubaAnterior=null}
   else if(tipo==='tubas')s.tuba=M.segmento();
   else if(tipo==='espessamento')s.espessamento={ativo:false,inicio:38,fim:60};
   else delete s.removida;
  }
  selecionar(e,tipo);if(JSON.stringify(e.estado)!==antes){e.valido=false;agendar(e,true)}
 }
 function ponto(e,l,chave){return transformar(e,l,e.motor.ponto(l,e.tipo,chave,e.estado))}
 function posicionar(e){
  if(!e.motor||!e.tela.clientWidth)return;const w=e.tela.clientWidth,h=e.tela.clientHeight,ocupados=[];
  for(const b of e.marcadores.children){const p=ponto(e,b.dataset.lado,b.dataset.chave),x=p.x/1086*w,y=p.y/1448*h;
   let desloc={x:0,y:0};const candidatos=[desloc];for(let n=1;n<=6;n++)for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1]])candidatos.push({x:dx*46*n,y:dy*46*n});
   desloc=candidatos.find(q=>x+q.x>=22&&x+q.x<=w-22&&y+q.y>=22&&y+q.y<=h-22&&!ocupados.some(o=>Math.abs(x+q.x-o.x)<44&&Math.abs(y+q.y-o.y)<44))||desloc;
   ocupados.push({x:x+desloc.x,y:y+desloc.y});b.style.left=p.x/1086*100+'%';b.style.top=p.y/1448*100+'%';b.style.marginLeft=desloc.x+'px';b.style.marginTop=desloc.y+'px';
   b.style.setProperty('--guia-comprimento',Math.hypot(desloc.x,desloc.y)+'px');b.style.setProperty('--guia-angulo',Math.atan2(-desloc.y,-desloc.x)+'rad');
  }
 }
 function definir(e,l,chave,valor){
  const s=e.tipo==='hidro'?e.estado[l]:e.tipo==='tubas'?e.estado[l].tuba:e.estado[l].espessamento;
  s[chave]=Math.round(Math.max(chave==='fim'?s.inicio:0,Math.min(chave==='inicio'?s.fim:100,valor)));if(e.tipo!=='hidro')s.ativo=true;agendar(e);posicionar(e);
 }
 function marcador(e,l,chave){
  const b=document.createElement('button');b.type='button';b.className='tubas-marcador '+(e.tipo==='posicao'?'posicao':e.tipo==='tubas'?'tuba':chave);b.dataset.lado=l;b.dataset.chave=chave;
  b.innerHTML=`<span>${e.tipo==='posicao'?Number(chave)+1:e.tipo==='tubas'?(chave==='inicio'?'A':'B'):(chave==='inicio'?'I':'T')}</span>`;
  b.setAttribute('aria-label',`${e.tipo==='posicao'?'Mover ponto '+(Number(chave)+1):chave==='inicio'?'Início':'Término'} da tuba ${l}. Arraste ou use as setas.`);
  b.onkeydown=ev=>{if(ocupado())return;if(ev.key==='Escape'){fechar(e);return}const d={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[ev.key];if(d===undefined&&ev.key!=='Home'&&ev.key!=='End')return;ev.preventDefault();ev.stopPropagation();
   if(e.tipo==='posicao'){const p=e.estado[l].posicao[Number(chave)],passo=ev.shiftKey?10:2;if(ev.key==='Home')e.motor.movimento.definir(l,e.estado[l].posicao,Number(chave),0,0);else if(d!==undefined)e.motor.movimento.definir(l,e.estado[l].posicao,Number(chave),p.x+(['ArrowLeft','ArrowRight'].includes(ev.key)?d*passo:0),p.y+(['ArrowUp','ArrowDown'].includes(ev.key)?-d*passo:0));agendar(e);posicionar(e)}
   else{const s=e.tipo==='hidro'?e.estado[l]:e.tipo==='tubas'?e.estado[l].tuba:e.estado[l].espessamento;definir(e,l,chave,ev.key==='Home'?0:ev.key==='End'?100:s[chave]+d)}
  };
  b.onpointerdown=ev=>{if(ocupado()||ev.button!==0||ev.isPrimary===false||e.arraste)return;e.arraste={id:ev.pointerId,x:ev.clientX,y:ev.clientY,p:ponto(e,l,chave),pose:{...e.estado[l].posicao[Number(chave)]}};b.setPointerCapture(ev.pointerId);ev.preventDefault();ev.stopPropagation()};
  b.onpointermove=ev=>{const a=e.arraste;if(a?.id!==ev.pointerId||ocupado())return;const r=e.tela.getBoundingClientRect(),dx=(ev.clientX-a.x)*1086/r.width,dy=(ev.clientY-a.y)*1448/r.height;
   if(e.tipo==='posicao'){const base=e.motor.ponto(l,e.tipo,chave,e.estado),antes=inverter(e,l,a.p,base),depois=inverter(e,l,{x:a.p.x+dx,y:a.p.y+dy},antes);e.motor.movimento.definir(l,e.estado[l].posicao,Number(chave),a.pose.x+depois.x-antes.x,a.pose.y+depois.y-antes.y);agendar(e);posicionar(e)}else{
    // Busca no trajeto exibido, incluindo o deslocamento ovariano.
    if(!a.caminho){a.caminho=[];const s=e.tipo==='hidro'?e.estado[l]:e.tipo==='tubas'?e.estado[l].tuba:e.estado[l].espessamento,antes=s[chave];for(let t=0;t<=100;t+=.25){s[chave]=t;a.caminho.push({t,...ponto(e,l,chave)})}s[chave]=antes;}
    definir(e,l,chave,window.endocartaPontoMaisProximo(a.caminho,a.p.x+dx,a.p.y+dy).t);
   }ev.preventDefault();
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=ev=>{if(e.arraste?.id===ev.pointerId)e.arraste=null};e.marcadores.append(b);
 }
 for(const [vista,config] of Object.entries(M.configs)){
  const mapa=document.querySelector(`[data-mapa-editor="${vista}"]`);if(!mapa)continue;const desenho=mapa.querySelector('.mapa-editor__desenho');
  let barra=mapa.querySelector('.mapa-editor__barra');if(!barra){barra=document.createElement('div');barra.className='mapa-editor__barra';desenho.before(barra)}
  const abrir=document.createElement('button');abrir.type='button';abrir.className='botao';abrir.dataset.alterarTubas=vista;abrir.textContent='Alterar tubas';abrir.setAttribute('aria-expanded','false');
  const ureteres=mapa.querySelector('[data-inserir-ureteres]');if(ureteres){ureteres.before(abrir);if(!config.opcionais)ureteres.parentElement.classList.add('com-tubas')}else barra.append(abrir);
  if(!config.lados.length||vista==='kissing-ovaries'){abrir.disabled=true;abrir.title=!config.lados.length?'Este modelo não contém tubas.':'Ajuste de tubas em preparação para este mapa.';continue}
  const painel=document.createElement('section');painel.className='tubas-painel';painel.hidden=true;painel.id='tubas-'+vista;abrir.setAttribute('aria-controls',painel.id);
  painel.innerHTML='<div class="tubas-alteracoes" role="group" aria-label="Alteração">'+[['posicao','Posição'],['hidro','Hidrosalpinge'],['espessamento','Espessamento'],['tubas','Obstrução'],['salpingectomia','Salpingectomia']].map(([v,t])=>`<button type="button" class="botao botao--secundario" data-tuba-acao="${v}" aria-pressed="false">${t}</button>`).join('')+'</div><div class="tubas-lados" role="group" aria-label="Lado">'+[['esquerda','Esquerda'],['direita','Direita'],['ambos','Ambas']].filter(([l])=>l==='ambos'?config.lados.length===2:config.lados.includes(l)).map(([l,t])=>`<button type="button" class="botao botao--secundario" data-tuba-lado="${l}">${t}</button>`).join('')+'</div><p role="status" aria-live="polite"></p><div class="tubas-restaurar"><button type="button" class="botao botao--secundario" data-tuba-remover hidden>Remover</button><button type="button" class="botao botao--secundario" data-tuba-restaurar>Restaurar tubas</button></div>';
  if(config.opcionais){
   const escolhas=document.createElement('div');escolhas.className='tubas-lados';
   escolhas.setAttribute('role','group');escolhas.setAttribute('aria-label','Tubas no mapa');
   for(const [valor,rotulo] of [['nenhuma','Nenhuma'],['direita','Direita'],['esquerda','Esquerda'],['ambos','Ambas']]){
    const botao=document.createElement('button');botao.type='button';botao.className='botao botao--secundario';
    botao.dataset.tubaPresenca=valor;botao.textContent=rotulo;botao.onclick=()=>inserirTubas(e,valor);escolhas.append(botao);
   }
   const titulo=document.createElement('p');titulo.textContent='Tubas no mapa';
   painel.prepend(titulo,escolhas);
  }
  desenho.before(painel);const tela=M.canvas();tela.className='mapa-editor__orgaos tubas-canvas';desenho.querySelector('.mapa-editor__orgaos')?.after(tela);if(!tela.parentElement)desenho.querySelector('[data-mapa-base]').after(tela);
  const marcadores=document.createElement('div');marcadores.className='tubas-marcadores';desenho.append(marcadores);
  const e={vista,config,mapa,desenho,painel,abrir,tela,marcadores,msg:painel.querySelector('[role="status"]'),remover:painel.querySelector('[data-tuba-remover]'),estado:M.inicial(vista),lado:config.lados.length===2?'ambos':config.lados[0],tipo:null,fonte:mapa.querySelector('[data-mapa-base]').dataset.srcVisitante};entradas.set(vista,e);
  abrir.onclick=async()=>{if(ocupado())return;if(window.endomapaCartografico?.ativo()){window.alert('Para alterar as tubas, volte ao mapa original.');return}if(!painel.hidden){fechar(e);return}for(const outra of entradas.values())if(outra!==e)fechar(outra);painel.hidden=false;abrir.setAttribute('aria-expanded','true');try{await preparar(e);selecionar(e,null)}catch{}};
  for(const b of painel.querySelectorAll('[data-tuba-acao]'))b.onclick=()=>executar(e,b.dataset.tubaAcao);
  for(const b of painel.querySelectorAll('[data-tuba-lado]'))b.onclick=()=>alternarLado(e,b.dataset.tubaLado);
  e.remover.onclick=()=>{if(ocupado()||!e.tipo)return;for(const l of ladosSelecionados(e)){const s=e.estado[l];if(e.tipo==='salpingectomia')delete s.removida;else if(e.tipo==='posicao')s.posicao=M.pose();else if(e.tipo==='hidro'){s.inserida=false;s.tuba=s.tubaAnterior||M.segmento();s.tubaAnterior=null;s.inicio=0;s.fim=100}else if(e.tipo==='tubas')s.tuba=M.segmento();else s.espessamento={ativo:false,inicio:38,fim:60}}renderizar(e);selecionar(e,null)};
  painel.querySelector('[data-tuba-restaurar]').onclick=()=>{if(!ocupado())restaurar(vista)};
  new ResizeObserver(()=>posicionar(e)).observe(desenho);
  desenho.addEventListener('pointerdown',ev=>{if(!ev.target.closest('.tubas-marcador'))selecionar(e,null)});
 }
 function restaurar(vista,dados){const e=entradas.get(vista);M.validar(vista,dados);if(!e)return;e.estado=structuredClone(dados||M.inicial(vista));e.valido=false;selecionar(e,null);if(e.motor)renderizar(e);else if(ativo(e))return preparar(e);else{e.tela.getContext('2d').clearRect(0,0,1086,1448);e.valido=true;notificar(e)}}
 window.endomapaTubas={
  estado:v=>{const e=entradas.get(v);return e&&ativo(e)?structuredClone(e.estado):undefined},validar:M.validar,
  alterado:v=>Boolean(entradas.get(v)&&ativo(entradas.get(v))),
  combinacaoPronta:v=>{const e=entradas.get(v);return !e||!ativo(e)||Boolean(e.motor)},
  ocupado:()=>restaurando||[...entradas.values()].some(e=>e.carregando),
  async aguardar(){await Promise.all([...entradas.values()].map(e=>e.carregando))},
  restaurar,restaurarTodas(vistas){const pendentes=[];restaurando=true;for(const e of entradas.values()){e.estado=structuredClone(vistas?.[e.vista]?.tubas||M.inicial(e.vista));e.valido=false;selecionar(e,null);if(e.motor)renderizar(e);else if(ativo(e))pendentes.push(e);else{e.tela.getContext('2d').clearRect(0,0,1086,1448);e.valido=true;notificar(e)}}if(!pendentes.length){restaurando=false;return Promise.resolve()}return (async()=>{for(const e of pendentes)await preparar(e)})().finally(()=>{restaurando=false})},
  desativar(){for(const e of entradas.values())selecionar(e,null)},
  fotografar(v){const e=entradas.get(v);if(!e||!ativo(e))return null;if(!e.motor&&!e.valido)throw Error('Aguarde o preparo das tubas.');if(e.motor)renderizar(e);const c=M.canvas(),g=c.getContext('2d');
   if(e.config.opcionais){
    const ovarios=orgaosDaVista(v);
    if(ovarios)g.drawImage(ovarios.fotografar(v),0,0);
   }
   g.drawImage(e.tela,0,0);return c},
  fotografarCombinacao(v){
   const e=entradas.get(v);if(!e||!ativo(e))return null;
   if(!e.motor)throw Error('Aguarde o preparo das tubas.');
   // Movimento simples usa a faixa original contínua, como os ovários do coronal.
   // Evita recortes de proteção fixos e a reconstrução pixel a pixel da imagem inteira.
   if(Object.values(e.estado).every(s=>s.removida||(!s.inserida&&!s.tuba.ativo&&!s.espessamento.ativo))){
    if(!e.faixasCombinacao){
     const fonte=M.canvas();fonte.getContext('2d').drawImage(e.motor.original,0,0);
     e.faixasCombinacao=Object.fromEntries(Object.keys(M.normal).map(l=>[l,window.criarFaixaTexturizada(fonte,M.normal[l],30,{x:180,y:450,w:730,h:450},{suavidade:2.3})]));
    }
    const frente=M.canvas();
    for(const l of Object.keys(M.normal)){if(e.estado[l].removida)continue;const converter=transformacao(e,l);frente.getContext('2d').drawImage(e.faixasCombinacao[l].desenhar((x,y)=>{const p=e.motor.movimento.deformar(l,{x,y},e.estado[l].posicao);return converter(p.x,p.y)}),0,0)}
    return {limpeza:null,frente,removidas:Object.keys(e.estado).filter(l=>e.estado[l].removida)};
   }
   const partes=e.motor.renderizar(e.estado,true),frente=M.canvas();
   for(const [lado,camada] of Object.entries(partes.camadas)){
    const fonte=M.canvas(),g=fonte.getContext('2d');g.drawImage(camada,0,0);
    g.save();g.beginPath();g.rect(lado==='esquerda'?0:550,0,lado==='esquerda'?550:536,1448);g.clip();g.drawImage(partes.raizes,0,0);g.restore();
    const chave=JSON.stringify([lado,window.endomapaUteroCoronal.estado(),orgaosDaVista(v)?.estado()]);
    e.malhasCombinacao ||= {};
    if(e.malhasCombinacao[lado]?.chave!==chave){
     const converter=transformacao(e,lado),triangulos=[],pontos=new Map();
     const ponto=(sx,sy)=>{const k=sx+','+sy;if(!pontos.has(k))pontos.set(k,{sx,sy,...converter(sx,sy)});return pontos.get(k)};
     for(let y=180;y<1150;y+=8)for(let x=80;x<1010;x+=8){const ps=[ponto(x,y),ponto(x+8,y),ponto(x+8,y+8),ponto(x,y+8)];triangulos.push([ps[0],ps[1],ps[2]],[ps[0],ps[2],ps[3]])}
     e.malhasCombinacao[lado]={chave,triangulos};
    }
    const {triangulos}=e.malhasCombinacao[lado];
    frente.getContext('2d').drawImage(window.criarDeformador(fonte,{x:80,y:150,w:930,h:1100})(triangulos),0,0);
   }
   return {limpeza:partes.limpeza,frente,removidas:Object.keys(e.estado).filter(l=>e.estado[l].removida)};
  },
  async prepararFonte(v,url){const e=entradas.get(v);e.fontes ||= new Map();if(e.motor&&!e.fontes.has(e.fonte))e.fontes.set(e.fonte,Promise.resolve(e.motor));if(!e.fontes.has(url))e.fontes.set(url,window.endomapaCriarTubas(v,url).catch(err=>{e.fontes.delete(url);throw err}));const m=await e.fontes.get(url);return ()=>{e.fonte=url;e.motor=m;e.faixasCombinacao=null;e.malhasCombinacao=null;renderizar(e)}},
  preparar:async v=>preparar(entradas.get(v))
 };
 for(const tipo of ['endomapa:ovario-movido','endomapa:orgaos-redesenhados'])window.addEventListener(tipo,ev=>{const e=entradas.get(ev.detail?.vista||'coronal');if(e?.motor)renderizar(e);else if(e&&ativo(e))preparar(e).catch(()=>{})});
 window.addEventListener('endomapa:utero-movido',ev=>{if(ev.detail?.vista==='coronal'){const e=entradas.get('coronal');if(e){if(e.motor&&!window.endomapaUteroCoronal?.alterado('coronal'))renderizar(e);else posicionar(e);}}});
 for(const tipo of ['endomapa:vistas-alteradas','endomapa:movimentar-ovarios','endomapa:movimentar-utero'])window.addEventListener(tipo,()=>window.endomapaTubas.desativar());
 window.addEventListener('endomapa:perfil-carregado',ev=>{if(conta!==ev.detail.id)window.endomapaTubas.restaurarTodas({}).catch(()=>{});conta=ev.detail.id});
})();
