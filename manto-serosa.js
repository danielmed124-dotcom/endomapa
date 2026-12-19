(() => {
  'use strict';
  const vistas = new Map();
  const biblioteca = document.querySelector('[data-inserir-lesao-uterina]');
  const setores = {
    esquerda: ['Lateral esquerda do mapa','M 484 659 C 480 627 455 597 438 561 C 423 531 416 504 405 477'],
    fundo: ['Fundo uterino','M 431 434 C 470 411 498 390 548 390 C 600 388 637 412 674 434'],
    direita: ['Lateral direita do mapa','M 692 477 C 685 511 674 548 658 576 C 638 612 622 635 619 658'],
    sagital: ['Lesão uterina sagital',null],
  };
  const chaves = vista => vista === 'coronal' ? ['esquerda','fundo','direita'] : ['sagital'];
  const inicial = () => ({inicio:0,fim:100});

  const trajetosReferencia = {
    esquerda: 'M 179 330 C 171 284 150 254 134 218 C 123 193 122 180 110 161',
    fundo: 'M 110 130 C 138 106 170 88 218 87 C 262 86 298 101 332 124',
    direita: 'M 340 167 C 328 206 316 238 297 264 C 282 286 278 311 278 332',
    sagital: 'M 236 360 C 214 334 181 324 152 310 C 121 297 109 278 112 251 C 115 220 138 193 179 189 C 224 184 270 215 301 248 C 324 272 344 306 358 334',
  };
  const prolongamento = 'M 358 334 C 369 350 380 376 391 402';
  const alinhamentos = {
    coronal: {x:275,y:288,escala:1.25},
    sagital: {x:285.15,y:169.98,escala:1.252},
  };
  const texturas = new Map();
  function caminhoSvg(d) {
    const caminho = document.createElementNS('http://www.w3.org/2000/svg','path');
    caminho.setAttribute('d',d);
    return caminho;
  }
  function amostrar(caminho, passo) {
    const comprimento = caminho.getTotalLength();
    const quantidade = Math.ceil(comprimento/passo);
    return Array.from({length:quantidade+1},(_,i) => caminho.getPointAtLength(comprimento*i/quantidade));
  }
  function novoCanvas(w,h) {
    const tela = document.createElement('canvas');
    tela.width = w;
    tela.height = h;
    return tela;
  }
  function recortarReferencia(fonte, pixels, trajeto, raio) {
    const faixa = novoCanvas(fonte.width,fonte.height);
    const contexto = faixa.getContext('2d');
    const dados = contexto.createImageData(faixa.width,faixa.height);
    const pontos = amostrar(caminhoSvg(trajeto),2);
    const distancia = new Float32Array(faixa.width*faixa.height).fill(Infinity);
    for (const p of pontos) {
      for (let y=Math.max(0,Math.floor(p.y-raio));y<Math.min(faixa.height,p.y+raio);y++) {
        for (let x=Math.max(0,Math.floor(p.x-raio));x<Math.min(faixa.width,p.x+raio);x++) {
          const posicao = y*faixa.width+x;
          distancia[posicao] = Math.min(distancia[posicao],Math.hypot(p.x-x,p.y-y));
        }
      }
    }
    for (let posicao=0;posicao<distancia.length;posicao++) {
      if (distancia[posicao] >= raio) continue;
      const i = posicao*4;
      const [r,g,b] = [pixels[i],pixels[i+1],pixels[i+2]];
      const peso = Math.max(0,Math.min(1,(155-r)/48,(109-g)/40,(98-b)/37,(raio-distancia[posicao])/5));
      dados.data[i] = r;
      dados.data[i+1] = g;
      dados.data[i+2] = b;
      dados.data[i+3] = pixels[i+3]*peso;
    }
    contexto.putImageData(dados,0,0);
    return faixa;
  }
  function prolongarSagital(recorte) {
    // Reaproveita um trecho inteiro da borda posterior, com giro e translacao.
    const parte = novoCanvas(recorte.width,recorte.height);
    const ctx = parte.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(285,260);
    ctx.lineTo(321,239);
    ctx.lineTo(382,331);
    ctx.lineTo(353,349);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(recorte,0,0);
    ctx.globalCompositeOperation = 'destination-in';
    const pontas = ctx.createLinearGradient(300,252,358,334);
    for (const [posicao,opacidade] of [[0,0],[.13,1],[.87,1],[1,0]]) {
      pontas.addColorStop(posicao,'rgba(0,0,0,'+opacidade+')');
    }
    ctx.fillStyle = pontas;
    ctx.fillRect(0,0,parte.width,parte.height);
    const destino = recorte.getContext('2d');
    destino.save();
    destino.translate(354,329);
    destino.rotate(.09);
    destino.translate(-313,-263);
    destino.drawImage(parte,0,0);
    destino.restore();
  }
  function atualizarMiniatura(recorte) {
    const tela = novoCanvas(236,80);
    tela.getContext('2d').drawImage(recorte,103,62,236,80,0,0,236,80);
    const miniatura = biblioteca?.querySelector('img');
    if (miniatura) miniatura.src = tela.toDataURL();
  }
  async function carregarTextura(vista) {
    try {
      const imagem = new Image();
      imagem.src = 'assets/lesoes/referencia-lesao-uterina-' + vista + '.png';
      await imagem.decode();
      const fonte = novoCanvas(imagem.naturalWidth,imagem.naturalHeight);
      const ctx = fonte.getContext('2d');
      ctx.drawImage(imagem,0,0);
      const pixels = ctx.getImageData(0,0,fonte.width,fonte.height).data;
      for (const chave of chaves(vista)) {
        const recorte = recortarReferencia(fonte,pixels,trajetosReferencia[chave],chave==='sagital'?18:22);
        if (chave === 'sagital') prolongarSagital(recorte);
        if (chave === 'fundo') atualizarMiniatura(recorte);
        texturas.set(chave,recorte);
      }
      return true;
    } catch {
      return false;
    }
  }

  const ocupado = () => window.endomapaEditorManual?.ocupado() || window.endomapaHistoricoManual?.ocupado();
  for (const vista of ['coronal', 'sagital']) {
    const mapa = document.querySelector('[data-mapa-editor="' + vista + '"]');
    const motor = vista === 'coronal' ? window.endomapaUteroCoronal : window.endomapaUtero;
    if (!mapa || !motor) continue;
    const desenho = mapa.querySelector('.mapa-editor__desenho');
    const camada = mapa.querySelector('[data-camada-editor]');
    const tela = document.createElement('canvas');
    tela.width = vista === 'coronal' ? 1086 : 1087;
    tela.height = vista === 'coronal' ? 1448 : 1447;
    tela.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    tela.dataset.mantoSerosa = '';
    camada.prepend(tela);
    const ctx = tela.getContext('2d');
    const marcadores = document.createElement('div');
    marcadores.className = 'tubas-marcadores';
    marcadores.hidden = true;
    desenho.append(marcadores);
    const acoes = document.createElement('div');
    acoes.className = 'mapa-editor__orgaos-acoes';
    acoes.hidden = true;
    acoes.setAttribute('role','group');
    acoes.setAttribute('aria-label','Segmentos da les\u00e3o uterina');
    desenho.before(acoes);
    const botoes = new Map();
    for (const chave of chaves(vista)) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'botao botao--secundario';
      botao.textContent = setores[chave][0];
      botao.dataset.setorUterino = chave;
      botao.onclick = () => selecionar(chave);
      botoes.set(chave,botao);
      acoes.append(botao);
    }
    const excluir = document.createElement('button');
    excluir.type = 'button';
    excluir.className = 'botao botao--secundario';
    excluir.textContent = 'Excluir segmento selecionado';
    excluir.onclick = () => excluirSelecionado();
    acoes.append(excluir);
    const ajuste = document.createElement('label');
    ajuste.className = 'calibracao-mapa__controle';
    ajuste.innerHTML = '<span>Transparência <strong>0%</strong></span><input type="range" min="0" max="100" value="0" aria-label="Transparência da lesão uterina">';
    const controle = ajuste.querySelector('input');
    const valor = ajuste.querySelector('strong');
    controle.oninput = () => {
      if (!estado || ocupado()) return;
      estado.transparencia = Number(controle.value);
      desenhar();
    };
    acoes.append(ajuste);

    const percurso = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let segmentos = {}, selecionado, estado, trajetoria = [], arraste;
    let pronto = false;
    const trajetorias = new Map();
    function posicionar() {
      const ocupados = [];
      for (const botao of marcadores.children) {
        const p = trajetoria[estado[botao.dataset.limite]];
        const x = p.x * desenho.clientWidth / tela.width;
        const y = p.y * desenho.clientHeight / tela.height;
        const deslocamento = ocupados.some(q => Math.hypot(q.x-x,q.y-y)<44) ? 46 : 0;
        ocupados.push({x,y});
        botao.style.left = p.x * 100 / tela.width + '%';
        botao.style.top = p.y * 100 / tela.height + '%';
        botao.style.marginLeft = deslocamento + 'px';
        botao.style.setProperty('--guia-comprimento', deslocamento + 'px');
        botao.style.setProperty('--guia-angulo', '180deg');
      }
    }
    function desenhar() {
      ctx.clearRect(0, 0, tela.width, tela.height);
      trajetorias.clear();
      acoes.hidden = !Object.keys(segmentos).length;
      excluir.hidden = !selecionado;
      ajuste.hidden = !selecionado;
      controle.value = estado?.transparencia || 0;
      valor.textContent = controle.value + '%';
      for (const [chave,botao] of botoes) {
        botao.hidden = !segmentos[chave];
        botao.setAttribute('aria-pressed',String(chave === selecionado));
      }
      for (const [chave,trecho] of Object.entries(segmentos)) pintar(chave,trecho);
      trajetoria = trajetorias.get(selecionado) || [];
      if (trajetoria.length) posicionar();
    }
    function pintar(chave, estado) {
      const textura = texturas.get(chave);
      const {x,y,escala} = alinhamentos[vista];
      const mover = (px,py) => motor.posicao(px,py) || {x:px,y:py};
      const caminho = trajetosReferencia[chave] + (chave === 'sagital' ? prolongamento.replace(/^M 358 334 /,' ') : '');
      percurso.setAttribute('d',caminho);
      const comprimento = percurso.getTotalLength();
      const pontos = Array.from({length:101},(_,indice) => {
        const p = percurso.getPointAtLength(comprimento*indice/100);
        return {...mover(x+p.x*escala,y+p.y*escala),indice};
      });
      trajetorias.set(chave,pontos);
      if (!textura || estado.inicio === estado.fim) return;
      const origem = mover(x,y);
      const horizontal = mover(x+textura.width*escala,y);
      const vertical = mover(x,y+textura.height*escala);
      ctx.save();
      ctx.globalAlpha = 1-(estado.transparencia || 0)/100;
      if (estado.inicio !== 0 || estado.fim !== 100) {
        const faixa = pontos.slice(estado.inicio,estado.fim+1);
        const bordas = [-1,1].map(lado => faixa.map((p,i) => {
          const a = pontos[Math.max(0,estado.inicio+i-1)];
          const b = pontos[Math.min(100,estado.inicio+i+1)];
          const angulo = Math.atan2(b.y-a.y,b.x-a.x);
          return {x:p.x-lado*32*Math.sin(angulo),y:p.y+lado*32*Math.cos(angulo)};
        }));
        ctx.beginPath();
        [...bordas[0],...bordas[1].reverse()].forEach((p,i) => i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
        ctx.closePath();
        ctx.clip();
      }
      ctx.transform((horizontal.x-origem.x)/textura.width,(horizontal.y-origem.y)/textura.width,
        (vertical.x-origem.x)/textura.height,(vertical.y-origem.y)/textura.height,origem.x,origem.y);
      ctx.drawImage(textura,0,0);
      ctx.restore();
    }
    function fechar() {
      marcadores.hidden = true;
      arraste = null;
      selecionado = estado = undefined;
      desenhar();
    }
    for (const [chave, letra, rotulo] of [['inicio','I','Início'],['fim','T','Término']]) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'tubas-marcador ' + chave;
      botao.innerHTML = '<span>' + letra + '</span>';
      botao.dataset.limite = chave;
      botao.setAttribute('aria-label',rotulo + ' da les\u00e3o uterina. Arraste ou use as setas.');
      const ajustar = valor => {
        estado[chave] = Math.max(chave === 'fim' ? estado.inicio : 0, Math.min(chave === 'inicio' ? estado.fim : 100, valor));
        desenhar();
      };
      botao.onkeydown = evento => {
        if (!estado) return;
        if (evento.key === 'Escape') { fechar(); biblioteca.focus(); return; }
        const valor = {ArrowLeft:estado[chave]-1,ArrowDown:estado[chave]-1,ArrowRight:estado[chave]+1,ArrowUp:estado[chave]+1,Home:0,End:100}[evento.key];
        if (valor === undefined || ocupado()) return;
        evento.preventDefault();
        evento.stopPropagation();
        if (!evento.repeat) window.dispatchEvent(new Event('endocarta:antes-editar-lesao-uterina'));
        ajustar(valor);
      };
      botao.onpointerdown = evento => {
        if (ocupado() || arraste || evento.button !== 0 || evento.isPrimary === false) return;
        arraste = {id:evento.pointerId,x:evento.clientX,y:evento.clientY,p:trajetoria[estado[chave]]};
        botao.setPointerCapture(evento.pointerId);
        evento.preventDefault();
        evento.stopPropagation();
      };
      botao.onpointermove = evento => {
        if (arraste?.id !== evento.pointerId || ocupado()) return;
        const r = desenho.getBoundingClientRect();
        const x = arraste.p.x + (evento.clientX-arraste.x)*tela.width/r.width;
        const y = arraste.p.y + (evento.clientY-arraste.y)*tela.height/r.height;
        ajustar(window.endocartaPontoMaisProximo(trajetoria,x,y).indice);
      };
      botao.onpointerup = botao.onpointercancel = botao.onlostpointercapture = () => { arraste = null; };
      marcadores.append(botao);
    }
    function selecionar(chave) {
      if (ocupado() || !segmentos[chave]) return;
      window.dispatchEvent(new CustomEvent('endocarta:editar-manto',{detail:vista}));
      selecionado = chave;
      estado = segmentos[chave];
      marcadores.hidden = false;
      desenhar();
      botoes.get(chave).focus({preventScroll:true});
    }
    function inserir() {
      if (!pronto || ocupado()) return false;
      for (const chave of chaves(vista)) segmentos[chave] ??= inicial();
      selecionar(chaves(vista).find(chave => segmentos[chave]));
      window.dispatchEvent(new Event('endocarta:manto-alterado'));
      return true;
    }
    function excluirSelecionado() {
      if (ocupado() || !selecionado) return false;
      window.dispatchEvent(new Event('endocarta:antes-editar-lesao-uterina'));
      delete segmentos[selecionado];
      fechar();
      window.dispatchEvent(new Event('endocarta:manto-alterado'));
      biblioteca.focus({preventScroll:true});
      return true;
    }
    function restaurar(dados) {
      segmentos = dados?.inicio !== undefined
        ? Object.fromEntries(chaves(vista).map(chave => [chave,{...dados}]))
        : structuredClone(dados || {});
      fechar();
    }
    vistas.set(vista, {
      estado:()=>Object.keys(segmentos).length ? structuredClone(segmentos) : undefined,
      restaurar,fechar,inserir,selecionar,excluirSelecionado,
      foto(){
        if (!Object.keys(segmentos).length) return null;
        const copia = document.createElement('canvas');
        copia.width = tela.width;
        copia.height = tela.height;
        copia.getContext('2d').drawImage(tela,0,0);
        return copia;
      },
    });
    Promise.all([motor.pronto,carregarTextura(vista)]).then(([,carregada]) => {
      pronto = carregada && Boolean(motor.caminhoSerosa());
      desenhar();
    });
    new ResizeObserver(() => { if (!marcadores.hidden && trajetoria.length) posicionar(); }).observe(desenho);
    window.addEventListener('endomapa:utero-movido', desenhar);
    for (const evento of ['vistas-alteradas','movimentar-utero','movimentar-ovarios','alterar-tubas']) {
      window.addEventListener('endomapa:' + evento, fechar);
    }
    desenho.addEventListener('pointerdown', evento => {
      if (marcadores.contains(evento.target)) return;
      if (!evento.target.closest('.lesao-editavel, [contenteditable], button, .mapa-editor__caneta--ativa, .mapa-editor__orgaos-toque')) {
        const r = tela.getBoundingClientRect();
        const x = (evento.clientX-r.left)*tela.width/r.width;
        const y = (evento.clientY-r.top)*tela.height/r.height;
        let setor, distancia = 20;
        for (const [chave,pontos] of trajetorias) {
          const {inicio,fim} = segmentos[chave];
          if (inicio === fim) continue;
          for (const p of pontos.slice(inicio,fim+1)) {
            const d = Math.hypot(p.x-x,p.y-y);
            if (d < distancia) { setor = chave; distancia = d; }
          }
        }
        if (setor) { selecionar(setor); return; }
      }
      fechar();
    });
  }
  window.endocartaManto = {
    estado:vista=>vistas.get(vista)?.estado(),
    fotografar:vista=>vistas.get(vista)?.foto(),
    fechar:()=>vistas.forEach(entrada=>entrada.fechar()),
    restaurar:(vista,dados)=>vistas.get(vista)?.restaurar(dados),
    inserir:vista=>vistas.get(vista)?.inserir(),
    excluirSelecionado:vista=>vistas.get(vista)?.excluirSelecionado(),
    selecionar:(vista,chave)=>vistas.get(vista)?.selecionar(chave),
    validar(vista,dados) {
      if (dados === undefined) return;
      const falhar = () => { throw new Error('Extens\u00e3o da les\u00e3o uterina inv\u00e1lida. O mapa aberto foi preservado.'); };
      if (!vistas.has(vista) || !dados || typeof dados !== 'object' || Array.isArray(dados)) falhar();
      const valido = trecho => trecho && Number.isInteger(trecho.inicio) && Number.isInteger(trecho.fim) &&
        trecho.inicio >= 0 && trecho.fim <= 100 && trecho.inicio <= trecho.fim &&
        (trecho.transparencia === undefined || (Number.isInteger(trecho.transparencia) && trecho.transparencia >= 0 && trecho.transparencia <= 100));
      if (dados.inicio !== undefined) {
        if (!valido(dados)) falhar();
      } else if (Object.entries(dados).some(([chave,trecho]) => !chaves(vista).includes(chave) || !valido(trecho))) falhar();
    }
  };
})();
