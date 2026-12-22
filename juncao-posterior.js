window.limparLinhaPosteriorOriginal = function (imagem) {
  const dimensoes = { width: imagem.width, height: imagem.height };
  const limpa = Object.assign(document.createElement('canvas'), dimensoes);
  const contexto = limpa.getContext('2d');
  contexto.drawImage(imagem, 0, 0);
  const faixas = [
    ['M 881 607 C 898 645 901 692 921 717', -13, 6],
    ['M 920 717 C 940 744 973 745 985 722', -4, 13],
  ];
  for (const [contorno, dx, dy] of faixas) {
    const camada = Object.assign(document.createElement('canvas'), dimensoes);
    const textura = camada.getContext('2d');
    textura.drawImage(imagem, dx, dy);
    const mascara = Object.assign(document.createElement('canvas'), dimensoes);
    const pincel = mascara.getContext('2d');
    pincel.lineCap = 'round';
    pincel.lineWidth = 13;
    pincel.filter = 'blur(2px)';
    pincel.stroke(new Path2D(contorno));
    textura.globalCompositeOperation = 'destination-in';
    textura.drawImage(mascara, 0, 0);
    contexto.drawImage(camada, 0, 0);
  }
  return limpa;
};

window.criarJuncaoPosteriorDoColo = function (rodar, arcoPosterior) {
  function dividirArco(pontos, proporcao) {
    const meio = (a, b) => ({
      x: a.x + (b.x - a.x) * proporcao,
      y: a.y + (b.y - a.y) * proporcao,
    });
    const [a, b, c, d] = pontos;
    const ab = meio(a, b), bc = meio(b, c), cd = meio(c, d);
    const esquerda = meio(ab, bc), direita = meio(bc, cd);
    const ponto = meio(esquerda, direita);
    return { ponto, ab, esquerda, direita, cd, fim: d };
  }

  return function unir(angulo, limite, linha, apoioPosterior = false) {
    const fracao = Math.min(1, angulo / limite);
    const suave = fracao * fracao * (3 - 2 * fracao);
    const faseFinal = Math.max(0, Math.min(1, (fracao - 0.55) / 0.45));
    const ajuste = apoioPosterior ? 0.25 * faseFinal ** 2 * (3 - 2 * faseFinal) : 0;
    const arco = dividirArco(arcoPosterior, 0.98 - 0.45 * suave - ajuste);
    const entrada = rodar(arco.ponto, angulo);
    const antes = rodar(arco.esquerda, angulo);
    const comprimento = Math.hypot(entrada.x - antes.x, entrada.y - antes.y);
    const tangente = { x: (entrada.x - antes.x) / comprimento, y: (entrada.y - antes.y) / comprimento };
    const fundo = {
      x: apoioPosterior ? Math.max(949 + 8 * suave, Math.min(972, entrada.x + 8 * suave)) : 949 + 8 * suave,
      y: 737 + 5 * suave,
    };
    const primeiroControle = rodar(arco.ab, angulo);
    linha.bezierCurveTo(primeiroControle.x, primeiroControle.y, antes.x, antes.y, entrada.x, entrada.y);
    const alcanceNormal = Math.max(16, Math.min(54, Math.hypot(fundo.x - entrada.x, fundo.y - entrada.y) * 0.4));
    const alcance = apoioPosterior ? Math.min(alcanceNormal, Math.max(4, (fundo.y - entrada.y) * 0.43)) :
      alcanceNormal;
    linha.bezierCurveTo(
      entrada.x + tangente.x * alcance, entrada.y + tangente.y * alcance,
      fundo.x - (apoioPosterior ? Math.min(25, Math.max(8, fundo.x - entrada.x + 5)) : 25),
      fundo.y, fundo.x, fundo.y
    );
    linha.bezierCurveTo(apoioPosterior ? Math.min(984, fundo.x + 24) : fundo.x + 24,
      fundo.y, 985, 729, 990, 706);
    linha.bezierCurveTo(993, 695, 993, 684, 994, 675);

  };
};

window.criarEmendaDoContatoPosterior = function (textura, rodar) {
  const dimensoes = { width: textura.width, height: textura.height };
  const recorte = Object.assign(document.createElement('canvas'), dimensoes);
  const mascara = Object.assign(document.createElement('canvas'), dimensoes);
  const fundo = recorte.getContext('2d');
  const pincel = mascara.getContext('2d');

  return (contexto, angulo) => {
    const borda = rodar({ x: 866, y: 600 }, angulo);
    const altura = Math.max(0, Math.min(1, (borda.y - 725) / 17));
    if (altura === 0) return;
    const x = borda.x, y = borda.y;
    const faixa = new Path2D();
    faixa.moveTo(x - 8, y + 3);
    faixa.bezierCurveTo(x - 9, y - 5, x - 1, y - 11, x + 13, y - 14);
    faixa.bezierCurveTo(x + 22, y - 14, x + 22, y + 7, x + 15, y + 12);
    faixa.bezierCurveTo(x + 2, y + 19, x - 8, y + 13, x - 8, y + 3);
    faixa.closePath();
    pincel.clearRect(0, 0, mascara.width, mascara.height);
    pincel.save();
    pincel.beginPath();
    pincel.rect(900, 735, 90, 84);
    pincel.clip();
    pincel.filter = 'blur(2px)';
    pincel.fill(faixa);
    pincel.restore();
    fundo.clearRect(0, 0, recorte.width, recorte.height);
    fundo.globalCompositeOperation = 'source-over';
    fundo.drawImage(textura, 0, 0);
    fundo.globalCompositeOperation = 'destination-in';
    fundo.drawImage(mascara, 0, 0);
    contexto.save();
    contexto.globalAlpha = altura ** 2 * (3 - 2 * altura);
    contexto.drawImage(recorte, 0, 0);
    contexto.restore();
  };
};
