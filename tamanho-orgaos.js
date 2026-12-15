(() => {
'use strict';
const opcoes = {
  coronal: {
    largura: 1086, altura: 1448,
    regioes: [
      { controle: 'utero', x: 550, y: 531, horizontal: 240, vertical: 217,
        cavidade: { x: 550, y: 544, horizontal: 118, vertical: 155, inclinacao: 0, minimo: .28, inicio: .57, largura: 1.02 } },
      { controle: 'direito', x: 763, y: 720, horizontal: 118, vertical: 148 },
      { controle: 'esquerdo', x: 330, y: 707, horizontal: 118, vertical: 148 },
    ],
  },
  sagital: {
    largura: 1087, altura: 1447,
    regioes: [
      { controle: 'utero', x: 555, y: 521, horizontal: 185, vertical: 174, inclinacao: .65,
        cavidade: { x: 596, y: 565, horizontal: 128, vertical: 58, inclinacao: .81, minimo: .68, inicio: .55, largura: .85 } },
    ],
  },
};

function reduzirPertoDaCavidade(cavidade, x, y, c, s) {
  const dx = x - cavidade.x;
  const dy = y - cavidade.y;
  const eixoX = (dx * c + dy * s) / cavidade.horizontal;
  const eixoY = (dy * c - dx * s) / cavidade.vertical;
  const distancia = Math.sqrt(eixoX * eixoX + eixoY * eixoY);
  const transicao = Math.max(0, Math.min(1, (distancia - cavidade.inicio) / cavidade.largura));
  return cavidade.minimo + (1 - cavidade.minimo) * transicao ** 2 * (3 - 2 * transicao);
}

function prepararRegiao(regiao, largura, altura, escalaX, escalaY) {
  const centroX = regiao.x * escalaX;
  const centroY = regiao.y * escalaY;
  const c = Math.cos(regiao.inclinacao || 0);
  const s = Math.sin(regiao.inclinacao || 0);
  // A projeção da elipse rotacionada delimita os pixels que podem mudar.
  const alcanceX = Math.hypot(regiao.horizontal * c, regiao.vertical * s) * escalaX;
  const alcanceY = Math.hypot(regiao.horizontal * s, regiao.vertical * c) * escalaY;
  const inicioX = Math.max(0, Math.floor(centroX - alcanceX));
  const fimX = Math.min(largura, Math.ceil(centroX + alcanceX) + 1);
  const inicioY = Math.max(0, Math.floor(centroY - alcanceY));
  const fimY = Math.min(altura, Math.ceil(centroY + alcanceY) + 1);
  const pesos = [];
  const ativos = [];
  const cavidade = regiao.cavidade;
  const cCavidade = cavidade ? Math.cos(cavidade.inclinacao) : 1;
  const sCavidade = cavidade ? Math.sin(cavidade.inclinacao) : 0;
  for (let y = inicioY; y < fimY; y += 1) {
    for (let x = inicioX; x < fimX; x += 1) {
      const dx = (x - centroX) / escalaX;
      const dy = (y - centroY) / escalaY;
      const eixoX = (dx * c + dy * s) / regiao.horizontal;
      const eixoY = (dy * c - dx * s) / regiao.vertical;
      const distanciaQuadrada = eixoX * eixoX + eixoY * eixoY;
      if (distanciaQuadrada >= 1) continue;
      const distancia = Math.sqrt(distanciaQuadrada);
      const transicao = Math.max(0, (distancia - .58) / .42);
      const indice = y * largura + x;
      pesos.push((1 - transicao ** 2 * (3 - 2 * transicao)) *
        (cavidade ? reduzirPertoDaCavidade(cavidade, x / escalaX, y / escalaY, cCavidade, sCavidade) : 1));
      ativos.push(indice);
    }
  }
  return { controle: regiao.controle, centroX, centroY, pesos: Float32Array.from(pesos), ativos: Uint32Array.from(ativos) };
}

function prepararDesenho(tela, vista, imagem, valores) {
  const lapis = tela.getContext('2d', { willReadFrequently: true });
  const { width: largura, height: altura } = tela;
  lapis.drawImage(imagem, 0, 0, largura, altura);
  const original = lapis.getImageData(0, 0, largura, altura);
  const resultado = lapis.createImageData(largura, altura);
  const regioes = vista.regioes.map(regiao =>
    prepararRegiao(regiao, largura, altura, largura / vista.largura, altura / vista.altura));
  const marcados = new Uint8Array(largura * altura);
  const desenho = [];
  for (const regiao of regioes) {
    for (const indice of regiao.ativos) {
      if (marcados[indice]) continue;
      marcados[indice] = 1;
      desenho.push(indice);
    }
  }
  const deslocamentoX = new Float32Array(largura * altura);
  const deslocamentoY = new Float32Array(largura * altura);
  let ultimosTamanhos;

  return function desenhar() {
    const tamanhos = regioes.map(regiao => valores[regiao.controle]).join(',');
    if (tamanhos === ultimosTamanhos) return;
    resultado.data.set(original.data);
    deslocamentoX.fill(0);
    deslocamentoY.fill(0);
    for (const { controle, centroX, centroY, pesos, ativos } of regioes) {
      const escala = Number(valores[controle]) / 100;
      const reducao = 1 - 1 / escala;
      if (reducao <= 0) continue;
      for (let i = 0; i < ativos.length; i++) {
        const indice = ativos[i];
        const x = indice % largura;
        const y = Math.floor(indice / largura);
        const peso = reducao * pesos[i];
        deslocamentoX[indice] += (centroX - x) * peso;
        deslocamentoY[indice] += (centroY - y) * peso;
      }
    }
    for (const indice of desenho) {
      if (!deslocamentoX[indice] && !deslocamentoY[indice]) continue;
      const sx = indice % largura + deslocamentoX[indice];
      const sy = Math.floor(indice / largura) + deslocamentoY[indice];
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      const fx = sx - ix;
      const fy = sy - iy;
      const pixel = (iy * largura + ix) * 4;
      for (let canal = 0; canal < 3; canal += 1) {
        const cima = original.data[pixel + canal] * (1 - fx) + original.data[pixel + 4 + canal] * fx;
        const baixo = original.data[pixel + largura * 4 + canal] * (1 - fx) + original.data[pixel + largura * 4 + 4 + canal] * fx;
        resultado.data[indice * 4 + canal] = cima * (1 - fy) + baixo * fy;
      }
    }
    lapis.putImageData(resultado, 0, 0);
    ultimosTamanhos = tamanhos;
  };
}


const padrao = { utero: 100, direito: 100, esquerdo: 100 };
const limites = { utero: 185, direito: 200, esquerdo: 200 };
const valores = { ...padrao };
const entradas = [];
const paineis = [];
const rotulos = { utero: 'Útero', direito: 'Ovário direito', esquerdo: 'Ovário esquerdo' };
const rotuloPorVista = { coronal: 'Tamanho do útero e ovários', sagital: 'Tamanho do útero' };
let quadro = null;

function preservarJuncoesCoronais(camada, posicoes, contornoUtero) {
  const contexto = camada.getContext('2d');
  contexto.save();
  contexto.globalCompositeOperation = 'destination-out';
  if (contornoUtero) contexto.drawImage(contornoUtero, 0, 0);
  // A camada dos ovários começa nestes pontos, onde se liga ao útero.
  for (const [lado, x, y] of [['esquerdo', 411, 484], ['direito', 682, 485]]) {
    const { x: dx, y: dy } = posicoes[lado];
    if (!dx && !dy) continue;
    contexto.save();
    // Estende a proteção para dentro do útero e deixa a faixa móvel abaixo da emenda.
    const interior = lado === 'esquerdo' ? 1 : -1;
    contexto.translate(x + interior * 13, y - 9);
    contexto.scale(1, .54);
    const transicao = contexto.createRadialGradient(0, 0, 35, 0, 0, 58);
    transicao.addColorStop(0, '#000');
    transicao.addColorStop(.5, '#0008');
    transicao.addColorStop(1, '#0000');
    contexto.fillStyle = transicao;
    contexto.fillRect(-58, -58, 116, 116);
    contexto.restore();
  }
  contexto.restore();
}

function alterada(vista) {
  return (vista === 'coronal' || vista === 'sagital') && (valores.utero !== 100 || (vista === 'coronal' && (valores.direito !== 100 || valores.esquerdo !== 100)));
}

function desenhar() {
  if (quadro !== null) cancelAnimationFrame(quadro);
  quadro = null;
  for (const entrada of entradas) {
    if (entrada.secao.hidden) continue;
    const ativa = alterada(entrada.vista) && entrada.desenhar();
    entrada.tela.hidden = !ativa;
  }
}

function atualizarControles() {
  for (const campo of document.querySelectorAll('[data-tamanho-orgao]')) {
    campo.value = valores[campo.dataset.tamanhoOrgao];
    campo.parentElement.querySelector('output').textContent = campo.value + '%';
  }
  if (quadro === null) quadro = requestAnimationFrame(desenhar);
}

function prepararCoronal(tela, configuracao, base) {
  const utero = window.endomapaUteroCoronal;
  const ovarios = window.endomapaOrgaos;
  const tubas = window.endomapaTubas;
  const fonte = document.createElement('canvas');
  fonte.width = tela.width;
  fonte.height = tela.height;
  const contexto = fonte.getContext('2d');
  let assinatura;
  let aplicarTamanho;
  let compondo = false;

  function desenhar(imagem = base) {
    if (!imagem.complete || !imagem.naturalWidth || !base.complete || !base.naturalWidth || !tubas.combinacaoPronta('coronal')) return;
    const posicaoUtero = utero.estado();
    const posicaoOvarios = ovarios.estado();
    const estadoTubas = tubas.estado('coronal');
    const comHidrossalpinge = Object.values(estadoTubas || {}).some(tuba => tuba.inserida && !tuba.removida);
    const preservarJuncoes = valores.utero > 100 && posicaoUtero.visualizacao === 'fechado' && !posicaoUtero.angulo && (!estadoTubas || comHidrossalpinge);
    const atual = JSON.stringify([imagem.currentSrc, base.currentSrc, posicaoUtero, posicaoOvarios, ovarios.ureteres(), estadoTubas, preservarJuncoes]);
    if (assinatura !== atual) {
      compondo = true;
      try {
        const camada = utero.fotografar('coronal') || tubas.fotografar('coronal') || ovarios.fotografar('coronal');
        if (camada && preservarJuncoes) {
          preservarJuncoesCoronais(camada, posicaoOvarios, utero.fotografarFrente());
        }
        contexto.clearRect(0, 0, fonte.width, fonte.height);
        contexto.drawImage(imagem, 0, 0, fonte.width, fonte.height);
        if (camada) contexto.drawImage(camada, 0, 0);
        const regioes = configuracao.regioes.map(regiao => {
          if (regiao.controle !== 'utero') {
            const posicao = posicaoOvarios[regiao.controle];
            return { ...regiao, x: regiao.x + posicao.x, y: regiao.y + posicao.y };
          }
          const mover = forma => {
            if (!posicaoUtero.angulo) return forma;
            const ponto = utero.posicao(forma.x, forma.y);
            return { ...forma, ...ponto, inclinacao: (forma.inclinacao || 0) + posicaoUtero.angulo * Math.PI / 180 };
          };
          return { ...mover(regiao), cavidade: posicaoUtero.visualizacao === 'fechado' ? null : mover(regiao.cavidade) };
        });
        aplicarTamanho = prepararDesenho(tela, { ...configuracao, regioes }, fonte, valores);
        assinatura = atual;
      } finally {
        compondo = false;
      }
    }
    aplicarTamanho();
    return true;
  }

  const reagir = evento => {
    if (!compondo && (!evento.detail?.vista || evento.detail.vista === 'coronal')) atualizarControles();
  };
  base.addEventListener('load', reagir);
  for (const evento of ['utero-movido', 'ovario-movido', 'orgaos-redesenhados', 'tubas-redesenhadas']) {
    window.addEventListener('endomapa:' + evento, reagir);
  }
  return desenhar;
}

function prepararSagital(tela, configuracao, base) {
  const editor = window.endomapaUtero;
  const camada = tela.parentElement.querySelector('[data-utero]');
  const fonte = document.createElement('canvas');
  fonte.width = tela.width;
  fonte.height = tela.height;
  const contexto = fonte.getContext('2d');
  const [regiao] = configuracao.regioes;
  let anguloAnterior;
  let fonteAnterior;
  let aplicarTamanho;

  function desenhar(imagem = base) {
    if (!imagem.complete || !imagem.naturalWidth) return false;
    const angulo = editor.estado().angulo;
    if (angulo !== anguloAnterior || imagem.currentSrc !== fonteAnterior) {
      const moverRegiao = forma => {
        const { x, y } = editor.posicao(forma.x, forma.y, angulo);
        const direcao = editor.posicao(forma.x + Math.cos(forma.inclinacao), forma.y + Math.sin(forma.inclinacao), angulo);
        return { ...forma, x, y, inclinacao: Math.atan2(direcao.y - y, direcao.x - x) };
      };
      contexto.clearRect(0, 0, fonte.width, fonte.height);
      contexto.drawImage(imagem, 0, 0, fonte.width, fonte.height);
      if (angulo) contexto.drawImage(camada, 0, 0);
      const regioes = angulo ? [{ ...moverRegiao(regiao), cavidade: moverRegiao(regiao.cavidade) }] : configuracao.regioes;
      aplicarTamanho = prepararDesenho(tela, { ...configuracao, regioes }, fonte, valores);
      anguloAnterior = angulo;
      fonteAnterior = imagem.currentSrc;
    }
    aplicarTamanho();
    return true;
  }

  base.addEventListener('load', atualizarControles);
  window.addEventListener('endomapa:utero-movido', atualizarControles);
  return desenhar;
}

function instalar(vista, configuracao) {
  const mapa = document.querySelector('[data-mapa-editor="' + vista + '"]');
  const base = mapa.querySelector('[data-mapa-base]');
  const secao = mapa.closest('[data-vista-manual]');
  base.loading = 'eager';
  const tela = Object.assign(document.createElement('canvas'), {
    width: configuracao.largura,
    height: configuracao.altura,
    className: 'mapa-editor__orgaos',
  });
  tela.dataset.tamanhoBase = vista;
  tela.hidden = true;
  mapa.querySelector('[data-assinatura-manual]').before(tela);
  const desenharVista = vista === 'sagital' ? prepararSagital(tela, configuracao, base) : prepararCoronal(tela, configuracao, base);
  const neutras = new Map();
  const prepararNeutra = () => {
    const src = base.dataset.srcVisitante;
    if (neutras.has(src)) return;
    const imagem = new Image();
    imagem.src = src;
    neutras.set(src, imagem);
  };
  base.addEventListener('load', prepararNeutra);
  prepararNeutra();
  entradas.push({ vista, tela, base, secao, neutras, desenhar: desenharVista });

  const desenho = mapa.querySelector('.mapa-editor__desenho');
  const abrir = document.createElement('button');
  abrir.type = 'button';
  abrir.className = 'botao tamanho-orgaos-abrir';
  abrir.dataset.abrirTamanho = vista;
  abrir.textContent = rotuloPorVista[vista];
  abrir.setAttribute('aria-expanded', 'false');
  const painel = document.createElement('section');
  painel.className = 'tamanho-orgaos-local';
  painel.dataset.painelTamanho = vista;
  painel.id = 'tamanho-orgaos-' + vista;
  painel.hidden = true;
  abrir.setAttribute('aria-controls', painel.id);
  const titulo = document.createElement('strong');
  titulo.textContent = rotuloPorVista[vista];
  const fechar = document.createElement('button');
  fechar.type = 'button';
  fechar.className = 'botao botao--secundario';
  fechar.textContent = 'Fechar';
  const topo = document.createElement('div');
  topo.className = 'tamanho-orgaos-topo';
  topo.append(titulo, fechar);
  painel.append(topo);
  const mostrar = visivel => {
    painel.hidden = !visivel;
    abrir.setAttribute('aria-expanded', String(visivel));
  };
  paineis.push({ secao, mostrar });
  fechar.onclick = () => mostrar(false);
  abrir.onclick = () => {
    for (const outro of paineis) outro.mostrar(outro.secao === secao);
    const area = desenho.getBoundingClientRect();
    const alturaLivre = painel.getBoundingClientRect().top;
    window.scrollBy(0, area.top + area.height * .43 - alturaLivre * .51);
  };
  for (const id of vista === 'coronal' ? ['utero', 'direito', 'esquerdo'] : ['utero']) {
    const etiqueta = document.createElement('label');
    etiqueta.textContent = rotulos[id];
    const valor = document.createElement('output');
    valor.textContent = valores[id] + '%';
    const campo = document.createElement('input');
    campo.type = 'range';
    campo.min = '100';
    campo.max = limites[id];
    campo.value = valores[id];
    campo.dataset.tamanhoOrgao = id;
    campo.setAttribute('aria-label', rotulos[id]);
    campo.addEventListener('input', () => {
      if (window.endomapaEditorManual?.ocupado() || window.endomapaHistoricoManual?.ocupado()) {
        campo.value = valores[id];
        return;
      }
      valores[id] = Number(campo.value);
      atualizarControles();
    });
    etiqueta.append(campo, valor);
    painel.append(etiqueta);
  }
  const restaurar = document.createElement('button');
  restaurar.type = 'button';
  restaurar.className = 'botao botao--secundario';
  restaurar.textContent = 'Restaurar tamanhos';
  restaurar.onclick = () => {
    if (window.endomapaEditorManual?.ocupado() || window.endomapaHistoricoManual?.ocupado()) return;
    valores.utero = 100;
    if (vista === 'coronal') valores.direito = valores.esquerdo = 100;
    atualizarControles();
  };
  painel.append(restaurar);
  desenho.append(abrir);
  desenho.after(painel);
}


function capturar() {
  return Object.keys(padrao).some(id => valores[id] !== padrao[id]) ? { ...valores } : undefined;
}

function validar(tamanhos) {
  if (tamanhos === undefined) return;
  if (!tamanhos || Object.keys(padrao).some(id =>
    !Number.isInteger(tamanhos[id]) || tamanhos[id] < padrao[id] || tamanhos[id] > limites[id])) {
    throw new Error('Tamanho de órgão inválido. O mapa aberto foi preservado.');
  }
}

function restaurar(tamanhos) {
  validar(tamanhos);
  for (const id of Object.keys(padrao)) valores[id] = tamanhos?.[id] ?? padrao[id];
  for (const painel of paineis) painel.mostrar(false);
  atualizarControles();
}

function fotografar(vista, divulgacao = false) {
  if (!alterada(vista)) return null;
  const entrada = entradas.find(item => item.vista === vista);
  const neutra = divulgacao ? entrada?.neutras.get(entrada.base.dataset.srcVisitante) : undefined;
  if ((divulgacao && !neutra) || !entrada?.desenhar(neutra)) {
    throw new Error('Aguarde o preparo do mapa com os órgãos ajustados.');
  }
  const foto = document.createElement('canvas');
  foto.width = entrada.tela.width;
  foto.height = entrada.tela.height;
  foto.getContext('2d').drawImage(entrada.tela, 0, 0);
  if (neutra) entrada.desenhar();
  return foto;
}

window.endocartaTamanhoOrgaos = { alterada, capturar, validar, restaurar, fotografar };
for (const [vista, configuracao] of Object.entries(opcoes)) instalar(vista, configuracao);
let perfil = window.endomapaMedico?.id;
window.addEventListener('endomapa:perfil-carregado', evento => {
  if (evento.detail.id !== perfil) restaurar();
  perfil = evento.detail.id;
});
window.addEventListener('endomapa:vistas-alteradas', () => {
  for (const { secao, mostrar } of paineis) if (secao?.hidden) mostrar(false);
  atualizarControles();
});

})();
