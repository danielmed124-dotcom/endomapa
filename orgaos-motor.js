// Motor coronal aprovado no teste local; camada transparente sobre a base da conta.
window.endomapaCriarOrgaos = async function(canvas, fontes, opcoes) {
 'use strict';
 opcoes = opcoes || {};
 fontes = fontes || {};
 const W=1086,H=1448,ctx=canvas.getContext('2d');
 const contornos={
  esquerdo:'M 428 462 C 381 457 363 504 324 529 C 278 551 235 567 228 611 C 224 650 227 680 215 716 C 200 768 218 818 253 841 C 291 863 343 847 374 816 C 400 779 411 721 413 670 C 416 632 400 600 386 584 C 397 554 411 524 428 504 Z',
  direito:'M 662 461 C 706 458 730 510 770 538 C 816 559 853 585 866 629 C 880 672 870 697 881 733 C 895 778 886 824 851 855 C 813 885 764 865 732 834 C 704 800 691 752 687 708 C 679 663 689 620 704 595 C 694 562 678 527 662 504 Z'
 };
 const grupos={esquerdo:{x:0,y:0,cx:326,cy:710},direito:{x:0,y:0,cx:765,cy:724}};
 const lados=opcoes.lados||Object.keys(grupos);
 const limites={esquerdo:{minX:-90,maxX:530},direito:{minX:-530,maxX:90}};
 const imagens={},camadas={},paths={};
 let ureteresAtivos=false,camadaUreteres,semTubas=false,trajetoUreteres;
 const eixosUreteres={
  esquerdo:'M 425 539 C 427 573 435 613 435 653 C 437 715 412 745 384 786 C 359 822 334 889 324 943',
  direito:'M 682 522 C 681 558 669 604 669 648 C 668 716 687 754 712 796 C 737 838 759 901 763 951'
 };
 const guiasUreteres=Object.fromEntries(Object.entries(eixosUreteres).map(([lado,d])=>{
  const eixo=document.createElementNS('http://www.w3.org/2000/svg','path');
  eixo.setAttribute('d',d);
  const comprimento=eixo.getTotalLength();
  return [lado,Array.from({length:6},(_,i)=>eixo.getPointAtLength(comprimento*i/5))];
 }));
 const areasUreteres={esquerdo:{x:299,y:515,w:170,h:455},direito:{x:636,y:505,w:155,h:465}};
 const contornosTubasFixas={
  esquerdo:'M 414 466 C 378 475 365 506 340 529 C 316 550 273 557 253 582 C 229 609 237 638 235 672 C 233 700 213 730 218 765 C 221 803 247 833 278 841 C 316 849 343 828 357 803 C 366 785 372 770 373 757 L 352 758 C 346 778 338 797 319 808 C 289 828 258 808 251 779 C 244 752 258 718 267 692 C 275 666 266 635 273 611 C 283 583 331 571 359 546 C 384 524 391 504 421 494 Z',
  direito:'M 681 465 C 715 473 738 508 761 533 C 782 555 818 557 847 585 C 875 611 867 655 869 686 C 873 720 888 750 889 779 C 890 819 868 852 839 866 C 809 882 782 871 760 851 C 738 832 725 800 719 775 L 741 769 C 750 791 757 814 775 829 C 796 849 821 842 836 823 C 856 798 850 771 844 746 C 837 720 826 695 826 671 C 827 640 830 615 812 600 C 789 580 761 578 739 555 C 715 529 704 501 675 491 Z'
 };
 const deformadoresUreteres={};
 let camadaAjustada, camadaComSobreposicao, assinaturaSobreposicao;
 function camadaDoTrajeto(){
  if(!camadaUreteres||!trajetoUreteres)return camadaUreteres;
  if(camadaAjustada)return camadaAjustada;
  camadaAjustada=novoCanvas();
  const destino=camadaAjustada.getContext('2d');
  for(const [lado,area] of Object.entries(areasUreteres)){
   const ajustes=trajetoUreteres[lado];
   if(!ajustes.some(p=>p.x||p.y)){
    destino.drawImage(camadaUreteres,area.x,area.y,area.w,area.h,area.x,area.y,area.w,area.h);
    continue;
   }
   const guias=guiasUreteres[lado].map(p=>p.y);
   const deslocamentos=[{x:0,y:0},...ajustes,{x:0,y:0}];
   deformadoresUreteres[lado]??=window.criarFaixaTexturizada(
    camadaUreteres,eixosUreteres[lado],17,area,{suavidade:1.3,atenuacaoBorda:1.45}
   );
   const deformada=deformadoresUreteres[lado].desenhar((x,y)=>{
    const fim=guias.findIndex((altura,i)=>i>0&&y<=altura);
    if(fim<0||y<=guias[0])return {x,y};
    const t=suavizar((y-guias[fim-1])/(guias[fim]-guias[fim-1]));
    const a=deslocamentos[fim-1],b=deslocamentos[fim];
    return {x:x+a.x+(b.x-a.x)*t,y:y+a.y+(b.y-a.y)*t};
   });
   destino.drawImage(deformada,0,0);
  }
  return camadaAjustada;
 }
 function ureteresAtrasDosOrgaos(ocultarTubas=false){
  const camada=camadaDoTrajeto();
  if(!trajetoUreteres||!camada)return camada;
  const ladosFixos=lados.filter(lado=>!grupos[lado].x&&!grupos[lado].y);
  const assinatura=`${ladosFixos.join(',')}:${ocultarTubas}`;
  if(camadaComSobreposicao&&assinatura===assinaturaSobreposicao)return camadaComSobreposicao;
  camadaComSobreposicao=novoCanvas();
  assinaturaSobreposicao=assinatura;
  const g=camadaComSobreposicao.getContext('2d');
  g.drawImage(camada,0,0);
  // A base já contém essas estruturas. Retirar só o ureter da região
  // cruzada deixa aparecer a textura original e a sombra da borda.
  g.globalCompositeOperation='destination-out';
  g.filter='blur(1.5px)';
  g.lineCap='round';
  g.lineJoin='round';
  for(const lado of ladosFixos){
   const {caminhoLigamento}=camadas[lado];
   g.lineWidth=22;
   g.stroke(new Path2D(caminhoLigamento));
   {
    // Silhuetas contínuas do ovário e do ligamento na imagem-base.
    const ovarioComLigamento=lado==='esquerdo'
     ?'M 409 502 C 386 516 375 545 366 573 C 359 599 344 611 322 624 C 281 648 258 687 250 732 C 245 763 255 795 286 807 C 312 817 340 802 359 782 C 382 756 395 714 399 680 C 402 650 394 628 379 613 C 383 591 391 566 401 546 C 407 529 415 519 419 509 Z'
     :'M 687 499 C 712 511 726 543 736 575 C 742 598 754 613 775 629 C 807 652 828 687 839 721 C 851 759 850 792 833 812 C 815 830 787 832 763 816 C 733 796 717 761 704 727 C 691 693 694 658 708 632 C 715 615 708 594 703 572 C 696 545 688 525 676 508 Z';
    g.fill(new Path2D(ovarioComLigamento));
   }
   if(!ocultarTubas){
    {
     g.fill(new Path2D(contornosTubasFixas[lado]));
     // A trompa encosta no ovário na curva inferior. O encontro das duas
     // silhuetas também encobre o ureter, inclusive na borda iluminada.
     const encontro=lado==='esquerdo'
      ?'M 250 783 C 268 798 292 801 313 785 L 336 771 C 333 793 316 815 291 824 C 274 823 257 814 250 800 Z'
      :'M 768 791 C 786 805 814 804 844 779 C 846 805 834 829 814 841 C 794 848 776 827 768 809 Z';
     g.fill(new Path2D(encontro));
    }
   }
   {
    // A entrada proximal fica atrás da inserção junto ao útero.
    const insercaoProximal=lado==='esquerdo'
     ?'M 403 496 C 422 503 430 517 437 535 L 427 558 C 417 545 407 547 393 556 C 402 539 407 517 403 496 Z'
     :'M 687 493 C 689 514 689 527 699 545 C 699 553 691 558 679 561 L 670 559 L 661 536 C 668 518 676 502 687 493 Z';
    g.fill(new Path2D(insercaoProximal));
   }
  }
  return camadaComSobreposicao;
 }
 const novoCanvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
 const carregar=src=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Não foi possível carregar '+src));img.src=fontes[src.split('?')[0]]||src});
 const suavizar=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 // O inicio da trompa fica ancorado; o deslocamento cresce ate o ovario.
 const peso=y=>suavizar((y-470)/155);
 function prepararCamada(lado){
  const mascara=novoCanvas(),m=mascara.getContext('2d');
  paths[lado]=new Path2D(contornos[lado]);m.filter='blur(5px)';m.fill(paths[lado]);
  // Ovarios rigidos; trompas e ligamentos usam suas proprias secoes de calibre constante.
  const anatomia=novoCanvas(),a=anatomia.getContext('2d');a.filter='blur(1.2px)';
  const tubo=lado==='esquerdo'
   ?'M 411 484 C 378 493 373 525 331 551 C 297 572 257 586 252 622 C 248 663 250 683 237 719 C 222 761 236 803 265 820 C 291 837 326 823 346 802 C 355 790 358 777 361 764'
   :'M 682 485 C 720 501 726 538 774 567 C 817 590 839 622 841 663 C 840 704 852 731 853 764 C 856 806 837 835 808 846 C 782 856 755 833 740 809 C 733 797 729 784 726 771';
  const ligamento=lado==='esquerdo'?'M 406 493 C 405 530 386 580 372 622':'M 695 496 C 700 535 718 588 732 629';
  // Limpa tambem as bordas do trajeto original: o contorno amplo sozinho
  // deixava residuos da porcao superior ao deslocar o conjunto.
  m.filter='blur(4px)';m.lineCap='round';m.lineJoin='round';
  m.lineWidth=64;m.stroke(new Path2D(tubo));
  m.lineWidth=42;m.stroke(new Path2D(ligamento));
  a.beginPath();if(lado==='esquerdo')a.ellipse(330,707,61,100,.35,0,Math.PI*2);else a.ellipse(763,720,62,103,-.30,0,Math.PI*2);a.fill();
  const frente=novoCanvas(),f=frente.getContext('2d');f.drawImage(imagens.base,0,0);f.globalCompositeOperation='destination-in';f.drawImage(anatomia,0,0);
  const fundo=novoCanvas(),b=fundo.getContext('2d');b.drawImage(imagens.fundo,0,0,W,H);b.globalCompositeOperation='destination-in';b.drawImage(mascara,0,0);
  const area=lado==='esquerdo'?{x:205,y:450,w:235,h:440}:{x:650,y:450,w:240,h:440};
  const fonte=novoCanvas();fonte.getContext('2d').drawImage(imagens.base,0,0);
  const bordaTrompa=lado==='esquerdo'?{suavidade:2.8,atenuacaoBorda:1.5}:{suavidade:2.3,atenuacaoBorda:1.1,bordasSuaves:[{de:525,ate:635},{de:720,ate:780}]};
  camadas[lado]={frente,fundo,caminhoTuba:tubo,caminhoLigamento:ligamento,trompa:window.criarFaixaTexturizada(fonte,tubo,30,area,bordaTrompa),ligamento:window.criarFaixaTexturizada(fonte,ligamento,14,area)};
 }
 function transformarEixo(lado,x,y){
  const g=grupos[lado],p=peso(y),t=Math.max(0,Math.min(1,(y-470)/155));
  // A derivada do arco deve zerar nas duas unioes com os trechos rigidos.
  // O seno simples terminava com inclinacao abrupta, criando quinas ao subir.
  const arco=(lado==='esquerdo'?-1:1)*Math.max(0,-g.y-70)*.65*Math.sin(Math.PI*t)**2;
  return{x:x+g.x*p+arco,y:y+g.y*p};
 }
 function desenharGrupo(lado){
  const g=grupos[lado];
  if(!g.x&&!g.y){ctx.drawImage(camadas[lado].frente,0,0);return}
  const transformar=(x,y)=>transformarEixo(lado,x,y);
  transformar.suavizarCurva=suavizar((-g.y-100)/160);
  ctx.drawImage(camadas[lado].ligamento.desenhar(transformar),0,0);
  ctx.save();if(lado==='esquerdo')ctx.globalAlpha=.9;
  if(!semTubas)ctx.drawImage(camadas[lado].trompa.desenhar(transformar),0,0);
  ctx.restore();
  ctx.drawImage(camadas[lado].frente,g.x,g.y);
 }
 await Promise.all(Object.entries({base:opcoes.base||'assets/mapa-base-coronal-aberto-visitante.png?v=vagina-final-20261202',fundo:'assets/mapas-especiais/bilateral-cor-v3/ooforectomia-bilateral-neutro.png?v=vagina-lote-20261202'}).map(async([k,url])=>{imagens[k]=await carregar(url)}));
 lados.forEach(prepararCamada);
 // Reutiliza a imagem aprovada; o recorte mantém corpo opaco e sombra adjacente.
 const ureteresProntos=carregar('assets/orgaos/ureteres-posicao-20261027.png').then(imagem=>{
  const mascara=novoCanvas(),m=mascara.getContext('2d');m.filter='blur(2px)';m.fillStyle='white';
  // Janelas sobre a imagem aprovada: não desenham nem deformam anatomia.
  m.fill(new Path2D('M425 535 C435 540 439 565 445 602 C453 657 447 696 424 741 C402 780 378 818 361 862 C347 899 341 931 330 947 L312 940 C315 910 326 874 340 838 C355 797 381 757 402 721 C423 681 424 650 419 606 C424 588 418 563 421 545 L425 535 Z'));
  m.fill(new Path2D('M673 520 L695 526 C687 566 679 606 680 651 C679 693 691 731 714 771 C739 812 756 855 765 899 L774 947 L752 954 C746 918 737 879 723 847 C708 811 691 786 676 756 C654 714 649 675 654 634 C656 591 663 551 673 520 Z'));
  camadaUreteres=novoCanvas();const u=camadaUreteres.getContext('2d');u.drawImage(imagem,0,0,W,H);u.globalCompositeOperation='destination-in';u.drawImage(mascara,0,0);
  renderizar();
 });
 // A falha dessa imagem não impede o movimento dos ovários.
 ureteresProntos.catch(()=>{});
 function renderizar(){
  ctx.clearRect(0,0,W,H);
  for(const lado of lados)if(grupos[lado].x||grupos[lado].y)ctx.drawImage(camadas[lado].fundo,0,0);
  if(ureteresAtivos&&camadaUreteres)ctx.drawImage(ureteresAtrasDosOrgaos(semTubas),0,0);
  // Limpeza do lugar antigo -> ureteres fixos -> ovários em primeiro plano.
  for(const lado of lados)if(ureteresAtivos||grupos[lado].x||grupos[lado].y)desenharGrupo(lado);
 }
 return {
  fotografarFrente(){const c=novoCanvas(),g=c.getContext('2d');for(const lado of lados){const p=grupos[lado];g.drawImage(camadas[lado].frente,p.x,p.y);}return c;},
  fotografarCombinacao(ligar,apenasUreteres=false){
   const partes=Object.fromEntries(['limpeza','ligamentos','tubas','ovarios'].map(k=>[k,novoCanvas()]));
   partes.ureteres=ureteresAtivos?(apenasUreteres?ureteresAtrasDosOrgaos():camadaDoTrajeto()):null;
   partes.apenasUreteres=apenasUreteres;
   for(const lado of lados){
    if(apenasUreteres){partes.ovarios.getContext('2d').drawImage(camadas[lado].frente,0,0);continue;}
    const g=grupos[lado],transformar=ligar(camadas[lado].caminhoTuba,g),ligamento=ligar(camadas[lado].caminhoLigamento,g);
    partes.limpeza.getContext('2d').drawImage(camadas[lado].fundo,0,0);
    partes.ligamentos.getContext('2d').drawImage(camadas[lado].ligamento.desenhar(ligamento),0,0);
    partes.tubas.getContext('2d').drawImage(camadas[lado].trompa.desenhar(transformar),0,0);
    partes.ovarios.getContext('2d').drawImage(camadas[lado].frente,g.x,g.y);
   }
   return partes;
  },
  fotografarParaTubas(){
   semTubas=true;renderizar();const copia=novoCanvas();copia.getContext('2d').drawImage(canvas,0,0);semTubas=false;renderizar();return copia;
  },
  transformarTuba:(lado,p)=>transformarEixo(lado,p.x,p.y),
  ureteresProntos,
  guiasUreteres:Object.fromEntries(Object.entries(guiasUreteres).map(([lado,pontos])=>[lado,pontos.slice(1,-1)])),
  definirUreteres(valor,trajeto){
   ureteresAtivos=valor===true;
   if(trajeto!==trajetoUreteres){camadaAjustada=null;camadaComSobreposicao=null;}
   trajetoUreteres=trajeto;renderizar();
  },
  estado:()=>Object.fromEntries(Object.entries(grupos).map(([lado,g])=>[lado,{x:g.x,y:g.y}])),
  mover(lado,x,y){if(!lados.includes(lado))return;const g=grupos[lado],lim=limites[lado];g.x=Math.max(lim.minX,Math.min(lim.maxX,x));g.y=Math.max(-360,Math.min(200,y));renderizar()},
  restaurar(valores){for(const lado of Object.keys(grupos)){grupos[lado].x=lados.includes(lado)?valores?.[lado]?.x||0:0;grupos[lado].y=lados.includes(lado)?valores?.[lado]?.y||0:0}renderizar()},
  localizar(x,y,preferido){return [preferido,...lados.filter(l=>l!==preferido)].filter(l=>lados.includes(l)).find(l=>{const g=grupos[l];return ((x-g.cx-g.x)/85)**2+((y-g.cy-g.y)/125)**2<=1})||null}
 };
};
