window.criarCavidadeAnteriorDoColo = function (imagem, rodar, bordaAnterior, topoAnterior) {
  const dimensoes = { width: imagem.width, height: imagem.height };
  const mascara = Object.assign(document.createElement('canvas'), dimensoes);
  const recorte = Object.assign(document.createElement('canvas'), dimensoes);
  const pincel = mascara.getContext('2d');
  const tecido = recorte.getContext('2d');
  return function desenhar(contexto, angulo, limite) {
    const fracao = Math.min(1, angulo / 22);
    const abertura = fracao * fracao * (3 - 2 * fracao);
    const fixo = { x: 551, y: 621 };
    const ponto = (x, y) => rodar({ x, y }, angulo);
    const trecho = Math.min(bordaAnterior.length - 0.000001, (1 - abertura) * bordaAnterior.length);
    const indice = Math.floor(trecho);
    const tEntrada = trecho - indice;
    const anterior = indice > 0 ? bordaAnterior[indice - 1].slice(4) : [634, 740];
    const [axEntrada, ayEntrada, bxEntrada, byEntrada, cxEntrada, cyEntrada] = bordaAnterior[indice];
    const dividir = (a, b) => a + (b - a) * tEntrada;
    const restante = (a, b, c, d) => {
      const ab = dividir(a, b), bc = dividir(b, c), cd = dividir(c, d);
      const esquerda = dividir(ab, bc), direita = dividir(bc, cd);
      return [dividir(esquerda, direita), direita, cd, d];
    };
    const xs = restante(anterior[0], axEntrada, bxEntrada, cxEntrada);
    const ys = restante(anterior[1], ayEntrada, byEntrada, cyEntrada);
    const baseDoColo = ponto(xs[0], ys[0]);
    const primeiroControle = ponto(xs[1], ys[1]);
    const topoDoColo = ponto(topoAnterior.x, topoAnterior.y);
    const fundo = {
      x: Math.min(620, baseDoColo.x - 20),
      y: Math.max(623 + 104 * abertura, baseDoColo.y + 5),
    };
    const curva = new Path2D();
    curva.moveTo(513, 596);
    curva.bezierCurveTo(527, 603, 537, 621, fixo.x, fixo.y);
    const mistura = (a, b, p) => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p });
    const dx = primeiroControle.x - baseDoColo.x;
    const dy = primeiroControle.y - baseDoColo.y;
    const alcance = Math.min(38, Math.hypot(baseDoColo.x - fixo.x, baseDoColo.y - fixo.y) * 0.38);
    const normal = Math.hypot(dx, dy) || 1;
    const entrada = { x: fixo.x + alcance, y: fixo.y };
    const chegada = { x: baseDoColo.x - dx * alcance / normal, y: baseDoColo.y - dy * alcance / normal };
    const a = mistura(fixo, entrada, 0.5);
    const b = mistura(entrada, chegada, 0.5);
    const c = mistura(chegada, baseDoColo, 0.5);
    const esquerda = mistura(a, b, 0.5);
    const direita = mistura(b, c, 0.5);
    const meio = mistura(esquerda, direita, 0.5);
    const inicioDaDobra = Math.max(0, Math.min(1, (angulo - 4) / 14));
    const peso = inicioDaDobra ** 2 * (3 - 2 * inicioDaDobra);
    const fundoVisivel = mistura(meio, fundo, peso);
    const espaco = Math.hypot(baseDoColo.x - fundo.x, baseDoColo.y - fundo.y);
    const alcanceDaDobra = Math.min(alcance, espaco * 0.46);
    const chegadaPelaDobra = {
      x: baseDoColo.x - dx * alcanceDaDobra / normal,
      y: baseDoColo.y - dy * alcanceDaDobra / normal,
    };
    const anterior1 = mistura(a, { x: fixo.x + 39, y: fixo.y }, peso);
    const anterior2 = mistura(esquerda, { x: fundo.x - 17, y: fundo.y }, peso);
    const posterior1 = mistura(direita, { x: fundo.x + Math.min(18, espaco * 0.41), y: fundo.y }, peso);
    const posterior2 = mistura(c, chegadaPelaDobra, peso);
    curva.bezierCurveTo(anterior1.x, anterior1.y, anterior2.x, anterior2.y, fundoVisivel.x, fundoVisivel.y);
    curva.bezierCurveTo(posterior1.x, posterior1.y, posterior2.x, posterior2.y, baseDoColo.x, baseDoColo.y);
    function trechoDaBorda(caminho, ax, ay, bx, by, cx, cy) {
      const a = ponto(ax, ay);
      const b = ponto(bx, by);
      const c = ponto(cx, cy);
      caminho.bezierCurveTo(a.x, a.y, b.x, b.y, c.x, c.y);
    }
    // The same anterior contour used to cut the rigid moving layer, in reverse.
    trechoDaBorda(curva, xs[1], ys[1], xs[2], ys[2], xs[3], ys[3]);
    bordaAnterior.slice(indice + 1).forEach(segmento => trechoDaBorda(curva, ...segmento));
    const cavidade = new Path2D(curva);
    cavidade.bezierCurveTo(topoDoColo.x - 36, topoDoColo.y - 43 * abertura,
      fixo.x + 48, fixo.y - 48 * abertura, fixo.x - 5, fixo.y - 2);
    cavidade.closePath();
    pincel.clearRect(0, 0, mascara.width, mascara.height);
    pincel.filter = 'blur(8px)';
    pincel.fill(cavidade);
    pincel.filter = 'none';
    pincel.save();
    pincel.clip(cavidade);
    pincel.lineWidth = 36;
    pincel.stroke(curva);
    pincel.restore();
    tecido.clearRect(0, 0, recorte.width, recorte.height);
    tecido.globalCompositeOperation = 'source-over';
    tecido.drawImage(imagem, 500, 405, 375, 68, 500, 480, 375, 290);
    const cor = tecido.createLinearGradient(0, topoDoColo.y, 0, Math.max(fundo.y + 12, fixo.y));
    cor.addColorStop(0, 'rgba(86, 53, 29, 0)');
    cor.addColorStop(0.65, 'rgba(86, 53, 29, .03)');
    cor.addColorStop(1, 'rgba(68, 39, 22, .38)');
    tecido.fillStyle = cor;
    tecido.fillRect(500, topoDoColo.y, 400, Math.max(fundo.y + 12, fixo.y) - topoDoColo.y);
    tecido.globalCompositeOperation = 'destination-in';
    tecido.drawImage(mascara, 0, 0);
    contexto.save();
    contexto.globalAlpha = Math.min(1, angulo / 6);
    contexto.drawImage(recorte, 0, 0);
    contexto.restore();
    return curva;
  };
};
