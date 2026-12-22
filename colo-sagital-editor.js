(() => {
  'use strict';

  const id = 'histerectomia-parcial-sagital';
  const secao = document.querySelector(`[data-vista-manual="${id}"]`);
  if (!secao) return;
  const tela = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
  const camada = secao.querySelector('[data-imagem-colo]');
  const superficie = secao.querySelector('[data-toque-colo]');
  const botao = secao.querySelector('[data-movimentar-colo]');
  const restaurar = secao.querySelector('[data-restaurar-colo]');
  const estado = secao.querySelector('[data-estado-colo]');
  const recorteNaFolha = { x: 230, y: 255, lado: 610 };
  const maximoDaReferencia = 33.8;
  const contexto = tela.getContext('2d', { alpha: false, willReadFrequently: true });
  const apoio = { x: 694, y: 733 };
  const marcador = secao.querySelector('[data-ponto-colo]');
  marcador.style.left = `${(recorteNaFolha.x + apoio.x * recorteNaFolha.lado / tela.width) * 100 / camada.width}%`;
  marcador.style.top = `${(recorteNaFolha.y + apoio.y * recorteNaFolha.lado / tela.height) * 100 / camada.height}%`;
  const topoAnterior = { x: 594.651, y: 581.501 };
  const arcoSuperior = [624.9025, 544.095, 659.2, 514.6, 700, 501];
  const bordaAnterior = [
    [620, 734, 620, 726, 617, 703],
    [614, 680, 605, 648, 595, 630],
    [587, 615, 586.7, 591.3, topoAnterior.x, topoAnterior.y],
  ];
  const caminhoAnterior = bordaAnterior.map(segmento => `C ${segmento.join(' ')}`).join(' ');
  const arcoPosterior = [{ x: 823, y: 531 }, { x: 850, y: 550 }, { x: 869, y: 577 }, { x: 869, y: 592 }];
  const curvaPosterior = arcoPosterior.slice(1).map(({ x, y }) => `${x} ${y}`).join(' ');
  const desenhoColo = `M ${topoAnterior.x} ${topoAnterior.y} C ${arcoSuperior.join(' ')} C 744 485 781 500 823 531 C ${curvaPosterior} C 869 599 866 600 861 598 C 852 594 843 589 835 594 C 827 599 837 619 840 637 C 846 668 838 710 824 728 C 807 752 782 749 765 727 C 755 714 750 698 745 682 C 740 668 732 669 728 690 C 722 722 702 753 674 756 C 652 757 646 743 634 740 ${caminhoAnterior} Z`;
  const desenhoReto = 'M 1023 526 C 1007 528 996 539 997 570 C 998 620 1002 675 990 709 C 984 727 971 737 953 745 C 935 754 923 773 907 790 C 878 824 836 855 793 883 L 800 1024 L 1024 1024 Z';
  const contorno = new Path2D(desenhoColo);
  const reto = new Path2D(desenhoReto);
  const amostrador = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  amostrador.setAttribute('d', desenhoColo);
  const perimetro = amostrador.getTotalLength();
  const quantidadeDePontos = Math.ceil(perimetro * 1.5);
  const pontos = Array.from({ length: quantidadeDePontos }, (_, i) =>
    amostrador.getPointAtLength(i * perimetro / quantidadeDePontos));
  let original;
  let fundo;
  let acompanharTecido;
  let acompanharCavidade;
  let acompanharPosterior;
  let unirContatoPosterior;
  let faixasFixas;
  let originalSemLinhaPosterior;
  let colo;
  let limite = maximoDaReferencia;
  let mascaraDaFolha;
  let pronto = false;
  let carregamento;
  let angulo = 0;
  let ativo = false;
  let arraste = null;
  let quadro = 0;

  function novaCamada() {
    return Object.assign(document.createElement('canvas'), { width: tela.width, height: tela.height });
  }

  function carregar(src) {
    const imagem = new Image();
    imagem.src = src;
    return imagem.decode().then(() => imagem);
  }

  function rodar(ponto, graus) {
    const rad = graus * Math.PI / 180;
    const dx = ponto.x - apoio.x;
    const dy = ponto.y - apoio.y;
    return {
      x: apoio.x + dx * Math.cos(rad) - dy * Math.sin(rad),
      y: apoio.y + dx * Math.sin(rad) + dy * Math.cos(rad),
    };
  }

  function colide(graus) {
    return pontos.some(ponto => {
      const { x, y } = rodar(ponto, graus);
      return contexto.isPointInPath(reto, x, y);
    });
  }

  function contato() {
    let antes = 0;
    let depois = 1;
    while (depois <= 90 && !colide(depois)) {
      antes = depois;
      depois++;
    }
    if (depois > 90) throw new Error('A parede anterior do reto não foi alcançada.');
    for (let i = 0; i < 18; i++) {
      const meio = (antes + depois) / 2;
      if (colide(meio)) depois = meio;
      else antes = meio;
    }
    return antes;
  }

  function prepararFundo(referencia) {
    const reparo = novaCamada();
    const recorte = reparo.getContext('2d');
    recorte.drawImage(referencia, 0, 0);
    // The donor image has its own pale cuff edge. Use adjacent tissue under
    // that edge so it does not show as a second detached line when the colo moves.
    const cupula = new Path2D('M 627 705 C 643 727 663 742 684 747 C 706 753 720 737 728 722 C 736 714 744 711 752 712');
    const tecido = novaCamada();
    const textura = tecido.getContext('2d');
    textura.drawImage(referencia, 0, 11);
    const mascaraCupula = novaCamada();
    const contornoCupula = mascaraCupula.getContext('2d');
    contornoCupula.filter = 'blur(2.4px)';
    contornoCupula.lineCap = 'round';
    contornoCupula.lineWidth = 14;
    contornoCupula.stroke(cupula);
    textura.globalCompositeOperation = 'destination-in';
    textura.drawImage(mascaraCupula, 0, 0);
    recorte.drawImage(tecido, 0, 0);
    const mascara = novaCamada();
    const borda = mascara.getContext('2d');
    // Blend the background higher in the open pelvic space. Keep the
    // bladder wall and the rectal wall outside this soft extension.
    const transicao = new Path2D('M 562 572 C 579 530 616 491 665 474 C 732 449 802 466 847 501 C 877 525 896 553 904 587 C 895 601 875 600 857 589 L 626 585 C 601 593 580 596 562 572 Z');
    borda.filter = 'blur(13px)';
    borda.fill(transicao);
    borda.filter = 'blur(1px)';
    borda.fill(contorno);
    borda.lineWidth = 5;
    borda.stroke(contorno);
    recorte.globalCompositeOperation = 'destination-in';
    recorte.drawImage(mascara, 0, 0);
    const base = novaCamada();
    const montagem = base.getContext('2d');
    montagem.drawImage(original, 0, 0);
    montagem.drawImage(reparo, 0, 0);
    const linhaPosterior = new Path2D('M 878 608 C 896 643 899 688 920 717 C 929 730 943 737 953 736');
    const faixa = novaCamada();
    const trecho = faixa.getContext('2d');
    trecho.drawImage(referencia, 0, 0);
    const filtro = novaCamada();
    const pincel = filtro.getContext('2d');
    pincel.filter = 'blur(3px)';
    pincel.lineCap = 'round';
    pincel.lineWidth = 12;
    pincel.stroke(linhaPosterior);
    trecho.globalCompositeOperation = 'destination-in';
    trecho.drawImage(filtro, 0, 0);
    montagem.drawImage(faixa, 0, 0);
    return base;
  }

  function desenhar() {
    quadro = 0;
    if (angulo === 0) {
      camada.hidden = true;
      return;
    }
    contexto.drawImage(fundo, 0, 0);
    contexto.drawImage(acompanharTecido(angulo), 0, 0);
    contexto.drawImage(faixasFixas, 490, 405, 534, 445, 490, 405, 534, 445);
    contexto.save();
    contexto.clip(reto);
    contexto.drawImage(original, 0, 0);
    contexto.restore();
    const linha = acompanharCavidade(contexto, angulo);
    function continuar(ax, ay, bx, by, cx, cy) {
      const a = rodar({ x: ax, y: ay }, angulo);
      const b = rodar({ x: bx, y: by }, angulo);
      const c = rodar({ x: cx, y: cy }, angulo);
      linha.bezierCurveTo(a.x, a.y, b.x, b.y, c.x, c.y);
    }
    continuar(...arcoSuperior);
    continuar(744, 485, 781, 500, 823, 531);
    acompanharPosterior(angulo, limite, linha);
    contexto.save();
    contexto.translate(apoio.x, apoio.y);
    contexto.rotate(angulo * Math.PI / 180);
    contexto.drawImage(colo, -apoio.x, -apoio.y);
    contexto.restore();
    unirContatoPosterior(contexto, angulo);
    contexto.save();
    contexto.lineCap = 'round';
    contexto.lineJoin = 'round';
    const acabamento = contexto.createLinearGradient(514, 0, 552, 0);
    acabamento.addColorStop(0, 'transparent');
    acabamento.addColorStop(1, '#f0e5d3');
    contexto.strokeStyle = acabamento;
    contexto.lineWidth = 4.1;
    contexto.stroke(linha);
    contexto.restore();
    apresentarNaFolha();
  }

  function apresentarNaFolha() {
    const visual = camada.getContext('2d');
    const { x, y, lado } = recorteNaFolha;
    visual.clearRect(0, 0, camada.width, camada.height);
    visual.drawImage(tela, x, y, lado, lado);
    visual.save();
    visual.globalCompositeOperation = 'destination-in';
    visual.drawImage(mascaraDaFolha, 0, 0);
    visual.restore();
    camada.hidden = false;
  }

  function prepararFaixasFixas() {
    const mascara = novaCamada();
    const pincel = mascara.getContext('2d');
    const anterior = new Path2D('M 496 568 C 520 580 536 593 553 614 C 569 623 587 634 598 657 C 611 696 603 745 582 782 C 572 801 560 811 549 814 L 492 822 Z');
    const posterior = new Path2D('M 929 664 C 954 680 978 673 1003 644 L 1024 651 L 1024 899 L 757 899 C 773 864 810 838 839 814 C 864 793 880 758 895 733 C 909 712 923 689 929 664 Z');
    pincel.filter = 'blur(7px)';
    pincel.fill(anterior);
    pincel.filter = 'blur(5px)';
    pincel.fill(posterior);
    pincel.filter = 'none';
    pincel.globalCompositeOperation = 'destination-out';
    pincel.fill(contorno);
    const imagem = novaCamada();
    const contextoFaixas = imagem.getContext('2d');
    contextoFaixas.drawImage(originalSemLinhaPosterior, 0, 0);
    contextoFaixas.globalCompositeOperation = 'destination-in';
    contextoFaixas.drawImage(mascara, 0, 0);
    return imagem;
  }

  function mover(valor) {
    angulo = Math.max(0, Math.min(limite, valor));
    restaurar.disabled = angulo === 0;
    const noLimite = angulo > 0 && limite - angulo < 1e-5;
    const mensagem = noLimite ? 'Limite posterior da prévia.' : '';
    if (estado.textContent !== mensagem) estado.textContent = mensagem;
    estado.hidden = !mensagem;
    if (pronto && !quadro) quadro = requestAnimationFrame(desenhar);
  }

  function ponto(evento) {
    const caixa = superficie.getBoundingClientRect();
    const x = (evento.clientX - caixa.left) * camada.width / caixa.width;
    const y = (evento.clientY - caixa.top) * camada.height / caixa.height;
    return { x: (x - recorteNaFolha.x) * tela.width / recorteNaFolha.lado,
      y: (y - recorteNaFolha.y) * tela.height / recorteNaFolha.lado };
  }

  function encerrarArraste() {
    const anterior = arraste;
    arraste = null;
    delete superficie.dataset.arrastando;
    if (anterior && superficie.hasPointerCapture(anterior.id)) superficie.releasePointerCapture(anterior.id);
  }

  const ocupado = () => window.endomapaEditorManual?.ocupado() || window.endomapaHistoricoManual?.ocupado();
  function modo(valor) {
    ativo = valor && pronto;
    botao.setAttribute('aria-pressed', String(ativo));
    superficie.tabIndex = ativo ? 0 : -1;
    superficie.hidden = !ativo;
    marcador.hidden = !ativo;
    if (ativo) {
      window.endomapaOrgaos?.desativar();
      window.endomapaUtero?.desativar();
      window.endomapaUteroCoronal?.desativar();
      window.endomapaTubas?.desativar();
      superficie.focus({ preventScroll: true });
    }
    else encerrarArraste();
  }
  botao.addEventListener('click', () => {
    if (!ocupado()) modo(!ativo);
  });
  restaurar.addEventListener('click', () => {
    if (ocupado()) return;
    encerrarArraste();
    mover(0);
  });
  superficie.addEventListener('pointerdown', evento => {
    if (!ativo || arraste || !evento.isPrimary || evento.button !== 0 || ocupado()) return;
    const p = ponto(evento);
    const origem = rodar(p, -angulo);
    if (!contexto.isPointInPath(contorno, origem.x, origem.y)) return;
    arraste = { id: evento.pointerId, angulo, inicio: Math.atan2(p.y - apoio.y, p.x - apoio.x) };
    superficie.setPointerCapture(evento.pointerId);
    superficie.dataset.arrastando = '';
    evento.preventDefault();
  });
  superficie.addEventListener('pointermove', evento => {
    if (arraste?.id !== evento.pointerId) return;
    const { x, y } = ponto(evento);
    const delta = Math.atan2(y - apoio.y, x - apoio.x) - arraste.inicio;
    mover(arraste.angulo + Math.atan2(Math.sin(delta), Math.cos(delta)) * 180 / Math.PI);
    evento.preventDefault();
  });
  for (const nome of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    superficie.addEventListener(nome, evento => {
      if (arraste?.id === evento.pointerId) encerrarArraste();
    });
  }
  superficie.addEventListener('keydown', evento => {
    const passos = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (!ativo || ocupado() || (evento.key !== 'Home' && evento.key !== 'End' && !(evento.key in passos))) return;
    evento.preventDefault();
    evento.stopPropagation();
    mover(evento.key === 'Home' ? 0 : evento.key === 'End' ? limite : angulo + passos[evento.key]);
  });

  function validar(dado) {
    if (dado === undefined) return;
    if (!dado || !Number.isFinite(dado.angulo) || dado.angulo < 0 || dado.angulo > maximoDaReferencia) {
      throw Error('Posição do colo inválida. O mapa aberto foi preservado.');
    }
  }
  window.endocartaColoSagital = {
    validar,
    estado: () => ({ angulo }),
    mostrar(visivel) { if (visivel) iniciar(); },
    desativar: () => modo(false),
    restaurar(dado) { validar(dado); modo(false); mover(dado?.angulo ?? 0); },
    fotografar(vista) {
      if (vista !== id || angulo === 0) return null;
      if (!pronto) throw Error('Aguarde o carregamento do colo.');
      if (quadro) {
        cancelAnimationFrame(quadro);
        desenhar();
      }
      const copia = Object.assign(document.createElement('canvas'), { width: camada.width, height: camada.height });
      copia.getContext('2d').drawImage(camada, 0, 0);
      return copia;
    },
  };
  window.addEventListener('endomapa:vistas-alteradas', () => modo(false));
  let conta;
  window.addEventListener('endomapa:perfil-carregado', evento => {
    if (conta !== undefined && conta !== evento.detail.id) window.endocartaColoSagital.restaurar();
    conta = evento.detail.id;
  });
  function iniciar() {
    if (carregamento) return carregamento;
    carregamento = Promise.all([
      carregar('assets/histerectomias/recorte-parcial-sagital.png'),
      carregar('assets/histerectomias/recorte-total-sagital.png'),
      carregar('assets/histerectomias/mascara-movimento-sagital.png'),
    ]).then(([imagem, referencia, mascara]) => {
      mascaraDaFolha = mascara;
      original = imagem;
      originalSemLinhaPosterior = window.limparLinhaPosteriorOriginal(original);
      contexto.drawImage(original, 0, 0);
      colo = window.criarColoSemBordaClara(original, contorno);
      fundo = prepararFundo(referencia);
      faixasFixas = prepararFaixasFixas();
      acompanharTecido = window.criarTecidoAoRedorDoColo(original, contorno, reto, pontos, rodar);
      acompanharCavidade = window.criarCavidadeAnteriorDoColo(
        original, rodar, bordaAnterior, topoAnterior
      );
      acompanharPosterior = window.criarJuncaoPosteriorDoColo(rodar, arcoPosterior);
      unirContatoPosterior = window.criarEmendaDoContatoPosterior(originalSemLinhaPosterior, rodar);
      limite = Math.min(maximoDaReferencia, contato());
      pronto = true;
      botao.disabled = false;
      mover(angulo);
    }).catch(erro => {
      carregamento = null;
      estado.textContent = 'Não foi possível carregar o movimento do colo.';
      estado.hidden = false;
      console.error(erro);
    });
    return carregamento;
  }
})();
