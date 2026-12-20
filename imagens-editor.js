(() => {
  'use strict';
  const limiteImagem = 450000;
  const fatorAmpliacao = 10;
  const limitePixelsEdicao = 4_000_000;
  const limiteLadoEdicao = 4096;
  const qualidadePrevia = 0.92;
  const imagemValida = src => typeof src === 'string' && src.length <= limiteImagem
    && /^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src);
  function modelo(src, nome, proporcao) {
    if (!imagemValida(src) || typeof nome !== 'string' || !nome.trim() || nome.length > 60
        || !Number.isFinite(proporcao) || proporcao < 0.02 || proporcao > 50) return null;
    return { modelo: src, nome, proporcao: String(proporcao), semRecorte: 'true', tamanhoInicial: '95', tamanhoMinimo: '5' };
  }
  function criarSeletorDeLado(nome) {
    const rotulo = document.createElement('label');
    const seletor = document.createElement('select');
    seletor.setAttribute('aria-label', nome ? `Lado: ${nome}` : 'Lado da imagem');
    seletor.append(new Option('Direito','direito'), new Option('Esquerdo','esquerdo'));
    rotulo.append('Lado',seletor);
    return {rotulo,seletor};
  }
  function codificarImagem(camada, src = camada.toDataURL('image/webp', qualidadePrevia)) {
    if (imagemValida(src)) return src;
    for (const qualidade of [0.85,0.75,0.65,0.55]) {
      const comprimida = camada.toDataURL('image/webp', qualidade);
      if (imagemValida(comprimida)) return comprimida;
    }
    return null;
  }

  function removerFundo(tela, x, y, tolerancia) {
    const { width, height } = tela;
    const ctx = tela.getContext('2d'), imagem = ctx.getImageData(0, 0, width, height);
    const { data } = imagem, inicio = y * width + x, indice = inicio * 4;
    const cor = data.slice(indice, indice + 4), fila = new Int32Array(width*height), vistos = new Uint8Array(width*height);
    let frente = 0, fim = 0, mudou = false;
    function visitar(posicao) {
      if (vistos[posicao]) return;
      vistos[posicao] = 1;
      const i = posicao * 4;
      if (!data[i+3] || Math.max(...cor.map((valor, canal) => Math.abs(data[i+canal] - valor))) <= tolerancia) {
        fila[fim++] = posicao;
        mudou ||= data[i+3] !== 0;
        data[i+3] = 0;
      }
    }
    visitar(inicio);
    while (frente < fim) {
      const atual = fila[frente++], coluna = atual % width;
      if (coluna) visitar(atual-1);
      if (coluna < width-1) visitar(atual+1);
      if (atual >= width) visitar(atual-width);
      if (atual < width*(height-1)) visitar(atual+width);
    }
    if (mudou) ctx.putImageData(imagem, 0, 0);
    return mudou;
  }

  function suavizarAlfa(imagem) {
    const { width, height, data } = imagem;
    const separacao = Math.max(1,Math.round(Math.max(width,height)/320));
    const pesos = [1,4,6,4,1], horizontal = new Uint16Array(width*height);
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      for (let i=0; i<pesos.length; i++) {
        const vizinho = x+(i-2)*separacao;
        if (vizinho >= 0 && vizinho < width) horizontal[y*width+x] += data[(y*width+vizinho)*4+3]*pesos[i];
      }
    }
    let mudou = false;
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      const indice = (y*width+x)*4+3;
      if (!data[indice]) continue;
      let soma = 0;
      for (let i=0; i<pesos.length; i++) {
        const vizinho = y+(i-2)*separacao;
        if (vizinho >= 0 && vizinho < height) soma += horizontal[vizinho*width+x]*pesos[i];
      }
      const alfa = Math.min(data[indice],Math.round(soma/256));
      mudou ||= alfa !== data[indice];
      data[indice] = alfa;
    }
    return mudou;
  }

  function alinharColunasDaBiblioteca(colunas) {
    const listas = Array.from(colunas.children);
    let observados = new Set();
    let quadro;

    function atualizar() {
      quadro = undefined;
      const [pessoais,padrao] = listas.map(lista => Array.from(lista.children)
        .map(cartao => cartao.getBoundingClientRect().height).filter(altura => altura > 0));
      const linhas = Array.from({length:Math.max(pessoais.length,padrao.length)}, (_,indice) =>
        `${Math.ceil(Math.max(pessoais[indice] ?? 0,padrao[indice] ?? 0))}px`
      ).join(' ');
      if (colunas.style.getPropertyValue('--alturas-biblioteca') !== linhas) {
        colunas.style.setProperty('--alturas-biblioteca',linhas);
      }
    }

    function agendar() {
      if (quadro === undefined) quadro = requestAnimationFrame(atualizar);
    }

    const alturaDosCartoes = new ResizeObserver(agendar);
    function observarCartoes() {
      const atuais = new Set(listas.flatMap(lista => Array.from(lista.children)));
      for (const cartao of observados) if (!atuais.has(cartao)) alturaDosCartoes.unobserve(cartao);
      for (const cartao of atuais) if (!observados.has(cartao)) alturaDosCartoes.observe(cartao);
      observados = atuais;
      agendar();
    }

    const mudancasNaLista = new MutationObserver(observarCartoes);
    for (const lista of listas) mudancasNaLista.observe(lista,{childList:true});
    observarCartoes();
  }

  function iniciar(destino, inserir) {
    if (!destino) return;
    const lista = destino.querySelector('[data-lista-lesoes-personalizadas]');
    alinharColunasDaBiblioteca(lista.parentElement);
    const abrir = destino.querySelector('[data-abrir-imagens]');
    const painel = document.createElement('dialog');
    painel.dataset.imagensEditor = '';
    painel.setAttribute('aria-labelledby','titulo-imagens-editor');
    painel.innerHTML = `<header class="imagens-editor__cabecalho">
        <h2 id="titulo-imagens-editor">Imagem</h2>
        <button type="button" data-fechar-imagens aria-label="Fechar editor de imagens">Fechar</button>
      </header>
      <label>Carregar imagem <input type="file" accept="image/png,image/jpeg,image/webp"></label>
      <p role="status"></p>
      <div data-previa-imagem hidden>
        <label>Nome da imagem <input type="text" maxlength="60"></label>
        <div data-area-imagem>
          <img alt="Prévia da imagem carregada">
          <canvas data-contorno-tela aria-label="Área para desenhar a seleção" hidden></canvas>
          <canvas data-borracha-suave-tela aria-label="Área para passar a borracha suave" hidden></canvas>
          <span data-borracha-suave-cursor aria-hidden="true" hidden></span>
          <div data-recorte-em-andamento aria-hidden="true" hidden>
            <strong>Recorte em andamento…</strong>
            <span>A prévia será atualizada quando terminar.</span>
          </div>
        </div>
        <div class="imagens-editor__acoes">
          <label><input type="checkbox" data-imagem-com-lado> Mostrar seletor de lado</label>
          <div class="modelo-insercao__opcoes" data-lado-na-imagem hidden></div>
        </div>
        <div class="imagens-editor__acoes">
          <button type="button" data-iniciar-contorno="retangulo">Recorte retangular</button>
          <button type="button" data-iniciar-contorno="livre">Recorte livre</button>
          <button type="button" data-iniciar-recorte-inteligente>Recorte inteligente</button>
          <button type="button" data-iniciar-borracha-suave aria-pressed="false">Borracha suave</button>
          <button type="button" data-suavizar-bordas>Suavizar bordas</button>
          <button type="button" data-aumentar-resolucao>Aumentar resolução</button>
          <button type="button" data-desfazer-edicao>Desfazer</button>
          <button type="button" data-restaurar-imagem>Restaurar imagem</button>
        </div>
        <label><input type="checkbox" data-remover-fundo> Remover fundo uniforme ao tocar na prévia</label>
        <label>Tolerância da cor <input type="range" min="0" max="100" value="30" data-tolerancia-cor></label>
        <div data-recorte-inteligente-acoes hidden>
          <button type="button" data-aplicar-recorte-inteligente>Usar este recorte</button>
          <button type="button" data-tentar-recorte-inteligente>Tentar de novo</button>
          <button type="button" data-cancelar-recorte-inteligente>Cancelar recorte</button>
        </div>
        <div data-contorno-acoes hidden>
          <button type="button" data-limpar-selecao>Limpar seleção</button>
          <button type="button" data-aplicar-contorno>Aplicar recorte</button>
          <button type="button" data-cancelar-contorno>Cancelar seleção</button>
        </div>
        <div data-borracha-suave-acoes hidden>
          <label>Tamanho da borracha <input type="range" min="8" max="80" value="28" data-tamanho-borracha-suave></label>
          <div class="imagens-editor__acoes">
            <button type="button" data-concluir-borracha-suave>Concluir borracha</button>
          </div>
        </div>
        <div class="imagens-editor__acoes">
          <button type="button" data-inserir-imagem>Inserir neste mapa</button>
          <button type="button" data-guardar-imagem>Salvar em Lesões personalizadas</button>
        </div>
      </div>`;
    const atualizarConsultaAdministrativa = prepararConsultaAdministrativa(destino);
    const avisoBiblioteca = document.createElement('p');
    avisoBiblioteca.className = 'biblioteca-lesoes__aviso';
    avisoBiblioteca.setAttribute('role','status');
    lista.parentElement.before(avisoBiblioteca);
    document.body.append(painel);
    abrir.onclick = () => painel.showModal();
    painel.querySelector('[data-fechar-imagens]').onclick = () => painel.close();
    const campo = painel.querySelector('[type="file"]'), nome = painel.querySelector('[type="text"]');
    const previa = painel.querySelector('img'), opcoes = painel.querySelector('[data-previa-imagem]');
    const areaImagem = painel.querySelector('[data-area-imagem]');
    previa.addEventListener('load', () => {
      if (previa.naturalHeight) {
        areaImagem.style.setProperty('--proporcao-previa',String(previa.naturalWidth/previa.naturalHeight));
      }
    });
    const indicadorRecorte = painel.querySelector('[data-recorte-em-andamento]');
    const status = painel.querySelector('[role="status"]'), guardar = painel.querySelector('[data-guardar-imagem]');
    const usarLado = painel.querySelector('[data-imagem-com-lado]');
    const destinoLado = painel.querySelector('[data-lado-na-imagem]');
    const ladoDaImagem = criarSeletorDeLado();
    destinoLado.append(ladoDaImagem.rotulo);
    usarLado.onchange = () => { destinoLado.hidden = !usarLado.checked; };
    function reiniciarLado() {
      usarLado.checked = false;
      destinoLado.hidden = true;
      ladoDaImagem.seletor.value = 'direito';
    }
    const tela = document.createElement('canvas'), ctx = tela.getContext('2d', { willReadFrequently: true });
    let original, conta, sequencia = 0, gravando = false;
    const contorno = painel.querySelector('[data-contorno-tela]');
    const controlesContorno = painel.querySelector('[data-contorno-acoes]');
    const modosSelecao = painel.querySelectorAll('[data-iniciar-contorno]');
    const limparSelecao = painel.querySelector('[data-limpar-selecao]');
    const aplicarContorno = painel.querySelector('[data-aplicar-contorno]');
    const removerPorCor = painel.querySelector('[data-remover-fundo]');
    const tolerancia = painel.querySelector('[data-tolerancia-cor]');
    const inserirNesteMapa = painel.querySelector('[data-inserir-imagem]');
    const iniciarInteligente = painel.querySelector('[data-iniciar-recorte-inteligente]');
    const acoesInteligente = painel.querySelector('[data-recorte-inteligente-acoes]');
    const aplicarInteligente = painel.querySelector('[data-aplicar-recorte-inteligente]');
    const tentarInteligente = painel.querySelector('[data-tentar-recorte-inteligente]');
    const iniciarBorracha = painel.querySelector('[data-iniciar-borracha-suave]');
    const borracha = painel.querySelector('[data-borracha-suave-tela]');
    const cursorBorracha = painel.querySelector('[data-borracha-suave-cursor]');
    const acoesBorracha = painel.querySelector('[data-borracha-suave-acoes]');
    const tamanhoBorracha = painel.querySelector('[data-tamanho-borracha-suave]');
    const desfazerEdicao = painel.querySelector('[data-desfazer-edicao]');
    const aumentarResolucao = painel.querySelector('[data-aumentar-resolucao]');
    const historicoImagem = [];
    let passada = null;
    let sessaoInteligente = null;
    let fonteInteligente = null;
    let fonteOriginal = null;
    let origemX = 0, origemY = 0;
    let escalaDaEdicao = 1;
    let recorteManual = false;
    let moduloInteligente;
    let tentativaDeCarregamento = 0;
    function carregarRecorteInteligente() {
      if (!moduloInteligente) {
        const arquivo = './recorte-inteligente.mjs?v=recorte-um-clique&tentativa=' + tentativaDeCarregamento;
        moduloInteligente = import(arquivo).catch(erro => {
          moduloInteligente = undefined;
          tentativaDeCarregamento++;
          throw new Error('O navegador não carregou a ferramenta de recorte. Use Tentar de novo.', {cause:erro});
        });
      }
      return moduloInteligente;
    }
    function obterFonteInteligente() {
      if (!fonteInteligente) {
        fonteInteligente = document.createElement('canvas');
        fonteInteligente.width = tela.width; fonteInteligente.height = tela.height;
        fonteInteligente.getContext('2d',{willReadFrequently:true}).drawImage(tela,0,0);
      }
      return fonteInteligente;
    }
    function obterFonteOriginal() {
      if (!fonteOriginal) {
        fonteOriginal = document.createElement('canvas');
        fonteOriginal.width = original.width; fonteOriginal.height = original.height;
        fonteOriginal.getContext('2d',{willReadFrequently:true}).putImageData(original,0,0);
      }
      return fonteOriginal;
    }
    const pontos = [];
    const historicoSelecao = [];
    let gesto = null;
    let modoSelecao = '';
    function redesenharBorracha() {
      const visual = borracha.getContext('2d');
      visual.clearRect(0,0,borracha.width,borracha.height);
      visual.drawImage(tela,0,0);
    }
    function encerrarPassada(evento) {
      if (!passada || (evento && passada.id !== evento.pointerId)) return;
      const antes = passada.antes;
      passada = null;
      const depois = ctx.getImageData(0,0,tela.width,tela.height).data;
      if (depois.some((valor,i) => i%4 === 3 && valor !== antes.pixels.data[i])) {
        guardarEdicao(antes);
        fonteInteligente = null;
        previaAtual();
      }
    }
    function definirBorracha(ativo) {
      if (!ativo) encerrarPassada();
      borracha.hidden = !ativo; acoesBorracha.hidden = !ativo;
      cursorBorracha.hidden = true;
      areaImagem.classList.toggle('imagem-editor--borracha',ativo);
      iniciarBorracha.setAttribute('aria-pressed',String(ativo));
      if (ativo) {
        borracha.width = tela.width; borracha.height = tela.height;
        redesenharBorracha();
      }
    }
    function capturarEdicao() {
      return { pixels:ctx.getImageData(0,0,tela.width,tela.height), origemX, origemY, recorteManual, escalaDaEdicao };
    }
    function guardarEdicao(estado = capturarEdicao()) {
      historicoImagem.push(estado);
      let bytes = historicoImagem.reduce((total,item) => total + item.pixels.data.byteLength,0);
      while (historicoImagem.length > 8 || bytes > 32_000_000) {
        bytes -= historicoImagem.shift().pixels.data.byteLength;
      }
    }
    function limparHistoricoImagem() {
      historicoImagem.length = 0;
    }
    function pontoDaBorracha(evento) {
      const area = borracha.getBoundingClientRect();
      return {
        x: (evento.clientX-area.left)*tela.width/area.width,
        y: (evento.clientY-area.top)*tela.height/area.height,
        area,
      };
    }
    function moverCursorBorracha(evento) {
      const { area } = pontoDaBorracha(evento);
      cursorBorracha.style.left = `${evento.clientX-area.left}px`;
      cursorBorracha.style.top = `${evento.clientY-area.top}px`;
      cursorBorracha.style.width = cursorBorracha.style.height = `${tamanhoBorracha.value}px`;
      cursorBorracha.hidden = false;
    }
    function passarBorracha(ponto) {
      const { ponta, raio, anterior } = passada;
      const passos = anterior ? Math.max(1,Math.ceil(Math.hypot(ponto.x-anterior.x,ponto.y-anterior.y)/(raio*.45))) : 1;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      for (let i=1; i<=passos; i++) {
        const x = anterior ? anterior.x+(ponto.x-anterior.x)*i/passos : ponto.x;
        const y = anterior ? anterior.y+(ponto.y-anterior.y)*i/passos : ponto.y;
        ctx.drawImage(ponta,x-raio,y-raio,raio*2,raio*2);
      }
      ctx.restore();
      passada.anterior = ponto;
      redesenharBorracha();
    }
    borracha.addEventListener('pointerdown', evento => {
      if (passada || evento.button !== 0 || evento.isPrimary === false) return;
      evento.preventDefault();
      const ponto = pontoDaBorracha(evento);
      const raio = Math.max(2,Number(tamanhoBorracha.value)*tela.width/ponto.area.width/2);
      const ponta = document.createElement('canvas');
      ponta.width = ponta.height = Math.ceil(2*raio);
      const pincel = ponta.getContext('2d'), centro = ponta.width/2;
      const gradiente = pincel.createRadialGradient(centro,centro,0,centro,centro,centro);
      gradiente.addColorStop(0,'#000');
      gradiente.addColorStop(.32,'#000');
      gradiente.addColorStop(1,'#0000');
      pincel.fillStyle = gradiente; pincel.fillRect(0,0,ponta.width,ponta.height);
      passada = {id:evento.pointerId,raio,ponta,anterior:null,antes:capturarEdicao()};
      borracha.setPointerCapture(evento.pointerId);
      moverCursorBorracha(evento);
      passarBorracha(ponto);
    });
    borracha.addEventListener('pointermove', evento => {
      if (evento.pointerType === 'mouse' || passada?.id === evento.pointerId) moverCursorBorracha(evento);
      if (passada?.id === evento.pointerId) passarBorracha(pontoDaBorracha(evento));
    });
    borracha.addEventListener('pointerleave', () => { cursorBorracha.hidden = true; });
    for (const tipo of ['pointerup','pointercancel','lostpointercapture']) {
      borracha.addEventListener(tipo, evento => {
        encerrarPassada(evento);
        if (evento.pointerType !== 'mouse') cursorBorracha.hidden = true;
      });
    }
    iniciarBorracha.onclick = () => {
      if (!original) return;
      if (!borracha.hidden) { definirBorracha(false); return; }
      if (!prepararEdicao()) return;
      definirBorracha(true);
      status.textContent = 'Passe a borracha na borda para suavizar a transição para o fundo transparente.';
    };
    desfazerEdicao.onclick = () => {
      if (sessaoInteligente) {
        desfazerRecorteInteligente();
        return;
      }
      if (modoSelecao && desfazerSelecao()) return;
      if (modoSelecao) definirContorno();
      encerrarPassada();
      const anterior = historicoImagem.pop();
      if (!anterior) { status.textContent = 'Ainda não há uma edição para desfazer.'; return; }
      tela.width = anterior.pixels.width; tela.height = anterior.pixels.height;
      ctx.putImageData(anterior.pixels,0,0);
      origemX = anterior.origemX; origemY = anterior.origemY; recorteManual = anterior.recorteManual;
      escalaDaEdicao = anterior.escalaDaEdicao;
      fonteInteligente = null;
      previaAtual();
      if (!borracha.hidden) {
        borracha.width = tela.width; borracha.height = tela.height;
        redesenharBorracha();
      }
      status.textContent = 'Última edição desfeita.';
    };
    painel.querySelector('[data-suavizar-bordas]').onclick = () => {
      if (!prepararEdicao()) return;
      const antes = capturarEdicao();
      const pixels = ctx.getImageData(0,0,tela.width,tela.height);
      if (!suavizarAlfa(pixels)) { status.textContent = 'A imagem não tem bordas visíveis para suavizar.'; return; }
      guardarEdicao(antes);
      ctx.putImageData(pixels,0,0);
      fonteInteligente = null;
      previaAtual();
      status.textContent = 'Bordas suavizadas. Use Desfazer para voltar à etapa anterior.';
    };
    aumentarResolucao.onclick = () => executarComImagemPronta(() => {
      if (escalaDaEdicao !== 1) return;
      const largura = tela.width * fatorAmpliacao;
      const altura = tela.height * fatorAmpliacao;
      if (largura > limiteLadoEdicao || altura > limiteLadoEdicao || largura * altura > limitePixelsEdicao) {
        status.textContent = 'A imagem é grande demais para ampliar 10 vezes neste editor. Recorte a área desejada e tente novamente.';
        return;
      }
      const ampliada = document.createElement('canvas');
      ampliada.width = largura;
      ampliada.height = altura;
      const destino = ampliada.getContext('2d');
      destino.imageSmoothingQuality = 'high';
      destino.drawImage(tela, 0, 0, ampliada.width, ampliada.height);
      const src = codificarImagem(ampliada);
      if (!src) {
        status.textContent = 'A imagem ampliada excede o limite para inserir ou guardar. Você pode usar a resolução atual.';
        return;
      }
      guardarEdicao();
      tela.width = ampliada.width;
      tela.height = ampliada.height;
      ctx.drawImage(ampliada, 0, 0);
      escalaDaEdicao = fatorAmpliacao;
      origemX *= fatorAmpliacao;
      origemY *= fatorAmpliacao;
      fonteInteligente = null;
      previaAtual(src);
      status.textContent = `Resolução aumentada para ${tela.width} × ${tela.height} pixels. Use Desfazer para comparar com a etapa anterior.`;
    });
    painel.querySelector('[data-concluir-borracha-suave]').onclick = () => {
      definirBorracha(false);
      status.textContent = 'Borracha concluída. Confira a prévia antes de inserir ou guardar.';
    };
    painel.addEventListener('close', () => { if (!borracha.hidden) definirBorracha(false); });
    function definirContorno(modo = '') {
      pontos.length = 0; gesto = null;
      historicoSelecao.length = 0;
      modoSelecao = modo;
      const ativo = Boolean(modo);
      contorno.hidden = !ativo; controlesContorno.hidden = !ativo;
      if (ativo) atualizarContorno();
    }
    function caminho(contexto, fechar) {
      contexto.beginPath();
      pontos.forEach(([x,y], i) => i ? contexto.lineTo(x,y) : contexto.moveTo(x,y));
      if (fechar) contexto.closePath();
    }
    function atualizarContorno() {
      const area = previa.getBoundingClientRect();
      if (!area.width || !area.height) return;
      const densidade = window.devicePixelRatio || 1;
      contorno.width = Math.round(area.width*densidade);
      contorno.height = Math.round(area.height*densidade);
      const guia = contorno.getContext('2d');
      guia.scale(contorno.width/tela.width,contorno.height/tela.height);
      const escalaX = tela.width/area.width, escalaY = tela.height/area.height;
      const linha = (escalaX+escalaY)/2;
      if (pontos.length >= 3) {
        caminho(guia,true);
        guia.rect(0,0,tela.width,tela.height);
        guia.fillStyle = '#0007'; guia.fill('evenodd');
      }
      if (pontos.length >= 2) {
        caminho(guia,pontos.length >= 3);
        guia.strokeStyle = '#102518'; guia.lineWidth = 4*linha; guia.stroke();
        guia.strokeStyle = '#fff'; guia.lineWidth = 2*linha; guia.stroke();
      }
    }
    new ResizeObserver(() => { if (!contorno.hidden) atualizarContorno(); }).observe(previa);
    function posicao(evento) {
      const area = contorno.getBoundingClientRect();
      return [
        Math.max(0,Math.min(tela.width,(evento.clientX-area.left)*tela.width/area.width)),
        Math.max(0,Math.min(tela.height,(evento.clientY-area.top)*tela.height/area.height)),
      ];
    }
    contorno.addEventListener('pointerdown', evento => {
      if (gesto || evento.button !== 0 || evento.isPrimary === false) return;
      evento.preventDefault();
      const inicio = posicao(evento);
      gesto = { id:evento.pointerId, inicio, anterior:pontos.slice() };
      pontos.splice(0,pontos.length,inicio);
      contorno.setPointerCapture(evento.pointerId);
      atualizarContorno();
    });
    function atualizarSelecaoLivreOuRetangular(evento) {
      const [x,y] = posicao(evento);
      if (modoSelecao === 'retangulo') {
        const [inicioX,inicioY] = gesto.inicio;
        pontos.splice(0,pontos.length,[inicioX,inicioY],[x,inicioY],[x,y],[inicioX,y]);
      } else {
        const [anteriorX,anteriorY] = pontos.at(-1);
        if (Math.hypot(x-anteriorX,y-anteriorY) >= 1.5 && pontos.length < 1500) pontos.push([x,y]);
      }
    }
    contorno.addEventListener('pointermove', evento => {
      if (gesto?.id !== evento.pointerId) return;
      atualizarSelecaoLivreOuRetangular(evento);
      atualizarContorno();
    });
    contorno.addEventListener('pointerup', evento => {
      if (gesto?.id !== evento.pointerId) return;
      atualizarSelecaoLivreOuRetangular(evento);
      if (JSON.stringify(gesto.anterior) !== JSON.stringify(pontos)) {
        historicoSelecao.push(gesto.anterior);
        if (historicoSelecao.length > 8) historicoSelecao.shift();
      }
      gesto = null; atualizarContorno();
    });
    function cancelarGesto(evento) {
      if (gesto?.id !== evento.pointerId) return;
      if (gesto.anterior) pontos.splice(0,pontos.length,...gesto.anterior);
      gesto = null; atualizarContorno();
    }
    contorno.addEventListener('pointercancel', cancelarGesto);
    contorno.addEventListener('lostpointercapture', cancelarGesto);
    function desfazerSelecao() {
      if (gesto) {
        cancelarGesto({pointerId:gesto.id});
      } else if (historicoSelecao.length) {
        pontos.splice(0,pontos.length,...historicoSelecao.pop());
        atualizarContorno();
      } else {
        return false;
      }
      status.textContent = 'Última alteração da seleção desfeita.';
      return true;
    }
    const instrucoes = {
      retangulo: 'Arraste de um canto ao outro da área que quer manter. Depois escolha Aplicar recorte.',
      livre: 'Pressione e desenhe ao redor da área com o dedo ou o mouse. Solte para fechar o contorno.',
    };
    modosSelecao.forEach(botao => botao.onclick = () => {
      if (!prepararEdicao()) return;
      const modo = botao.dataset.iniciarContorno;
      definirContorno(modo);
      status.textContent = instrucoes[modo];
    });
    limparSelecao.onclick = () => {
      if (!desfazerSelecao()) status.textContent = 'Ainda não há uma seleção para desfazer.';
    };
    painel.querySelector('[data-cancelar-contorno]').onclick = () => {
      definirContorno(); status.textContent = 'Seleção cancelada.';
    };
    function aplicarSelecao() {
      if (pontos.length < 3 || gesto) {
        status.textContent = 'Termine de marcar a área antes de iniciar o recorte.';
        return false;
      }
      const esquerda = Math.floor(Math.min(...pontos.map(p => p[0])));
      const topo = Math.floor(Math.min(...pontos.map(p => p[1])));
      const largura = Math.ceil(Math.max(...pontos.map(p => p[0]))) - esquerda;
      const altura = Math.ceil(Math.max(...pontos.map(p => p[1]))) - topo;
      if (largura < 2 || altura < 2) { status.textContent = 'Marque uma área maior para recortar.'; return false; }
      const recorte = document.createElement('canvas');
      recorte.width = largura; recorte.height = altura;
      const destino = recorte.getContext('2d',{willReadFrequently:true});
      destino.translate(-esquerda,-topo);
      caminho(destino,true);
      destino.clip('evenodd'); destino.drawImage(tela,0,0);
      const pixels = destino.getImageData(0,0,largura,altura);
      if (!pixels.data.some((valor,i) => i % 4 === 3 && valor > 0)) {
        status.textContent = 'A seleção ficou vazia. Selecione novamente a área desejada.'; return false;
      }
      guardarEdicao();
      tela.width = largura; tela.height = altura;
      ctx.putImageData(pixels,0,0);
      fonteInteligente = null;
      recorteManual = true;
      origemX += esquerda; origemY += topo;
      definirContorno(); previaAtual();
      status.textContent = 'Área recortada. Agora você pode usar Recorte inteligente nesta área.';
      return true;
    }
    aplicarContorno.onclick = aplicarSelecao;
    const cliente = () => window.endomapaSupabase;
    const simulada = () => window.ENDOMAPA_SUPABASE?.projectUrl === 'simulado';
    const chave = id => 'endocarta-imagens-' + id;
    const locais = id => JSON.parse(localStorage.getItem(chave(id)) || '[]');
    function previaAtual(src = tela.toDataURL('image/webp', qualidadePrevia)) {
      aumentarResolucao.disabled = escalaDaEdicao !== 1;
      previa.src = src;
      return src;
    }
    function fecharInteligente() {
      sessaoInteligente = null;
      mostrarProcessamento(false);
      acoesInteligente.hidden = true;
      delete aplicarInteligente.dataset.recortePronto;
      iniciarInteligente.textContent = 'Recorte inteligente';
      definirContorno();
      if (original) previaAtual();
    }
    iniciarInteligente.onclick = async () => {
      if (!original) return;
      if (sessaoInteligente) {
        await processarInteligente(sessaoInteligente);
        return;
      }
      if (modoSelecao && !aplicarSelecao()) return;
      if (!borracha.hidden) definirBorracha(false);
      const fonte = obterFonteInteligente();
      const sessao = sessaoInteligente = {
        fonte, candidato:null, anteriores:[], acoesPendentes:new Set(), operacao:null, processando:false, refinar:recorteManual, origemX, origemY,
        original: recorteManual ? obterFonteOriginal() : fonte,
      };
      previa.src = fonte.toDataURL('image/png');
      acoesInteligente.hidden = false;
      status.textContent = 'Preparando o recorte inteligente…';
      await processarInteligente(sessao);
    };
    tentarInteligente.onclick = () => {
      if (sessaoInteligente) processarInteligente(sessaoInteligente);
    };
    painel.querySelector('[data-cancelar-recorte-inteligente]').onclick = () => {
      fecharInteligente(); status.textContent = 'Recorte inteligente cancelado.';
    };
    function aplicarSelecaoInteligente() {
      const candidato = sessaoInteligente?.candidato;
      if (!candidato || sessaoInteligente.processando) {
        status.textContent = sessaoInteligente?.processando
          ? 'O recorte está em andamento. A prévia aparecerá quando terminar.'
          : 'Toque na área que quer manter para criar uma prévia do recorte.';
        return false;
      }
      const { width, height } = candidato;
      const pixels = candidato.getContext('2d').getImageData(0,0,width,height);
      let esquerda=width, topo=height, direita=0, fundo=0;
      for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
        if (pixels.data[(y*width+x)*4+3] <= 12) continue;
        esquerda=Math.min(esquerda,x); topo=Math.min(topo,y);
        direita=Math.max(direita,x); fundo=Math.max(fundo,y);
      }
      if (direita <= esquerda || fundo <= topo) return false;
      guardarEdicao();
      tela.width = direita-esquerda+1; tela.height = fundo-topo+1;
      ctx.drawImage(candidato,-esquerda,-topo);
      fonteInteligente = null; recorteManual = false;
      origemX += esquerda; origemY += topo;
      fecharInteligente(); status.textContent = 'Recorte aplicado. Você já pode inserir ou guardar a imagem.';
      return true;
    }
    aplicarInteligente.onclick = aplicarSelecaoInteligente;
    function desfazerRecorteInteligente() {
      const sessao = sessaoInteligente;
      if (sessao.processando && sessao.candidato) {
        sessao.operacao = null;
        sessao.processando = false;
        sessao.acoesPendentes.clear();
        mostrarProcessamento(false);
        iniciarInteligente.textContent = 'Recorte inteligente';
        aplicarInteligente.dataset.recortePronto = 'true';
      } else if (sessao.anteriores.length) {
        sessao.candidato = sessao.anteriores.pop();
        previa.src = sessao.candidato.toDataURL('image/webp',.86);
      } else {
        fecharInteligente();
      }
      status.textContent = 'Última alteração do recorte inteligente desfeita.';
    }
    function prepararEdicao() {
      if (!original) return false;
      if (!borracha.hidden) definirBorracha(false);
      if (modoSelecao) {
        if (pontos.length >= 3 && !gesto) {
          if (!aplicarSelecao()) return false;
        } else definirContorno();
      }
      if (sessaoInteligente) {
        if (sessaoInteligente.candidato && !sessaoInteligente.processando) {
          if (!aplicarSelecaoInteligente()) return false;
        } else fecharInteligente();
      }
      return true;
    }
    function executarComImagemPronta(acao) {
      if (sessaoInteligente?.processando) {
        sessaoInteligente.acoesPendentes.add(acao);
        status.textContent = 'A ação será concluída assim que o recorte estiver pronto.';
        return;
      }
      if (prepararEdicao()) acao();
    }
    function lerModelo() {
      let largura = tela.width, altura = tela.height;
      let src = codificarImagem(tela,previa.src);
      if (!src) {
        const reduzida = document.createElement('canvas');
        const destino = reduzida.getContext('2d');
        while (!src && Math.max(largura,altura)>640) {
          largura = Math.max(1,Math.round(largura*.8));
          altura = Math.max(1,Math.round(altura*.8));
          reduzida.width = largura; reduzida.height = altura;
          destino.imageSmoothingQuality = 'high';
          destino.drawImage(tela,0,0,largura,altura);
          src = codificarImagem(reduzida);
        }
      }
      const item = modelo(src, nome.value.trim() || 'Imagem personalizada', tela.width / tela.height);
      if (!item) throw new Error('A imagem ultrapassa o limite para guardar ou tem uma proporção muito estreita. Recorte a área desejada e tente novamente.');
      return { item, largura, altura };
    }
    campo.onchange = async () => {
      const arquivo = campo.files[0], passagem = ++sequencia;
      definirBorracha(false); limparHistoricoImagem();
      reiniciarLado();
      opcoes.hidden = true; original = null; fonteInteligente = null; fonteOriginal = null;
      recorteManual = false; origemX = origemY = 0; fecharInteligente();
      escalaDaEdicao = 1;
      if (!arquivo) return;
      if (!['image/png','image/jpeg','image/webp'].includes(arquivo.type) || arquivo.size > 15000000) {
        status.textContent = 'Escolha um arquivo PNG, JPEG ou WebP de até 15 MB.';
        return;
      }
      const url = URL.createObjectURL(arquivo);
      try {
        const img = new Image(); img.src = url;
        await img.decode();
        if (passagem !== sequencia) return;
        const escala = Math.min(1, limiteLadoEdicao/Math.max(img.naturalWidth,img.naturalHeight),
          Math.sqrt(limitePixelsEdicao/(img.naturalWidth*img.naturalHeight)));
        tela.width = Math.max(1, Math.round(img.naturalWidth*escala));
        tela.height = Math.max(1, Math.round(img.naturalHeight*escala));
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, tela.width, tela.height);
        original = ctx.getImageData(0, 0, tela.width, tela.height);
        nome.value = arquivo.name.replace(/\.[^.]+$/, '').slice(0,60);
        previaAtual(); opcoes.hidden = false;
        status.textContent = escala < 1
          ? `Imagem ajustada para ${tela.width} × ${tela.height} pixels para edição.`
          : `Imagem de ${tela.width} × ${tela.height} pixels pronta para inserir ou guardar.`;
        if (!navigator.connection?.saveData && !['slow-2g','2g'].includes(navigator.connection?.effectiveType)) {
          carregarRecorteInteligente().then(modulo => {
            if (passagem === sequencia && !modulo.temFundoConhecido(obterFonteInteligente())) return modulo.precarregarModelo();
          }).catch(() => {});
        }
      } catch {
        if (passagem === sequencia) status.textContent = 'Não foi possível abrir essa imagem.';
      } finally { URL.revokeObjectURL(url); }
    };
    function mostrarProcessamento(ativo) {
      indicadorRecorte.hidden = !ativo;
      areaImagem.setAttribute('aria-busy', String(ativo));
    }

    function aguardarPreviaDoAviso() {
      if (document.hidden) return Promise.resolve();
      return new Promise(resolve => {
        const limite = setTimeout(resolve, 100);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          clearTimeout(limite);
          resolve();
        }));
      });
    }

    async function processarInteligente(sessao,ponto) {
      if (sessao !== sessaoInteligente) return;
      if (sessao.processando) {
        status.textContent = 'O recorte está em andamento. Você pode cancelar ou usar Desfazer.';
        return;
      }
      const operacao = sessao.operacao = {};
      const vigente = () => sessao === sessaoInteligente && sessao.operacao === operacao;
      sessao.processando = true;
      delete aplicarInteligente.dataset.recortePronto;
      iniciarInteligente.textContent = 'Recortando…';
      mostrarProcessamento(true);
      status.textContent = 'Recorte em andamento. A prévia será atualizada quando terminar.';
      const espera = setTimeout(() => {
        if (vigente() && sessao.processando) {
          status.textContent = 'O recorte ainda está em andamento. Em fundos complexos, o primeiro resultado pode demorar.';
        }
      }, 3500);
      let concluiu = false;
      try {
        await aguardarPreviaDoAviso();
        if (!vigente()) return;
        const { detectarArea, temFundoQuadriculado, sugerirPonto } = await carregarRecorteInteligente();
        if (!vigente()) return;
        const herdarXadrez = temFundoQuadriculado(sessao.original);
        const area = ponto || sugerirPonto(sessao.fonte,herdarXadrez);
        let candidato;
        try {
          candidato = await detectarArea(sessao.fonte,area,sessao.refinar,herdarXadrez);
        } catch (erro) {
          if (!sessao.refinar || !vigente()) throw erro;
          status.textContent = 'Refazendo a seleção com a referência da imagem original…';
          const global = {
            x: (sessao.origemX + area.x*sessao.fonte.width)/(sessao.original.width*escalaDaEdicao),
            y: (sessao.origemY + area.y*sessao.fonte.height)/(sessao.original.height*escalaDaEdicao),
          };
          const selecao = await detectarArea(sessao.original,global,true,herdarXadrez);
          candidato = document.createElement('canvas');
          candidato.width = sessao.fonte.width; candidato.height = sessao.fonte.height;
          const saida = candidato.getContext('2d',{willReadFrequently:true});
          saida.drawImage(sessao.fonte,0,0);
          saida.globalCompositeOperation = 'destination-in';
          saida.drawImage(selecao,-sessao.origemX,-sessao.origemY,selecao.width*escalaDaEdicao,selecao.height*escalaDaEdicao);
          saida.globalCompositeOperation = 'source-over';
          if (!saida.getImageData(0,0,candidato.width,candidato.height).data.some((valor,i) => i % 4 === 3 && valor > 12)) {
            throw new Error('Toque mais para dentro da área que quer preservar.');
          }
        }
        if (!vigente()) return;
        if (sessao.candidato) {
          sessao.anteriores.push(sessao.candidato);
          if (sessao.anteriores.length > 8) sessao.anteriores.shift();
        }
        sessao.candidato = candidato; previa.src = candidato.toDataURL('image/webp',.86);
        concluiu = true;
        const antes = sessao.fonte.getContext('2d').getImageData(0,0,candidato.width,candidato.height).data;
        const depois = candidato.getContext('2d').getImageData(0,0,candidato.width,candidato.height).data;
        const reduziuFundo = antes.some((valor,i) => i%4 === 3 && valor > 80 && depois[i] < valor-32);
        status.textContent = reduziuFundo
          ? 'O recorte está pronto. Confira a prévia e escolha Usar este recorte, ou toque em outro ponto para ajustar.'
          : 'A seleção ficou igual à imagem atual. Toque na parte que quer preservar para tentar outro recorte.';
      } catch (erro) {
        console.warn('Recorte inteligente:',erro);
        if (vigente()) status.textContent = erro.cause || erro.message === 'Toque mais para dentro da área que quer preservar.'
          ? erro.message : 'Não foi possível identificar a área. Tente tocar em outro ponto.';
      } finally {
        clearTimeout(espera);
        if (vigente()) {
          mostrarProcessamento(false);
          sessao.processando = false;
          iniciarInteligente.textContent = 'Recorte inteligente';
          if (sessao.candidato) aplicarInteligente.dataset.recortePronto = 'true';
          if (concluiu && sessao.acoesPendentes.size && aplicarSelecaoInteligente()) {
            sessao.acoesPendentes.forEach(acao => acao());
          }
        }
      }
    }
    previa.onclick = evento => {
      if (sessaoInteligente) {
        const area = previa.getBoundingClientRect();
        processarInteligente(sessaoInteligente,{
          x: (evento.clientX-area.left)/area.width,
          y: (evento.clientY-area.top)/area.height,
        });
        return;
      }
      if (!original || !removerPorCor.checked || !contorno.hidden) return;
      const area = previa.getBoundingClientRect();
      const x = Math.min(tela.width-1, Math.floor((evento.clientX-area.left)*tela.width/area.width));
      const y = Math.min(tela.height-1, Math.floor((evento.clientY-area.top)*tela.height/area.height));
      const antes = capturarEdicao();
      if (!removerFundo(tela, Math.max(0,x), Math.max(0,y), Number(tolerancia.value))) return;
      guardarEdicao(antes);
      fonteInteligente = null;
      previaAtual(); status.textContent = 'Confira o recorte na prévia.';
    };
    removerPorCor.onchange = () => {
      if (removerPorCor.checked && prepararEdicao()) status.textContent = 'Toque na cor de fundo que deseja remover.';
    };
    painel.querySelector('[data-restaurar-imagem]').onclick = () => {
      if (!original) return;
      definirBorracha(false); guardarEdicao();
      fecharInteligente();
      tela.width = original.width; tela.height = original.height;
      fonteInteligente = null; recorteManual = false; origemX = origemY = 0;
      escalaDaEdicao = 1;
      ctx.putImageData(original, 0, 0); previaAtual(); status.textContent = 'Imagem original restaurada na prévia.';
    };
    function inserirImagemAtual() {
      try {
        const {item,largura,altura} = lerModelo();
        const resultado = inserir({...item,lado:usarLado.checked ? ladoDaImagem.seletor.value : undefined});
        if (typeof resultado === 'string') status.textContent = resultado;
        else if (resultado !== false) {
          status.textContent = `Imagem inserida no mapa. Dimensões de ${largura} × ${altura} pixels.`;
        }
      }
      catch (erro) { status.textContent = erro.message; }
    }
    inserirNesteMapa.onclick = () => executarComImagemPronta(inserirImagemAtual);
    async function listar(id) {
      try {
        let dados;
        if (simulada()) dados = locais(id);
        else {
          const resposta = await cliente().from('lesoes_personalizadas')
            .select('id,nome,imagem,proporcao,tem_seletor_lado')
            .eq('user_id',id).order('criada_em',{nullsFirst:true}).order('nome').order('id');
          if (resposta.error) throw resposta.error;
          dados = resposta.data;
        }
        if (conta !== id) return;
        const cartoes = document.createDocumentFragment();
        dados.forEach(registro => {
          const item = modelo(registro.imagem, registro.nome, registro.proporcao);
          if (!item) return;
          const cartao = document.createElement('div'), botao = document.createElement('button');
          cartao.dataset.lesaoPersonalizada = '';
          const blocoInsercao = document.createElement('div');
          blocoInsercao.className = 'lesao-personalizada__insercao';
          botao.type = 'button'; botao.className = 'modelo-lesao';
          const miniatura = new Image(); miniatura.src = item.modelo; miniatura.alt = '';
          const rotulo = document.createElement('span'); rotulo.textContent = item.nome;
          const lado = criarSeletorDeLado(item.nome);
          const opcoesInsercao = document.createElement('div');
          opcoesInsercao.className = 'modelo-insercao__opcoes lesao-personalizada__lado';
          const inserirCartao = document.createElement('button');
          inserirCartao.type = 'button';
          inserirCartao.className = 'modelo-insercao__inserir';
          inserirCartao.textContent = 'Inserir';
          inserirCartao.setAttribute('aria-label', `Inserir ${item.nome} com o lado escolhido`);
          opcoesInsercao.append(lado.rotulo);
          const opcoes = document.createElement('details');
          const resumo = document.createElement('summary'); resumo.textContent = 'Opções';
          const acoes = document.createElement('div');
          acoes.className = 'lesao-personalizada__acoes';
          const rotuloLado = document.createElement('label');
          const campoLado = document.createElement('input'); campoLado.type = 'checkbox';
          campoLado.checked = registro.tem_seletor_lado === true;
          campoLado.setAttribute('aria-label', `Mostrar seletor de lado para ${item.nome}`);
          rotuloLado.append(campoLado,' Seletor de lado');
          const atualizarSeletores = ativo => {
            blocoInsercao.classList.toggle('modelo-insercao',ativo);
            opcoesInsercao.hidden = !ativo;
            inserirCartao.hidden = !ativo;
          };
          atualizarSeletores(campoLado.checked);
          botao.append(miniatura, rotulo);
          botao.onclick = inserirCartao.onclick = () => {
            const resultado = inserir({...item,lado:opcoesInsercao.hidden ? undefined : lado.seletor.value});
            if (typeof resultado === 'string') avisoBiblioteca.textContent = resultado;
          };
          campoLado.onchange = async () => {
            const ativo = campoLado.checked;
            campoLado.disabled = true;
            avisoBiblioteca.textContent = '';
            try {
              if (simulada()) {
                const atualizadas = locais(id).map(entrada => entrada.id === registro.id ? {...entrada,tem_seletor_lado:ativo} : entrada);
                localStorage.setItem(chave(id),JSON.stringify(atualizadas));
              } else {
                const { error } = await cliente().from('lesoes_personalizadas')
                  .update({tem_seletor_lado:ativo}).eq('id',registro.id).eq('user_id',id);
                if (error) throw error;
              }
              if (conta === id) atualizarSeletores(ativo);
            } catch {
              campoLado.checked = !ativo;
              if (conta === id) avisoBiblioteca.textContent = 'Não foi possível salvar o seletor de lado.';
            } finally { campoLado.disabled = false; }
          };
          const excluir = document.createElement('button');
          excluir.type = 'button'; excluir.className = 'lesao-personalizada__remover'; excluir.textContent = 'Remover';
          excluir.setAttribute('aria-label', 'Remover ' + item.nome + ' das lesões personalizadas');
          excluir.onclick = async () => {
            if (!confirm('Remover esta imagem das Lesões personalizadas?')) return;
            excluir.disabled = true;
            try {
              if (simulada()) localStorage.setItem(chave(id), JSON.stringify(locais(id).filter(i => i.id !== registro.id)));
              else {
                const { error } = await cliente().from('lesoes_personalizadas').delete().eq('id',registro.id).eq('user_id',id);
                if (error) throw error;
              }
              await listar(id);
            } catch { if (conta === id) avisoBiblioteca.textContent = 'Não foi possível remover a imagem.'; excluir.disabled = false; }
          };
          opcoes.append(resumo,rotuloLado);
          acoes.append(opcoes,excluir);
          blocoInsercao.append(botao,opcoesInsercao,inserirCartao);
          cartao.append(blocoInsercao,acoes); cartoes.append(cartao);
        });
        lista.replaceChildren(cartoes);
      } catch { if (conta === id) avisoBiblioteca.textContent = 'Não foi possível carregar as lesões personalizadas.'; }
    }
    async function salvarImagemAtual() {
      if (!conta) { status.textContent = 'Entre na sua conta para guardar uma lesão personalizada.'; return; }
      if (gravando) { status.textContent = 'A imagem já está sendo salva.'; return; }
      const id = conta;
      gravando = true;
      try {
        const {item,largura,altura} = lerModelo();
        const registro = {
          id:crypto.randomUUID(), nome:item.nome, imagem:item.modelo,
          proporcao:Number(item.proporcao), tem_seletor_lado:usarLado.checked
        };
        if (simulada()) localStorage.setItem(chave(id), JSON.stringify([...locais(id), registro]));
        else {
          const { error } = await cliente().from('lesoes_personalizadas').insert({ ...registro, user_id: id });
          if (error) throw new Error('Não foi possível salvar a imagem na conta.');
        }
        if (conta === id) {
          status.textContent = `Imagem salva em Lesões personalizadas. Dimensões de ${largura} × ${altura} pixels.`;
          await listar(id);
        }
      } catch (erro) {
        if (conta === id) status.textContent = erro.message;
      } finally { gravando = false; }
    }
    guardar.onclick = () => executarComImagemPronta(salvarImagemAtual);
    function carregarConta(perfil) {
      atualizarConsultaAdministrativa(perfil);
      if (conta === perfil?.user_id) return;
      definirBorracha(false); limparHistoricoImagem();
      reiniciarLado(); avisoBiblioteca.textContent = '';
      conta = perfil?.user_id; sequencia++; campo.value = ''; opcoes.hidden = true; original = null; fonteInteligente = null; fonteOriginal = null;
      recorteManual = false; origemX = origemY = 0;
      previa.removeAttribute('src'); fecharInteligente(); lista.replaceChildren();
      if (conta) listar(conta);
    }
    carregarConta(window.endomapaMedico);
    window.addEventListener('endomapa:perfil-carregado', e => carregarConta(e.detail));
  }

  function prepararConsultaAdministrativa(destino) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao botao--secundario';
    botao.dataset.abrirLesoesUsuarios = '';
    botao.textContent = 'Lesões dos usuários';
    botao.setAttribute('aria-haspopup', 'dialog');
    botao.hidden = true;
    destino.append(botao);

    const janela = document.createElement('dialog');
    janela.dataset.lesoesUsuarios = '';
    janela.setAttribute('aria-labelledby', 'titulo-lesoes-usuarios');
    janela.innerHTML = `
      <header class="imagens-editor__cabecalho">
        <h2 id="titulo-lesoes-usuarios">Lesões dos usuários</h2>
        <button type="button" data-fechar>Fechar</button>
      </header>
      <p role="status"></p>
      <div class="lesoes-usuarios__lista"></div>
      <button type="button" data-mais hidden>Carregar mais</button>
    `;
    document.body.append(janela);
    const lista = janela.querySelector('.lesoes-usuarios__lista');
    const estado = janela.querySelector('[role="status"]');
    const mais = janela.querySelector('[data-mais]');
    const tamanhoDaPagina = 12;
    let conta = null, ultimoId = null, sessao = 0;

    async function carregar() {
      const requisicao = sessao;
      mais.disabled = true;
      estado.textContent = 'Carregando lesões…';
      try {
        let consulta = window.endomapaSupabase.from('lesoes_personalizadas')
          .select('id,nome,imagem,proporcao').order('id').limit(tamanhoDaPagina + 1);
        if (ultimoId) consulta = consulta.gt('id', ultimoId);
        const { data, error } = await consulta;
        if (requisicao !== sessao || !janela.open) return;
        if (error) throw error;
        const pagina = data.slice(0, tamanhoDaPagina);
        for (const registro of pagina) {
          const item = modelo(registro.imagem, registro.nome, registro.proporcao);
          if (!item) continue;
          const cartao = document.createElement('details');
          const titulo = document.createElement('summary');
          const imagem = document.createElement('img');
          titulo.textContent = item.nome;
          imagem.alt = item.nome;
          imagem.src = item.modelo;
          imagem.loading = 'lazy';
          cartao.append(titulo, imagem);
          lista.append(cartao);
        }
        ultimoId = pagina.at(-1)?.id ?? ultimoId;
        mais.textContent = 'Carregar mais';
        mais.hidden = data.length <= tamanhoDaPagina;
        estado.textContent = lista.childElementCount ? '' : 'Nenhuma lesão personalizada disponível.';
      } catch {
        if (requisicao !== sessao) return;
        estado.textContent = 'Não foi possível carregar as lesões.';
        mais.textContent = 'Tentar novamente';
        mais.hidden = false;
      } finally {
        if (requisicao === sessao) mais.disabled = false;
      }
    }

    function limparConsulta() {
      sessao++;
      ultimoId = null;
      lista.replaceChildren();
      estado.textContent = '';
      mais.hidden = true;
    }

    botao.onclick = () => {
      if (!conta || janela.open) return;
      limparConsulta();
      janela.showModal();
      carregar();
    };
    janela.querySelector('[data-fechar]').onclick = () => janela.close();
    janela.addEventListener('close', () => { if (!janela.open) limparConsulta(); });
    mais.onclick = carregar;
    return perfil => {
      const autorizado = perfil?.pode_consultar_lesoes_personalizadas === true ? perfil.user_id : null;
      if (conta === autorizado) return;
      conta = autorizado;
      botao.hidden = !conta;
      if (janela.open) janela.close();
      limparConsulta();
    };
  }
  window.endocartaImagensEditor = { iniciar, modelo, imagemValida };
})();
