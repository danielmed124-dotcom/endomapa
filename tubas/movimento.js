// Deformação local da composição existente; não gera uma nova ilustração.
window.criarMovimentoTubas=function(tubas,fundo,camadas,recortes,fundoMovimento,opcoes={}){
 const W=1086,H=1448,lados=opcoes.lados||['direita','esquerda'],nos=[0,.02,.18,.40,.64,.82,.94,1];
 const suave=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
 const criar=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
 let fundoPixels,orgaos;
 if(!opcoes.opcionais){
  const fg=criar().getContext('2d');fg.drawImage(fundoMovimento,0,0,W,H);
  fundoPixels=fg.getImageData(0,0,W,H).data;orgaos=tubas.orgaos();
 }
 const caminhos=Object.fromEntries(lados.map(l=>[l,Array.from({length:201},(_,i)=>({...tubas.ponto(l,i/2),t:i/200}))]));
 // Recortes da imagegen fornecem somente a seleção. A textura continua sendo
 // a da montagem original. Corrige a ampliação feita pela ferramenta.
 const registro={esquerda:{sx:158,sy:241,sw:578,sh:968,x:183,y:468,w:232,h:386},direita:{sx:279,sy:153,sw:725,sh:1082,x:683,y:473,w:251,h:404}};
 const recortesHidro={};
 for(const lado of opcoes.opcionais?[]:lados){
  const tela=criar(),g=tela.getContext('2d'),r=registro[lado];
  g.drawImage(recortes[lado],r.sx,r.sy,r.sw,r.sh,r.x,r.y,r.w,r.h);
  // Descarta apenas ruído quase transparente exterior da geração.
  const dados=g.getImageData(0,0,W,H);for(let i=3;i<dados.data.length;i+=4)if(dados.data[i]<20)dados.data[i]=0;g.putImageData(dados,0,0);
  recortesHidro[lado]={original:tela,motor:window.criarHidrosalpingeAfilada(tela,criar(),lado,lado,lado==='direita'?{x:656,y:455,w:286,h:452}:{x:167,y:455,w:269,h:430})};
 }
 const regiao=l=>opcoes.areas?.[l]||(l==='direita'?{x:640,y:450,w:330,h:460}:{x:130,y:450,w:330,h:450});
 const ativo=pose=>pose.some(p=>p.x||p.y);
 const proximosFixos=Object.fromEntries(lados.map(l=>[l,new Float64Array(W*H).fill(NaN)]));
 function maisProximo(lado,p){
  const indice=Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<W&&p.y>=0&&p.y<H?p.y*W+p.x:-1;
  if(indice>=0&&!Number.isNaN(proximosFixos[lado][indice]))return proximosFixos[lado][indice];
  let melhor=0,dist=Infinity;
  const ps=caminhos[lado];
  for(let i=1;i<ps.length;i++){
   const a=ps[i-1],b=ps[i],dx=b.x-a.x,dy=b.y-a.y;
   const u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
   const d=(p.x-a.x-u*dx)**2+(p.y-a.y-u*dy)**2;
   if(d<dist){dist=d;melhor=a.t+(b.t-a.t)*u}
  }
  if(indice>=0)proximosFixos[lado][indice]=melhor;
  return melhor;
 }
 function deslocamento(t,pose){
  const ts=[0,...nos.slice(2,6),.94,1],pontos=[{x:0,y:0},...pose,{x:0,y:0},{x:0,y:0}];
  let i=1;while(i<ts.length-1&&t>ts[i])i++;
  const h=ts[i]-ts[i-1],u=(t-ts[i-1])/h,a=pontos[i-1],b=pontos[i];
  const derivada=(j,k)=>j>=5||j===0?0:(pontos[j+1][k]-pontos[j-1][k])/(ts[j+1]-ts[j-1]);
  const ler=k=>(2*u**3-3*u*u+1)*a[k]+(u**3-2*u*u+u)*h*derivada(i-1,k)+(-2*u**3+3*u*u)*b[k]+(u**3-u*u)*h*derivada(i,k);
  return{x:ler('x'),y:ler('y')};
 }
 function deformar(lado,p,pose){
  if(!ativo(pose))return{x:p.x,y:p.y};
  return transformar(lado,p,maisProximo(lado,p),pose);
 }
 // Gira a seção transversal sem reduzir sua largura quando o eixo se inclina.
 const geometriasFixas=Object.fromEntries(lados.map(l=>[l,new Map()]));
 function transformar(lado,p,t,pose){
  const cache=geometriasFixas[lado];
  let geometria=cache.get(t);
  if(!geometria){geometria={centro:tubas.ponto(lado,t*100),a:tubas.ponto(lado,Math.max(0,t-.002)*100),b:tubas.ponto(lado,Math.min(1,t+.002)*100)};cache.set(t,geometria)}
  const {centro,a,b}=geometria;
  const d=deslocamento(t,pose),da=deslocamento(Math.max(0,t-.002),pose),db=deslocamento(Math.min(1,t+.002),pose);
  const ang=Math.atan2(b.y+db.y-a.y-da.y,b.x+db.x-a.x-da.x)-Math.atan2(b.y-a.y,b.x-a.x);
  const co=Math.cos(ang),si=Math.sin(ang),x=p.x-centro.x,y=p.y-centro.y;
  return{x:centro.x+d.x+x*co-y*si,y:centro.y+d.y+x*si+y*co};
 }
 function ponto(lado,indice,pose){
  const p=tubas.ponto(lado,nos[indice+2]*100);return{x:p.x+pose[indice].x,y:p.y+pose[indice].y};
 }
 function definir(lado,pose,indice,x,y){
  if(![0,1,2,3].includes(indice)||!Number.isFinite(x)||!Number.isFinite(y))return;
  const tamanho=Math.hypot(x,y),f=tamanho>260?260/tamanho:1,anterior={...pose[indice]},alvo={x:x*f,y:y*f};
  // Permite girar para cima, mas rejeita o colapso local do eixo.
  for(let tentativa=0;tentativa<8;tentativa++){
   const peso=2**(-tentativa);pose[indice]={x:anterior.x+(alvo.x-anterior.x)*peso,y:anterior.y+(alvo.y-anterior.y)*peso};
   let valido=true;
   for(let i=1;i<caminhos[lado].length;i++){
    const a=caminhos[lado][i-1],b=caminhos[lado][i],da=deslocamento(a.t,pose),db=deslocamento(b.t,pose),dx=b.x-a.x,dy=b.y-a.y;
    if(Math.hypot(dx+db.x-da.x,dy+db.y-da.y)<.2*Math.hypot(dx,dy)){valido=false;break}
   }
   if(valido)return;
  }
  pose[indice]=anterior;
 }
 const mapas={};
 const passo=opcoes.opcionais?8:4;
 for(const lado of lados){
  const a=regiao(lado),lista=[],vertices=new Map();
  const vertice=(x,y)=>{const chave=y*W+x;if(!vertices.has(chave))vertices.set(chave,{x,y,t:maisProximo(lado,{x,y})});return vertices.get(chave)};
  for(let y=a.y;y<a.y+a.h;y+=passo)for(let x=a.x;x<a.x+a.w;x+=passo){
   const fimX=x+passo,fimY=y+passo;
   const ps=[[x,y],[fimX,y],[fimX,fimY],[x,fimY]].map(([x,y])=>vertice(x,y));
   lista.push([ps[0],ps[1],ps[2]],[ps[0],ps[2],ps[3]]);
  }
  mapas[lado]=lista;
 }
 function protegido(x,y,protegerUtero=true){
  const i=(y*W+x)*4;
  let peso=protegerUtero?orgaos[i+3]/255:0;
  // Perto da raiz, a máscara do ligamento incluía um pedaço da tuba antiga.
  // Libera esse pedaço para girar; o ponto de inserção continua fixo.
  for(const lado of lados){const p=caminhos[lado][0];peso*=suave((Math.hypot(x-p.x,y-p.y)-30)/20)}
  if(protegerUtero&&(opcoes.utero?opcoes.utero(x,y):(x>=435&&x<=652&&y>=450&&y<=820)))peso=1;
  for(const lado of lados){
   const p=caminhos[lado][0],d=Math.hypot(x-p.x,y-p.y);peso=Math.max(peso,1-suave((d-2)/8));
   const fim=caminhos[lado].at(-1);peso=Math.max(peso,1-suave((Math.hypot(x-fim.x,y-fim.y)-14)/6));
  }
  return peso;
 }
 const protecao=opcoes.opcionais?null:new Float32Array(W*H);
 const protecaoFrente=opcoes.opcionais?null:new Float32Array(W*H);
 // A proteção da fonte impede extrair o útero junto com a tuba.
 // No destino, a tuba pode passar à frente dele sem um corte retangular.
 if(!opcoes.opcionais)for(let y=420;y<1000;y++)for(let x=120;x<990;x++){
  protecao[y*W+x]=protegido(x,y);
  protecaoFrente[y*W+x]=protegido(x,y,false);
 }
 function mascara(lado,e,tecido=false){
  const tela=criar(),g=tela.getContext('2d');
  g.lineCap='round';g.lineJoin='round';g.strokeStyle='#fff';g.fillStyle='#fff';
  const agrupar=e.inserida||e.espessamento.ativo;
  if(!agrupar)g.filter=tecido?'blur(.6px)':'blur(9px)';
  // Limpeza inclui o fundo sombreado; o recorte móvel contém só o corpo da tuba.
  g.lineWidth=tecido?32:100;g.beginPath();let anteriorRecorte;
  caminhos[lado].forEach((p,i)=>{
   let x=p.x,y=p.y;
   if(tecido&&lado==='direita'&&!opcoes.trajetoProprio){
    const a=caminhos[lado][Math.max(0,i-1)],b=caminhos[lado][Math.min(200,i+1)],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;
    // Centraliza no tecido, usando apenas a normal como no recorte esquerdo.
    // O eixo de controle direito passa abaixo do centro da ilustração na raiz.
    const d=(12-6*suave((p.t-.1)/.25))*suave(p.t/.025)*suave((1-p.t)/.15);
    x+=dy/l*d;y-=dx/l*d;
   }
   if(tecido&&lado==='direita'){
    if(anteriorRecorte){g.lineWidth=32-6*suave(p.t/.025)*(1-suave((p.t-.20)/.15));g.beginPath();g.moveTo(anteriorRecorte.x,anteriorRecorte.y);g.lineTo(x,y);g.stroke()}
    anteriorRecorte={x,y};
   }else if(i)g.lineTo(x,y);else g.moveTo(x,y);
  });if(!(tecido&&lado==='direita'))g.stroke();
  if(tecido&&e.espessamento.ativo){
   const esp=e.espessamento,ps=[];
   for(let i=0;i<=150;i++)ps.push(tubas.ponto(lado,esp.inicio+(esp.fim-esp.inicio)*i/150));
   const comprimento=ps.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-ps[i].x,p.y-ps[i].y),0);
   for(let i=0;i<ps.length;i++){
    const u=i/150,p=ps[i],a=ps[Math.max(0,i-1)],b=ps[Math.min(150,i+1)],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;
    let x=p.x,y=p.y;
    if(lado==='direita'){const d=6*suave(u/.15)*suave((1-u)/.15),sup=1-suave((p.y-485)/140);x+=dy/l*d+14*sup;y-=dx/l*d+4*sup}
    const tr=Math.min(48,comprimento*.35)||1,raio=14+8*suave(u*comprimento/tr)*suave((1-u)*comprimento/tr);
    g.beginPath();g.arc(x,y,raio,0,Math.PI*2);g.fill();
   }
  }
  // Suaviza a máscara pronta uma vez, não cada seção individual do trajeto.
  if(agrupar){const suavizada=criar(),sg=suavizada.getContext('2d');sg.filter=tecido?'blur(.6px)':'blur(9px)';sg.drawImage(tela,0,0);g.clearRect(0,0,W,H);g.drawImage(suavizada,0,0);}
  if(e.inserida){
   if(tecido){
    // Mantém o eixo estreito da tuba nas transições, evitando interrupções
    // entre o segmento normal e uma dilatação parcial.
    g.save();g.filter='none';
    const r=recortesHidro[lado];g.drawImage(opcoes.trajetoProprio||opcoes.nativas?.includes(lado)?camadas[lado].motor.desenhar(e.inicio,e.fim):(e.inicio===0&&e.fim===100?r.original:r.motor.desenhar(e.inicio,e.fim)),0,0);g.restore();
   }else{
    // Uma única máscara da dilatação: evita centenas de desfocagens sobrepostas.
    g.filter='blur(9px)';g.beginPath();for(const p of camadas[lado].motor.secoes(e.inicio,e.fim)){g.moveTo(p.xFinal+p.raioFinal+5,p.yFinal);g.arc(p.xFinal,p.yFinal,p.raioFinal+5,0,Math.PI*2)}g.fill();g.filter='none';
   }
  }
  const a=regiao(lado),m=g.getImageData(a.x,a.y,a.w,a.h);
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){
   const X=x+a.x,Y=y+a.y,j=Y*W+X;
   // O modelo dilatado já contém tecido da tuba à frente do ovário.
   // Cortá-lo pela elipse do ovário abre uma falha ao mover a dilatação.
   let p=protecao[j];
   if(e.inserida&&!(opcoes.utero?opcoes.utero(X,Y):(X>=435&&X<=652&&Y>=450&&Y<=820))){
    p=0;for(const l of lados){const q=caminhos[l][0],fim=caminhos[l].at(-1);p=Math.max(p,1-suave((Math.hypot(X-q.x,Y-q.y)-2)/8),1-suave((Math.hypot(X-fim.x,Y-fim.y)-14)/6))}
   }
   if(e.removida)p=(opcoes.utero?opcoes.utero(X,Y):(X>=435&&X<=652&&Y>=450&&Y<=820))?1:0;
   m.data[(y*a.w+x)*4+3]*=1-p;
  }
  return{a,m};
 }
 const recortesProntos={};
 function prepararRecorte(lado,e){
  const chave=JSON.stringify([e.inserida,e.inicio,e.fim,e.espessamento,e.removida]);
  if(recortesProntos[lado]?.chave===chave)return recortesProntos[lado];
  const {a,m}=mascara(lado,e),recorte=e.removida?m:mascara(lado,e,true).m,raiz=caminhos[lado][0],pixels=[];
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){
   const k=(y*a.w+x)*4,alfa=m.data[k+3];if(!alfa)continue;
   const origem={x:x+a.x,y:y+a.y},perto=1-suave((Math.hypot(origem.x-raiz.x,origem.y-raiz.y)-25)/25);
   pixels.push({i:(origem.y*W+origem.x)*4,alfa,tecido:Math.min(alfa,recorte.data[k+3]),origem,perto,t:perto||opcoes.limpezaLocal?maisProximo(lado,origem):0});
  }
  // A interpolação lê os vizinhos: inclui margem para não descartar bordas.
  const triangulos=e.removida?[]:mapas[lado].filter(triangulo=>{
   const x0=Math.max(a.x,Math.min(...triangulo.map(p=>p.x))-1),x1=Math.min(a.x+a.w-1,Math.max(...triangulo.map(p=>p.x))+1);
   const y0=Math.max(a.y,Math.min(...triangulo.map(p=>p.y))-1),y1=Math.min(a.y+a.h-1,Math.max(...triangulo.map(p=>p.y))+1);
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=((y-a.y)*a.w+x-a.x)*4+3;if(m.data[k]&&recorte.data[k])return true}
   return false;
  });
  return recortesProntos[lado]={chave,pixels,triangulos};
 }
 function aplicar(ctx,estados,separar=false){
  if(!separar&&!lados.some(l=>ativo(estados[l].posicao)||estados[l].removida))return;
  const camadasMoveis={};
  const original=ctx.getImageData(0,0,W,H),composicao=new Uint8ClampedArray(original.data),pixelsLimpeza=separar?new Uint8ClampedArray(W*H*4):null;
  for(const lado of lados){
   const e=estados[lado];
   if(!separar&&!ativo(e.posicao)&&!e.removida)continue;
   const {pixels,triangulos}=prepararRecorte(lado,e),fonte=new Uint8ClampedArray(W*H*4);
   // Extrai a tuba com seus achados, preservando ovários e inserções.
   for(const {i,alfa,tecido,origem,perto,t} of pixels){
    const destino=perto||opcoes.limpezaLocal?transformar(lado,origem,t,e.posicao):origem;
    // Não troca pelo fundo limpo a raiz que permanece no mesmo lugar.
    const pesoMovimento=suave(Math.hypot(destino.x-origem.x,destino.y-origem.y)/4);
    const limpeza=alfa/255*(separar||e.removida?1:opcoes.limpezaLocal?pesoMovimento:(1-perto+perto*pesoMovimento));
    if(pixelsLimpeza){for(let c=0;c<3;c++)pixelsLimpeza[i+c]=fundoPixels[i+c];pixelsLimpeza[i+3]=Math.max(pixelsLimpeza[i+3],Math.round(limpeza*255));}
    for(let c=0;c<3;c++){fonte[i+c]=original.data[i+c];composicao[i+c]=composicao[i+c]*(1-limpeza)+fundoPixels[i+c]*limpeza}
    fonte[i+3]=tecido;
   }
   if(e.removida)continue;
   const camada=new Uint8ClampedArray(W*H*4);
   const verticesMovidos=new Map();
   const moverVertice=p=>{if(!verticesMovidos.has(p))verticesMovidos.set(p,{sx:p.x,sy:p.y,...transformar(lado,p,p.t,e.posicao)});return verticesMovidos.get(p)};
   for(const triangulo of triangulos){
    const [a,b,c]=triangulo.map(moverVertice);
    const den=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(den)<.001)continue;
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(W-1,Math.ceil(Math.max(a.x,b.x,c.x)));
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(H-1,Math.ceil(Math.max(a.y,b.y,c.y)));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const u=((b.y-c.y)*(x+.5-c.x)+(c.x-b.x)*(y+.5-c.y))/den,v=((c.y-a.y)*(x+.5-c.x)+(a.x-c.x)*(y+.5-c.y))/den,z=1-u-v;
     if(u<-.00001||v<-.00001||z<-.00001)continue;
     const sx=u*a.sx+v*b.sx+z*c.sx-.5,sy=u*a.sy+v*b.sy+z*c.sy-.5,ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;
     if(ix<0||iy<0||ix>=W-1||iy>=H-1)continue;
     const j=(iy*W+ix)*4,indices=[j,j+4,j+W*4,j+W*4+4],pesos=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy],dest=(y*W+x)*4;
     let alfa=0,r=0,g=0,az=0;
     for(let k=0;k<4;k++){const q=indices[k],peso=pesos[k]*fonte[q+3];alfa+=peso;r+=fonte[q]*peso;g+=fonte[q+1]*peso;az+=fonte[q+2]*peso}
     if(alfa<.5||alfa<camada[dest+3])continue;
     camada[dest]=r/alfa;camada[dest+1]=g/alfa;camada[dest+2]=az/alfa;camada[dest+3]=alfa;
    }
   }
   if(separar){const tela=criar();tela.getContext('2d').putImageData(new ImageData(camada,W,H),0,0);camadasMoveis[lado]=tela;continue}
   for(let i=0;i<camada.length;i+=4){
    const alfa=camada[i+3]/255;if(!alfa)continue;
    for(let c=0;c<3;c++)composicao[i+c]=composicao[i+c]*(1-alfa)+camada[i+c]*alfa;
   }
  }
  if(separar){
   const fundo=criar(),raizes=criar(),r=raizes.getContext('2d'),fixas=r.createImageData(W,H);
   for(const lado of lados){if(estados[lado].removida)continue;const p=caminhos[lado][0];for(let y=Math.floor(p.y-20);y<=p.y+20;y++)for(let x=Math.floor(p.x-20);x<=p.x+20;x++){
    const peso=1-suave((Math.hypot(x-p.x,y-p.y)-3)/15),i=(y*W+x)*4;if(!peso)continue;
    fixas.data[i]=original.data[i];fixas.data[i+1]=original.data[i+1];fixas.data[i+2]=original.data[i+2];fixas.data[i+3]=peso*255;
   }}r.putImageData(fixas,0,0);
   const limpeza=criar();limpeza.getContext('2d').putImageData(new ImageData(pixelsLimpeza,W,H),0,0);
   original.data.set(composicao);fundo.getContext('2d').putImageData(original,0,0);return{fundo,raizes,limpeza,camadas:camadasMoveis};
  }
  // Somente as fixações continuam protegidas; tubas passam à frente dos ovários e ligamentos; o útero fica na base.
  for(let j=0;j<protecaoFrente.length;j++)if(protecaoFrente[j]){
   const lado=j%W<W/2?'esquerda':'direita';if(estados[lado]?.removida)continue;
   for(let c=0;c<3;c++)composicao[j*4+c]=composicao[j*4+c]*(1-protecaoFrente[j])+original.data[j*4+c]*protecaoFrente[j];
  }
  original.data.set(composicao);ctx.putImageData(original,0,0);
 }
 const sobreposicoes={};
 function suavizarSombraDireita(ctx,secoes){
  if(!secoes.some(p=>p.t<.2&&p.k>.6))return;
  const x=670,y=473,w=84,h=75;
  const mascara=Object.assign(document.createElement('canvas'),{width:w,height:h});
  const g=mascara.getContext('2d');
  g.translate(-x,-y);g.lineWidth=19;g.lineCap='round';g.filter='blur(2px)';
  // Faixa escura da textura de origem, conferida na exportação em tamanho original.
  g.stroke(new Path2D('M 686 487 C 695 491 703 497 711 505 C 722 515 726 525 733 535'));
  const pesos=g.getImageData(0,0,w,h).data;
  const quadro=ctx.getImageData(x,y,w,h),pixels=quadro.data;
  for(let i=0;i<pixels.length;i+=4){
   const sombra=1-suave((pixels[i]-150)/48);
   pixels[i+3]*=1-pesos[i+3]/255*sombra;
  }
  ctx.putImageData(quadro,x,y);
 }
 function isolarTecido(lado,e,fonte){
  const a=regiao(lado),mascara=criar(),g=mascara.getContext('2d');
  g.fillStyle='#fff';g.filter='blur(1.6px)';
  const eixo=caminhos[lado],hidro=camadas[lado].motor;
  const esp=e.espessamento;
  g.beginPath();
  eixo.forEach((p,i)=>{
   if(e.inserida&&hidro.perfil(p.t,e.inicio,e.fim)>.12)return;
   const a=eixo[Math.max(0,i-1)],b=eixo[Math.min(eixo.length-1,i+1)];
   const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;
   const ajuste=lado==='direita'?(12-6*suave((p.t-.1)/.25))*suave(p.t/.025)*suave((1-p.t)/.15):0;
   const margem=esp.ativo?suave((p.t*100-esp.inicio)/4)*suave((esp.fim-p.t*100)/4):0;
   const raio=10.5+7*margem,x=p.x+dy/l*ajuste,y=p.y-dx/l*ajuste;
   g.moveTo(x+raio,y);g.arc(x,y,raio,0,Math.PI*2);
  });
  const secoes=e.inserida?hidro.secoes(e.inicio,e.fim):[];
  for(const p of secoes){
   // As sombras das duas texturas caem em bordas diferentes do trajeto.
   const volume=suave((p.raioFinal-14)/19);
   const curvaFinal=suave((p.t-.68)/.23),pontaInicial=1-suave(p.t/.22);
   const curvaExternaEsquerda=suave((p.t-.32)/.09)*(1-suave((p.t-.56)/.10));
   const aberturaDireita=suave(p.t/.025)*(1-suave((p.t-.13)/.065));
   const margem=4+5*volume;
   const bordaPositiva=lado==='direita'
    ? margem+8*(1-curvaFinal)*volume+12*pontaInicial+9*aberturaDireita
    : margem+8*volume+9*curvaExternaEsquerda;
   const bordaNegativa=lado==='direita'
    ? margem+10*curvaFinal*volume
    : margem+5*curvaFinal*volume;
   const positiva=Math.max(8,p.raioFinal-bordaPositiva),negativa=Math.max(8,p.raioFinal-bordaNegativa);
   const raio=(positiva+negativa)/2,deslocamento=(positiva-negativa)/2;
   const x=p.xFinal+p.nfx*deslocamento,y=p.yFinal+p.nfy*deslocamento;
   g.moveTo(x+raio,y);g.arc(x,y,raio,0,Math.PI*2);
  }
  g.fill();
  const ctx=fonte.getContext('2d');
  ctx.globalCompositeOperation='destination-in';ctx.drawImage(mascara,0,0);
  if(lado==='direita'&&secoes.length)suavizarSombraDireita(ctx,secoes);
  const alfa=ctx.getImageData(a.x,a.y,a.w,a.h).data;
  const malha=mapas[lado].filter(([p,q,r])=>{
   const esquerda=Math.max(a.x,Math.min(p.x,q.x,r.x)-1),topo=Math.max(a.y,Math.min(p.y,q.y,r.y)-1);
   const direita=Math.min(a.x+a.w-1,Math.max(p.x,q.x,r.x)+1),base=Math.min(a.y+a.h-1,Math.max(p.y,q.y,r.y)+1);
   for(let y=topo;y<=base;y++)for(let x=esquerda;x<=direita;x++)
    if(alfa[((y-a.y)*a.w+x-a.x)*4+3])return true;
   return false;
  });
  return {fonte,malha,deformador:null};
 }
 function sobrepor(estado,criarFonte,transformacaoOvariana,ovarios){
  const visiveis={};
  for(const lado of lados){
   const e=estado[lado];if(!e.presente||e.removida)continue;
   const chave=JSON.stringify([e.inserida,e.inicio,e.fim,e.tuba,e.espessamento]);
   if(sobreposicoes[lado]?.chave!==chave)
    sobreposicoes[lado]={chave,...isolarTecido(lado,e,criarFonte(lado,e))};
   const recorte=sobreposicoes[lado],ovario=ovarios?.[lado==='direita'?'direito':'esquerdo'];
   if(!ativo(e.posicao)&&!ovario?.x&&!ovario?.y){visiveis[lado]=recorte.fonte;continue}
   const posicao=JSON.stringify([e.posicao,ovario?.x||0,ovario?.y||0]);
   if(recorte.posicao!==posicao){
    const converter=transformacaoOvariana(lado),vertices=new Map();
    const vertice=p=>{
     if(!vertices.has(p)){
      const q=ativo(e.posicao)?transformar(lado,p,p.t,e.posicao):p;
      vertices.set(p,{sx:p.x,sy:p.y,...converter(q.x,q.y)});
     }
     return vertices.get(p);
    };
    recorte.deformador ||= window.criarDeformador(recorte.fonte,regiao(lado));
    recorte.posicionada=recorte.deformador(recorte.malha.map(triangulo=>triangulo.map(vertice)));
    recorte.posicao=posicao;
   }
   visiveis[lado]=recorte.posicionada;
  }
  return visiveis;
 }
 return{aplicar,ponto,deformar,definir,ativo,sobrepor};
};
