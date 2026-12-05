const aviso = document.querySelector("[data-aviso]");
let temporizadorDoAviso;

function mostrarAviso(mensagem) {
  if (!aviso) return;

  aviso.textContent = mensagem;
  aviso.hidden = false;
  clearTimeout(temporizadorDoAviso);

  temporizadorDoAviso = setTimeout(() => {
    aviso.hidden = true;
  }, 4200);
}

document.querySelectorAll("[data-mensagem]").forEach((elemento) => {
  elemento.addEventListener("click", () => {
    mostrarAviso(elemento.dataset.mensagem);
  });
});

const telas = document.querySelectorAll("[data-tela]");
const destinosDoNome = document.querySelectorAll("[data-medico-selecionado]");
const linhasDeIdentificacao = document.querySelectorAll("[data-identificacao-medico]");
const assinaturasDosMapas = document.querySelectorAll("[data-assinatura-mapa]");
const assinaturaFinal = document.querySelector("[data-assinatura-final]");
const imagensPorVista = document.querySelectorAll("[data-vista]");
const mapasBase = document.querySelectorAll("[data-mapa-base]");
const identificacoesDaClinica = document.querySelectorAll("[data-identificacao-clinica]");
const vistasComLados = new Set([...window.endocartaHisterectomias.modelos.map(m=>m.id), 'coronal', 'ooforectomia-direita', 'ooforectomia-esquerda',
  'ooforectomia-bilateral', 'kissing-ovaries', 'hidrosalpinge-direita',
  'hidrosalpinge-esquerda', 'hidrosalpinge-bilateral']);
let perfilDosLados = null;
let ladosPorVista = {};
const logoSemeare = new Image();
window.endomapaLogoSemearePronta = new Promise((resolve, reject) => {
  logoSemeare.onload = () => { atualizarLadosDosMapas(); resolve(); };
  logoSemeare.onerror = () => reject(new Error('Não foi possível carregar a logo da Semeare.'));
});
// Evita rejeição sem tratamento nas contas que não utilizam esta logo.
window.endomapaLogoSemearePronta.catch(() => {});
logoSemeare.src = 'assets/clinicas/semeare.jpg';
const logoGranvitta = new Image();
window.endomapaLogoGranvittaPronta = new Promise((resolve, reject) => {
  logoGranvitta.onload = () => { atualizarLadosDosMapas(); resolve(); };
  logoGranvitta.onerror = () => reject(new Error('Não foi possível carregar a logo da Granvittà.'));
});
window.endomapaLogoGranvittaPronta.catch(() => {});
logoGranvitta.src = 'assets/clinicas/granvitta.jpg';

const logoAnaPaula = new Image();
window.endomapaLogoAnaPaulaPronta = new Promise((resolve, reject) => {
  logoAnaPaula.onload = () => { atualizarLadosDosMapas(); resolve(); };
  logoAnaPaula.onerror = () => reject(new Error('Não foi possível carregar a logo de Ana Paula.'));
});
window.endomapaLogoAnaPaulaPronta.catch(() => {});
logoAnaPaula.src = 'assets/clinicas/ana-paula.png';

// Reutiliza a logo original do mapa aprovado, sem redesenhar a identidade.
const baseLogoCentrus = new Image();
window.endocartaLogoCentrusPronta = new Promise((resolve, reject) => {
  baseLogoCentrus.onload = () => { atualizarLadosDosMapas(); resolve(); };
  baseLogoCentrus.onerror = () => reject(new Error('Não foi possível carregar a logo da clínica.'));
});
window.endocartaLogoCentrusPronta.catch(() => {});
baseLogoCentrus.src = 'assets/mapa-base-coronal-aberto.png?v=vagina-final-20261202';

function logoDoPerfil(perfil) {
  const personalizada=window.endocartaConfiguracoes?.logo(perfil);
  if(personalizada)return personalizada;
  return perfil?.logo_ana_paula ? logoAnaPaula : perfil?.logo_granvitta ? logoGranvitta : perfil?.logo_semeare ? logoSemeare : null;
}

function cecoPresenteNoCoronal(mapa) {
  return mapa?.dataset.mapaEditor === 'coronal' && Boolean(mapa.querySelector('[data-camada-editor="coronal"] .lesao-editavel[data-nome="Ceco, apêndice e íleo terminal"]'));
}

function atualizarLadosDosMapas() {
  if (!perfilDosLados) return;
  const nome = perfilDosLados.assinatura || perfilDosLados.nome.trim().split(/\s+/)[0];
  document.querySelectorAll('[data-assinatura-manual]').forEach(canvas => {
    const mapa = canvas.closest('[data-mapa-editor]');
    const vista = mapa?.dataset.mapaEditor;
    const permitido = vistasComLados.has(vista) || vista.startsWith("mulleriana-");
    let botao = mapa?.querySelector('[data-inserir-lados]');
    if (permitido && !botao) {
      botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'botao botao--secundario mapa-editor__inserir-lados';
      botao.dataset.inserirLados = vista;
      botao.textContent = 'Inserir lados (direito/esquerdo)';
      botao.addEventListener('click', () => {
        ladosPorVista[vista] = !window.endomapaLados.ativo(vista);
        atualizarLadosDosMapas();
      });
      let barra = mapa.querySelector('.mapa-editor__barra');
      if (!barra) { barra = document.createElement('div'); barra.className = 'mapa-editor__barra'; mapa.querySelector('.mapa-editor__desenho').before(barra); }
      barra.prepend(botao);
    }
    const ativo = permitido && window.endomapaLados.ativo(vista);
    if (botao) {
      botao.hidden = !permitido;
      botao.setAttribute('aria-pressed', String(ativo));
      botao.title = ativo ? 'Lados ligados. Clique para ocultar.' : 'Lados desligados. Clique para inserir.';
    }
    if (vista === 'coronal') {
      const base = mapa.querySelector('[data-mapa-base]');
      const clinica = Boolean(perfilDosLados.clinica_id) && !logoDoPerfil(perfilDosLados);
      const src = clinica && !window.endocartaIdentidade?.permitido() && !cecoPresenteNoCoronal(mapa) ? base.dataset.srcClinica : base.dataset.srcVisitante;
      if (base.getAttribute('src') !== src) base.setAttribute('src', src);
    }
    desenharAssinaturaManual(canvas, nome, ativo);
  });
}

window.endomapaLados = {
  ativo: vista => ladosPorVista[vista] ?? (perfilDosLados ? perfilDosLados.indicar_lados_mapas === true : undefined),
  restaurar: valores => { ladosPorVista = { ...valores }; atualizarLadosDosMapas(); },
};

function abrirTela(nomeDaTela) {
  if (!Array.from(telas).some((tela) => tela.dataset.tela === nomeDaTela)) return;
  aplicarVistas();
  telas.forEach((tela) => {
    tela.hidden = tela.dataset.tela !== nomeDaTela;
  });

  document.querySelectorAll(".navegacao [data-tela-alvo]").forEach((botao) => {
    if (botao.dataset.telaAlvo === nomeDaTela) botao.setAttribute("aria-current", "page");
    else botao.removeAttribute("aria-current");
  });
  if (nomeDaTela === "editor-manual" || window.location.hash === "#editor-manual") {
    const fragmento = nomeDaTela === "editor-manual" ? "#editor-manual" : "";
    window.history.replaceState(null, "", window.location.pathname + window.location.search + fragmento);
  }
  window.dispatchEvent(new CustomEvent("endomapa:tela-aberta", { detail: nomeDaTela }));

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Permite que mapas carregados do banco reabram a revisão após um novo login.
window.endomapaAbrirTela = abrirTela;

function aplicarPerfilMedico(perfil) {
  if (perfilDosLados?.id !== perfil.id || perfilDosLados?.indicar_lados_mapas !== perfil.indicar_lados_mapas) ladosPorVista = {};
  perfilDosLados = perfil;
  const nomeDoMedico = `${perfil.titulo} ${perfil.nome}`;
  const primeiroNome = perfil.assinatura || perfil.nome.trim().split(/\s+/)[0];
  const logoPersonalizada = logoDoPerfil(perfil);
  const usarIdentidadeCentrus = Boolean(perfil.clinica_id) && !logoPersonalizada;

  document.body.dataset.medicoId = perfil.id;

  destinosDoNome.forEach((destino) => {
    destino.textContent = nomeDoMedico;
  });

  linhasDeIdentificacao.forEach((linha) => {
    linha.hidden = false;
  });

  identificacoesDaClinica.forEach((identificacao) => {
    identificacao.hidden = !usarIdentidadeCentrus;
  });

  mapasBase.forEach((mapa) => {
    mapa.src = usarIdentidadeCentrus && !(mapa.closest('[data-mapa-editor]') && window.endocartaIdentidade?.permitido()) ? mapa.dataset.srcClinica : mapa.dataset.srcVisitante;
    if (!mapa.closest('[data-mapa-editor]')) {
      let logo = mapa.parentElement.querySelector('[data-logo-personalizada]');
      if (!logo) {
        logo = document.createElement('img');
        logo.dataset.logoPersonalizada = '';
        logo.style.cssText = 'position:absolute;top:1.8%;right:2.6%;width:17.5%;height:auto;pointer-events:none';
        mapa.parentElement.append(logo);
      }
      if (logoPersonalizada) {
        logo.src = logoPersonalizada.src;
        logo.alt = perfil.configuracoes?.logo_png ? 'Logomarca do usuário' : perfil.logo_ana_paula ? 'Ana Paula Carvalhal — radiologista da mulher' : perfil.logo_granvitta ? 'Granvittà' : 'Semeare — diagnóstico de precisão';
      }
      logo.hidden = !logoPersonalizada;
    }
  });

  const desenharAssinatura = (assinatura) => {
    assinatura.replaceChildren();
    assinatura.hidden = !primeiroNome;

    if (!primeiroNome) return;

    const inicial = document.createElement("span");
    inicial.className = "assinatura__inicial";
    inicial.textContent = primeiroNome.charAt(0);

    const restante = document.createElement("span");
    restante.className = "assinatura__restante";
    restante.textContent = primeiroNome.slice(1);

    assinatura.append(inicial, restante);
  };

  assinaturasDosMapas.forEach(desenharAssinatura);

  atualizarLadosDosMapas();

  if (assinaturaFinal) {
    desenharAssinatura(assinaturaFinal);
  }
}

// A mesma assinatura desenhada na tela é copiada para o PNG e para o PDF.
function desenharAssinaturaManual(canvas, nome, indicarLados = false) {
  const contexto = canvas.getContext("2d");
  contexto.clearRect(0, 0, canvas.width, canvas.height);
  const logoPersonalizada = logoDoPerfil(perfilDosLados);
  // A identidade fica acima da anatomia para preservar a cor também nas exportações.
  const centrusAbdome = Boolean(perfilDosLados?.clinica_id) && !logoPersonalizada;
  const logoNaEsquerda = cecoPresenteNoCoronal(canvas.closest('[data-mapa-editor]'));
  canvas.dataset.ladoLogo = logoNaEsquerda ? 'esquerdo' : 'direito';
  canvas.hidden = !nome && !indicarLados && !logoPersonalizada && !centrusAbdome;
  if (centrusAbdome && baseLogoCentrus.naturalWidth) {
    const x = logoNaEsquerda ? canvas.width - 1070 : 850;
    contexto.save(); window.endocartaIdentidade?.transformar(canvas,contexto,'clinica',{x,y:0,w:220,h:160});
    contexto.drawImage(baseLogoCentrus, 850, 0, 220, 160, x, 0, 220, 160); contexto.restore();
  } else if (!logoPersonalizada?.naturalWidth) window.endocartaIdentidade?.ocultar(canvas,'clinica');
  if (logoPersonalizada?.naturalWidth) {
    const escalaLogo=Math.min(canvas.width*.175/logoPersonalizada.naturalWidth,(perfilDosLados?.configuracoes?.logo_png ? canvas.height*.12 : Infinity)/logoPersonalizada.naturalHeight);
    const larguraLogo=logoPersonalizada.naturalWidth*escalaLogo,alturaLogo=logoPersonalizada.naturalHeight*escalaLogo;
    const x=logoNaEsquerda ? canvas.width*.026 : canvas.width*.974-larguraLogo, y=canvas.height*.018;
    contexto.save(); window.endocartaIdentidade?.transformar(canvas,contexto,'clinica',{x,y,w:larguraLogo,h:alturaLogo});
    contexto.drawImage(logoPersonalizada,x,y,larguraLogo,alturaLogo); contexto.restore();
  }
  canvas.setAttribute("aria-label", `Assinatura: ${nome}${indicarLados ? '; E à esquerda e D à direita' : ''}`);
  // Mesma camada na tela e na captura: margens laterais, fora da anatomia.
  if (indicarLados) {
    contexto.save();
    contexto.font = 'bold 28px Arial';
    contexto.fillStyle = '#222';
    contexto.textAlign = 'center';
    contexto.textBaseline = 'middle';
    contexto.fillText('E', canvas.width * 0.024, canvas.height / 2);
    contexto.fillText('D', canvas.width * 0.976, canvas.height / 2);
    contexto.restore();
  }
  if (!nome) {window.endocartaIdentidade?.ocultar(canvas,'assinatura');return;}

  contexto.save();
  contexto.fillStyle = "rgba(161, 111, 32, 0.62)";
  const fonte = '"Segoe Script", "Lucida Handwriting", "Brush Script MT", cursive';
  contexto.font = `italic 49px ${fonte}`;
  const larguraInicial = contexto.measureText(nome.charAt(0)).width - 6;
  contexto.font = `italic 28px ${fonte}`;
  const largura = larguraInicial + contexto.measureText(nome.slice(1)).width;
  const escala = Math.min(1, canvas.width * 0.6 / Math.max(largura, 1));
  const x=canvas.width*.06,y=canvas.height*.94;
  window.endocartaIdentidade?.transformar(canvas,contexto,'assinatura',{x:x-4,y:y-56*escala,w:Math.max(30,largura*1.28*escala+12),h:(76+largura*.07)*escala});
  contexto.translate(x,y); contexto.rotate(-3 * Math.PI / 180);
  contexto.scale(escala, escala);
  contexto.font = `italic 49px ${fonte}`;
  contexto.fillText(nome.charAt(0), 0, 0);
  contexto.font = `italic 28px ${fonte}`;
  contexto.fillText(nome.slice(1), larguraInicial, 0);
  const traco = contexto.createLinearGradient(0, 0, largura * 1.28, 0);
  traco.addColorStop(0, "rgba(161, 111, 32, 0.58)");
  traco.addColorStop(0.72, "rgba(161, 111, 32, 0.5)");
  traco.addColorStop(1, "rgba(161, 111, 32, 0)");
  contexto.strokeStyle = traco;
  contexto.lineWidth = 2;
  contexto.beginPath();
  contexto.moveTo(largura * 0.08, 10);
  contexto.lineTo(largura * 1.28, 5);
  contexto.stroke();
  contexto.restore();
}

function aplicarVistas() {
  const vistaSelecionada = document.querySelector('input[name="vistas-editor"]:checked')?.value || "ambas";

  imagensPorVista.forEach((imagem) => {
    imagem.hidden = vistaSelecionada !== "ambas" && imagem.dataset.vista !== vistaSelecionada;
  });
  document.querySelectorAll('input[name="vistas-editor"]').forEach((campo) => {
    campo.checked = campo.value === vistaSelecionada;
  });
  window.dispatchEvent(new CustomEvent("endomapa:vistas-alteradas", { detail: vistaSelecionada }));
}

document.querySelectorAll('input[name="vistas-editor"]').forEach((campo) => {
  campo.addEventListener("change", aplicarVistas);
});
document.querySelector('[data-mapa-especial]')?.addEventListener('change', () => {
  document.querySelector('input[name="vistas-editor"][value="especiais"]').checked = true;
  aplicarVistas();
});
document.querySelector('[data-lado-hidrosalpinge]')?.addEventListener('change', () => {
  document.querySelector('[data-mapa-especial]').value = 'hidrosalpinge';
  document.querySelector('input[name="vistas-editor"][value="especiais"]').checked = true;
  aplicarVistas();
});
document.querySelectorAll("[data-tela-alvo]").forEach((elemento) => {
  elemento.addEventListener("click", () => {
    abrirTela(elemento.dataset.telaAlvo);
  });
});

window.addEventListener("endomapa:perfil-carregado", (evento) => {
  aplicarPerfilMedico(evento.detail);
});

if (window.endomapaMedico) {
  aplicarPerfilMedico(window.endomapaMedico);
}

window.addEventListener("endomapa:lesoes-confirmadas", () => {
  abrirTela("revisao");
});

if (window.location.hash === "#editor-manual") {
  abrirTela("editor-manual");
}

window.endocartaLogoCadastro = perfil => {const original=logoDoPerfil({...perfil,configuracoes:null});return {src:original?.src||null,incorporada:!original&&Boolean(perfil?.clinica_id)}};

window.endocartaAtualizarLogoCoronal = atualizarLadosDosMapas;
window.endocartaRedesenharIdentidade = vista => {
  if(!perfilDosLados)return;const canvas=document.querySelector(`[data-mapa-editor="${vista}"] [data-assinatura-manual]`);
  if(canvas)desenharAssinaturaManual(canvas,perfilDosLados.assinatura||perfilDosLados.nome.trim().split(/\s+/)[0],(vistasComLados.has(vista)||vista.startsWith('mulleriana-'))&&window.endomapaLados.ativo(vista));
};
