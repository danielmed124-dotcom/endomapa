'use strict';
const root='assets/', models=['mioma-1-referencia.png','mioma-2-referencia.png','mioma-3-referencia.png'];
const configs={
 coronal:{file:'mapa-base-coronal-aberto-visitante.png',start:[475,530],paths:[[[405,455],[450,467],[477,488],[493,535],[513,580],[535,630],[542,691],[550,740]],[[695,455],[650,469],[624,490],[605,535],[587,580],[566,630],[559,690],[550,740]],[[405,455],[470,450],[550,463],[630,450],[695,455]]],normals:[-1,1,1],area:[405,390,290,365],
 outline:[[432,451],[461,423],[503,400],[550,392],[600,401],[647,426],[674,452],[679,480],[667,530],[649,570],[625,609],[611,652],[615,683],[606,730],[578,765],[524,765],[499,730],[487,685],[495,652],[477,610],[454,570],[438,530],[425,480]]},
 sagital:{file:'mapa-base-sagital-novo-visitante-suave.png',start:[548,470],paths:[[[506,497],[520,489],[555,500],[590,518],[620,540],[645,568],[663,601],[673,637],[683,673],[704,690]],[[506,497],[520,509],[555,525],[586,542],[611,562],[633,591],[650,628],[657,668],[655,690]]],normals:[1,-1],area:[430,415,310,285],
 outline:[[440,461],[453,440],[480,423],[519,420],[558,430],[602,449],[644,480],[679,518],[709,566],[730,612],[724,653],[707,686],[689,696],[671,678],[661,651],[651,683],[632,697],[615,696],[601,682],[593,650],[577,622],[549,591],[512,567],[475,551],[449,535],[435,508],[432,488]]}
};
const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d',{willReadFrequently:true}),base=document.createElement('canvas'),bc=base.getContext('2d',{willReadFrequently:true});
let vista='coronal',pos=[...configs.coronal.start],size=90,model=0,enabled=true,images=[],bases={},source=null,frame=0,loadId=0,wall=null,direction=1,masks=[],previousPos=null,blocked=new Map();
const load=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src;});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
function closest(paths,x,y){
 let best={d:Infinity};
 for(const path of paths)for(let i=1;i<path.length;i++){
  const [ax,ay]=path[i-1],[bx,by]=path[i],dx=bx-ax,dy=by-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1),px=ax+t*dx,py=ay+t*dy,d=Math.hypot(x-px,y-py);
  if(d<best.d)best={x:px,y:py,d,dx,dy};
 }
 return best;
}
/* Mantém a mesma parede durante a entrada. A silhueta vem do
   canal de transparência do próprio mioma, em vez de um círculo. */
function getWall(cfg,x,y,index,dir=1){
 const c=closest([cfg.paths[index]],x,y),len=Math.hypot(c.dx,c.dy),sign=cfg.normals[index]*dir;
 c.index=index;c.tx=c.dx/len;c.ty=c.dy/len;c.ux=-c.ty*sign;c.uy=c.tx*sign;
 c.direction=dir;
 c.signed=(x-c.x)*c.ux+(y-c.y)*c.uy;
 return c;
}
function getMask(im){
 const cv=document.createElement('canvas');cv.width=96;cv.height=96;
 const g=cv.getContext('2d');g.drawImage(im,0,0,96,96);
 const a=g.getImageData(0,0,96,96).data,points=[];
 for(let y=0;y<96;y++)for(let x=0;x<96;x++)if(a[(y*96+x)*4+3]>100)points.push([(x+.5)/96-.5,(y+.5)/96-.5]);
 return points;
}
function profile(c,width,height){
 const r=Math.hypot(width,height)/2,step=2,limit=Math.ceil(r/step)+3,far=new Float32Array(2*limit+1).fill(-Infinity);
 const centerQ=(pos[0]-c.x)*c.tx+(pos[1]-c.y)*c.ty,centerN=c.signed;
 let min=Infinity,max=-Infinity;
 for(const [x,y] of masks[model]){
  const q=x*width*c.tx+y*height*c.ty,n=x*width*c.ux+y*height*c.uy,k=Math.round(q/step)+limit;
  far[k]=Math.max(far[k],n);min=Math.min(min,n);max=Math.max(max,n);
 }
 let first=far.findIndex(Number.isFinite),last=far.length-1;while(last>=0&&!Number.isFinite(far[last]))last--;
 for(let i=first+1;i<last;i++)if(!Number.isFinite(far[i]))far[i]=(far[i-1]+far.slice(i+1).find(Number.isFinite))/2;
 return {min,max,r,at(q,n){
  const i=(q-centerQ)/step+limit,j=Math.floor(i),f=i-j;
  // Sem margem artificial, que na V3 podia deixar uma pequena linha branca
  // aparente fora da silhueta quando a lesão já ultrapassava o limite.
  const shift=k=>Number.isFinite(far[k])?Math.max(0,centerN+far[k]-n)*smooth(Math.min(k-first,last-k)/4):0;
  const value=k=>(shift(k-2)+2*shift(k-1)+3*shift(k)+2*shift(k+1)+shift(k+2))/9;
  return value(j)*(1-f)+value(j+1)*f;
 }};
}
function wallOffset(cfg,c,q){
 let n=0,d=Infinity;const path=cfg.paths[c.index];
 for(let i=1;i<path.length;i++){
  const [ax,ay]=path[i-1],[bx,by]=path[i];
  const aq=(ax-c.x)*c.tx+(ay-c.y)*c.ty,bq=(bx-c.x)*c.tx+(by-c.y)*c.ty;
  if(Math.abs(bq-aq)<.01)continue;
  const t=clamp((q-aq)/(bq-aq),0,1),err=Math.abs(q-(aq+t*(bq-aq)));
  if(err<d){d=err;n=(ax+(bx-ax)*t-c.x)*c.ux+(ay+(by-ay)*t-c.y)*c.uy;}
 }
 return n;
}
function sectionLimits(cfg,c,q,n){
 const crossings=[],poly=cfg.outline;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],aq=(a[0]-c.x)*c.tx+(a[1]-c.y)*c.ty,bq=(b[0]-c.x)*c.tx+(b[1]-c.y)*c.ty;
  if((aq<=q&&bq>q)||(bq<=q&&aq>q)){
   const t=(q-aq)/(bq-aq),v=(a[0]+t*(b[0]-a[0])-c.x)*c.ux+(a[1]+t*(b[1]-a[1])-c.y)*c.uy;
   crossings.push(v-n);
  }
 }
 crossings.sort((a,b)=>a-b);
 for(let i=0;i+1<crossings.length;i+=2)if(crossings[i]<-2&&crossings[i+1]>2)return {lo:crossings[i],hi:crossings[i+1]};
 return {lo:0,hi:0};
}
/* Limite independente da parede contralateral: o efeito termina
   antes de alcançar o centro do espaço entre as duas paredes. */
function cavityGap(cfg,c,q,n){
 if(c.direction===-1)return cavityGap(cfg,{...c,ux:-c.ux,uy:-c.uy,direction:1},q,-n);
 let gap=Infinity;
 for(let k=0;k<cfg.paths.length;k++){
  if(k===c.index)continue;
  const path=cfg.paths[k];
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],aq=(a[0]-c.x)*c.tx+(a[1]-c.y)*c.ty,bq=(b[0]-c.x)*c.tx+(b[1]-c.y)*c.ty;
   if((aq<=q&&bq>q)||(bq<=q&&aq>q)){
    const t=(q-aq)/(bq-aq),v=(a[0]+t*(b[0]-a[0])-c.x)*c.ux+(a[1]+t*(b[1]-a[1])-c.y)*c.uy-n;
    if(v>0)gap=Math.min(gap,v);
   }
  }
 }
 return Number.isFinite(gap)?gap:0;
}
function inverseNormal(n,d,lo,hi,thickness=0,dir=1,leftRim=0){
 // Redistribui apenas o próprio tecido uterino. A borda externa
 // permanece fixa e a amostragem nunca atravessa para órgãos vizinhos.
 if(n<=lo||n>=hi||d<=0||hi<=d)return n;
 if(dir===-1&&leftRim>0){
  // A faixa luminosa original da esquerda está deslocada para o
  // lúmen. Centraliza nela a transformação da pequena faixa em vez
  // de deixar a parte mais clara escondida sob a lesão.
  const strength=leftRim/.36,ridge=Math.max(lo*.45,-4.5*strength);
  const left=Math.min(3,(ridge-lo)*.4),right=Math.min(4,(hi-ridge)*.4);
  const l2=Math.min((d-lo)*.75,left*(d-lo)/(ridge-lo)*(1+leftRim));
  const r2=Math.min((hi-d)*.75,right*(hi-d)/(hi-ridge)*(1+thickness));
  const target=[lo,d-l2,d,d+r2,hi],original=[lo,ridge-left,ridge,ridge+right,hi];
  for(let i=1;i<target.length;i++)if(n<=target[i]&&target[i]>target[i-1]){
   const f=(n-target[i-1])/(target[i]-target[i-1]);return original[i-1]+f*(original[i]-original[i-1]);
  }
 }
 // Aumenta a espessura apenas do lado do tecido no sagital.
 // A faixa é o próprio contorno original, amostrado e redistribuído;
 // a metade protegida da cavidade continua fora da transformação.
 if(thickness>0){
  const left=dir===1?Math.min(4,-lo*.45):leftRim>0?Math.min(6,-lo*.36):0,right=dir===-1?Math.min(4,hi*.45):0;
  const l2=Math.min((d-lo)*.75,left*(d-lo)/(-lo)*(1+(dir===1?thickness:leftRim))),
        r2=Math.min((hi-d)*.75,right*(hi-d)/hi*(1+thickness));
  const target=[lo,d-l2,d,d+r2,hi],original=[lo,-left,0,right,hi];
  for(let i=1;i<target.length;i++)if(n<=target[i]&&target[i]>target[i-1]){
   const f=(n-target[i-1])/(target[i]-target[i-1]);return original[i-1]+f*(original[i]-original[i-1]);
  }
 }
 if(n<d)return lo+(n-lo)*(-lo)/(d-lo);
 return (n-d)*hi/(hi-d);
}
function sagitalRidge(c,q,n){
 // Identifica a faixa clara que já existe na base. Não altera
 // as coordenadas nem a textura do tecido ao redor.
 const {width:W,height:H,data}=source;
 let best=-Infinity,ridge=0,color=[0,0,0];
 for(let offset=-7;offset<=7;offset++){
  let sum=[0,0,0],count=0;
  for(const along of [-1,0,1]){
   const x=Math.round(c.x+c.tx*(q+along)+c.ux*(n+offset)),y=Math.round(c.y+c.ty*(q+along)+c.uy*(n+offset));
   if(x<0||y<0||x>=W||y>=H)continue;
   const k=(y*W+x)*4;for(let ch=0;ch<3;ch++)sum[ch]+=data[k+ch];count++;
  }
  if(!count)continue;
  sum=sum.map(value=>value/count);
  const score=.55*sum[1]+.45*sum[2]-1.5*Math.abs(offset);
  if(score>best){best=score;ridge=offset;color=sum;}
 }
 return {ridge,color,light:.55*color[1]+.45*color[2]};
}
function forwardNormal(ridge,d,lo,hi,thick,dir){
 // Busca o ponto onde a linha original ficou após a mesma
 // transformação da V6. Assim o realce acompanha sua curvatura.
 let a=lo,b=hi;
 for(let i=0;i<11;i++){
  const mid=(a+b)/2;
  if(inverseNormal(mid,d,lo,hi,thick,dir)<ridge)a=mid;else b=mid;
 }
 return (a+b)/2;
}
/* A linha do sagital permanece visível na borda do mioma enquanto
   há contato. O recorte vem da transparência da própria imagem:
   faixa curta e contínua na periferia, sem cobrir seu interior. */
function sagitalCuff(im,width,height,c,p,profiles,span){
 const layer=document.createElement('canvas');
 layer.width=Math.ceil(width);layer.height=Math.ceil(height);
 const g=layer.getContext('2d',{willReadFrequently:true});
 g.drawImage(im,0,0,layer.width,layer.height);
 const original=g.getImageData(0,0,layer.width,layer.height),out=g.createImageData(layer.width,layer.height);
 const W=layer.width,H=layer.height,far=new Float32Array(2*span+3).fill(-Infinity);
 const geometry=(x,y)=>{
  const dx=pos[0]-width/2+(x+.5)*width/W-c.x,dy=pos[1]-height/2+(y+.5)*height/H-c.y;
  return [dx*c.tx+dy*c.ty,dx*c.ux+dy*c.uy];
 };
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=(y*W+x)*4;if(original.data[k+3]<105)continue;
  const [q,n]=geometry(x,y),i=Math.round(q)+span;
  if(i>=0&&i<far.length)far[i]=Math.max(far[i],n);
 }
 const ringFade=1-smooth((c.signed/Math.max(1,-p.min)-.72)/.30);
 const band=Math.min(5.2,Math.max(1.7,width*.065));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=(y*W+x)*4,alpha=original.data[k+3]/255;if(alpha<.22)continue;
  const [q,n]=geometry(x,y),index=q+span,i=Math.floor(index),f=index-i,a=profiles[i],b=profiles[i+1];
  if(!a||!b)continue;
  const e0=far[i],e1=far[i+1];
  if(!Number.isFinite(e0)&&!Number.isFinite(e1))continue;
  const edge=Number.isFinite(e0)&&Number.isFinite(e1)?e0*(1-f)+e1*f:Number.isFinite(e0)?e0:e1;
  const depth=edge-n;if(depth<-.9||depth>band)continue;
  const raw=a.raw*(1-f)+b.raw*f,cap=a.cap*(1-f)+b.cap*f,wallN=a.n*(1-f)+b.n*f,gap=a.gap*(1-f)+b.gap*f;
  if(raw<=0||cap<=0||gap<=0)continue;
  // A linha não atravessa a parede oposta. Fica apenas na lesão.
  const protectedEdge=c.direction===1?1-smooth(((n-wallN)-(gap-3.2))/2.5):1;
  const strength=ringFade*smooth(raw/4)*smooth(cap/2)*protectedEdge;
  const mask=smooth((alpha-.22)/.5)*(1-smooth((depth-band*.27)/(band*.73)));
  const opacity=.97*strength*mask;
  if(opacity<.015)continue;
  for(let ch=0;ch<3;ch++){
   const color=a.ridgeColor?.[ch]*(1-f)+b.ridgeColor?.[ch]*f;
   const pale=[255,246,239][ch];
   out.data[k+ch]=Number.isFinite(color)&&color>100?.54*color+.46*pale:pale;
  }
  out.data[k+3]=Math.round(255*opacity);
 }
 g.putImageData(out,0,0);
 return layer;
}
function draw(){
 frame=0;if(!source||!images[model])return;
 const cfg=configs[vista],im=images[model],width=size,height=size*im.height/im.width;
 ctx.drawImage(base,0,0);
 const candidates=cfg.paths.map((_,i)=>{
  const inward=getWall(cfg,...pos,i);return inward.signed>0?getWall(cfg,...pos,i,-1):inward;
 }).sort((a,b)=>a.d-b.d);
 const possible=(c,p)=>c.signed+p.max>0&&c.d<p.r*1.6;
 for(const candidate of candidates)if(blocked.has(candidate.index)){
  const guard=blocked.get(candidate.index),radius=profile(candidate,width,height).r;
  const reversing=guard.original&&previousPos&&((pos[0]-previousPos[0])*guard.ux+(pos[1]-previousPos[1])*guard.uy)<-.3;
  if(candidate.d>radius*1.12||reversing)blocked.delete(candidate.index);
 }
 let c=wall===null?candidates[0]:getWall(cfg,...pos,wall,direction),p=profile(c,width,height);
 const release=()=>1-smooth((c.signed/Math.max(1,-p.min)-.35)/.65);
 const touching=()=>c.signed+p.max>0&&c.d<p.r*1.6&&release()>0;
 if(wall!==null&&!touching()){
  // Não transfere a pressão automaticamente para a outra parede
  // quando a lesão grande já a sobrepunha durante a primeira dobra.
  for(const candidate of candidates)if(candidate.index===wall||possible(candidate,profile(candidate,width,height)))blocked.set(candidate.index,{ux:c.ux,uy:c.uy,original:candidate.index===wall});
  wall=null;c=candidates[0];p=profile(c,width,height);
 }
 const fade=release();
 // A entrada não muda o sentido da pressão para a outra parede.
 const approaching=!previousPos||c.signed>=getWall(cfg,...previousPos,c.index,c.direction).signed-.01;
 if(wall===null&&touching()&&c.signed<=0&&approaching&&!blocked.has(c.index)){wall=c.index;direction=c.direction;}
 const contact=wall!==null&&touching();
 let peak=0,cuff=null;
 if(enabled&&contact){
  const reach=Math.max(65,p.r*2.9),[l,t,w,h]=cfg.area,radius=reach+p.r;
  const x0=Math.max(l,Math.floor(c.x-radius)),y0=Math.max(t,Math.floor(c.y-radius)),x1=Math.min(l+w,Math.ceil(c.x+radius)),y1=Math.min(t+h,Math.ceil(c.y+radius));
  if(x1>x0&&y1>y0){
   const out=ctx.createImageData(x1-x0,y1-y0),data=source.data,W=source.width,H=source.height;
   const span=Math.ceil(radius)+2,profiles=[];
   let rawPeak=0;
   for(let q=-span;q<=span;q++){
    const n=wallOffset(cfg,c,q),limits=sectionLimits(cfg,c,q,n),gap=cavityGap(cfg,c,q,n);
    // A referência visual de Daniel limita a dobra a cerca de 28 px
    // no mapa original; em cavidades estreitas o limite é proporcional.
    if(c.direction===1){limits.hi=Math.min(limits.hi,48,gap*.49);limits.lo=Math.max(limits.lo,-65);}
    else {limits.lo=Math.max(limits.lo,-48,-gap*.49);limits.hi=Math.min(limits.hi,65);}
    const raw=p.at(q,n),cap=Math.min(28,limits.hi*.72)*smooth(Math.min(-limits.lo,limits.hi)/10);
    if(cap>0)rawPeak=Math.max(rawPeak,raw);
    profiles.push({n,raw,cap,gap,...limits,bright:vista==='sagital'&&cap>0?sagitalRidge(c,q,n):null});
   }
   // Diminui o perfil inteiro, em vez de cortar o topo de cada faixa:
   // a forma fica arredondada e não sobra uma ponta clara isolada.
   const scale=Math.min(1,28/Math.max(1,rawPeak));
   for(const section of profiles){section.d=Math.min(section.cap,section.raw*scale)*fade;peak=Math.max(peak,section.d);}
   if(vista==='sagital'){
    // Suaviza somente a localização e cor da faixa clara, sem
    // mexer na deformação geométrica já aprovada.
    const bright=profiles.map(section=>section.bright);
    for(let i=0;i<profiles.length;i++){
     const section=profiles[i];section.ridge=0;section.ridgeColor=[0,0,0];section.ridgeStrength=0;
     if(!section.bright||section.d<=0||section.hi<=section.d||section.lo>=0)continue;
     let weight=0,offset=0,color=[0,0,0],light=0;
     for(let k=-2;k<=2;k++){
      const b=bright[i+k];if(!b)continue;
      const w=3-Math.abs(k);weight+=w;offset+=b.ridge*w;light+=b.light*w;
      for(let ch=0;ch<3;ch++)color[ch]+=b.color[ch]*w;
     }
     if(!weight)continue;
     const original=clamp(offset/weight,section.lo+.3,section.hi-.3);
     const thick=(c.direction===-1?1.75:1.05)*smooth(section.d/(c.direction===-1?2:3));
     section.ridge=forwardNormal(original,section.d,section.lo,section.hi,thick,c.direction);
     if(c.direction===-1){
      // A pressão para fora pode esconder a faixa clara atrás da
      // lesão. Alinha somente seu realce à borda em contato quando
      // a distância é pequena; a geometria continua exatamente igual.
      const distance=section.raw-section.ridge;
      const align=smooth(distance/2)*(1-smooth((distance-6)/4))*smooth(section.d/2);
      section.ridge=Math.min(section.hi-1,section.ridge+Math.min(5,Math.max(0,distance+.8))*align);
     }
     section.ridgeColor=color.map((v,ch)=>.78*v/weight+.22*[255,248,241][ch]);
     section.ridgeStrength=smooth((light/weight-185)/30)*smooth(section.d/1.7);
    }
   }
   const runs=[];
   for(let y=y0;y<y1;y++){
    let start=-1;
    for(let x=x0;x<x1;x++){
    const dx=x-c.x,dy=y-c.y,q=dx*c.tx+dy*c.ty,n=dx*c.ux+dy*c.uy,index=q+span,i=Math.floor(index),f=index-i;
    const a0=profiles[i],a1=profiles[i+1];let sx=x,sy=y,rim=0,sagitalMix=0,sagitalColor=null;
    if(a0&&a1){
     const orig=a0.n*(1-f)+a1.n*f,shift=(a0.d*(1-f)+a1.d*f)*smooth(Math.min(x-l,l+w-x,y-t,t+h-y)/30);
     const lo=a0.lo*(1-f)+a1.lo*f,hi=a0.hi*(1-f)+a1.hi*f;
     // Na pressão de dentro para fora, realça um pouco mais a faixa
     // original da parede junto ao mioma, apenas do lado do tecido.
     // A amplitude do deslocamento e a pressão para dentro não mudam.
     const thick=c.direction===-1
      ?(vista==='sagital'?1.75:.9)*smooth(shift/2)
      :(vista==='sagital'?1.05*smooth(shift/3):0);
     // No coronal, a linha clara original à esquerda fica alguns
     // pixels mais para o lado da cavidade e é naturalmente mais escura.
     // Realça somente essa faixa durante a pressão para fora.
     const balance=vista==='coronal'&&c.index===0&&c.direction===-1;
     const originalN=inverseNormal(n-orig,shift,lo,hi,thick,c.direction,balance?.36*smooth(shift/3):0);
     const delta=originalN-(n-orig);
     if(balance&&shift>0)rim=smooth((originalN+9)/4)*smooth((3-originalN)/4)*smooth(shift/7);
     if(vista==='sagital'&&shift>0&&n-orig>lo&&n-orig<hi&&a0.ridgeStrength>0&&a1.ridgeStrength>0){
      const ridge=a0.ridge*(1-f)+a1.ridge*f,distance=n-orig-ridge;
      const tissue=distance*c.direction<0;
      const radius=tissue?6.2:2.5;
      // Engrossa a linha no tecido adjacente, com bordas suaves;
      // não sobrepõe a lesão nem interfere na parede contralateral.
      sagitalMix=.86*smooth(1-Math.abs(distance)/radius)*(a0.ridgeStrength*(1-f)+a1.ridgeStrength*f);
      sagitalColor=a0.ridgeColor.map((v,ch)=>v*(1-f)+a1.ridgeColor[ch]*f);
     }
     sx=x+c.ux*delta;sy=y+c.uy*delta;
    }
    // Fora da dobra nem sequer reescreve os pixels: mantém a base
    // original, inclusive o interior preservado e a parede oposta.
    const moved=Math.abs(sx-x)+Math.abs(sy-y)>1e-5||sagitalMix>1e-5;
    if(!moved){if(start>=0){runs.push([start-x0,y-y0,x-start]);start=-1;}continue;}
    if(start<0)start=x;
    sx=clamp(sx,0,W-2);sy=clamp(sy,0,H-2);
    const a=Math.floor(sx),b=Math.floor(sy),fx=sx-a,fy=sy-b,k=(b*W+a)*4,o=((y-y0)*out.width+x-x0)*4;
    for(let ch=0;ch<4;ch++)out.data[o+ch]=(data[k+ch]*(1-fx)+data[k+4+ch]*fx)*(1-fy)+(data[k+W*4+ch]*(1-fx)+data[k+W*4+4+ch]*fx)*fy;
    if(rim>0){
     const light=.2126*out.data[o]+.7152*out.data[o+1]+.0722*out.data[o+2];
     const mix=.4*rim*smooth((light-190)/19);
     // Reforça os pixels claros já existentes, sem traçar uma faixa nova.
     for(let ch=0;ch<3;ch++)out.data[o+ch]+=( [255,241,231][ch]-out.data[o+ch])*mix;
    }
    if(sagitalMix>0)for(let ch=0;ch<3;ch++)out.data[o+ch]+=(sagitalColor[ch]-out.data[o+ch])*sagitalMix;
    }
    if(start>=0)runs.push([start-x0,y-y0,x1-start]);
   }
   for(const [x,y,w] of runs)ctx.putImageData(out,x0,y0,x,y,w,1);
   if(vista==='sagital')cuff=sagitalCuff(im,width,height,c,p,profiles,span);
  }
 }
 ctx.drawImage(im,pos[0]-width/2,pos[1]-height/2,width,height);
 if(cuff)ctx.drawImage(cuff,pos[0]-width/2,pos[1]-height/2,width,height);
 $('status').textContent=enabled?(contact?(direction===1?'Para dentro':'Para fora'):'Sem contato'):'Cavidade original';
 window.previaEstado={vista,contact,enabled,pos:[...pos],size,model,wall,peak,signed:c.signed,direction};
 previousPos=[...pos];
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
async function change(v){
 const id=++loadId;vista=v;wall=null;direction=1;blocked.clear();previousPos=null;pos=[...configs[v].start];source=null;
 $('coronal').setAttribute('aria-pressed',v==='coronal');$('sagital').setAttribute('aria-pressed',v==='sagital');
 const i=bases[v]||await load(root+configs[v].file);if(id!==loadId)return;bases[v]=i;
 canvas.width=base.width=i.width;canvas.height=base.height=i.height;bc.drawImage(i,0,0);source=bc.getImageData(0,0,i.width,i.height);schedule();
}
let drag=null;
function point(e){const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height]}
canvas.addEventListener('pointerdown',e=>{const p=point(e);if(Math.hypot(p[0]-pos[0],p[1]-pos[1])>size*.67)return;blocked.clear();drag={id:e.pointerId,x:p[0]-pos[0],y:p[1]-pos[1]};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const p=point(e);pos=[clamp(p[0]-drag.x,0,canvas.width),clamp(p[1]-drag.y,0,canvas.height)];schedule()});
for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,()=>drag=null);
canvas.addEventListener('keydown',e=>{const d={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key];if(d){e.preventDefault();pos=[clamp(pos[0]+d[0],0,canvas.width),clamp(pos[1]+d[1],0,canvas.height)];schedule()}});
$('size').oninput=e=>{size=+e.target.value;schedule()};
$('reset').onclick=()=>{wall=null;direction=1;blocked.clear();previousPos=null;pos=[...configs[vista].start];schedule()};
$('ativo').onclick=()=>{enabled=!enabled;$('ativo').setAttribute('aria-pressed',enabled);$('ativo').textContent=enabled?'Deformação ligada':'Deformação desligada';schedule()};
$('coronal').onclick=()=>change('coronal');$('sagital').onclick=()=>change('sagital');
(async()=>{
 images=await Promise.all(models.map(m=>load(root+'lesoes/'+m)));
 masks=images.map(getMask);
 images.forEach((im,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Modelo existente '+(i+1));b.setAttribute('aria-pressed',i===model);const img=im.cloneNode();img.alt='';b.append(img);b.onclick=()=>{model=i;[...$('modelos').children].forEach((el,j)=>el.setAttribute('aria-pressed',i===j));schedule()};$('modelos').append(b)});
 await change('coronal');
})().catch(e=>{$('status').textContent='Não foi possível carregar as imagens. Recarregue esta página.';console.error(e)});


