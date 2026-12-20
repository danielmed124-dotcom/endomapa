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
// Carrega apenas a identidade original da clínica usada pela conta.
function logoSobDemanda(nome,src){
  const img=new Image();let pronta;
  Object.defineProperty(window,nome,{configurable:false,get(){if(!pronta){pronta=new Promise((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Não foi possível carregar a logo da clínica.'));img.src=src;});pronta.catch(()=>{});}return pronta;}});
  return img;
}
const logoSemeare=logoSobDemanda('endomapaLogoSemearePronta','assets/clinicas/semeare.jpg');
const logoGranvitta=logoSobDemanda('endomapaLogoGranvittaPronta','assets/clinicas/granvitta.jpg');
const logoAnaPaula=logoSobDemanda('endomapaLogoAnaPaulaPronta','assets/clinicas/ana-paula.png');
const baseLogoCentrus=logoSobDemanda('endocartaLogoCentrusPronta','assets/mapa-base-coronal-aberto.png?v=vagina-final-20261202');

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
  const nome = assinaturaLegada(perfilDosLados);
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
  ativo: vista => ladosPorVista[vista] ?? window.endocartaPreferenciasMapas?.dados().lados ?? (perfilDosLados ? perfilDosLados.indicar_lados_mapas === true : undefined),
  restaurar: valores => { ladosPorVista = { ...valores }; atualizarLadosDosMapas(); },
};

function abrirTela(nomeDaTela) {
  if (["editor-manual","meus-mapas","painel-dia"].includes(nomeDaTela) && window.endocartaCarregarEditor && !window.endocartaCarregarEditor.pronto()) { window.endocartaCarregarEditor.abrir(nomeDaTela); return; }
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
  const primeiroNome = assinaturaLegada(perfil);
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
    const src=usarIdentidadeCentrus && !(mapa.closest('[data-mapa-editor]') && window.endocartaIdentidade?.permitido()) ? mapa.dataset.srcClinica : mapa.dataset.srcVisitante;
    if(src&&mapa.getAttribute('src')!==src)mapa.setAttribute('src',src);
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
    const img=window.endocartaConfiguracoes?.assinaturaImagem?.(perfil), registros=registrosProfissionais(perfil);
    const cfg=perfil.configuracoes||{},fontes=window.endocartaFontes,familia=cfg.assinatura_fonte||'caligrafica',tamanho=fontes.tamanho(cfg.assinatura_tamanho,1);
    assinatura.classList.toggle('assinatura-com-imagem',Boolean(img));assinatura.classList.toggle('assinatura-com-registros',Boolean(registros.length));assinatura.classList.toggle('assinatura-fonte-formal',!img&&familia!=='caligrafica');
    assinatura.style.fontFamily=img?'':fontes.css(familia,'caligrafica');assinatura.style.fontSize=img||tamanho===10?'':(tamanho/10)+'em';
    assinatura.hidden = !primeiroNome&&!img&&!registros.length;
    if(img){const el=img.cloneNode();el.alt='Assinatura visual';assinatura.append(el);adicionarRegistrosDOM(assinatura,registros);return;}
    if(familia!=='caligrafica'){const texto=document.createElement('span');texto.textContent=primeiroNome;assinatura.append(texto);adicionarRegistrosDOM(assinatura,registros);return;}

    if (!primeiroNome) {adicionarRegistrosDOM(assinatura,registros);return;}

    const inicial = document.createElement("span");
    inicial.className = "assinatura__inicial";
    inicial.textContent = primeiroNome.charAt(0);

    const restante = document.createElement("span");
    restante.className = "assinatura__restante";
    restante.textContent = primeiroNome.slice(1);

    assinatura.append(inicial, restante);
    adicionarRegistrosDOM(assinatura,registros);
  };

  assinaturasDosMapas.forEach(desenharAssinatura);

  atualizarLadosDosMapas();

  if (assinaturaFinal) {
    desenharAssinatura(assinaturaFinal);
  }
}

// A mesma assinatura desenhada na tela é copiada para o PNG e para o PDF.
function assinaturaLegada(perfil){return perfil?.configuracoes?.nome_medico!=null?'':(perfil?.assinatura||perfil?.nome?.trim().split(/\s+/)[0]||'');}
function registrosProfissionais(perfil){
  const cfg=perfil?.configuracoes||{},fontes=window.endocartaFontes;
  const formatar=(prefixo,valor)=>{const t=String(valor||'').trim();return t?(new RegExp('^'+prefixo+'(?:\\b|[-/])','i').test(t)?t:`${prefixo} ${t}`):''};
  const fonte=fontes.css(cfg.registros_fonte),tamanho=18*fontes.tamanho(cfg.registros_tamanho)/10;
  const itens=['crm','rqe'].map(tipo=>formatar(tipo.toUpperCase(),cfg[tipo])).filter(Boolean);const linhas=[];if(cfg.nome_medico?.trim())linhas.push({texto:cfg.nome_medico.trim(),fonte:fontes.css(cfg.nome_fonte),tamanho:18*fontes.tamanho(cfg.nome_tamanho)/10});if(itens.length)linhas.push({texto:itens.join('  •  '),fonte,tamanho});return linhas;
}
function medirRegistros(ctx,canvas,registros){
  ctx.save();ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const linhas=registros.map(r=>{ctx.font=`${r.tamanho}px ${r.fonte}`;const m=ctx.measureText(r.texto),f=Math.min(1,canvas.width*.62/Math.max(1,m.width));return {...r,largura:(m.actualBoundingBoxLeft+m.actualBoundingBoxRight)*f,asc:m.actualBoundingBoxAscent,desc:m.actualBoundingBoxDescent,esquerda:m.actualBoundingBoxLeft*f};});
  ctx.restore();return linhas;
}
function disporRegistros(ctx,canvas,registros,x,larguraAssinatura,base){
  const linhas=medirRegistros(ctx,canvas,registros),w=Math.max(larguraAssinatura,...linhas.map(l=>l.largura)),centro=x+w/2;
  let final=base;for(const l of linhas){l.y=final+4+l.asc;final=l.y+l.desc;}
  return {xAssinatura:centro-larguraAssinatura/2,centro,y:linhas[0]?.y||base,largura:w,final};
}
function desenharRegistros(ctx,canvas,registros,centro,y){
  const linhas=medirRegistros(ctx,canvas,registros);ctx.save();ctx.fillStyle='rgba(161, 111, 32, 0.85)';ctx.textAlign='left';ctx.textBaseline='alphabetic';
  for(let i=0;i<linhas.length;i++){const l=linhas[i];if(i)y+=linhas[i-1].desc+4+l.asc;ctx.font=`${l.tamanho}px ${l.fonte}`;ctx.fillText(l.texto,centro-l.largura/2+l.esquerda,y,canvas.width*.62);}ctx.restore();
}
function adicionarRegistrosDOM(assinatura,registros){for(const r of registros){const pequeno=document.createElement('small');pequeno.textContent=r.texto;pequeno.style.display='block';pequeno.style.fontFamily=r.fonte;pequeno.style.fontSize=(r.tamanho/18*11)+'px';assinatura.append(pequeno);}}
window.endomapaFotografarIdentificacao = (canvas, opcoes) => {
  if (!perfilDosLados) return null;
  const vista = canvas.closest('[data-mapa-editor]').dataset.mapaEditor;
  const nome = assinaturaLegada(perfilDosLados);
  const copia = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
  desenharAssinaturaManual(canvas, nome, vistasComLados.has(vista) && window.endomapaLados.ativo(vista),
    copia.getContext('2d'), opcoes);
  return copia;
};

function desenharAssinaturaManual(canvas, nome, indicarLados = false,
  contexto = canvas.getContext("2d"), { semLogo = false, semAssinatura = false } = {}) {
  contexto.clearRect(0, 0, canvas.width, canvas.height);
  const logoPersonalizada = logoDoPerfil(perfilDosLados);
  // A identidade fica acima da anatomia para preservar a cor também nas exportações.
  const centrusAbdome = Boolean(perfilDosLados?.clinica_id) && !logoPersonalizada;
  const logoNaEsquerda = cecoPresenteNoCoronal(canvas.closest('[data-mapa-editor]'));
  if (contexto.canvas === canvas) canvas.dataset.ladoLogo = logoNaEsquerda ? 'esquerdo' : 'direito';
  if (contexto.canvas === canvas) canvas.hidden = !nome && !indicarLados && !logoPersonalizada && !centrusAbdome;
  if (!semLogo && centrusAbdome && baseLogoCentrus.naturalWidth) {
    const x = logoNaEsquerda ? canvas.width - 1070 : 850;
    contexto.save(); window.endocartaIdentidade?.transformar(canvas,contexto,'clinica',{x,y:0,w:220,h:160});
    contexto.drawImage(baseLogoCentrus, 850, 0, 220, 160, x, 0, 220, 160); contexto.restore();
  } else if (!semLogo && !logoPersonalizada?.naturalWidth) window.endocartaIdentidade?.ocultar(canvas,'clinica');
  if (!semLogo && logoPersonalizada?.naturalWidth) {
    const escalaLogo=Math.min(canvas.width*.175/logoPersonalizada.naturalWidth,(perfilDosLados?.configuracoes?.logo_png ? canvas.height*.12 : Infinity)/logoPersonalizada.naturalHeight);
    const larguraLogo=logoPersonalizada.naturalWidth*escalaLogo,alturaLogo=logoPersonalizada.naturalHeight*escalaLogo;
    const x=logoNaEsquerda ? canvas.width*.026 : canvas.width*.974-larguraLogo, y=canvas.height*.018;
    contexto.save(); window.endocartaIdentidade?.transformar(canvas,contexto,'clinica',{x,y,w:larguraLogo,h:alturaLogo});
    contexto.drawImage(logoPersonalizada,x,y,larguraLogo,alturaLogo); contexto.restore();
  }
  if (contexto.canvas === canvas) canvas.setAttribute("aria-label", `Assinatura: ${nome}${indicarLados ? '; E à esquerda e D à direita' : ''}`);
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
  if (semAssinatura) return;
  const imagemAssinatura=window.endocartaConfiguracoes?.assinaturaImagem?.(perfilDosLados);
  const registros=registrosProfissionais(perfilDosLados);
  if (!nome && !imagemAssinatura && !registros.length) {window.endocartaIdentidade?.ocultar(canvas,'assinatura');return;}
  const x=canvas.width*.06,y=canvas.height*.94;
  if (contexto.canvas === canvas) canvas.hidden=false;
  if(!nome&&!imagemAssinatura){const pos=disporRegistros(contexto,canvas,registros,x,0,y-30);contexto.save();window.endocartaIdentidade?.transformar(canvas,contexto,'assinatura',{x,y:y-30,w:Math.max(30,pos.largura),h:Math.max(20,pos.final-y+32)});desenharRegistros(contexto,canvas,registros,pos.centro,pos.y);contexto.restore();return;}
  if(imagemAssinatura?.naturalWidth){
    const tamanho=window.endocartaFontes.tamanho(perfilDosLados?.configuracoes?.assinatura_tamanho,1)/10;
    const fator=Math.min(canvas.width*.38/imagemAssinatura.naturalWidth,canvas.height*.075/imagemAssinatura.naturalHeight)*tamanho;
    const w=imagemAssinatura.naturalWidth*fator,h=imagemAssinatura.naturalHeight*fator,top=y-h+8;
    const pos=disporRegistros(contexto,canvas,registros,x,w,top+h);
    contexto.save();window.endocartaIdentidade?.transformar(canvas,contexto,'assinatura',{x,y:top,w:pos.largura,h:Math.max(h,pos.final-top+2)});
    contexto.drawImage(imagemAssinatura,pos.xAssinatura,top,w,h);desenharRegistros(contexto,canvas,registros,pos.centro,pos.y);contexto.restore();return;
  }
  const cfg=perfilDosLados?.configuracoes||{},fontes=window.endocartaFontes,familia=cfg.assinatura_fonte||'caligrafica',fonte=fontes.css(familia,'caligrafica'),fatorFonte=fontes.tamanho(cfg.assinatura_tamanho,1)/10;
  if(familia!=='caligrafica'){
    contexto.save();contexto.font=`${36*fatorFonte}px ${fonte}`;contexto.textAlign='left';contexto.textBaseline='alphabetic';const m=contexto.measureText(nome),f=Math.min(1,canvas.width*.62/Math.max(m.width,1)),w=(m.actualBoundingBoxLeft+m.actualBoundingBoxRight)*f;const top=y-Math.max(42*fatorFonte,m.actualBoundingBoxAscent),base=y+m.actualBoundingBoxDescent;
    const pos=disporRegistros(contexto,canvas,registros,x,w,base);
    window.endocartaIdentidade?.transformar(canvas,contexto,'assinatura',{x,y:top,w:Math.max(pos.largura,30),h:Math.max(50*fatorFonte,pos.final-top+2)});
    contexto.fillStyle='rgba(161, 111, 32, 0.85)';contexto.fillText(nome,registros.length?pos.xAssinatura+m.actualBoundingBoxLeft*f:x,y,canvas.width*.62);desenharRegistros(contexto,canvas,registros,pos.centro,pos.y);contexto.restore();return;
  }
  contexto.save();
  contexto.fillStyle = "rgba(161, 111, 32, 0.62)";
  contexto.font = `italic ${49*fatorFonte}px ${fonte}`;
  const larguraInicial = contexto.measureText(nome.charAt(0)).width - 6*fatorFonte;
  contexto.font = `italic ${28*fatorFonte}px ${fonte}`;
  const largura = larguraInicial + contexto.measureText(nome.slice(1)).width;
  const escala = Math.min(1, canvas.width * 0.6 / Math.max(largura, 1));
  const topo=y-56*escala*fatorFonte;
  function desenharCaligrafia(ctx,x,y){
    ctx.save();ctx.fillStyle="rgba(161, 111, 32, 0.62)";ctx.translate(x,y);ctx.rotate(-3*Math.PI/180);ctx.scale(escala,escala);
    ctx.font=`italic ${49*fatorFonte}px ${fonte}`;ctx.fillText(nome.charAt(0),0,0);ctx.font=`italic ${28*fatorFonte}px ${fonte}`;ctx.fillText(nome.slice(1),larguraInicial,0);
    const traco=ctx.createLinearGradient(0,0,largura*1.28,0);traco.addColorStop(0,"rgba(161, 111, 32, 0.58)");traco.addColorStop(.72,"rgba(161, 111, 32, 0.5)");traco.addColorStop(1,"rgba(161, 111, 32, 0)");ctx.strokeStyle=traco;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(largura*.08,10);ctx.lineTo(largura*1.28,5);ctx.stroke();ctx.restore();
  }
  if(!registros.length){
    window.endocartaIdentidade?.transformar(canvas,contexto,'assinatura',{x:x-4,y:topo,w:Math.max(30,largura*1.28*escala+12),h:(76*fatorFonte+largura*.07)*escala});
    desenharCaligrafia(contexto,x,y);contexto.restore();return;
  }
  // O traço decorativo e a rotação fazem o centro visual diferir da largura tipográfica.
  // Mede a assinatura real em uma área pequena, sem rasterizar a folha inteira.
  const tinta=document.createElement('canvas'),margem=32,baseLocal=Math.ceil(80*fatorFonte*escala+largura*1.28*escala*.065+margem);
  tinta.width=Math.max(1,Math.ceil(largura*1.28*escala+2*margem+20));tinta.height=Math.max(1,Math.ceil(baseLocal+36*fatorFonte*escala+margem));
  const tc=tinta.getContext('2d',{willReadFrequently:true});desenharCaligrafia(tc,margem,baseLocal);
  const pixels=tc.getImageData(0,0,tinta.width,tinta.height).data;let x0=tinta.width,x1=-1,y0=tinta.height,y1=-1;
  for(let yy=0;yy<tinta.height;yy++)for(let xx=0;xx<tinta.width;xx++)if(pixels[(yy*tinta.width+xx)*4+3]>=32){x0=Math.min(x0,xx);x1=Math.max(x1,xx);y0=Math.min(y0,yy);y1=Math.max(y1,yy);}
  if(x1<x0){contexto.restore();return;}
  const pos=disporRegistros(contexto,canvas,registros,x,x1-x0+1,y+y1-baseLocal),origemX=pos.xAssinatura-x0,origemY=y-baseLocal,limiteTopo=origemY+y0;
  window.endocartaIdentidade?.transformar(canvas,contexto,'assinatura',{x:x-4,y:limiteTopo-4,w:Math.max(30,pos.largura+8),h:Math.max(20,pos.final-limiteTopo+8)});
  contexto.drawImage(tinta,origemX,origemY);desenharRegistros(contexto,canvas,registros,pos.centro,pos.y);contexto.restore();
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

// O carregador abre o editor pelo fragmento depois de conferir a conta.

window.endocartaLogoCadastro = perfil => {const original=logoDoPerfil({...perfil,configuracoes:null});return {src:original?.src||null,incorporada:!original&&Boolean(perfil?.clinica_id)}};

window.endocartaAtualizarLogoCoronal = atualizarLadosDosMapas;
window.endocartaRedesenharIdentidade = vista => {
  if(!perfilDosLados)return;const canvas=document.querySelector(`[data-mapa-editor="${vista}"] [data-assinatura-manual]`);
  if(canvas)desenharAssinaturaManual(canvas,assinaturaLegada(perfilDosLados),(vistasComLados.has(vista)||vista.startsWith('mulleriana-'))&&window.endomapaLados.ativo(vista));
};
