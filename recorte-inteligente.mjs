import { FilesetResolver, InteractiveSegmenter } from './assets/vendor/mediapipe/vision_bundle.mjs';

const pasta = new URL('./assets/vendor/mediapipe/', import.meta.url);
const marcarAreaDeInteresse = 1;
let carregamento;
let imagemPreparada;
const margensAnalise = new WeakMap();

function analisarFundo(imagem) {
  const { width, height } = imagem;
  const pixels = imagem.getContext('2d').getImageData(0,0,width,height);
  const original = pixels.data;
  const neutrosLeves = new Uint8Array(width*height);
  for (let i=0; i<neutrosLeves.length; i++) {
    const [r,g,b] = [original[i*4],original[i*4+1],original[i*4+2]];
    if (Math.min(r,g,b) >= 140 && Math.max(r,g,b)-Math.min(r,g,b) <= 15 && original[i*4+3] >= 240) neutrosLeves[i] = 1;
  }
  let neutros = 0, transparentes = 0, amostras = 0, transicoes = 0;
  const margem = Math.max(2, Math.round(Math.min(width,height)*.025));
  if (Math.min(width,height) <= 2*margem) return;
  const bordas = [
    Array.from({length:width}, (_,x) => margem*width+x),
    Array.from({length:width}, (_,x) => (height-1-margem)*width+x),
    Array.from({length:height}, (_,y) => y*width+margem),
    Array.from({length:height}, (_,y) => y*width+width-1-margem),
  ];
  for (const borda of bordas) {
    let anterior;
    for (const indice of borda) {
      amostras++;
      if (original[indice*4+3] <= 12) transparentes++;
      if (!neutrosLeves[indice]) { anterior = undefined; continue; }
      neutros++;
      const luminosidade = original[indice*4];
      if (anterior !== undefined && Math.abs(luminosidade-anterior) >= 14) transicoes++;
      anterior = luminosidade;
    }
  }
  return {
    pixels, bordas, neutrosLeves,
    quadriculado: neutros/amostras >= .55 && transicoes >= 12,
    transparente: transparentes/amostras >= .65,
  };
}

function percorrerArea(width, height, origens, aceitar) {
  const fila = new Int32Array(width*height), vistos = new Uint8Array(width*height);
  let frente = 0, fim = 0;
  function visitar(indice) {
    if (vistos[indice] || !aceitar(indice)) return;
    vistos[indice] = 1; fila[fim++] = indice;
  }
  for (const origem of origens) visitar(origem);
  while (frente < fim) {
    const indice = fila[frente++], x = indice%width;
    if (x) visitar(indice-1);
    if (x < width-1) visitar(indice+1);
    if (indice >= width) visitar(indice-width);
    if (indice < width*(height-1)) visitar(indice+width);
  }
  return { vistos, total: fim };
}

const fundos = new WeakMap();
function fundoDaImagem(imagem) {
  if (!fundos.has(imagem)) fundos.set(imagem, analisarFundo(imagem));
  return fundos.get(imagem);
}

export function temFundoQuadriculado(imagem) {
  return Boolean(fundoDaImagem(imagem)?.quadriculado);
}

export function sugerirPonto(imagem, herdarXadrez = false) {
  const dados = fundoDaImagem(imagem);
  if (!dados) return { x:.5, y:.5 };
  const { width,height } = imagem;
  const meioX = (width-1)/2, meioY = (height-1)/2;
  const quadriculado = dados.quadriculado || herdarXadrez;
  let melhorX = meioX, melhorY = meioY, menorDistancia = Infinity;
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const i = y*width+x;
    if (dados.pixels.data[i*4+3] <= 90 || (quadriculado && dados.neutrosLeves[i])) continue;
    const distancia = ((x-meioX)/width)**2 + ((y-meioY)/height)**2;
    if (distancia < menorDistancia) {
      melhorX = x; melhorY = y; menorDistancia = distancia;
    }
  }
  return { x:(melhorX+.5)/width, y:(melhorY+.5)/height };
}

export function temFundoConhecido(imagem, refinar = false, herdarXadrez = false) {
  const fundo = fundoDaImagem(imagem);
  return Boolean(fundo && (herdarXadrez || fundo.quadriculado || (!refinar && fundo.transparente)));
}

function selecionarSemModelo(imagem, ponto, refinar, herdarXadrez) {
  if (!temFundoConhecido(imagem,refinar,herdarXadrez)) return null;
  const dados = fundoDaImagem(imagem);
  const { width, height } = imagem, { pixels, neutrosLeves } = dados;
  const quadriculado = dados.quadriculado || herdarXadrez;
  let esquerda = 0, topo = 0, direita = width-1, base = height-1;
  function temMoldura(indices) {
    let escuros = 0;
    for (const indice of indices) {
      const pos = indice*4;
      const [r,g,b] = [pixels.data[pos],pixels.data[pos+1],pixels.data[pos+2]];
      if (Math.max(r,g,b) < 60 && Math.max(r,g,b)-Math.min(r,g,b) < 20) escuros++;
    }
    return escuros/indices.length >= .95;
  }
  const linha = y => Array.from({length:width},(_,x) => y*width+x);
  const coluna = x => Array.from({length:height},(_,y) => y*width+x);
  if (quadriculado) {
    const limite = Math.min(24,Math.floor(Math.min(width,height)*.1));
    while (topo < limite && temMoldura(linha(topo))) topo++;
    while (height-1-base < limite && temMoldura(linha(base))) base--;
    while (esquerda < limite && temMoldura(coluna(esquerda))) esquerda++;
    while (width-1-direita < limite && temMoldura(coluna(direita))) direita--;
  }
  const borda = [...linha(topo),...linha(base),...coluna(esquerda),...coluna(direita)];
  const fundo = quadriculado ? percorrerArea(width,height,borda,i => neutrosLeves[i] || pixels.data[i*4+3]<=12).vistos : null;
  const x = Math.min(width-1,Math.floor(ponto.x*width)), y = Math.min(height-1,Math.floor(ponto.y*height));
  const objeto = percorrerArea(width,height,[y*width+x],i => !fundo?.[i] && pixels.data[i*4+3]>12
    && i%width >= esquerda && i%width <= direita && i >= topo*width && i < (base+1)*width);
  if (objeto.total < 12) throw new Error('Toque mais para dentro da área que quer preservar.');
  const resultado = document.createElement('canvas');
  resultado.width = width; resultado.height = height;
  const ctx = resultado.getContext('2d',{willReadFrequently:true});
  const recorte = ctx.createImageData(width,height);
  recorte.data.set(pixels.data);
  for (let i=0; i<objeto.vistos.length; i++) if (!objeto.vistos[i]) recorte.data[i*4+3] = 0;
  ctx.putImageData(recorte,0,0);
  return resultado;
}

async function obterModelo() {
  const partes = await Promise.all([1, 2].map(async numero => {
    const resposta = await fetch(new URL(`magic-touch-part${numero}.bin`, pasta));
    if (!resposta.ok) throw new Error('Modelo de recorte indisponível');
    return new Uint8Array(await resposta.arrayBuffer());
  }));
  const modelo = new Uint8Array(partes[0].length + partes[1].length);
  modelo.set(partes[0]); modelo.set(partes[1], partes[0].length);
  const arquivos = await FilesetResolver.forVisionTasks(new URL('wasm', pasta).href);
  return InteractiveSegmenter.createFromOptions(arquivos, {
    baseOptions: { delegate: 'CPU', modelAssetBuffer: modelo },
  });
}

export function precarregarModelo() {
  if (!carregamento) carregamento = obterModelo().catch(erro => {
    carregamento = undefined;
    throw new Error('O navegador não conseguiu carregar o modelo de recorte. Use Tentar de novo ou o recorte manual.', {cause:erro});
  });
  return carregamento;
}

function imagemParaModelo(imagem, refinar) {
  if (!refinar) return { tela: imagem, x: 0, y: 0 };
  if (margensAnalise.has(imagem)) return margensAnalise.get(imagem);
  const margem = Math.max(8, Math.round(Math.max(imagem.width,imagem.height)*.12));
  const tela = document.createElement('canvas');
  tela.width = imagem.width + 2*margem;
  tela.height = imagem.height + 2*margem;
  const ctx = tela.getContext('2d');
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0,0,tela.width,tela.height);
  ctx.drawImage(imagem,margem,margem);
  const dados = { tela, x:margem, y:margem };
  margensAnalise.set(imagem,dados);
  return dados;
}

export async function prepararImagem(imagem, refinar = false, herdarXadrez = false) {
  if (temFundoConhecido(imagem,refinar,herdarXadrez)) return null;
  const segmentador = await precarregarModelo();
  const entrada = imagemParaModelo(imagem,refinar).tela;
  if (imagemPreparada !== entrada) {
    segmentador.setImage(entrada);
    imagemPreparada = entrada;
  }
  return segmentador;
}

export async function detectarArea(imagem, ponto, refinar = false, herdarXadrez = false) {
  const rapido = selecionarSemModelo(imagem,ponto,refinar,herdarXadrez);
  if (rapido) return rapido;
  const segmentador = await prepararImagem(imagem,refinar,herdarXadrez);
  const entrada = imagemParaModelo(imagem,refinar);
  const pontoModelo = {
    x: (entrada.x + ponto.x*imagem.width)/entrada.tela.width,
    y: (entrada.y + ponto.y*imagem.height)/entrada.tela.height,
  };
  const mascara = segmentador.segment([{
    brushMode: marcarAreaDeInteresse,
    point: [pontoModelo],
    isCompleted: true,
  }]);
  try {
    const { width, height } = mascara;
    const valores = mascara.getAsFloat32Array();
    const guia = document.createElement('canvas');
    guia.width = width; guia.height = height;
    const contexto = guia.getContext('2d');
    const pixels = contexto.createImageData(width, height);
    const origemX = Math.min(width-1, Math.floor(pontoModelo.x*width));
    const origemY = Math.min(height-1, Math.floor(pontoModelo.y*height));
    const fila = new Int32Array(valores.length);
    const vistos = new Uint8Array(valores.length);
    let frente = 0, fim = 0;
    function visitar(indice) {
      if (vistos[indice] || valores[indice] <= .42) return;
      vistos[indice] = 1; fila[fim++] = indice;
      pixels.data[indice*4+3] = Math.min(255, Math.round((valores[indice]-.42)*255/.28));
    }
    let origem = origemY*width+origemX;
    if (valores[origem] <= .42) {
      const alcance = Math.max(2,Math.round(Math.min(width,height)*.045));
      let menor = alcance;
      for (let y = Math.max(0,origemY-alcance); y <= Math.min(height-1,origemY+alcance); y++) {
        for (let x = Math.max(0,origemX-alcance); x <= Math.min(width-1,origemX+alcance); x++) {
          const distancia = Math.hypot(x-origemX,y-origemY);
          if (distancia < menor && valores[y*width+x] > .55) { origem = y*width+x; menor = distancia; }
        }
      }
    }
    visitar(origem);
    while (frente < fim) {
      const indice = fila[frente++], x = indice%width;
      if (x) visitar(indice-1);
      if (x < width-1) visitar(indice+1);
      if (indice >= width) visitar(indice-width);
      if (indice < valores.length-width) visitar(indice+width);
    }
    if (!fim) throw new Error('Toque mais para dentro da área que quer preservar.');
    contexto.putImageData(pixels,0,0);
    const resultado = document.createElement('canvas');
    resultado.width = imagem.width; resultado.height = imagem.height;
    const saida = resultado.getContext('2d');
    saida.drawImage(imagem,0,0);
    saida.globalCompositeOperation = 'destination-in';
    saida.drawImage(guia,
      entrada.x*width/entrada.tela.width, entrada.y*height/entrada.tela.height,
      imagem.width*width/entrada.tela.width, imagem.height*height/entrada.tela.height,
      0,0,resultado.width,resultado.height);
    saida.globalCompositeOperation = 'source-over';
    return resultado;
  } finally { mascara.close(); }
}
