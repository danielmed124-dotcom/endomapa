window.criarTecidoAoRedorDoColo = function (imagem, contorno, reto, pontos, rodar) {
  const fonte = Object.assign(document.createElement('canvas'), {
    width: imagem.width, height: imagem.height,
  });
  const contexto = fonte.getContext('2d');
  contexto.drawImage(window.limparLinhaPosteriorOriginal(imagem), 0, 0);
  // The fold is drawn at its new position. Remove its old highlight from
  // the surrounding texture before moving that texture.
  const faixaAnterior = new Path2D('M 567 615 C 580 604 590 583 605 569 C 611 562 620 553 628 548');
  const retoque = Object.assign(document.createElement('canvas'), {
    width: fonte.width, height: fonte.height,
  });
  const tinta = retoque.getContext('2d');
  tinta.drawImage(imagem, 0, 12);
  tinta.globalCompositeOperation = 'destination-in';
  const mascaraAnterior = Object.assign(document.createElement('canvas'), {
    width: fonte.width, height: fonte.height,
  });
  const pincel = mascaraAnterior.getContext('2d');
  pincel.filter = 'blur(1px)';
  pincel.lineCap = 'round';
  pincel.lineWidth = 10;
  pincel.stroke(faixaAnterior);
  tinta.drawImage(mascaraAnterior, 0, 0);
  contexto.drawImage(retoque, 0, 0);
  const area = { x: 490, y: 405, w: 534, h: 446 };
  const deformar = window.criarDeformador(fonte, area);
  const faixaRetal = new Path2D('M 945 718 C 937 763 911 803 875 834 C 848 855 819 873 792 894');

  function suave(valor) {
    const t = Math.max(0, Math.min(1, valor));
    return t * t * (3 - 2 * t);
  }

  function pesoDoTecido(x, y) {
    if (contexto.isPointInPath(contorno, x, y)) return 1;
    if (contexto.isPointInPath(reto, x, y)) return 0;
    let menor = Infinity;
    for (let i = 0; i < pontos.length; i += 8) {
      const ponto = pontos[i];
      menor = Math.min(menor, (ponto.x - x) ** 2 + (ponto.y - y) ** 2);
    }
    const frente = y < 610 ? 522 + Math.max(0, y - 538) * 0.65 :
      571 + Math.min(33, (y - 610) * 0.40);
    contexto.lineWidth = 30;
    if (contexto.isPointInStroke(faixaRetal, x, y)) return 0;
    return (1 - suave((Math.sqrt(menor) - 5) / 127)) *
      suave((x - frente) / 68) * suave((1010 - x) / 52) *
      suave((y - area.y) / 71) * suave((850 - y) / 82);
  }

  const colunas = Math.ceil(area.w / 5);
  const linhas = Math.ceil(area.h / 5);
  const malha = Array.from({ length: linhas + 1 }, (_, j) =>
    Array.from({ length: colunas + 1 }, (_, i) => {
      const sx = area.x + (area.w - 1) * i / colunas;
      const sy = area.y + (area.h - 1) * j / linhas;
      return { sx, sy, peso: pesoDoTecido(sx, sy) };
    }));

  return graus => {
    const pontosFinais = malha.map(linha => linha.map(({ sx, sy, peso }) => ({
      ...rodar({ x: sx, y: sy }, graus * peso), sx, sy,
    })));
    const triangulos = [];
    for (let j = 0; j < linhas; j++) {
      for (let i = 0; i < colunas; i++) {
        const a = pontosFinais[j][i];
        const b = pontosFinais[j][i + 1];
        const c = pontosFinais[j + 1][i + 1];
        const d = pontosFinais[j + 1][i];
        juntar(a, b, c);
        juntar(a, c, d);
      }
    }
    return deformar(triangulos);

    function juntar(a, b, c) {
      const orientacao = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      if (orientacao > 0.25) triangulos.push([a, b, c]);
    }
  };
};

window.criarColoSemBordaClara = function (imagem, contorno) {
  const tela = Object.assign(document.createElement('canvas'), {
    width: imagem.width, height: imagem.height,
  });
  const contexto = tela.getContext('2d', { willReadFrequently: true });
  contexto.drawImage(imagem, 0, 0);
  const area = { x: 586, y: 482, w: 306, h: 163 };
  const pixels = contexto.getImageData(area.x, area.y, area.w, area.h);
  const fonte = new Uint8ClampedArray(pixels.data);
  const contornoSuperior = [
    [586, 594], [600, 574], [625, 547], [650, 527], [677, 510],
    [702, 500], [726, 496], [747, 497], [773, 504], [800, 517],
    [822, 532], [843, 548], [859, 568], [875, 598], [885, 621],
  ];
  let segmento = 0;
  for (let coluna = 0; coluna < area.w; coluna++) {
    const x = area.x + coluna;
    if (x > 885) break;
    while (x > contornoSuperior[segmento + 1][0]) segmento++;
    const [ax, ay] = contornoSuperior[segmento];
    const [bx, by] = contornoSuperior[segmento + 1];
    const y = ay + (x - ax) * (by - ay) / (bx - ax);
    const largura = Math.min(22, 10 * Math.hypot(1, (by - ay) / (bx - ax)));
    for (let linha = Math.max(0, Math.floor(y - area.y - largura)); linha < area.h; linha++) {
      const delta = linha + area.y - y;
      if (delta > largura + 13) break;
      const origemY = Math.min(area.h - 1,
        Math.round(y - area.y + largura + Math.max(0, delta) * 0.3));
      const amostraInterna = Math.min(area.h - 1,
        Math.round(y - area.y + largura + 15 + Math.max(0, delta) * 0.2));
      const posicao = (linha * area.w + coluna) * 4;
      const origem = (origemY * area.w + coluna) * 4;
      const corInterna = (amostraInterna * area.w + coluna) * 4;
      const peso = Math.max(0, Math.min(1, (largura - Math.abs(delta)) / 5));
      const zona = Math.max(0, Math.min(1, delta / 5, (largura + 13 - delta) / 14));
      const sombra = Math.max(0, Math.min(23, fonte[corInterna + 1] - fonte[origem + 1]));
      for (let canal = 0; canal < 3; canal++) {
        pixels.data[posicao + canal] = fonte[posicao + canal] * (1 - peso) +
          fonte[origem + canal] * peso + sombra * zona * 0.65;
      }
    }
  }
  contexto.putImageData(pixels, area.x, area.y);
  contexto.globalCompositeOperation = 'destination-in';
  contexto.fill(contorno);
  return tela;
};
