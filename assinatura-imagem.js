(() => {
  'use strict';
  const dourado=[161,111,32];
  const familias=Object.freeze({caligrafica:{nome:'Caligráfica',css:'"Segoe Script", "Lucida Handwriting", "Brush Script MT", cursive'},arial:{nome:'Arial',css:'Arial, sans-serif'},georgia:{nome:'Georgia',css:'Georgia, serif'},times:{nome:'Times New Roman',css:'"Times New Roman", serif'},verdana:{nome:'Verdana',css:'Verdana, sans-serif'},trebuchet:{nome:'Trebuchet MS',css:'"Trebuchet MS", sans-serif'},cormorant:{nome:'Cormorant Garamond',css:'"Endocarta Cormorant", Georgia, serif',web:'Endocarta Cormorant'},baskerville:{nome:'Libre Baskerville',css:'"Endocarta Baskerville", Georgia, serif',web:'Endocarta Baskerville'},playfair:{nome:'Playfair Display',css:'"Endocarta Playfair", Georgia, serif',web:'Endocarta Playfair'},allura:{nome:'Allura (caligráfica)',css:'"Endocarta Allura", cursive',web:'Endocarta Allura'},greatvibes:{nome:'Great Vibes (caligráfica)',css:'"Endocarta Great Vibes", cursive',web:'Endocarta Great Vibes'}});
  window.endocartaFontes=Object.freeze({familias,css:(id,padrao='arial')=>familias[id]?.css||familias[padrao].css,tamanho:(n,min=8)=>Number.isInteger(n)&&n>=min&&n<=15?n:10,async carregar(cfg){const nomes=[...new Set(['assinatura','registros'].map(k=>familias[cfg?.[k+'_fonte']]?.web).filter(Boolean))];for(const nome of nomes){const carregadas=await document.fonts.load(`400 24px "${nome}"`);if(!carregadas.length)throw Error('Não foi possível carregar a fonte '+nome+'. Tente novamente.');}}});
  const tipos=['image/png','image/jpeg','image/webp'];
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const limitar=(n,min,max)=>Math.max(min,Math.min(max,n));
  window.endocartaAssinaturaImagem={
    async converter(file){
      if(!file||!tipos.includes(file.type)||file.size>5*1024*1024)throw Error('Escolha uma assinatura PNG, JPG ou WebP de até 5 MB.');
      const url=URL.createObjectURL(file);
      try{
        const img=new Image();img.src=url;await img.decode();
        if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>40000000)throw Error('A imagem é muito grande. Escolha uma versão menor.');
        const fator=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));const tela=canvas(Math.max(1,Math.round(img.naturalWidth*fator)),Math.max(1,Math.round(img.naturalHeight*fator)));const ctx=tela.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(img,0,0,tela.width,tela.height);const pixels=ctx.getImageData(0,0,tela.width,tela.height),p=pixels.data,w=tela.width,h=tela.height;
        // Examina todos os pixels opacos, inclusive papel branco dentro de margens transparentes.
        const hist=new Uint32Array(256);let opacos=0,claros=0,transp=0;
        for(let i=0;i<p.length;i+=4){if(p[i+3]<24){transp++;continue;}if(p[i+3]<190)continue;const v=Math.min(p[i],p[i+1],p[i+2]);hist[v]++;opacos++;if(v>=150)claros++;}
        let soma=0,fundo=255;for(let i=0;i<256;i++){soma+=hist[i];if(soma>=opacos*.90){fundo=i;break;}}
        let escuros=0;for(let i=0;i<Math.max(0,fundo-27);i++)escuros+=hist[i];
        const temTransparencia=transp>w*h*.015;
        // Um PNG pode ter margens transparentes e um retângulo interno de papel. A amostra global evita dourar o papel.
        const temPapel=fundo>=135&&escuros>=20&&claros>Math.max(20,opacos*.12);
        if(!temPapel&&!temTransparencia)throw Error('Não foi possível distinguir o fundo dos traços. Use uma assinatura escura em papel claro ou uma imagem realmente transparente.');
        // Estimativa robusta do papel: percentil 75 de blocos pequenos e interpolação suave.
        // Evita que um ponto claro ou a fronteira de um bloco deixe retângulos dourados na foto.
        const bloco=40,nx=Math.ceil(w/bloco),ny=Math.ceil(h/bloco),locais=new Float32Array(nx*ny);
        if(temPapel){for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
          const hLocal=new Uint32Array(256);let n=0;
          for(let y=j*bloco;y<Math.min(h,(j+1)*bloco);y++)for(let x=i*bloco;x<Math.min(w,(i+1)*bloco);x++){const k=4*(y*w+x);if(p[k+3]<190)continue;hLocal[Math.min(p[k],p[k+1],p[k+2])]++;n++;}
          let v=fundo,acum=0;if(n)for(let k=0;k<256;k++){acum+=hLocal[k];if(acum>=n*.75){v=k;break;}}locais[j*nx+i]=v;
        }}
        const valor=(i,j)=>locais[limitar(j,0,ny-1)*nx+limitar(i,0,nx-1)];
        function papelEm(x,y){const gx=x/bloco-.5,gy=y/bloco-.5,ix=Math.floor(gx),iy=Math.floor(gy),tx=gx-ix,ty=gy-iy;return (valor(ix,iy)*(1-tx)+valor(ix+1,iy)*tx)*(1-ty)+(valor(ix,iy+1)*(1-tx)+valor(ix+1,iy+1)*tx)*ty;}
        let minX=w,minY=h,maxX=-1,maxY=-1,count=0;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const i=4*(y*w+x),a=p[i+3]/255,escuro=Math.min(p[i],p[i+1],p[i+2]);
          let tinta=1;if(temPapel){const local=papelEm(x,y),contraste=local-escuro;const azul=contraste>12?Math.max(0,p[i+2]-p[i]-8)*1.5:0;const forca=Math.max(contraste,azul);tinta=limitar((forca-30)/Math.max(55,local-105),0,1);}
          const alpha=Math.round(255*a*tinta);p[i]=dourado[0];p[i+1]=dourado[1];p[i+2]=dourado[2];p[i+3]=alpha<5?0:alpha;
          if(p[i+3]>22){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);count++;}
        }
        if(temPapel&&count>opacos*.62)throw Error('O fundo não pôde ser separado dos traços com segurança. Fotografe a assinatura em papel branco e com iluminação uniforme.');
        if(maxX<minX||maxY<minY||count<20)throw Error('Não foi possível identificar os traços da assinatura. Envie uma imagem mais nítida.');
        ctx.putImageData(pixels,0,0);const cw=maxX-minX+1,ch=maxY-minY+1,pad=8,scale=Math.min(1,1024/(cw+2*pad),512/(ch+2*pad));
        const out=canvas(Math.max(1,Math.ceil((cw+2*pad)*scale)),Math.max(1,Math.ceil((ch+2*pad)*scale)));out.getContext('2d').drawImage(tela,minX,minY,cw,ch,pad*scale,pad*scale,cw*scale,ch*scale);
        const png=out.toDataURL('image/png');if(png.length>700000)throw Error('A assinatura contém muitos detalhes. Envie uma imagem menor.');return png;
      }finally{URL.revokeObjectURL(url);}
    }
  };
})();
