(function () {
  "use strict";
  const nomesMedidasIstmocele=['Comprimento','Profundidade','Espessura do miométrio residual','Espessura do miométrio adjacente','Distância da prega vesicovaginal'];
  let camada = document.querySelector("[data-camada-editor]");
  const controles = document.querySelector("[data-controles-lesao]");
  const alternarControles = document.querySelector("[data-alternar-controles]");
  const mensagem = document.querySelector("[data-mensagem-editor]");
  const giro = document.querySelector("[data-controle-giro]");
  const tamanho = document.querySelector("[data-controle-tamanho]");
  const transparenciaLesao = document.querySelector('[data-controle-transparencia-lesao]');
  const valorTransparenciaLesao = document.querySelector('[data-valor-transparencia-lesao]');
  const eixoX = document.querySelector("[data-controle-eixo-x]");
  const eixoY = document.querySelector("[data-controle-eixo-y]");
  const nomeNoMapa = document.querySelector("[data-controle-nome-lesao]");
  const controleFigo = document.querySelector('[data-controle-figo]');
  const campoFigo = document.querySelector('[data-campo-figo]');
  controleFigo?.addEventListener('change', () => {
    if (!selecionada || !ehLeiomioma(selecionada)) return;
    atualizarDadosDaLegenda(selecionada,()=>{selecionada.dataset.figo = controleFigo.value;});
    atualizarTodasAsLinhas();
  });
  const camposIntestinais=['distanciaBordaAnal','extensaoCircunferencial','profundidadeParietal'];
  const profundidadesIntestinais=['','Serosa/subserosa','Muscular','Submucosa','Mucosa'];
  function ehIntestinal(lesao){return /^Intestinal(?: coronal| sagital)?$/.test(lesao.dataset.nome||'');}
  function numeroIntestinal(valor){return /^(?:\d+(?:[,.]\d*)?|[,.]\d+)$/.test(valor)&&Number.isFinite(Number(valor.replace(',','.')));}
  document.querySelectorAll('[data-intestinal]').forEach(campo=>{
    campo.addEventListener(campo.tagName==='SELECT'?'change':'input',()=>{
      if(!selecionada||!ehIntestinal(selecionada))return;
      const chave=campo.dataset.intestinal;
      if(chave!=='profundidadeParietal'){
        campo.value=limparMedida(campo.value);
        if(chave==='extensaoCircunferencial'&&Number(campo.value.replace(',','.'))>100)campo.value='100';
      }
      atualizarDadosDaLegenda(selecionada,()=>{selecionada.dataset[chave]=chave==='profundidadeParietal'?campo.value:(numeroIntestinal(campo.value)?campo.value:'');});
      atualizarRotuloDeMedidas(selecionada);
    });
  });
  let selecionada = null;
  let alcasDiretas = null;
  const direcoesDaCaixa = [
    ['nw',-1,-1,'canto superior esquerdo'], ['n',0,-1,'lado superior'],
    ['ne',1,-1,'canto superior direito'], ['e',1,0,'lado direito'],
    ['se',1,1,'canto inferior direito'], ['s',0,1,'lado inferior'],
    ['sw',-1,1,'canto inferior esquerdo'], ['w',-1,0,'lado esquerdo']
  ];
  const girarVetor = (x,y,a) => [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
  function fatoresDaCaixa(dx,dy,sx,sy,w,h,proporcional) {
    const fx = sx && w ? 2*dx*sx/w : 0;
    const fy = sy && h ? 2*dy*sy/h : 0;
    const comum = Math.abs(fx) >= Math.abs(fy) ? fx : fy;
    return proporcional ? [1+comum,1+comum] : [1+fx,1+fy];
  }
  let alvoDasAlcas = null;
  let observadorAlcas = null;
  let imagemCopiada = null;
  let quantidadeDeColagens = 0;
  let proximoId = 1;
  let restaurandoMontagem = false;
  let anotacoesOcultas = false;
  let unidadeMedidas = 'cm';
  let podeOcultarAnotacoes = false;
  if (!camada || !controles) return;

  const vistaFalha = "falha-peritoneal-sagital";
  const ehVistaSagital = vista => vista === "sagital" || vista === vistaFalha || window.endocartaHisterectomias.ehSagital(vista);
  const ehVistaAbdominal = vista => vista === 'parede-abdominal' || vista === 'ceco-apendice-ileo-diafragma';
  const mapasManuais = Array.from(document.querySelectorAll("[data-mapa-editor]"));
  function zonasDeIdentificacao(mapa, camadaDoDesenho) {
    return [...mapa.querySelectorAll('[data-assinatura-manual], [data-contatos-endomapa]')]
      .filter(canvas => !canvas.hidden && canvas.parentElement === camadaDoDesenho.parentElement)
      .map(canvas => window.endocartaIdentidade?.zonaProtegida(canvas))
      .filter(Boolean);
  }
  // A ordem do documento também vale para navegação por teclado e leitura da tela.
  const painelSagital = document.querySelector('[data-vista-manual="sagital"]');
  if (painelSagital) painelSagital.parentElement.append(painelSagital);
  // Identificação do Endocarta independente da assinatura e da clínica.
  // Mesma composição proporcional na tela e nos arquivos de todas as vistas.
  function desenharContatosEndomapa(canvas, estadoIdentidade) {
    const contexto = canvas.getContext("2d");
    contexto.save();
    const escala = canvas.width / 1086;
    contexto.scale(escala, escala);
    const altura = canvas.height / escala;
    contexto.fillStyle = "rgba(161, 111, 32, 0.62)";
    contexto.strokeStyle = contexto.fillStyle;
    contexto.lineWidth = 1.4;
    contexto.lineCap = 'round';
    contexto.lineJoin = 'round';
    contexto.font = '18px Arial, sans-serif';
    contexto.textAlign = "left";
    contexto.textBaseline = "alphabetic";
    const xTexto = 1086 * 0.94 - contexto.measureText('endocarta.com.br').width;
    const xIcone = xTexto - 28;
    window.endocartaIdentidade?.transformar(canvas,contexto,'endocarta',{x:xIcone-2,y:altura*.958-17,w:1086*.94-xIcone+4,h:altura*.022+22},1086,altura,estadoIdentidade);
    const linhas = [['instagram', '@endocarta', altura * 0.958], ['site', 'endocarta.com.br', altura * 0.98]];
    linhas.forEach(([tipo, texto, y]) => {
      contexto.save();
      contexto.translate(xIcone, y - 15);
      contexto.beginPath();
      if (tipo === 'instagram') {
        contexto.roundRect(0, 0, 18, 18, 5);
        contexto.stroke();
        contexto.beginPath(); contexto.arc(9, 9, 4.2, 0, Math.PI * 2); contexto.stroke();
        contexto.beginPath(); contexto.arc(14, 4, 1.1, 0, Math.PI * 2); contexto.fill();
      } else {
        contexto.arc(9, 9, 9, 0, Math.PI * 2); contexto.stroke();
        contexto.beginPath(); contexto.ellipse(9, 9, 4, 9, 0, 0, Math.PI * 2); contexto.stroke();
        contexto.beginPath(); contexto.moveTo(0, 9); contexto.lineTo(18, 9); contexto.stroke();
      }
      contexto.restore();
      contexto.fillText(texto, xTexto, y);
    });
    contexto.restore();
  }
  mapasManuais.forEach(mapa => {
    const base = mapa.querySelector('[data-mapa-base]');
    const contatos = document.createElement('canvas');
    contatos.className = 'mapa-editor__assinatura';
    contatos.dataset.contatosEndomapa = '';
    contatos.setAttribute('role', 'img');
    contatos.setAttribute('aria-label', 'Instagram: @endocarta. Site: endocarta.com.br');
    (mapa.querySelector('[data-folha-abdome]') || mapa.querySelector('.mapa-editor__desenho')).append(contatos);
    const atualizar = () => {
      contatos.width = mapa.querySelector("[data-folha-abdome]") ? 1086 : base.naturalWidth || 1086;
      contatos.height = mapa.querySelector("[data-folha-abdome]") ? 1448 : base.naturalHeight || 1448;
      desenharContatosEndomapa(contatos);
    };
    base.addEventListener('load', atualizar);
    window.addEventListener('endocarta:identidade-redesenhar',e=>{if(e.detail===mapa.dataset.mapaEditor)atualizar()});
    window.addEventListener('endomapa:perfil-carregado',atualizar);
    atualizar();
  });
  const opcaoEscalaCinza = document.querySelector('[data-mapa-escala-cinza]');
  const controleTransparenciaCinza = document.querySelector('[data-transparencia-cinza]');
  const painelTransparenciaCinza = document.querySelector('[data-painel-transparencia-cinza]');
  const valorTransparenciaCinza = document.querySelector('[data-valor-transparencia-cinza]');
  const obterTransparenciaCinza = () => Number(controleTransparenciaCinza?.value || 0);
  function atualizarEscalaCinza() {
    const ativo = Boolean(opcaoEscalaCinza?.checked);
    const transparencia = obterTransparenciaCinza();
    mapasManuais.forEach(mapa => {
      mapa.classList.toggle('mapa-editor--cinza', ativo);
      mapa.style.setProperty('--transparencia-cinza', String(transparencia / 100));
    });
    if (painelTransparenciaCinza) painelTransparenciaCinza.hidden = false;
    if (controleTransparenciaCinza) {
      controleTransparenciaCinza.disabled = false;
      controleTransparenciaCinza.setAttribute('aria-valuetext', `${transparencia}% de transparência`);
    }
    if (valorTransparenciaCinza) valorTransparenciaCinza.textContent = `${transparencia}%`;
  }
  opcaoEscalaCinza?.addEventListener('change', atualizarEscalaCinza);
  controleTransparenciaCinza?.addEventListener('input', atualizarEscalaCinza);
  atualizarEscalaCinza();
  const selecoesPorVista = new Map();
  let vistaAtiva = camada.dataset.camadaEditor || "coronal";
  const canetas = new Map();
  let canetaAtiva = null;
  let borrachaAtiva = null;
  let ultimaFerramentaDeDesenho = 'livre';
  const painelDesenho = document.createElement('section');
  painelDesenho.className = 'painel-desenho';
  painelDesenho.innerHTML = `<button type="button" class="botao" data-caneta-alternar aria-expanded="false" aria-controls="ajustes-desenho"><span aria-hidden="true">✎</span> Ferramentas de desenho</button>
    <div id="ajustes-desenho" hidden></div>`;
  const botaoDesenho = painelDesenho.querySelector('[data-caneta-alternar]');
  const ajustesDesenho = painelDesenho.querySelector('#ajustes-desenho');
  mapasManuais.forEach(prepararCaneta);
  botaoDesenho.onclick = () => {
    if (canetaAtiva || borrachaAtiva) { definirCaneta(null); return; }
    const estado = canetas.get(vistaAtiva);
    if (estado) {
      definirCaneta(estado);
      estado.mudarModo(ultimaFerramentaDeDesenho);
    }
  };

  function atualizarPainelDesenho() {
    const ativo = borrachaAtiva || canetaAtiva;
    botaoDesenho.setAttribute('aria-expanded', String(Boolean(ativo)));
    ajustesDesenho.hidden = !ativo;
    canetas.forEach(estado => { estado.barra.hidden = estado !== ativo; });
  }

  function mascaraBorracha(dados, largura = 512, altura = 512) {
    const tela = document.createElement('canvas');
    tela.width = largura; tela.height = altura;
    const ctx = tela.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, largura, altura);
    ctx.globalCompositeOperation = 'destination-out';
    JSON.parse(dados || '[]').forEach(([x, y, rx, ry]) => {
      ctx.beginPath(); ctx.ellipse(x * largura, y * altura, rx * largura, ry * altura, 0, 0, Math.PI * 2); ctx.fill();
    });
    return tela;
  }

  function atualizarRecorte(lesao) {
    const img = lesao.querySelector('img');
    const mascara = lesao.dataset.apagamentos ? `url("${mascaraBorracha(lesao.dataset.apagamentos).toDataURL()}")` : '';
    img.style.maskImage = mascara; img.style.webkitMaskImage = mascara;
    img.style.maskSize = img.style.webkitMaskSize = '100% 100%';
    if (lesao.isConnected && ehAdenomioseSagital(lesao)) atualizarAdenomioseSagital(lesao);
  }

  function definirBorracha(estado) {
    if (borrachaAtiva) borrachaAtiva.finalizarBorracha();
    borrachaAtiva = estado;
    window.endocartaIdentidade?.bloquear(Boolean(borrachaAtiva||canetaAtiva));
    atualizarAlcasDiretas();
    canetas.forEach(item => {
      const ativa = item === estado;
      item.barra.querySelector('[data-borracha-alternar]').setAttribute('aria-pressed', String(ativa));
      item.barra.querySelector('[data-borracha-alternar]').setAttribute('aria-expanded', String(ativa));
      item.barra.querySelector('[data-borracha-opcoes]').hidden = !ativa;
      item.tela.classList.toggle('mapa-editor__caneta--ativa', ativa || item === canetaAtiva);
      item.tela.classList.toggle('mapa-editor__borracha--ativa', ativa);
      if (!ativa) item.cursorBorracha.hidden = true;
    });
    atualizarPainelDesenho();
  }

  function prepararBorracha(estado, mapa) {
    const { barra, tela } = estado;
    const cursor = document.createElement('span');
    cursor.className = 'mapa-editor__cursor-borracha';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.hidden = true;
    tela.after(cursor);
    estado.cursorBorracha = cursor;
    let gesto = null;
    const historico = [];
    const desfazer = barra.querySelector('[data-borracha-desfazer]');
    estado.limparBorracha = () => { estado.finalizarBorracha(); historico.length = 0; desfazer.disabled = true; };
    const tamanho = barra.querySelector('[data-borracha-tamanho]');
    const dimensionarCursor = () => {
      cursor.style.width = `${Number(tamanho.value) * 100 / 1086}%`;
      cursor.style.height = `${Number(tamanho.value) * 100 / 1448}%`;
    };
    dimensionarCursor();
    tamanho.addEventListener('input', () => { barra.querySelector('[data-borracha-valor]').textContent = tamanho.value; dimensionarCursor(); });
    const moverCursor = evento => {
      if (borrachaAtiva !== estado || evento.isPrimary === false) return;
      const area = tela.getBoundingClientRect();
      const x = (evento.clientX - area.left) / area.width;
      const y = (evento.clientY - area.top) / area.height;
      cursor.style.left = `${x * 100}%`; cursor.style.top = `${y * 100}%`;
      cursor.hidden = x < 0 || x > 1 || y < 0 || y > 1;
    };
    ['pointerenter', 'pointermove', 'pointerdown'].forEach(tipo => tela.addEventListener(tipo, moverCursor));
    ['pointerleave', 'pointercancel'].forEach(tipo => tela.addEventListener(tipo, () => { cursor.hidden = true; }));
    tela.addEventListener('pointerup', evento => { if (evento.pointerType !== 'mouse') cursor.hidden = true; });
    barra.querySelector('[data-borracha-alternar]').addEventListener('click', () => {
      const ligar = borrachaAtiva !== estado;
      ativarVista(mapa.dataset.mapaEditor);
      definirCaneta(null);
      if (ligar) {
        window.endomapaTubas?.desativar(); orgaosDaVista(vistaAtiva)?.desativar();
        window.endomapaUtero?.desativar(); window.endocartaFalhaPeritoneal?.utero?.desativar(); window.endomapaUteroCoronal?.desativar();
        controles.hidden = true; definirBorracha(estado);
      } else {
        definirCaneta(estado);
        estado.mudarModo(ultimaFerramentaDeDesenho);
      }
    });
    estado.finalizarBorracha = () => {
      if (!gesto) return;
      const anterior = gesto; gesto = null;
      if (anterior.antes.size || anterior.tracos || anterior.textos || anterior.legendas?.size || anterior.anastomoses?.size) { historico.push(anterior); if (historico.length > 30) historico.shift(); }
      desfazer.disabled = !historico.length;
      if (tela.hasPointerCapture(anterior.id)) tela.releasePointerCapture(anterior.id);
    };
    desfazer.addEventListener('click', () => {
      estado.finalizarBorracha();
      const anterior=historico.pop();if(anterior?.tracos){estado.tracos=anterior.tracos;redesenharCaneta(estado);estado.atualizar();}if(anterior?.textos)documento?.restaurarTextos(mapa.dataset.mapaEditor,anterior.textos.textos[mapa.dataset.mapaEditor]);anterior?.legendas?.forEach((v,l)=>{if(v===undefined)delete l.dataset.textoPersonalizado;else l.dataset.textoPersonalizado=v;atualizarRotuloDeMedidas(l)});anterior?.anastomoses?.forEach((v,id)=>window.endocartaAnastomoses.ajustar(mapa.dataset.mapaEditor,id,{textoPersonalizado:v}));
      anterior?.antes.forEach((dados, lesao) => {
        if (!lesao.isConnected) return;
        if (dados === undefined) delete lesao.dataset.apagamentos; else lesao.dataset.apagamentos = dados;
        atualizarRecorte(lesao);
      });
      desfazer.disabled = !historico.length;
    });
    const apagar = evento => {
      const area = tela.getBoundingClientRect();
      const p = [(evento.clientX - area.left) * 1086 / area.width, (evento.clientY - area.top) * 1448 / area.height];
      const inicio = gesto.ultimo || p, raio = Number(tamanho.value) / 2;
      const passos = Math.max(1, Math.ceil(Math.hypot(p[0]-inicio[0], p[1]-inicio[1]) / Math.max(1, raio / 2)));
      mapa.querySelectorAll('.lesao-editavel').forEach(lesao => {
        const g = geometriaDaLesao(lesao, 1086, 1448);
        const pontos = JSON.parse(lesao.dataset.apagamentos || '[]');
        let mudou = false;
        for (let i = 1; i <= passos; i++) {
          const dx = inicio[0] + (p[0]-inicio[0])*i/passos - g.x, dy = inicio[1] + (p[1]-inicio[1])*i/passos - g.y;
          const x = (dx*Math.cos(g.giro)+dy*Math.sin(g.giro))/g.largura + 0.5;
          const y = (-dx*Math.sin(g.giro)+dy*Math.cos(g.giro))/g.altura + 0.5;
          const rx = raio/g.largura, ry = raio/g.altura;
          if (x+rx < 0 || x-rx > 1 || y+ry < 0 || y-ry > 1) continue;
          if (!gesto.antes.has(lesao)) gesto.antes.set(lesao, lesao.dataset.apagamentos);
          pontos.push([x,y,rx,ry]); mudou = true;
        }
        if (mudou) { lesao.dataset.apagamentos = JSON.stringify(pontos); atualizarRecorte(lesao); }
      });
      const perto=(a,b)=>Math.hypot(a[0]*1086-b[0],a[1]*1448-b[1])<=raio;
      const atingido=t=>t.pontos.some((a,i)=>{const b=t.pontos[i+1]||a;const n=Math.max(1,Math.ceil(Math.hypot((b[0]-a[0])*1086,(b[1]-a[1])*1448)/Math.max(1,raio/2)));return Array.from({length:n+1},(_,j)=>[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]).some(q=>perto(q,p));});
      if(estado.tracos.some(atingido)){if(!gesto.tracos)gesto.tracos=structuredClone(estado.tracos);estado.tracos=estado.tracos.filter(t=>!atingido(t));redesenharCaneta(estado);estado.atualizar();}
      const hit=(el)=>{const r=el.getBoundingClientRect();return !el.hidden&&evento.clientX>=r.left&&evento.clientX<=r.right&&evento.clientY>=r.top&&evento.clientY<=r.bottom;};
      for(const r of mapa.querySelectorAll("[data-camada-editor] .medida-lesao-editavel")){if(!hit(r))continue;const l=mapa.querySelector(`[data-camada-editor] [data-id="${r.dataset.medidaId}"]`);if(!l)continue;gesto.legendas ||= new Map();if(!gesto.legendas.has(l))gesto.legendas.set(l,l.dataset.textoPersonalizado);l.dataset.textoPersonalizado="";atualizarRotuloDeMedidas(l);}
      for(const r of mapa.querySelectorAll(".anastomoses-rotulos .medida-lesao-editavel")){if(!hit(r)||r.closest("[hidden]"))continue;const item=window.endocartaAnastomoses.capturar(mapa.dataset.mapaEditor).find(i=>i.id===r.dataset.medidaId);if(!item)continue;gesto.anastomoses ||= new Map();if(!gesto.anastomoses.has(item.id))gesto.anastomoses.set(item.id,item.textoPersonalizado);window.endocartaAnastomoses.ajustar(mapa.dataset.mapaEditor,item.id,{textoPersonalizado:""});}
      if(mapa.querySelectorAll(".documento-texto").length&&[...mapa.querySelectorAll(".documento-texto")].some(hit)){if(!gesto.textos)gesto.textos=documento.capturar();documento.apagarTexto(mapa.dataset.mapaEditor,evento.clientX,evento.clientY);}
      gesto.ultimo = p;
    };
    tela.addEventListener('pointerdown', e => {
      if (borrachaAtiva !== estado || gesto || e.button !== 0 || e.isPrimary === false) return;
      e.preventDefault(); gesto = { id: e.pointerId, antes: new Map() };
      tela.setPointerCapture(e.pointerId); apagar(e);
    });
    tela.addEventListener('pointermove', e => { if (gesto?.id === e.pointerId) { e.preventDefault(); apagar(e); } });
    tela.addEventListener('pointerup', e => { if (gesto?.id === e.pointerId) { apagar(e); estado.finalizarBorracha(); } });
    ['pointercancel', 'lostpointercapture'].forEach(tipo => tela.addEventListener(tipo, e => { if (gesto?.id === e.pointerId) estado.finalizarBorracha(); }));
  }

  function prepararCaneta(mapa) {
    const barra = document.createElement("div");
    barra.className = "caneta-manual";
    barra.setAttribute("aria-label", "Edição de desenhos");
    barra.hidden = true;
    const idOpcoes = `caneta-opcoes-${mapa.dataset.mapaEditor}`;
    const cores = [["#9b2424", "Vermelho"], ["#202020", "Preto"], ["#1956ad", "Azul"], ["#23864b", "Verde"], ["#e29318", "Laranja"], ["#e2c52c", "Amarelo"], ["#873db0", "Roxo"], ["#dc518d", "Rosa"], ["#785039", "Marrom"], ["#ffffff", "Branco"]];
    barra.innerHTML = `<div class="caneta-manual__acoes">
      <button type="button" class="botao botao--secundario" data-borracha-alternar aria-pressed="false" aria-expanded="false" aria-controls="${idOpcoes}-borracha"><span class="icone-borracha" aria-hidden="true"></span>Borracha</button>
      <button type="button" class="botao botao--secundario" data-caneta-desfazer disabled>Desfazer último traço</button>
      <button type="button" class="botao botao--secundario" data-caneta-limpar disabled>Apagar traços</button></div>
      <div class="caneta-manual__opcoes" id="${idOpcoes}" data-caneta-opcoes hidden>
        <div class="caneta-manual__modos" role="group" aria-label="Tipo de traço">
          <button type="button" class="botao botao--secundario" data-caneta-modo="livre" aria-pressed="true"><svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 18 L8 7 L13 15 L19 5 L24 17 L29 10"/></svg>Traço livre</button>
          <button type="button" class="botao botao--secundario" data-caneta-modo="curvo" aria-pressed="false"><svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 19 Q12 -6 29 19"/></svg>Traço curvo</button>
          <button type="button" class="botao botao--secundario" data-caneta-modo="reto" aria-pressed="false"><svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 19 L29 5"/></svg>Traço reto</button>
        </div>
        <div class="caneta-manual__modos caneta-manual__formas" role="group" aria-label="Formas">
          ${[['elipse','Elipse'],['circulo','Círculo'],['retangulo','Retângulo'],['triangulo','Triângulo']].map(([modo,nome]) =>
            `<button type="button" class="botao botao--secundario" data-caneta-modo="${modo}" aria-pressed="false"><span class="icone-forma" aria-hidden="true"></span>${nome}</button>`).join('')}
        </div>
        <label><input type="checkbox" data-caneta-preencher> Forma preenchida</label><label>Transparência <input type="range" data-caneta-transparencia min="0" max="100" value="0"></label>
        <div class="caneta-manual__edicao" data-caneta-edicao hidden>
          <p data-caneta-selecao role="status">Toque em um traço para selecioná-lo.</p>
          <button type="button" class="botao botao--secundario" data-caneta-excluir-selecionado disabled>Apagar traço selecionado</button>
        </div>
        <div class="caneta-manual__estilos" role="group" aria-label="Padrão do traço">
          <button type="button" class="botao botao--secundario" data-caneta-estilo="continuo" aria-pressed="true"><span aria-hidden="true">━━━</span> Contínuo</button>
          <button type="button" class="botao botao--secundario" data-caneta-estilo="pontilhado" aria-pressed="false"><span aria-hidden="true">• • •</span> Pontilhado</button>
        </div>
        <fieldset class="caneta-manual__cores"><legend>Cor</legend>
          ${cores.map(([cor, nome], indice) => `<label class="caneta-manual__cor" title="${nome}" style="--cor-caneta: ${cor}"><input type="radio" name="cor-${idOpcoes}" value="${cor}" aria-label="${nome}" data-caneta-paleta ${indice === 0 ? "checked" : ""} /><span aria-hidden="true"></span></label>`).join("")}
        </fieldset>
        <label class="caneta-manual__personalizada">Outra cor <input type="color" value="#9b2424" data-caneta-cor aria-label="Escolher outra cor da caneta" /></label>
        <label class="caneta-manual__espessura">Espessura <output data-caneta-valor>6</output>
          <input type="range" min="1" max="30" step="1" value="6" data-caneta-espessura aria-label="Espessura da caneta" />
        </label>
        <div class="caneta-manual__previa" aria-label="Prévia da cor e espessura"><span data-caneta-previa></span></div>
        <p data-caneta-aviso role="status">Arraste para desenhar. Toque em um desenho para editar.</p>
      </div><div class="caneta-manual__opcoes" id="${idOpcoes}-borracha" data-borracha-opcoes hidden>
        <label class="caneta-manual__espessura">Tamanho da borracha <output data-borracha-valor>30</output><input type="range" min="5" max="100" value="30" data-borracha-tamanho aria-label="Tamanho da borracha" /></label>
        <button type="button" class="botao botao--secundario" data-borracha-desfazer disabled>Desfazer última apagada</button>
        <p>Passe sobre lesões, traços ou textos para apagar. Toque em Borracha para voltar a desenhar.</p>
      </div>`;
    const corAtual = barra.querySelector("[data-caneta-cor]");
    const espessuraAtual = barra.querySelector("[data-caneta-espessura]");
    let estilo = "continuo";
    const atualizarPrevia = () => {
      barra.querySelector("[data-caneta-valor]").textContent = espessuraAtual.value;
      const previa = barra.querySelector("[data-caneta-previa]");
      previa.style.backgroundColor = estilo === "continuo" ? corAtual.value : "transparent";
      previa.style.backgroundImage = estilo === "pontilhado" ? `radial-gradient(circle, ${corAtual.value} 49%, transparent 52%)` : "none";
      previa.style.backgroundSize = `${Number(espessuraAtual.value)*2}px ${espessuraAtual.value}px`;
      previa.style.height = `${espessuraAtual.value}px`;
      barra.querySelectorAll("[data-caneta-paleta]").forEach(campo => { campo.checked = campo.value === corAtual.value; });
    };
    barra.querySelectorAll("[data-caneta-paleta]").forEach(campo => campo.addEventListener("change", () => {
      corAtual.value = campo.value; atualizarPrevia();
    }));
    corAtual.addEventListener("input", atualizarPrevia);
    espessuraAtual.addEventListener("input", atualizarPrevia);
    barra.querySelectorAll("[data-caneta-estilo]").forEach(b => b.addEventListener("click", () => {
      estilo = b.dataset.canetaEstilo;
      barra.querySelectorAll("[data-caneta-estilo]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      atualizarPrevia();
    }));
    atualizarPrevia();
    ajustesDesenho.append(barra);
    const tela = document.createElement("canvas");
    tela.className = "mapa-editor__caneta";
    tela.dataset.canetaTela = mapa.dataset.mapaEditor;
    tela.width = 1086;
    tela.height = 1448;
    tela.setAttribute("aria-label", "Desenhos da caneta no mapa");
    tela.tabIndex = -1;
    mapa.querySelector(".mapa-editor__desenho").append(tela);
    const estado = { tela, barra, tracos: [], corrente: null, ponteiro: null, modo: "livre", modoGesto: null, pontosCurva: [], selecionado: null, edicaoGesto: null };
    const guia = document.createElement("div");
    guia.className = "caneta-curva-guia"; guia.hidden = true;
    tela.after(guia);
    const avisoCurva = document.createElement("span");
    avisoCurva.className = "caneta-curva-aviso"; avisoCurva.setAttribute("role","status");
    guia.append(avisoCurva);
    const concluirCurva = document.createElement('button');
    concluirCurva.type = 'button';
    concluirCurva.className = 'botao botao--secundario';
    concluirCurva.textContent = 'Concluir curva';
    barra.querySelector('[data-caneta-aviso]').before(concluirCurva);
    function finalizarCurva() {
      const controles = estado.pontosCurva;
      if (controles.length < 2) return false;
      registrarPasso();
      const curva = { ...criarTraco(gerarCurva(controles)), controles };
      estado.tracos.push(curva);
      finalizarTraco(estado);
      selecionar(curva);
      redesenharCaneta(estado);
      return true;
    }
    concluirCurva.onclick = finalizarCurva;
    estado.atualizarCurva = () => {
      const ativa = canetaAtiva === estado && estado.modo === "curvo";
      guia.hidden = !ativa;
      concluirCurva.hidden = !ativa;
      concluirCurva.disabled = estado.pontosCurva.length < 2;
      guia.querySelectorAll(".caneta-curva-ponto").forEach(e=>e.remove());
      redesenharCaneta(estado);
      if (!ativa) return;
      const total = estado.pontosCurva.length;
      avisoCurva.textContent = total ? `${total} ${total === 1 ? 'ponto' : 'pontos'}` : 'Toque no início da curva';
      estado.pontosCurva.forEach((p,i)=>{const n=document.createElement("span");n.className="caneta-curva-ponto";n.textContent=String(i+1);n.style.left=`${p[0]*100}%`;n.style.top=`${p[1]*100}%`;guia.append(n)});
      barra.querySelector("[data-caneta-aviso]").textContent = total >= 2
        ? 'Toque no traçado ou em Concluir curva para terminar e editar.'
        : 'Toque no mapa para acrescentar pontos à curva.';
    };
    const guiaEdicao = document.createElement("div");
    guiaEdicao.className="caneta-edicao-guia"; guiaEdicao.hidden=true; tela.after(guiaEdicao);
    const statusEdicao=document.createElement("span");statusEdicao.className="caneta-curva-aviso";statusEdicao.setAttribute("role","status");guiaEdicao.append(statusEdicao);
    const caixaEdicao=barra.querySelector("[data-caneta-edicao]"), excluir=barra.querySelector("[data-caneta-excluir-selecionado]");
    const limites = pontos => {
      let x0=1,y0=1,x1=0,y1=0;for(const [x,y] of pontos){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
      return {x0,y0,x1,y1};
    };
    const alcas = t => {
      if (t.controles) return t.controles.map((p, ind) => ({ p, ind }));
      if(t.tipo === "curvo" && t.pontos.length===129)return [{ind:0,p:t.pontos[0]},{ind:64,p:t.pontos[64]},{ind:128,p:t.pontos[128]}];
      if(t.tipo === "reto" && t.pontos.length===2)return [{ind:0,p:t.pontos[0]},{ind:1,p:t.pontos[1]}];
      return [];
    };
    function caixaDoTraco(t, area) {
      const angulo = t.giroCaixa || 0;
      let esquerda=Infinity, direita=-Infinity, topo=Infinity, base=-Infinity;
      for (const [x,y] of [...t.pontos,...(t.controles || [])]) {
        const [lx,ly] = girarVetor(x*area.width,y*area.height,-angulo);
        esquerda=Math.min(esquerda,lx); direita=Math.max(direita,lx);
        topo=Math.min(topo,ly); base=Math.max(base,ly);
      }
      const centro = girarVetor((esquerda+direita)/2,(topo+base)/2,angulo);
      const w = direita-esquerda, h = base-topo;
      const pos = (x,y) => {
        const [dx,dy] = girarVetor(x,y,angulo);
        return [limitar(centro[0]+dx,12,area.width-12)/area.width,limitar(centro[1]+dy,12,area.height-12)/area.height];
      };
      const alcas = direcoesDaCaixa.map(([ind,sx,sy]) => ({ind,sx,sy,p:pos(sx*Math.max(w/2,25),sy*Math.max(h/2,25))}));
      alcas.push({ind:'giro',p:pos(0,-Math.max(h/2,25)-28)});
      return {angulo,centro,w,h,alcas};
    }
    estado.atualizarEdicao=()=>{
      const ativa=canetaAtiva===estado&&Boolean(estado.selecionado);
      if(estado.selecionado&&!estado.tracos.includes(estado.selecionado))estado.selecionado=null;
      caixaEdicao.hidden=!ativa;guiaEdicao.hidden=!ativa;excluir.disabled=!estado.selecionado;
      guiaEdicao.querySelectorAll(".caneta-edicao-alca,.contorno-selecao,.alca-caixa-traco").forEach(e=>e.remove());
      if(!ativa)return;
      const t=estado.selecionado, tipo=t?.tipo||"livre";
      const msg=t?`Traço ${tipo} selecionado · Arraste para mover` : "Toque em um traço para editar";
      statusEdicao.textContent=msg;barra.querySelector("[data-caneta-selecao]").textContent=t?`Traço ${tipo} selecionado. Arraste o traço para mover; use as alças para ${tipo==="livre"?"redimensionar":"ajustar a forma"}.` : "Toque em um traço para selecioná-lo.";
      if(!t)return;
      const area = tela.getBoundingClientRect();
      if (!area.width || !area.height) return;
      const {centro,w,h,angulo,alcas:alcasDaCaixa} = caixaDoTraco(t,area);
      const contorno = document.createElement('span');
      contorno.className = 'contorno-selecao';
      contorno.style.cssText = `left:${centro[0]}px;top:${centro[1]}px;width:${w}px;height:${h}px;transform:translate(-50%,-50%) rotate(${angulo}rad)`;
      guiaEdicao.append(contorno);
      for (const {ind,p} of alcasDaCaixa) {
        const n = document.createElement('span');
        n.className = 'alca-caixa-traco';
        n.dataset.caixaTraco = ind;
        n.style.left = `${p[0]*100}%`; n.style.top = `${p[1]*100}%`;
        if (ind === 'giro') n.textContent = '↻';
        guiaEdicao.append(n);
      }
      alcas(t).forEach((h,i)=>{const n=document.createElement("span");n.className="caneta-edicao-alca";n.dataset.canetaAlca=String(h.ind);n.textContent=String(i+1);n.style.left=`${h.p[0]*100}%`;n.style.top=`${h.p[1]*100}%`;guiaEdicao.append(n)});
    };
    const selecionar=t=>{
      estado.selecionado=t;
      if(t){barra.querySelector("[data-caneta-transparencia]").value=String(Math.round(100*(1-(t.opacidade??1))));barra.querySelector("[data-caneta-preencher]").checked=Boolean(t.preenchido);corAtual.value=t.cor;espessuraAtual.value=String(t.largura);estilo=t.estilo||"continuo";barra.querySelectorAll("[data-caneta-estilo]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.canetaEstilo===estilo)));atualizarPrevia();}
      estado.atualizarEdicao();
    };
    const aplicarEstiloSelecionado=()=>{
      const t=estado.selecionado;if(!t)return;
      t.opacidade=1-Number(barra.querySelector("[data-caneta-transparencia]").value)/100;t.preenchido=["elipse","circulo","retangulo","triangulo"].includes(t.tipo)&&barra.querySelector("[data-caneta-preencher]").checked;t.cor=corAtual.value;t.largura=Number(espessuraAtual.value);if(estilo==="pontilhado")t.estilo=estilo;else delete t.estilo;
      redesenharCaneta(estado);estado.atualizarEdicao();
    };
    barra.querySelectorAll("[data-caneta-paleta]").forEach(c=>c.addEventListener("change",aplicarEstiloSelecionado));
    [corAtual,espessuraAtual,barra.querySelector("[data-caneta-transparencia]"),barra.querySelector("[data-caneta-preencher]")].forEach(c=>c.addEventListener("input",aplicarEstiloSelecionado));
    barra.querySelectorAll("[data-caneta-estilo]").forEach(c=>c.addEventListener("click",aplicarEstiloSelecionado));
    estado.excluirSelecionado = () => {
      if (!estado.selecionado) return false;
      registrarPasso();
      estado.tracos = estado.tracos.filter(t => t !== estado.selecionado);
      selecionar(null); redesenharCaneta(estado); estado.atualizar();
      return true;
    };
    excluir.addEventListener('click',estado.excluirSelecionado);
    estado.inserirTraco = traco => {
      estado.tracos.push(traco); selecionar(traco); redesenharCaneta(estado); estado.atualizar();
    };
    estado.encerrarEdicao=()=>{
      const g=estado.edicaoGesto;estado.edicaoGesto=null;if(g&&tela.hasPointerCapture(g.id))tela.releasePointerCapture(g.id);selecionar(null);
    };
    const distanciaPonto = (a,b,area)=>Math.hypot((a[0]-b[0])*area.width,(a[1]-b[1])*area.height);
    const distanciaTraco=(p,t,area)=>{
      let d=distanciaPonto(p,t.pontos[0],area);for(let i=1;i<t.pontos.length;i++){
        const a=t.pontos[i-1],b=t.pontos[i],dx=(b[0]-a[0])*area.width,dy=(b[1]-a[1])*area.height,px=(p[0]-a[0])*area.width,py=(p[1]-a[1])*area.height;
        const u=dx||dy?limitar((px*dx+py*dy)/(dx*dx+dy*dy),0,1):0;d=Math.min(d,Math.hypot(px-u*dx,py-u*dy));
      }return d;
    };
    function tracoNoPonto(p, area) {
      let melhor = Infinity, escolhido = null;
      for (let i = estado.tracos.length - 1; i >= 0; i--) {
        const candidato = estado.tracos[i];
        const d = distanciaTraco(p, candidato, area);
        if (d <= Math.max(16, candidato.largura*area.width/tela.width/2+8) && d < melhor) {
          melhor = d; escolhido = candidato;
        }
        if (melhor === Infinity && ['elipse','circulo','retangulo','triangulo'].includes(candidato.tipo)) {
          const contorno = new Path2D();
          candidato.pontos.forEach(([x,y], indice) => indice ? contorno.lineTo(x,y) : contorno.moveTo(x,y));
          contorno.closePath();
          if (tela.getContext('2d').isPointInPath(contorno, ...p)) { escolhido = candidato; melhor = 16; }
        }
      }
      return escolhido;
    }
    const iniciarEdicao=(evento,p)=>{
      if (estado.edicaoGesto) return;
      const area = tela.getBoundingClientRect();
      let t = estado.selecionado, alca = null, menor = 20;
      const caixa = t && caixaDoTraco(t,area);
      if (t) for (const candidata of [...alcas(t),...caixa.alcas]) {
        const distancia = distanciaPonto(p, candidata.p, area);
        if (distancia < menor) { alca = candidata; menor = distancia; }
      }
      if (!alca) {
        t = tracoNoPonto(p, area);
        selecionar(t);
      }
      if(!t)return false;
      if (estado.pontosCurva.length) {
        estado.pontosCurva = [];
        estado.atualizarCurva();
      }
      registrarPasso();
      estado.edicaoGesto={id:evento.pointerId,t,alca:alca?.ind??null,caixa,sx:alca?.sx,sy:alca?.sy,inicio:p,original:t.pontos.map(q=>[...q]),controles:t.controles?.map(q=>[...q])};tela.setPointerCapture(evento.pointerId);
      return true;
    };
    function ajustarCaixaDoTraco(g,p,evento) {
      const area = tela.getBoundingClientRect();
      const {centro:[cx,cy],w,h,angulo} = g.caixa;
      const [x,y] = [p[0]*area.width,p[1]*area.height];
      const [ix,iy] = [g.inicio[0]*area.width,g.inicio[1]*area.height];
      const rotacao = g.alca === 'giro';
      const delta = rotacao ? Math.atan2(y-cy,x-cx)-Math.atan2(iy-cy,ix-cx) : 0;
      const [dx,dy] = girarVetor(x-ix,y-iy,-angulo);
      const [fx,fy] = rotacao ? [1,1] : fatoresDaCaixa(dx,dy,g.sx,g.sy,w,h,evento.shiftKey);
      const deslocar = ([px,py]) => {
        if (rotacao) return girarVetor(px*area.width-cx,py*area.height-cy,delta);
        const [lx,ly] = girarVetor(px*area.width-cx,py*area.height-cy,-angulo);
        return girarVetor(lx*Math.max(.08,fx),ly*Math.max(.08,fy),angulo);
      };
      let ajuste = 1;
      for (const ponto of [...g.original,...(g.controles || [])]) {
        const [lx,ly] = deslocar(ponto);
        if (lx) ajuste = Math.min(ajuste,(lx<0 ? cx : area.width-cx)/Math.abs(lx));
        if (ly) ajuste = Math.min(ajuste,(ly<0 ? cy : area.height-cy)/Math.abs(ly));
      }
      const aplicar = ponto => {
        const [lx,ly] = deslocar(ponto);
        return [limitar((cx+lx*ajuste)/area.width,0,1),limitar((cy+ly*ajuste)/area.height,0,1)];
      };
      g.t.pontos = g.original.map(aplicar);
      if (g.controles) g.t.controles = g.controles.map(aplicar);
      if (rotacao) g.t.giroCaixa = (angulo+delta) % (2*Math.PI);
    }
    const moverEdicao=(evento,p)=>{
      const g=estado.edicaoGesto;if(g?.id!==evento.pointerId)return;const {t,original,inicio,alca}=g,b=limites(g.controles ? original.concat(g.controles) : original);
      if(alca===null){const dx=limitar(p[0]-inicio[0],-b.x0,1-b.x1),dy=limitar(p[1]-inicio[1],-b.y0,1-b.y1);const mover = q => [limitar(q[0]+dx,0,1),limitar(q[1]+dy,0,1)]; t.pontos=original.map(mover); if(g.controles)t.controles=g.controles.map(mover);}
      else if(typeof alca === 'string') ajustarCaixaDoTraco(g,p,evento);
      else if(g.controles){
        const a = g.controles[alca];
        t.controles = g.controles.map((q,i) => i === alca ? [limitar(a[0]+p[0]-inicio[0],0,1),limitar(a[1]+p[1]-inicio[1],0,1)] : q);
        t.pontos = gerarCurva(t.controles);
      }else if(t.tipo==="curvo"){
        const pontos=[original[0],original[64],original[128]].map(q=>[...q]);const a=original[alca];pontos[alca/64]=[limitar(a[0]+p[0]-inicio[0],0,1),limitar(a[1]+p[1]-inicio[1],0,1)];t.pontos=curvaTresPontos(...pontos);
      }else{const a=original[alca];t.pontos=original.map(q=>[...q]);t.pontos[alca]=[limitar(a[0]+p[0]-inicio[0],0,1),limitar(a[1]+p[1]-inicio[1],0,1)];}
      redesenharCaneta(estado);estado.atualizarEdicao();
    };
    const concluirEdicao=evento=>{const g=estado.edicaoGesto;if(g?.id!==evento.pointerId)return;estado.edicaoGesto=null;if(tela.hasPointerCapture(g.id))tela.releasePointerCapture(g.id);};
    const dicas = {livre: "Desenhe livremente no mapa.", curvo: "Toque no início, no ponto da curva e no fim.", reto: "Arraste do início ao fim para desenhar uma linha reta."};
    function mudarModo(modo) {
      finalizarTraco(estado); estado.encerrarEdicao();
      estado.modo = modo;
      ultimaFerramentaDeDesenho = modo;
      barra.querySelectorAll("[data-caneta-modo]").forEach(botao => botao.setAttribute("aria-pressed", String(botao.dataset.canetaModo === modo)));
      if (modo === 'curvo') {
        estilo = 'continuo';
        barra.querySelectorAll('[data-caneta-estilo]').forEach(botao => botao.setAttribute('aria-pressed', String(botao.dataset.canetaEstilo === estilo)));
        atualizarPrevia();
      }
      barra.querySelector("[data-caneta-aviso]").textContent = dicas[modo] || "Arraste para desenhar a forma.";
      estado.atualizarCurva(); estado.atualizarEdicao(); estado.atualizar();
    }
    estado.mudarModo = mudarModo;
    barra.querySelectorAll("[data-caneta-modo]").forEach(botao => botao.addEventListener("click", () => mudarModo(botao.dataset.canetaModo)));
    canetas.set(mapa.dataset.mapaEditor, estado);
    const atualizar = () => {
      barra.querySelector("[data-caneta-desfazer]").disabled = !estado.tracos.length && !estado.pontosCurva.length;
      barra.querySelector("[data-caneta-limpar]").disabled = !estado.tracos.length && !estado.pontosCurva.length;
      estado.atualizarEdicao();
    };
    estado.atualizar = atualizar;
    prepararBorracha(estado, mapa);
    barra.querySelector("[data-caneta-desfazer]").addEventListener("click", () => {
      if (estado.pontosCurva.length) { estado.pontosCurva.pop(); estado.atualizarCurva(); atualizar(); return; }
      finalizarTraco(estado);
      estado.tracos.pop(); redesenharCaneta(estado); atualizar();
    });
    barra.querySelector("[data-caneta-limpar]").addEventListener("click", () => {
      finalizarTraco(estado);
      estado.tracos.length = 0; redesenharCaneta(estado); atualizar();
    });
    const ponto = evento => {
      const area = tela.getBoundingClientRect();
      return [limitar((evento.clientX - area.left) / area.width, 0, 1), limitar((evento.clientY - area.top) / area.height, 0, 1)];
    };
    const acrescentarPonto = evento => {
      const p = ponto(evento), t = estado.corrente;
      if (["elipse","circulo","retangulo","triangulo"].includes(estado.modoGesto)) {
        const a=estado.inicioForma, dx=p[0]-a[0],dy=p[1]-a[1];
        if(estado.modoGesto==="retangulo")t.pontos=[a,[p[0],a[1]],p,[a[0],p[1]],a];
        else if(estado.modoGesto==="triangulo")t.pontos=[a,[a[0]+dx,p[1]],[limitar(a[0]-dx,0,1),p[1]],a];
        else {const ry=estado.modoGesto==="circulo"?Math.abs(dx)*1086/1448:Math.abs(dy);const cx=a[0]+dx/2,cy=a[1]+(dy<0?-ry:ry)/2;t.pontos=Array.from({length:129},(_,i)=>{const ang=i/128*Math.PI*2;return [limitar(cx-Math.abs(dx)/2*Math.cos(ang),0,1),limitar(cy-ry/2*Math.sin(ang),0,1)]});}
      } else if (estado.modoGesto === "reto") {
        t.pontos = [t.pontos[0], p];
      } else {
        t.pontos.push(p);
      }
    };
    estado.estiloRascunho = () => ({ cor: corAtual.value, largura: Number(espessuraAtual.value) });
    const desenho = tela.parentElement;
    let pressionado = null;
    desenho.addEventListener('pointerdown', evento => {
      pressionado = null;
      if (evento.button !== 0 || evento.isPrimary === false || borrachaAtiva || canetaAtiva === estado
        || evento.target.closest('button, input, select, [contenteditable]')) return;
      const area = tela.getBoundingClientRect();
      const posicao = ponto(evento);
      if (zonasDeIdentificacao(mapa, tela).some(z =>
        posicao[0] >= z.x && posicao[0] <= z.x + z.w &&
        posicao[1] >= z.y && posicao[1] <= z.y + z.h)) return;
      const alvo = tracoNoPonto(posicao, area);
      if (alvo) pressionado = { id: evento.pointerId, alvo, posicao };
    }, true);
    desenho.addEventListener('pointerup', evento => {
      const gesto = pressionado;
      pressionado = null;
      if (gesto?.id !== evento.pointerId || distanciaPonto(gesto.posicao, ponto(evento), tela.getBoundingClientRect()) > 10) return;
      ativarVista(mapa.dataset.mapaEditor);
      definirCaneta(estado);
      mudarModo(ultimaFerramentaDeDesenho);
      selecionar(gesto.alvo);
      tela.focus({preventScroll:true});
    });
    desenho.addEventListener('pointercancel', () => { pressionado = null; });
    const criarTraco = pontos => ({opacidade:1-Number(barra.querySelector("[data-caneta-transparencia]").value)/100, preenchido: ["elipse","circulo","retangulo","triangulo"].includes(estado.modo)&&barra.querySelector("[data-caneta-preencher]").checked, cor: corAtual.value, largura: Number(espessuraAtual.value), tipo: estado.modo, ...(estilo === "pontilhado" ? {estilo} : {}), pontos});
    tela.addEventListener("pointerdown", evento => {
      if (canetaAtiva !== estado || estado.corrente || evento.button !== 0 || evento.isPrimary === false) return;
      evento.preventDefault();
      tela.focus({preventScroll:true});
      const posicao = ponto(evento);
      if (estado.modo === 'curvo' && estado.pontosCurva.length >= 2) {
        const rascunho = { pontos: gerarCurva(estado.pontosCurva) };
        const tolerancia = evento.pointerType === 'touch' ? 12 : 8;
        if (distanciaTraco(posicao,rascunho,tela.getBoundingClientRect()) <= tolerancia) {
          finalizarCurva();
          return;
        }
      }
      if (iniciarEdicao(evento,posicao)) return;
      if (estado.modo === "curvo") {
        if (estado.pontosCurva.length < 60) estado.pontosCurva.push(posicao);
        estado.atualizarCurva(); atualizar(); return;
      }
      estado.ponteiro = evento.pointerId;
      estado.inicioForma=ponto(evento); estado.corrente = criarTraco([estado.inicioForma]);
      estado.modoGesto = estado.modo;
      estado.tracos.push(estado.corrente);
      tela.setPointerCapture(evento.pointerId);
      redesenharCaneta(estado); atualizar();
    });
    tela.addEventListener("pointermove", evento => {
      if(estado.edicaoGesto?.id===evento.pointerId){evento.preventDefault();moverEdicao(evento,ponto(evento));return;}
      if (!estado.corrente || estado.ponteiro !== evento.pointerId) return;
      evento.preventDefault();
      acrescentarPonto(evento);
      redesenharCaneta(estado);
    });
    tela.addEventListener("pointerup", evento => {
      if(estado.edicaoGesto?.id===evento.pointerId){moverEdicao(evento,ponto(evento));concluirEdicao(evento);return;}
      if (estado.ponteiro !== evento.pointerId) return;
      acrescentarPonto(evento);
      const terminado = estado.corrente;
      redesenharCaneta(estado); finalizarTraco(estado);
      selecionar(terminado);
    });
    ["pointercancel", "lostpointercapture"].forEach(tipo => tela.addEventListener(tipo, evento => {
      if(estado.edicaoGesto?.id===evento.pointerId)concluirEdicao(evento);
      if (estado.ponteiro === evento.pointerId) finalizarTraco(estado);
    }));
  }

  // Curva quadrática determinada por três pontos: passa exatamente pelo segundo
  // ponto no meio do percurso. Amostragem preserva o formato antigo das montagens.
  function gerarCurva(pontos) {
    const amostras = [pontos[0]];
    for (let i = 0; i < pontos.length - 1; i++) {
      const a = pontos[Math.max(0,i-1)], b = pontos[i], c = pontos[i+1], d = pontos[Math.min(i+2,pontos.length-1)];
      for (let passo = 1; passo <= 16; passo++) {
        const t = passo / 16, t2 = t*t, t3 = t2*t;
        amostras.push(b.map((valor,eixo) => limitar(0.5 * (2*valor + (c[eixo]-a[eixo])*t
          + (2*a[eixo]-5*valor+4*c[eixo]-d[eixo])*t2 + (-a[eixo]+3*valor-3*c[eixo]+d[eixo])*t3), 0, 1)));
      }
    }
    return amostras;
  }

  function curvaTresPontos(a,b,c) {
    const controle = [2*b[0]-(a[0]+c[0])/2,2*b[1]-(a[1]+c[1])/2];
    const pontos=[];
    for(let i=0;i<=128;i++) {
      const t=i/128,u=1-t;
      pontos.push([limitar(u*u*a[0]+2*u*t*controle[0]+t*t*c[0],0,1),limitar(u*u*a[1]+2*u*t*controle[1]+t*t*c[1],0,1)]);
    }
    return pontos;
  }

  function finalizarTraco(estado) {
    const ponteiro = estado.ponteiro;
    estado.corrente = null; estado.ponteiro = null; estado.modoGesto = null;
    estado.pontosCurva = []; estado.atualizarCurva?.(); estado.atualizar?.();
    if (ponteiro !== null && estado.tela.hasPointerCapture(ponteiro)) estado.tela.releasePointerCapture(ponteiro);
  }

  function definirCaneta(estado) {
    definirBorracha(null);
    if (estado) window.endomapaTubas?.desativar();
    if (estado) orgaosDaVista(vistaAtiva)?.desativar();
    if (estado) { window.endomapaUtero?.desativar(); window.endocartaFalhaPeritoneal?.utero?.desativar(); }
    if (estado) window.endomapaUteroCoronal?.desativar();
    if (canetaAtiva) {finalizarTraco(canetaAtiva);canetaAtiva.encerrarEdicao?.();}
    canetaAtiva = estado;
    window.endocartaIdentidade?.bloquear(Boolean(borrachaAtiva||canetaAtiva));
    atualizarAlcasDiretas();
    if (estado) controles.hidden = true;
    canetas.forEach(item => {
      const ativa = item === estado;
      item.tela.classList.toggle("mapa-editor__caneta--ativa", ativa);
      item.barra.querySelector("[data-caneta-opcoes]").hidden = !ativa;
      item.atualizarCurva?.();item.atualizarEdicao?.();
    });
    atualizarPainelDesenho();
  }

  function redesenharCaneta(estado, tela = estado.tela) {
    const ctx = tela.getContext("2d", { willReadFrequently: true });
    const { width: w, height: h } = tela;
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const rascunho = tela === estado.tela && estado.pontosCurva.length > 1
      ? [{ ...estado.estiloRascunho(), pontos: gerarCurva(estado.pontosCurva) }] : [];
    estado.tracos.concat(rascunho).forEach(traco => {
      ctx.globalAlpha=traco.opacidade??1;
      ctx.strokeStyle = traco.cor; ctx.fillStyle = traco.cor; ctx.lineWidth = traco.largura;
      const primeiro = traco.pontos[0];
      if(traco.preenchido){ctx.beginPath();ctx.moveTo(primeiro[0]*w,primeiro[1]*h);traco.pontos.slice(1).forEach(p=>ctx.lineTo(p[0]*w,p[1]*h));ctx.closePath();ctx.fill();}
      if (traco.estilo === "pontilhado") {
        const raio=traco.largura/2, intervalo=traco.largura*2.35;
        const ponto=(x,y)=>{ctx.beginPath();ctx.arc(x,y,raio,0,Math.PI*2);ctx.fill();};
        let x=primeiro[0]*w,y=primeiro[1]*h,resta=intervalo;
        ponto(x,y);
        for(const p of traco.pontos.slice(1)){
          const nx=p[0]*w,ny=p[1]*h,dx=nx-x,dy=ny-y,d=Math.hypot(dx,dy);
          if(d>0){while(resta<=d){ponto(x+dx*resta/d,y+dy*resta/d);resta+=intervalo;}resta-=d;}
          x=nx;y=ny;
        }
        return;
      }
      if (traco.pontos.every(([x,y]) => x === primeiro[0] && y === primeiro[1])) {
        ctx.beginPath(); ctx.arc(primeiro[0] * w, primeiro[1] * h, traco.largura / 2, 0, Math.PI * 2); ctx.fill();
        return;
      }
      ctx.beginPath(); ctx.moveTo(primeiro[0] * w, primeiro[1] * h);
      traco.pontos.slice(1).forEach(p => ctx.lineTo(p[0] * w, p[1] * h)); ctx.stroke();
    });
    ctx.globalAlpha=1;
    const mapa = estado.tela.closest('[data-mapa-editor]');
    for (const z of zonasDeIdentificacao(mapa, estado.tela)) {
      ctx.clearRect(Math.floor(z.x * w), Math.floor(z.y * h),
        Math.ceil(z.w * w) + 1, Math.ceil(z.h * h) + 1);
    }
  }

  function fotografarCaneta(camadaDaCaptura = camada) {
    const estado = canetas.get(camadaDaCaptura.dataset.camadaEditor);
    if (!estado?.tracos.length) return null;
    const copia = document.createElement("canvas");
    copia.width = estado.tela.width; copia.height = estado.tela.height;
    redesenharCaneta(estado, copia);
    return copia;
  }

  alternarControles?.addEventListener("click", function () {
    definirControlesRecolhidos(!controles.classList.contains("controles-lesao--recolhido"));
  });

  function definirControlesRecolhidos(recolhido) {
    if (!alternarControles) return;
    controles.classList.toggle("controles-lesao--recolhido", recolhido);
    alternarControles.setAttribute("aria-expanded", String(!recolhido));
    alternarControles.textContent = recolhido ? "Mostrar ajustes" : "Recolher";
  }

  const sompEsquerdo = document.querySelector('[data-modelo][data-nome="SOMP esquerdo"]');
  const sompDireito = document.querySelector('[data-modelo][data-nome="SOMP direito"]');
  if (sompEsquerdo && sompDireito) {
    const parSomp = document.createElement('div');
    parSomp.className = 'modelos-somp';
    parSomp.setAttribute('role', 'group');
    parSomp.setAttribute('aria-label', 'SOMP: lados correspondentes ao mapa');
    sompDireito.before(parSomp);
    parSomp.append(sompEsquerdo, sompDireito);
  }

  const nomeSuperficial = 'Endometriose superficial';
  const focosSuperficiais = {
    anterior: [[65.56, 38.25, 8], [66.72, 39.94, 6], [69.03, 42.83, 10], [70.70, 46.14, 5], [71.13, 47.29, 7]],
    posterior: [[73.74, 37.28, 8], [74.71, 39.42, 6], [75.06, 42.04, 10], [75.27, 43.19, 5], [75.41, 46.60, 7]],
  };
  // Centros da linha branca, medidos na base sagital de 1087 × 1447.
  // Cada valor corresponde a uma linha da imagem, de y=520 a y=690, a cada 10 px.
  const contornoPeritoneo = {
    anterior: [692, 698, 705, 712, 718, 725, 731, 737, 744, 748, 753, 757, 760, 764, 766, 770, 774, 781],
    posterior: [798, 801, 804, 809, 812, 813, 816, 819, 819, 821, 822, 823, 824, 824, 824, 823, 820, 812],
  };
  const contornoPeritoneoCoronal = {
    anterior: [
      [[492, 741], [474, 753], [457, 767], [440, 787], [428, 809], [411, 841]],
      [[603, 730], [618, 749], [638, 763], [659, 784], [678, 812], [693, 848]],
    ],
    posterior: [
      [[476, 800], [469, 813], [461, 836], [450, 858], [437, 872], [426, 883]],
      [[648, 808], [652, 829], [663, 847], [674, 867], [678, 886], [684, 900]],
    ],
  };

  function encostarFoco(lesao, vista, alvo) {
    const dados = lesao.dataset;
    const coronal = vista === 'coronal';
    const largura = coronal ? 1086 : 1087, altura = coronal ? 1448 : 1447;
    const lado = dados.peritonio || (Number(dados.x) < 72.5 ? 'anterior' : 'posterior');
    dados.peritonio = lado;
    const curvas = coronal ? contornoPeritoneoCoronal[lado].map(curva => curva.map(([x, y]) => {
      return lado === 'anterior' ? uteroDaVista(vista)?.posicao(x, y) || { x, y } : { x, y };
    })) : [contornoPeritoneo[lado].map((x, i) => {
      const y = 520 + i * 10;
      return lado === 'anterior' ? window.endomapaUtero?.posicao(x, y) || { x, y } : { x, y };
    })];
    let faixa = coronal ? Number(dados.peritonioFaixa) || 0 : 0;
    let trecho = limitar(Number(dados.peritonioTrecho) || 0, 0, curvas[faixa].length - 1);
    if (alvo) {
      let distancia = Infinity;
      curvas.forEach((pontos, indice) => {
        for (let i = 0; i < pontos.length - 1; i++) {
          const a = pontos[i], b = pontos[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y;
          const fracao = limitar(((alvo.x - a.x) * dx + (alvo.y - a.y) * dy) / (dx ** 2 + dy ** 2), 0, 1);
          const d = Math.hypot(alvo.x - a.x - fracao * dx, alvo.y - a.y - fracao * dy);
          if (d < distancia) {
            distancia = d;
            faixa = indice;
            trecho = i + fracao;
          }
        }
      });
    }
    if (coronal) dados.peritonioFaixa = String(faixa);
    const pontos = curvas[faixa];
    dados.peritonioTrecho = String(trecho);
    const i = Math.min(Math.floor(trecho), pontos.length - 2);
    const a = pontos[i], b = pontos[i + 1];
    const x = a.x + (b.x - a.x) * (trecho - i);
    const y = a.y + (b.y - a.y) * (trecho - i);
    const antes = pontos[Math.max(0, i - 1)], depois = pontos[Math.min(pontos.length - 1, i + 2)];
    const dx = depois.x - antes.x, dy = depois.y - antes.y;
    const sinal = (lado === 'anterior' ? 1 : -1) * (faixa === 0 ? 1 : -1);
    const distancia = Math.hypot(dx, dy);
    const nx = sinal * dy / distancia, ny = -sinal * dx / distancia;
    // A borda visível da base do PNG fica a 44,4% da altura a partir do centro.
    const alturaFoco = largura * 0.13 * Number(dados.tamanho) / 100 / Number(dados.proporcao);
    const base = alturaFoco * 0.444 + 0.8;
    dados.x = String((x + nx * base) * 100 / largura);
    dados.y = String((y + ny * base) * 100 / altura);
    dados.giro = String((Math.atan2(ny, nx) * 180 / Math.PI + 270) % 360 - 180);
  }

  function ehLesaoOvariana(nome) { return /^(Folículo|Cisto|Endometrioma|Corpo Lúteo|Cisto hemorrágico|Teratoma)$/.test(nome); }

  function ovarioFoiRetirado(vista,lado) {
    return window.endocartaHisterectomias.semOvario(vista,lado) ||
      vista === 'ooforectomia-bilateral' || vista === `ooforectomia-${lado === 'direito' ? 'direita' : 'esquerda'}`;
  }

  function transparenciaDaLesao(dados) {
    return dados.transparencia === undefined ? (ehLesaoOvariana(dados.nome) ? 35 : 0) : Number(dados.transparencia);
  }

  function opacidadeLesao(dados) { return (100 - transparenciaDaLesao(dados)) / 100; }

  document.querySelectorAll("[data-modelo]").forEach(function (botao) {
    const ovariano = ehLesaoOvariana(botao.dataset.nome);
    const bilateral = ovariano || ['Ligamento uterossacro','Ligamento redondo'].includes(botao.dataset.nome);
    const superficial = botao.dataset.nome === nomeSuperficial;
    let lado, quantidade;
    if (bilateral || superficial) {
      const grupo = document.createElement('div');
      grupo.className = 'modelo-insercao';
      grupo.setAttribute('role', 'group');
      grupo.setAttribute('aria-label', `Inserir ${botao.dataset.nome}`);
      botao.before(grupo);
      grupo.append(botao);
      const opcoes = document.createElement('div');
      opcoes.className = 'modelo-insercao__opcoes';
      opcoes.innerHTML = superficial
        ? '<label>Peritônio <select data-peritonio><option value="anterior">Anterior</option><option value="posterior">Posterior</option></select></label><label>Quantidade <select data-quantidade-superficial><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></label>'
        : '<label>Lado <select data-lado-insercao><option value="direito">Direito</option><option value="esquerdo">Esquerdo</option></select></label>';
      if (botao.dataset.nome === 'Folículo') opcoes.innerHTML += `<label>Quantidade <select data-quantidade-foliculos>${Array.from({length:19}, (_,i)=>`<option value="${i+1}">${i+1}</option>`).join('')}</select></label>`;
      grupo.append(opcoes);
      lado = opcoes.querySelector('select');
      if (bilateral) lado.setAttribute('aria-label', `Lado: ${botao.dataset.nome}`);
      quantidade = opcoes.querySelector('[data-quantidade-foliculos], [data-quantidade-superficial]');
      const inserir = document.createElement('button');
      inserir.type = 'button';
      inserir.className = 'modelo-insercao__inserir';
      inserir.textContent = 'Inserir';
      inserir.setAttribute('aria-label', `Inserir ${botao.dataset.nome} com as opções escolhidas`);
      inserir.addEventListener('click', () => botao.click());
      grupo.append(inserir);
    }
    botao.addEventListener("click", function () {
      if (superficial) {
        if (!['coronal', 'sagital'].includes(vistaAtiva)) {
          mostrar('Escolha a vista coronal ou sagital para inserir endometriose superficial.');
          return;
        }
        const pontos = focosSuperficiais[lado.value];
        const total = Number(quantidade.value);
        for (let indice = 0; indice < total; indice++) {
          const [x, y, tamanho] = pontos[Math.round(indice * 4 / Math.max(1, total - 1))];
          const coronal = vistaAtiva === 'coronal';
          const faixa = indice % 2;
          const focosNaFaixa = Math.ceil((total - faixa) / 2);
          const trecho = focosNaFaixa === 1 ? 2.5 : 0.7 + 3.6 * Math.floor(indice / 2) / (focosNaFaixa - 1);
          adicionarLesao(botao.dataset.modelo, nomeSuperficial, botao.dataset.proporcao, 'true', String(tamanho), '0', '5', {
            x, y, peritonio: lado.value,
            ...(coronal ? { peritonioFaixa: faixa, peritonioTrecho: trecho } : {}),
            medidaX: 80, medidaY: coronal ? 61 : 28,
          });
        }
        mostrar(total === 1 ? 'Foco inserido. Toque e arraste para mover.' : `${total} focos inseridos. Toque em um foco para mover ou excluir.`);
        return;
      }
      if (botao.hasAttribute('data-aderencia-vesicouterina')) {
        const vistaSagital = document.querySelector('[data-vista-manual="sagital"]');
        if (vistaSagital.hidden) {
          const escolha = document.querySelector('input[name="vistas-editor"][value="sagital"]');
          escolha.checked = true;
          escolha.dispatchEvent(new Event('change', { bubbles: true }));
        }
        ativarVista('sagital');
      }
      if(botao.dataset.nome==='Istmocele' && !ehVistaSagital(vistaAtiva)){
        const escolha=document.querySelector('input[name="vistas-editor"][value="sagital"]');escolha.checked=true;escolha.dispatchEvent(new Event('change',{bubbles:true}));ativarVista('sagital');
      }
      if (botao.dataset.corteAdenomiose && botao.dataset.corteAdenomiose !== (ehVistaSagital(vistaAtiva)?"sagital":vistaAtiva)) {
        mostrar(`Escolha a vista ${botao.dataset.corteAdenomiose} para inserir esta lesão.`);
        return;
      }
      if (botao.hasAttribute('data-inserir-ceco')) {
        ativarVista('coronal');
        const existente = camada.querySelector('[data-nome="Ceco, apêndice e íleo terminal"]');
        if (existente) { selecionar(existente); return; }
      }
      const ladoAtual = lado?.value;
      if (ovariano && ovarioFoiRetirado(vistaAtiva,ladoAtual)) {
        mostrar('Este ovário foi retirado no mapa escolhido. Escolha o outro lado ou outro mapa.');
        return;
      }
      const total = quantidade ? limitar(Number(quantidade.value) || 1, 1, 19) : 1;
      for (let indice = 0; indice < total; indice++) {
      const posicaoInicial = posicaoDeInsercao(botao.dataset.nome, ladoAtual, indice, total) || ((botao.dataset.vistaInicial === vistaAtiva || /^(ACUM|Varizes pélvicas (esquerda|direita))$/.test(botao.dataset.nome))
        ? { x: botao.dataset.xInicial, y: botao.dataset.yInicial }
        : null);
      adicionarLesao(ehVistaSagital(vistaAtiva) && botao.dataset.modeloSagital || botao.dataset.modelo, botao.dataset.nome, ehVistaSagital(vistaAtiva) && botao.dataset.proporcaoSagital || botao.dataset.proporcao, botao.dataset.semRecorte, botao.dataset.tamanhoInicial, botao.dataset.giroInicial, ehVistaSagital(vistaAtiva) && botao.dataset.modeloSagital ? '5' : botao.dataset.tamanhoMinimo, posicaoInicial);
      }
      if (total > 1) mostrar(`${total} folículos inseridos no ovário ${ladoAtual}. Você pode ajustar cada um separadamente.`);
    });
  });

  function posicaoDeInsercao(nome, lado, indice, total) {
    if (/^Mioma submucoso [123]$/.test(nome)) {
      const ponto=window.endocartaMiomaSubmucoso.geometriaInicial(vistaAtiva);
      if(!ponto)return posicaoDeInsercao(nome.replace("Mioma submucoso", "Leiomioma"), lado, indice, total);
      const p=uteroDaVista(vistaAtiva)?.posicao(...ponto)||{x:ponto[0],y:ponto[1]};
      return {x:p.x*100/(vistaAtiva==='sagital'?1087:1086),y:p.y*100/(vistaAtiva==='sagital'?1447:1448),nomeNoMapa:'Leiomioma'};
    }
    if (nome === 'Ceco, apêndice e íleo terminal') return { x:78.7, y:25, tamanho:195, nomeNoMapa:'', orgao:'', eixoX:100, eixoY:100 };

    if(nome==='Istmocele')return {x:'56.93',y:'39.53',tamanho:'100',giro:'-49',eixoX:'84',eixoY:'154',medidaX:'50',medidaY:'5',medida4:'',medida5:''};
    if (nome === 'Retrocervical' && vistaAtiva === 'coronal') return {"x":"50.8","y":"52.1","giro":"31","tamanho":"30","medidaX":"62","medidaY":"58.5","nomeNoMapa":"Retrocervical"};
    if (nome === 'Ligamento redondo') {
      // Segue os lados indicados no mapa, como ovários e ligamentos uterossacros.
      const posicoes={"direito":{"x":68.9,"y":30.6,"giro":-140,"tamanho":65,"medidaX":72,"medidaY":23.2},"esquerdo":{"x":34,"y":30.6,"giro":-136,"tamanho":65,"medidaX":31.8,"medidaY":22.4}};
      return { ...(vistaAtiva === 'coronal' ? posicoes[lado] : {}), nomeNoMapa: 'Ligamento redondo ' + lado };
    }
    if (nome === 'Intestinal coronal' && vistaAtiva === 'coronal') return {"nome":"Intestinal coronal","nomeNoMapa":"Intestinal","proporcao":"1.6683831101956745","semRecorte":"true","x":"39.9","y":"63.0","giro":"0","tamanho":"160","tamanhoMinimo":"5","eixoX":"100","eixoY":"100","medida1":"","medida2":"","medida3":"","medidaX":"18","medidaY":"77"};
    if (nome === 'Intestinal sagital' && ehVistaSagital(vistaAtiva)) return {"nome":"Intestinal sagital","nomeNoMapa":"Intestinal","proporcao":"1.6683831101956745","semRecorte":"true","x":"73.3","y":"39.8","giro":"-75","tamanho":"130","tamanhoMinimo":"5","eixoX":"100","eixoY":"100","medida1":"","medida2":"","medida3":"","medidaX":"82","medidaY":"52"};

    if (vistaAtiva === 'parede-abdominal') return null;
    const sagital = ehVistaSagital(vistaAtiva);
    const ovariano = ehLesaoOvariana(nome);
    const cavidade = /^(Pólipo|DIU|Leiomioma 4\b|Leiomioma endocavitário)/.test(nome);
    let ponto;
    if (ovariano) {
      ponto = sagital ? [45, 26.5] : vistaAtiva === 'kissing-ovaries' ? [lado === 'direito' ? 57 : 44, 51] : [lado === 'direito' ? 70.5 : 30, lado === 'direito' ? 50 : 49];
      if (orgaosDaVista(vistaAtiva)) {
        const deslocamento = orgaosDaVista(vistaAtiva)?.estado()[lado];
        if (deslocamento) ponto = [ponto[0] + deslocamento.x * 100 / 1086, ponto[1] + deslocamento.y * 100 / 1448];
      }
    } else if (nome === 'Ligamento uterossacro') ponto = sagital ? [70, 47] : [lado === 'direito' ? 59 : 42.5, lado === 'direito' ? 52 : 51.5];
    else if (nome === 'Intestinal') ponto = sagital ? [81, 43] : [46, 68];
    else if (cavidade) ponto = sagital ? [54, 37] : [50.5, nome.startsWith('DIU') ? 39 : 36.5];
    else if (/^Adenomiose (difusa|discreta) (sagital|coronal)$/.test(nome)) ponto = sagital ? [52.7, 36.5] : [50.8, 37];
    else if (/^(Adenomiose|Leiomioma)/.test(nome)) ponto = sagital ? [51, 32] : [43.5, 36.5];
    if (!ponto) return null;
    const dados = { x: ponto[0], y: ponto[1], medidaX: ponto[0] < 50 ? 18 : 82, medidaY: ponto[1] + 9 };
    if (/^Adenomiose (difusa|discreta) (sagital|coronal)$/.test(nome)) {
      dados.nomeNoMapa = nome.replace(/ (sagital|coronal)$/, '');
      if (nome === 'Adenomiose difusa sagital') {
        dados.x = 52.1;
        dados.y = 36.6;
        dados.eixoX = 96;
        dados.eixoY = 100;
      }
      if (nome.includes('discreta')) {
        dados.x = sagital ? 52.2 : 51.56;
        dados.y = sagital ? 35.42 : 36.08;
        dados.tamanho = sagital ? 166.3 : 170;
        dados.eixoX = dados.eixoY = 100;
      }
      if (sagital) dados.giro = uteroDaVista(vistaAtiva)?.estado().angulo || 0;
    }
    if (nome === 'Ligamento uterossacro') {
      dados.nomeNoMapa = `Ligamento uterossacro ${lado}`;
      if (!sagital) {
        dados.giro = lado === 'direito' ? 90 : 0;
        dados.medidaX = lado === 'direito' ? 62.5 : 39.5;
        dados.medidaY = 63.5;
      }
    }
    if (ovariano && orgaosDaVista(vistaAtiva)) dados.orgao = lado;
    if (nome === 'Folículo' && total > 1) {
      // Distribuição determinística em uma elipse, com diâmetros variados.
      const raio = Math.sqrt((indice + 0.5) / total), angulo = indice * 2.399963229728653;
      dados.x += Math.cos(angulo) * raio * (sagital ? 2.2 : 3.8);
      dados.y += Math.sin(angulo) * raio * (sagital ? 1.5 : 4);
      dados.tamanho = (sagital ? 7 : 11) + (indice * 7 % 9);
    }
    if (sagital && (cavidade || /^(Adenomiose|Leiomioma)/.test(nome))) {
      if (nome.startsWith('DIU')) {
        dados.x = 53;
        dados.y = 36.5;
        const motor=uteroDaVista(vistaAtiva);
        dados.giro = motor?.orientar(dados.x*1087/100,dados.y*1447/100,-58,0,motor.estado().angulo) ?? -58;
        dados.tamanho = 65;
      }
      const p = uteroDaVista(vistaAtiva)?.posicao(dados.x * 1087 / 100, dados.y * 1447 / 100);
      if (p) { dados.x = p.x * 100 / 1087; dados.y = p.y * 100 / 1447; }
    }
    return dados;
  }
  giro.addEventListener("input", aplicarControles);
  tamanho.addEventListener("input", aplicarControles);
  transparenciaLesao?.addEventListener('input', () => {
    if (window.endomapaParede?.geometriaEmEdicao()) {
      window.endomapaParede.aplicarGeometria({transparencia:Number(transparenciaLesao.value)});
    } else {
      if (!selecionada) return;
      selecionada.dataset.transparencia = transparenciaLesao.value;
      atualizarVisual(selecionada);
    }
    valorTransparenciaLesao.textContent = transparenciaLesao.value + '%';
  });
  eixoX.addEventListener("input", aplicarControles);
  eixoY.addEventListener("input", aplicarControles);
  document.querySelector("[data-editar-legenda-completa]").addEventListener("click",()=>{if(selecionada)editarLegenda(selecionada)});
  nomeNoMapa.addEventListener("input", function () {
    if (!selecionada) return;
    const anterior = (selecionada.dataset.nomeNoMapa || '').trim().toLocaleLowerCase('pt-BR');
    const novoNome = normalizarNomeLesao(nomeNoMapa.value);
    if (ehFoliculo(selecionada) && anterior) {
      selecionada.closest('[data-camada-editor]').querySelectorAll('.lesao-editavel').forEach(item => {
        if (ehFoliculo(item) && (item.dataset.nomeNoMapa || '').trim().toLocaleLowerCase('pt-BR') === anterior) item.dataset.nomeNoMapa = novoNome;
      });
    }
    delete selecionada.dataset.textoPersonalizado;
    selecionada.dataset.nomeNoMapa = novoNome;
    atualizarTodasAsLinhas();
  });
  document.querySelectorAll("[data-medida]").forEach(function (campo) {
    campo.addEventListener("input", aplicarMedidas);
  });
  document.querySelectorAll("[data-girar]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      alterarGiro(Number(botao.dataset.girar));
    });
  });
  document.querySelectorAll("[data-redimensionar]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      alterarTamanho(Number(botao.dataset.redimensionar));
    });
  });
  document.querySelector("[data-remover-lesao]").addEventListener("click", removerSelecionada);
  document.querySelector('[data-trazer-lesao-frente]')?.addEventListener('click', () => {
    if (!selecionada || exportacaoEmAndamento || window.endomapaHistoricoManual?.ocupado()) return;
    // A ordem dos elementos é também a ordem capturada, salva e exportada.
    const atras = selecionada.dataset.ordemCamada === 'frente';
    selecionada.dataset.ordemCamada = atras ? 'tras' : 'frente';
    if (atras) selecionada.parentElement.prepend(selecionada);
    else selecionada.parentElement.append(selecionada);
    atualizarBotaoOrdem();
  });
  document.querySelector("[data-limpar-mapa]").addEventListener("click", limparMapa);
  const botaoBaixar = document.querySelector("[data-baixar-mapa-manual]");
  const botaoCopiar = document.querySelector('[data-copiar-mapa-manual]');
  const botaoJpeg = document.querySelector('[data-baixar-jpeg-manual]');
  const botaoPdf = document.querySelector("[data-baixar-pdf-manual]");
  const exportarDivulgacao = document.querySelector("[data-exportar-divulgacao]");
  const estadoMapa = document.querySelector("[data-estado-mapa-manual]");
  let exportacaoEmAndamento = false;
  let podeExportarDivulgacao = false;
  const documento = window.endomapaCriarDocumento?.(mapasManuais, vista => { ativarVista(vista); definirCaneta(null); },
    { direcoesDaCaixa, girarVetor, fatoresDaCaixa });
  controles.before(painelDesenho);
  function atualizarPermissaoDivulgacao(perfil) {
    podeExportarDivulgacao = perfil?.pode_exportar_divulgacao === true;
    document.querySelectorAll('[data-opcao-divulgacao]').forEach(item => { item.hidden = !podeExportarDivulgacao; });
    if (!podeExportarDivulgacao && exportarDivulgacao) exportarDivulgacao.checked = false;
  }
  atualizarPermissaoDivulgacao(window.endomapaMedico);
  function atualizarUnidadeMedidas(perfil) {
    unidadeMedidas = perfil?.unidade_medidas === 'mm' ? 'mm' : 'cm';
    const legenda = document.querySelector('.medidas-editor legend');
    if (legenda) legenda.textContent = unidadeMedidas === 'mm' ? 'Medidas em milímetros' : 'Medidas em centímetros';
    document.querySelectorAll('[data-medida]').forEach(campo => {
      const exemplos = unidadeMedidas === 'mm' ? ['10', '3', '5'] : ['1,0', '0,3', '0,5'];
      campo.placeholder = `Ex.: ${exemplos[(Number(campo.dataset.medida) - 1) % exemplos.length]}`;
    });
    if (selecionada) selecionar(selecionada);
    document.querySelectorAll('[data-camada-editor] .lesao-editavel').forEach(atualizarRotuloDeMedidas);
  }
  atualizarUnidadeMedidas(window.endomapaMedico);
  function atualizarFonteLesoes(perfil) {
    const acrescimo = perfil?.acrescimo_fonte_lesoes_pt === 2 ? '2pt' : '0pt';
    document.body.style.setProperty('--acrescimo-fonte-lesoes', acrescimo);
    const fator=valor=>Number.isInteger(valor)&&valor>=8&&valor<=15?String(valor/10):'1';
    document.body.style.setProperty('--fonte-lesoes-fator',fator(perfil?.configuracoes?.fonte_lesoes_tamanho));
    document.body.style.setProperty('--fonte-caixas-fator',fator(perfil?.configuracoes?.fonte_caixas_tamanho));
    atualizarTodasAsLinhas(); documento?.atualizarFonte();
  }
  atualizarFonteLesoes(window.endomapaMedico);
  window.addEventListener('endomapa:perfil-carregado', evento => atualizarFonteLesoes(evento.detail));
  window.addEventListener('endomapa:perfil-carregado', evento => atualizarUnidadeMedidas(evento.detail));
  window.addEventListener('endomapa:perfil-carregado', evento => atualizarPermissaoDivulgacao(evento.detail));
  const areaDosMapas = document.querySelector('.editor-manual__area');
  const botaoAnotacoes = document.querySelector('[data-alternar-anotacoes]');
  function atualizarBotaoAnotacoes() {
    areaDosMapas?.toggleAttribute('data-legendas-ocultas',anotacoesOcultas);
    if (botaoAnotacoes) {
      botaoAnotacoes.hidden = false;
      botaoAnotacoes.textContent = anotacoesOcultas ? 'Sem legenda' : 'Com legenda';
      botaoAnotacoes.setAttribute('aria-pressed', String(anotacoesOcultas));
    }
    document.querySelectorAll('[data-camada-editor] .lesao-editavel').forEach(atualizarRotuloDeMedidas);
    window.endomapaParede?.ocultarAnotacoes(anotacoesOcultas);
    window.endocartaAnastomoses.ocultarAnotacoes(anotacoesOcultas);
  }
  function atualizarPermissaoAnotacoes(perfil) {
    podeOcultarAnotacoes = true;
    if (!podeOcultarAnotacoes) anotacoesOcultas = false;
    atualizarBotaoAnotacoes();
  }
  atualizarPermissaoAnotacoes(window.endomapaMedico);
  window.addEventListener('endomapa:perfil-carregado', evento => atualizarPermissaoAnotacoes(evento.detail));
  botaoAnotacoes?.addEventListener('click', () => {
    if (!podeOcultarAnotacoes) return;
    anotacoesOcultas = !anotacoesOcultas;
    atualizarBotaoAnotacoes();
  });
  botaoBaixar?.addEventListener("click", () => baixarMontagemManual('png'));
  botaoCopiar?.addEventListener('click', copiarMontagemManual);
  botaoJpeg?.addEventListener('click', () => baixarMontagemManual('jpeg'));
  botaoPdf?.addEventListener("click", baixarPdfManual);
  document.querySelectorAll("[data-editar-vista]").forEach(function (botao) {
    botao.addEventListener("click", function () { ativarVista(botao.dataset.editarVista); });
  });
  mapasManuais.forEach(function (mapa) {
    mapa.tabIndex = 0;
    mapa.addEventListener("pointerdown", function () { ativarVista(mapa.dataset.mapaEditor); });
    mapa.addEventListener('focus', function () { ativarVista(mapa.dataset.mapaEditor); });
    const desenho = mapa.querySelector('.mapa-editor__desenho');
    desenho.addEventListener('pointermove', evento => {
      if ((evento.pointerType !== 'mouse' && evento.pointerType !== 'pen') || evento.buttons ||
          canetaAtiva || borrachaAtiva || exportacaoEmAndamento || restaurandoMontagem) return;
      const vista = mapa.dataset.mapaEditor;
      if (vista !== vistaAtiva) ativarVista(vista, false);
    });
    desenho.addEventListener('click', evento => {
      if (!selecionada || !evento.target.matches('.mapa-editor__desenho, [data-mapa-base], [data-camada-editor]')) return;
      desmarcarLesaoSelecionada();
    });
    mapa.querySelector("[data-mapa-base]")?.addEventListener("load", atualizarTodasAsLinhas);
  });
  window.addEventListener("endomapa:vistas-alteradas", function (evento) {
    aplicarVistasManuais(evento.detail);
  });
  window.addEventListener("resize", atualizarTodasAsLinhas);
  document.querySelector('[data-alternar-mapa]')?.addEventListener('click',()=>{
    if(window.endomapaEditorManual.ocupado()||window.endomapaHistoricoManual?.ocupado()){
      mostrar('Aguarde o salvamento ou a exportação terminar.');return;
    }
    const escolha=document.querySelector('input[name="vistas-editor"]:checked')?.value;
    const vistas=vistasDaEscolha(escolha);
    if(vistas.length<2)return;
    const destino=vistas[(vistas.indexOf(vistaAtiva)+1)%vistas.length];
    if(!destino)return;
    window.endomapaAbrirTela('editor-manual');
    ativarVista(destino);
    requestAnimationFrame(()=>{
      const mapa=mapasManuais.find(m=>m.dataset.mapaEditor===destino);
      mapa?.querySelector('.mapa-editor__desenho')?.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});
    });
  });
  window.addEventListener("endomapa:tela-aberta", function (evento) {
    if (evento.detail === "editor-manual") atualizarTodasAsLinhas();
  });
  window.endocartaAnastomoses.configurar({fotografarOrgaos,limparMedida,numeroIntestinal,formatarMedida,fotografarEstilo});
  window.addEventListener("endocarta:editar-anastomose",()=>{
    definirCaneta(null);selecionada?.classList.remove("lesao-editavel--selecionada");
    selecionada=null;selecoesPorVista.delete(vistaAtiva);controles.hidden=true;
  });
  window.endomapaCapturarMapaManual = capturarMapa;
  window.endomapaEditorManual = { capturar: capturarMontagemEditavel, validar: validarMontagemEditavel, restaurar: restaurarMontagemEditavel, ocupado: () => exportacaoEmAndamento || Boolean(window.endocartaVisualizacaoUtero?.ocupado()) || Boolean(window.endomapaTubas?.ocupado()) || Boolean(window.endomapaOrgaos?.ocupado?.()) };
  window.endomapaCapturarIntegracaoManual = capturarIntegracaoManual;
  window.endomapaAdicionarRotulos = async function (imagem) {
    const lesoes = fotografarLesoes();
    const base = await carregarImagem(imagem);
    const canvas = document.createElement("canvas");
    canvas.width = base.naturalWidth;
    canvas.height = base.naturalHeight;
    const contexto = canvas.getContext("2d");
    contexto.drawImage(base, 0, 0);
    desenharRotulos(contexto, canvas, lesoes);
    return canvas.toDataURL("image/png");
  };

  const opcaoEspecialSagital = document.createElement('label');
  opcaoEspecialSagital.className = 'opcao-vista';
  opcaoEspecialSagital.innerHTML = '<span>Incluir sagital</span> <input type="checkbox" data-especial-sagital />';
  document.querySelector('.opcao-vista--especiais')?.append(opcaoEspecialSagital);
  const incluirSagital = opcaoEspecialSagital.querySelector('input');
  const opcaoCoronalAbdominal = document.createElement('label');
  opcaoCoronalAbdominal.className = 'opcao-vista';
  opcaoCoronalAbdominal.innerHTML = 'Incluir coronal <input type="checkbox" data-especial-coronal />';
  opcaoEspecialSagital.after(opcaoCoronalAbdominal);
  const incluirCoronalAbdominal = opcaoCoronalAbdominal.querySelector('input');
  function atualizarAssociacaoEspecial() {
    const especial = document.querySelector('input[name="vistas-editor"][value="especiais"]');
    especial.checked = true;
    especial.dispatchEvent(new Event('change', { bubbles: true }));
  }
  incluirSagital.addEventListener('change', atualizarAssociacaoEspecial);
  incluirCoronalAbdominal.addEventListener('change', atualizarAssociacaoEspecial);

  const desenhosPrincipais = ['coronal', 'sagital'].map(vista =>
    areaDosMapas?.querySelector(`[data-vista-manual="${vista}"] .mapa-editor__desenho`));
  let quadroDeAlinhamento;
  function solicitarAlinhamento() {
    if (quadroDeAlinhamento !== undefined) return;
    quadroDeAlinhamento = requestAnimationFrame(() => {
      quadroDeAlinhamento = undefined;
      if (!areaDosMapas?.classList.contains('vistas-lado-a-lado') || desenhosPrincipais.some(desenho => !desenho?.getClientRects().length)) return;
      const topos = desenhosPrincipais.map(desenho => desenho.getBoundingClientRect().top - (parseFloat(desenho.style.getPropertyValue('--ajuste-topo-mapa')) || 0));
      const topoComum = Math.max(...topos);
      desenhosPrincipais.forEach((desenho, indice) => {
        const ajuste = topoComum - topos[indice];
        const anterior = parseFloat(desenho.style.getPropertyValue('--ajuste-topo-mapa')) || 0;
        if (Math.abs(ajuste - anterior) > 0.25) desenho.style.setProperty('--ajuste-topo-mapa', `${ajuste}px`);
      });
    });
  }
  const observarAlinhamento = new ResizeObserver(solicitarAlinhamento);
  desenhosPrincipais.forEach(desenho => {
    if (desenho) observarAlinhamento.observe(desenho.closest('[data-vista-manual]'));
  });
  const destinoLesao = document.querySelector('[data-destino-lesao]');
  const seletorDestino = destinoLesao?.querySelector('select');
  const opcaoLadoALado = document.querySelector('[data-lado-a-lado-editor]');
  if (opcaoLadoALado) opcaoLadoALado.checked = window.endocartaPreferenciasMapas?.dados().ladoALado ?? true;
  function atualizarLayout(escolha = document.querySelector('input[name="vistas-editor"]:checked')?.value) {
    if (opcaoLadoALado) opcaoLadoALado.closest('label').hidden = escolha !== 'ambas';
    areaDosMapas?.classList.toggle('vistas-lado-a-lado', escolha === 'ambas' && (opcaoLadoALado?.checked ?? true));
    solicitarAlinhamento();
    atualizarTodasAsLinhas();
  }
  opcaoLadoALado?.addEventListener('change', () => atualizarLayout());
  window.addEventListener('endocarta:prever-layout-mapas', e => {
    if (opcaoLadoALado) opcaoLadoALado.checked = e.detail;
    atualizarLayout();
  });
  seletorDestino?.addEventListener('change', () => ativarVista(seletorDestino.value));
  let contaDasPreferencias;
  const aplicarPreferencias = ({ conta, dados }) => {
    if (opcaoLadoALado) opcaoLadoALado.checked = dados.ladoALado;
    if (contaDasPreferencias !== conta) {
      contaDasPreferencias = conta;
      const campo = [...document.querySelectorAll('input[name="vistas-editor"]')].find(item => item.value === dados.vista);
      if (campo) { campo.checked = true; campo.dispatchEvent(new Event('change', { bubbles: true })); }
      if (!documento?.capturar().cabecalho.campos.length && dados.cabecalho) documento?.definirCabecalho(window.endocartaPreferenciasMapas.cabecalho());
      if (dados.lados !== null) window.endomapaLados?.restaurar({});
    }
    aplicarVistasManuais(document.querySelector('input[name="vistas-editor"]:checked')?.value || 'coronal');
  };
  window.addEventListener('endocarta:preferencias-mapas', evento => aplicarPreferencias(evento.detail));
  if (window.endocartaPreferenciasMapas?.conta()) aplicarPreferencias({ conta: window.endocartaPreferenciasMapas.conta(), dados: window.endocartaPreferenciasMapas.dados() });
  aplicarVistasManuais(document.querySelector('input[name="vistas-editor"]:checked')?.value || "coronal");

  // A prévia e o editor sem conexão também precisam iniciar uma montagem vazia.
  // Quando a biblioteca está disponível, ela cuida da confirmação e do vínculo salvo.
  const montagemInicialVazia = capturarMontagemEditavel();
  document.querySelector('[data-novo-manual]')?.addEventListener('click', () => {
    if (window.endomapaHistoricoManual) return;
    if (window.endomapaEditorManual.ocupado()) {
      mostrar('Aguarde a exportação ou o carregamento terminar.');
      return;
    }
    const atual = capturarMontagemEditavel();
    const titulo = document.querySelector('[data-titulo-montagem]');
    const temConteudo = Boolean(titulo?.value.trim()) || JSON.stringify(atual) !== JSON.stringify(montagemInicialVazia);
    if (temConteudo && !window.confirm('Deseja descartar a montagem atual e iniciar um novo mapa?')) return;
    const limpa=structuredClone(montagemInicialVazia);
    for(const chave of ['escolha','ativa','especial','especialSagital','especialCoronal','hidrosalpinge','histerectomia'])if(atual[chave]!==undefined)limpa[chave]=atual[chave];
    limpa.escalaCinza=window.endomapaMedico?.configuracoes?.cor_mapa==='cinza';
    limpa.transparenciaCinza=window.endomapaMedico?.configuracoes?.transparencia_cinza??0;
    window.endocartaIdentidade?.preencherNovo(limpa);
    restaurarMontagemEditavel(limpa);
    if (titulo) titulo.value = '';
    const aviso = document.querySelector('[data-estado-salvar-manual]');
    if (aviso) { aviso.textContent = ''; aviso.hidden = true; }
    mostrar('Novo mapa iniciado.');
  });

  function aplicarVistasManuais(escolha) {
    if (!mapasManuais.length) return;
    const opcoesHidrosalpinge = document.querySelector('[data-opcoes-hidrosalpinge]');
    if (opcoesHidrosalpinge) opcoesHidrosalpinge.hidden = escolha !== 'especiais' || document.querySelector('[data-mapa-especial]').value !== 'hidrosalpinge';
    document.querySelector('[data-opcoes-histerectomia]').hidden = escolha !== 'especiais' || document.querySelector('[data-mapa-especial]').value !== 'histerectomia';
    const escolhidaHisterectomia = escolha === 'especiais' && document.querySelector('[data-mapa-especial]').value === 'histerectomia';
    opcaoEspecialSagital.hidden = escolhidaHisterectomia;
    window.endocartaColoSagital?.desativar();
    opcaoEspecialSagital.querySelector('span').textContent =
      ehVistaSagital(resolverVista('especiais')) ? 'Incluir coronal' : 'Incluir sagital';
    opcaoCoronalAbdominal.hidden = !ehVistaAbdominal(resolverVista('especiais'));
    window.endocartaMullerianas.mostrar(escolha === 'especiais' && document.querySelector('[data-mapa-especial]').value === 'malformacoes-mullerianas');
    const vistasVisiveis = vistasDaEscolha(escolha);
    window.endocartaColoSagital?.mostrar(vistasVisiveis.includes('histerectomia-parcial-sagital'));
    atualizarLayout(escolha);
    if (destinoLesao) {
      destinoLesao.hidden = vistasVisiveis.length < 2;
      seletorDestino.replaceChildren(...vistasVisiveis.map(vista => new Option(nomeDaVista(vista), vista)));
    }
    escolha = resolverVista(escolha);
    document.querySelectorAll("[data-vista-manual]").forEach(function (vista) {
      vista.hidden = !vistasVisiveis.includes(vista.dataset.vistaManual);
    });
    const destino = vistasVisiveis.includes(vistaAtiva) ? vistaAtiva : vistasVisiveis[0];
    ativarVista(destino);
    atualizarBotoesExportacao();
    atualizarTodasAsLinhas();
  }

  function resolverVista(escolha) {
    if (escolha !== 'especiais') return escolha;
    const especial = document.querySelector('[data-mapa-especial]').value;
    if (especial === 'malformacoes-mullerianas') return window.endocartaMullerianas.vista();
    if (especial === 'histerectomia') return window.endocartaHisterectomias.vista();
    return especial === 'hidrosalpinge' ? document.querySelector('[data-lado-hidrosalpinge]').value : especial;
  }

  function vistasDaEscolha(escolha) {
    if (escolha === 'ambas') return ['coronal', 'sagital'];
    if (escolha === 'especiais' && document.querySelector('[data-mapa-especial]').value === 'histerectomia') {
      return window.endocartaHisterectomias.vistas();
    }
    const vista = resolverVista(escolha);
    if (escolha !== 'especiais') return [vista];
    if (ehVistaAbdominal(vista) && incluirCoronalAbdominal.checked) {
      return incluirSagital.checked ? ['coronal', 'sagital', vista] : ['coronal', vista];
    }
    return incluirSagital.checked ? parDaPaisagem(vista) : [vista];
  }

  function vistasDaPaisagem(escolha = document.querySelector('input[name="vistas-editor"]:checked')?.value) {
    if (escolha !== 'especiais') return ['coronal', 'sagital'];
    const vistas = vistasDaEscolha(escolha);
    if (document.querySelector('[data-mapa-especial]').value === 'histerectomia') return vistas;
    return vistas.length > 1 ? vistas : parDaPaisagem(vistas[0]);
  }

  function parDaPaisagem(especial) {
    return ehVistaSagital(especial) ? ['coronal', especial] : [especial, 'sagital'];
  }

  function nomeDaVista(vista) {
    if (vista === 'coronal') return 'Coronal';
    if (vista === 'sagital') return 'Sagital';
    const nomeMulleriana=window.endocartaMullerianas.nome(vista); if(nomeMulleriana)return nomeMulleriana;
    const histerectomia = window.endocartaHisterectomias.nome(vista);
    if (histerectomia) return histerectomia;
    const lado = document.querySelector(`[data-lado-hidrosalpinge] option[value="${vista}"]`);
    if (lado) return `Hidrosalpinge ${lado.textContent.toLowerCase()}`;
    return document.querySelector(`[data-mapa-especial] option[value="${vista}"]`)?.textContent || vista;
  }

  function ativarVista(vista, restaurarSelecao = true) {
    const mapa = mapasManuais.find(function (item) { return item.dataset.mapaEditor === vista; });
    if (!mapa || mapa.closest("[data-vista-manual]")?.hidden) return;
    if (vista !== vistaAtiva) {
      if (!window.endocartaHisterectomias.ehSagital(vista)) window.endocartaColoSagital?.desativar();
      window.endocartaIdentidade?.desselecionar();
      definirCaneta(null);
      selecoesPorVista.set(vistaAtiva, selecionada);
      selecionada?.classList.remove("lesao-editavel--selecionada");
      vistaAtiva = vista;
      camada = mapa.querySelector("[data-camada-editor]");
      selecionada = null;
      controles.hidden = true;
      if (estadoMapa) estadoMapa.hidden = true;
      const anterior = selecoesPorVista.get(vista);
      if (restaurarSelecao && anterior?.isConnected) selecionar(anterior);
    }
    document.querySelectorAll("[data-editar-vista]").forEach(function (botao) {
      botao.setAttribute("aria-pressed", String(botao.dataset.editarVista === vistaAtiva));
    });
    document.querySelectorAll("[data-vista-manual]").forEach(function (item) {
      item.classList.toggle("vista-manual--ativa", item.dataset.vistaManual === vistaAtiva);
    });
    documento?.ativar(vistaAtiva);
    window.endocartaAnastomoses.ativar(vistaAtiva);
    document.querySelectorAll('[data-alternar-vista]').forEach(item=>{
      item.classList.toggle('vista-selecionada',item.dataset.alternarVista===(ehVistaSagital(vistaAtiva)?'sagital':'coronal'));
    });
    const alternar=document.querySelector('[data-alternar-mapa]');
    if(alternar){
      const vistas = vistasDaEscolha(document.querySelector('input[name="vistas-editor"]:checked')?.value || vistaAtiva);
      alternar.disabled = vistas.length < 2;
      const proxima = vistas[(vistas.indexOf(vistaAtiva) + 1) % vistas.length];
      alternar.title = alternar.disabled ? 'Selecione ao menos duas vistas para alternar' : `Ir para ${nomeDaVista(proxima)}`;
      alternar.setAttribute('aria-label', alternar.title);
    }
    if (seletorDestino) seletorDestino.value = vistaAtiva;
    const indicacao = document.querySelector("[data-vista-em-edicao]");
    if (indicacao) indicacao.textContent = `Adicionando lesões à vista ${nomeDaVista(vistaAtiva)}.`;
    atualizarBotoesExportacao();
    document.querySelector("[data-limpar-mapa]").textContent = `Limpar vista ${nomeDaVista(vistaAtiva)}`;
    atualizarTodasAsLinhas();
  }

  const passosParaDesfazer = [];
  const passosParaRefazer = [];
  let estadoAposDesfazer = null;
  const assinaturaDoPasso = ({ ativa, escolha, especial, hidrosalpinge, especialSagital, especialCoronal, ...conteudo }) => JSON.stringify(conteudo);

  function registrarPasso() {
    if (window.endomapaEditorManual.ocupado() || window.endomapaHistoricoManual?.ocupado()) return;
    const montagem = capturarMontagemEditavel();
    const assinatura = assinaturaDoPasso(montagem);
    if (passosParaDesfazer.at(-1)?.assinatura === assinatura) return;
    passosParaDesfazer.push({ montagem, assinatura });
    if (passosParaDesfazer.length > 25) passosParaDesfazer.shift();
  }

  function editorAberto() {
    const editor = camada.closest('[data-tela="editor-manual"]');
    return editor && !editor.closest("[hidden], [inert]") ? editor : null;
  }

  for (const tipo of ['pointerdown', 'click', 'focusin']) {
    document.addEventListener(tipo, evento => {
      if (!(evento.target instanceof Element) || !editorAberto()?.contains(evento.target)) return;
      if (tipo === 'focusin' && !evento.target.matches('input, textarea, select, [contenteditable]')) return;
      registrarPasso();
    }, true);
  }

  function navegarEdicao(refazer) {
    const modoDeDesenho = canetaAtiva?.modo;
    const montagem = capturarMontagemEditavel();
    const assinatura = assinaturaDoPasso(montagem);
    if (estadoAposDesfazer !== assinatura) passosParaRefazer.length = 0;
    const origem = refazer ? passosParaRefazer : passosParaDesfazer;
    const destino = refazer ? passosParaDesfazer : passosParaRefazer;
    while (origem.at(-1)?.assinatura === assinatura) origem.pop();
    const passo = origem.at(-1);
    if (!passo) return;
    try {
      restaurarMontagemEditavel(passo.montagem, true);
      selecionada?.classList.remove('lesao-editavel--selecionada');
      selecionada = null;
      selecoesPorVista.clear();
      controles.hidden = true;
      if (modoDeDesenho) {
        const estado = canetas.get(vistaAtiva);
        definirCaneta(estado);
        estado.mudarModo(modoDeDesenho);
      }
      origem.pop();
      destino.push({ montagem, assinatura });
      estadoAposDesfazer = assinaturaDoPasso(capturarMontagemEditavel());
      mostrar(refazer ? 'Alteração refeita.' : 'Alteração desfeita.');
    } catch (erro) {
      mostrar(erro.message);
    }
  }

  document.addEventListener("keydown", function (evento) {
    if (!editorAberto() || evento.defaultPrevented || evento.isComposing || evento.altKey) return;
    const alvo = evento.target;
    if (alvo instanceof Element && (alvo.closest("input, textarea, select, [role='textbox'], .documento-textos, .documento-opcoes") || alvo.isContentEditable)) {
      const controleAnastomose=evento.key==='Delete'&&alvo.closest('.anastomoses')&&alvo.matches('select,input[type="range"]');
      if(!controleAnastomose)return;
    }
    const tecla = evento.key.toLowerCase();
    const comando = evento.ctrlKey || evento.metaKey;
    const caixa = alvo instanceof Element && alvo.closest('.documento-texto');
    const texto = caixa && documento?.textoDoBotao(caixa);
    const desenho = canetaAtiva?.selecionado;
    if (window.endomapaEditorManual.ocupado() || window.endomapaHistoricoManual?.ocupado()) return;
    if (tecla === 'delete' && !comando && !canetaAtiva && window.endocartaManto?.excluirSelecionado(vistaAtiva)) {
      evento.preventDefault();
      return;
    }
    if (comando && (tecla === 'z' || (!evento.shiftKey && tecla === 'y'))) {
      evento.preventDefault();
      if (!evento.repeat) navegarEdicao(tecla === 'y' || evento.shiftKey);
    } else if (comando && !evento.shiftKey && (tecla === 'c' || tecla === 'x') && desenho) {
      evento.preventDefault();
      imagemCopiada = { desenho: structuredClone(desenho) };
      quantidadeDeColagens = 0;
      if (tecla === 'x') canetaAtiva.excluirSelecionado();
      mostrar(tecla === 'x' ? 'Desenho recortado.' : 'Desenho copiado.');
    } else if (comando && !evento.shiftKey && (tecla === 'c' || tecla === 'x') && texto) {
      evento.preventDefault();
      imagemCopiada = { caixaDeTexto: { ...texto } };
      if (tecla === 'x') {
        registrarPasso();
        documento.excluirTexto(vistaAtiva, texto);
      }
      mostrar(tecla === 'x' ? 'Caixa de texto recortada.' : 'Caixa de texto copiada.');
    } else if (comando && !evento.shiftKey && (tecla === "c" || tecla === "x") && !canetaAtiva && selecionada?.isConnected) {
      evento.preventDefault();
      imagemCopiada = { src: selecionada.querySelector("img").getAttribute("src"), dados: { ...selecionada.dataset } };
      quantidadeDeColagens = 0;
      if (tecla === 'x') {
        registrarPasso();
        removerSelecionada();
      }
      mostrar(`${imagemCopiada.dados.nome} ${tecla === 'x' ? 'recortada' : 'copiada'} com os ajustes atuais. Use Ctrl+V para colar.`);
    } else if (comando && !evento.shiftKey && tecla === "v" && imagemCopiada) {
      evento.preventDefault();
      if (evento.repeat) return;
      registrarPasso();
      if (imagemCopiada.desenho) {
        const estado = canetas.get(vistaAtiva);
        const copia = structuredClone(imagemCopiada.desenho);
        const pontos = [...copia.pontos,...(copia.controles || [])];
        const deslocamento = ((++quantidadeDeColagens-1)%6+1)*.025;
        const deslocar = eixo => {
          let min = 1, max = 0;
          for (const ponto of pontos) { min=Math.min(min,ponto[eixo]); max=Math.max(max,ponto[eixo]); }
          return max + deslocamento <= 1 ? deslocamento : -Math.min(min,deslocamento);
        };
        const dx = deslocar(0), dy = deslocar(1);
        const mover = ([x,y]) => [limitar(x+dx,0,1),limitar(y+dy,0,1)];
        copia.pontos = copia.pontos.map(mover);
        if (copia.controles) copia.controles = copia.controles.map(mover);
        if (canetaAtiva !== estado) {
          definirCaneta(estado);
          estado.mudarModo(ultimaFerramentaDeDesenho);
        }
        estado.inserirTraco(copia);
        estado.tela.focus({preventScroll:true});
        mostrar('Desenho colado.');
        return;
      }
      if (imagemCopiada.caixaDeTexto) {
        if (documento.colarTexto(vistaAtiva, imagemCopiada.caixaDeTexto)) mostrar('Caixa de texto colada.');
        return;
      }
      if (imagemCopiada.dados.nome === 'Istmocele' && !ehVistaSagital(vistaAtiva)) { mostrar('Escolha a vista sagital para colar a istmocele.'); return; }
      const dados = { ...imagemCopiada.dados };
      delete dados.id;
      const deslocamento = (++quantidadeDeColagens % 6) * 3;
      for (const campo of ["x", "y", "medidaX", "medidaY"]) {
        dados[campo] = String(limitar(Number(dados[campo]) + deslocamento, 4, 96));
      }
      delete dados.paredePar;
      adicionarLesao(imagemCopiada.src, dados.nome, dados.proporcao, dados.semRecorte, dados.tamanho, dados.giro, dados.tamanhoMinimo, dados);
      selecionada.focus({ preventScroll: true });
      mostrar(`${dados.nome} colada com os ajustes copiados. Arraste para posicioná-la.`);
    } else if (!comando && !evento.shiftKey && tecla === 'delete' && desenho) {
      evento.preventDefault();
      if (!evento.repeat) canetaAtiva.excluirSelecionado();
    } else if (!comando && !evento.shiftKey && tecla === 'delete' && texto) {
      evento.preventDefault();
      if (evento.repeat) return;
      registrarPasso();
      documento.excluirTexto(vistaAtiva, texto);
    } else if (!comando && !evento.shiftKey && tecla === "delete" && !canetaAtiva) {
      if (evento.repeat) return;
      registrarPasso();
      if (selecionada?.isConnected) { evento.preventDefault(); removerSelecionada(); }
      else if (window.endocartaAnastomoses.removerSelecionada(vistaAtiva)) evento.preventDefault();
    }
  });

  window.endocartaImagensEditor?.iniciar(document.querySelector('.biblioteca-lesoes'), item => {
    if (window.endomapaEditorManual.ocupado()) { mostrar('Aguarde a exportação ou o carregamento terminar.'); return false; }
    let posicaoOvario;
    if (item.lado) {
      if (ovarioFoiRetirado(vistaAtiva,item.lado)) {
        const mensagem = 'Este ovário foi retirado no mapa escolhido. Escolha o outro lado ou outro mapa.';
        mostrar(mensagem);
        return mensagem;
      }
      posicaoOvario = ehVistaAbdominal(vistaAtiva) ? null : posicaoDeInsercao('Endometrioma',item.lado,0,1);
      if (!posicaoOvario) {
        const mensagem = 'Escolha uma vista com ovários para inserir a imagem com lado.';
        mostrar(mensagem);
        return mensagem;
      }
    }
    registrarPasso();
    adicionarLesao(item.modelo, 'Imagem personalizada', item.proporcao, item.semRecorte, item.tamanhoInicial, '0', item.tamanhoMinimo,
      { ...posicaoOvario, imagemImportada:'true', nomeNoMapa:item.nome });
    return true;
  });
  function adicionarLesao(src, nome, proporcao = "1.8", semRecorte = "false", tamanhoInicial = "100", giroInicial = "0", tamanhoMinimo = "40", dadosCopiados = null) {
    window.endomapaTubas?.desativar();
    orgaosDaVista(vistaAtiva)?.desativar();
    window.endomapaUtero?.desativar(); window.endocartaFalhaPeritoneal?.utero?.desativar();
    window.endomapaUteroCoronal?.desativar();
    definirCaneta(null);
    const lesao = document.createElement("button");
    const deslocamento = ((proximoId - 1) % 5) * 3;
    lesao.type = "button";
    lesao.className = "lesao-editavel";
    lesao.dataset.id = String(proximoId++);
    nome=normalizarNomeLesao(nome);
    lesao.dataset.nome = nome;
    lesao.dataset.nomeNoMapa = (/^Aderência em traços [123]$/.test(nome) ? 'Aderências' : /^Intestinal (coronal|sagital)$/.test(nome) ? 'Intestinal' : nome).replace(/\s+[123]$/, '');
    lesao.dataset.proporcao = proporcao;
    lesao.dataset.semRecorte = semRecorte;
    lesao.dataset.x = String(44 + deslocamento);
    lesao.dataset.y = String(45 + deslocamento);
    lesao.dataset.giro = giroInicial;
    lesao.dataset.tamanho = tamanhoInicial;
    lesao.dataset.tamanhoMinimo = tamanhoMinimo;
    lesao.dataset.eixoX = "100";
    lesao.dataset.eixoY = "100";
    lesao.dataset.medida1 = "";
    lesao.dataset.medida2 = "";
    lesao.dataset.medida3 = "";
    lesao.dataset.medidaX = String(56 + deslocamento);
    lesao.dataset.medidaY = String(52 + deslocamento);
    if (dadosCopiados) Object.assign(lesao.dataset, dadosCopiados);
    lesao.addEventListener("dblclick",e=>{if(!canetaAtiva&&!borrachaAtiva){e.stopPropagation();editarLegenda(lesao);}});
    if (!lesao.dataset.imagemImportada) lesao.dataset.nomeNoMapa=normalizarNomeLesao(lesao.dataset.nomeNoMapa).replace(/^Leiomioma 5$/i, 'Leiomioma');
    if(window.endocartaMiomaSubmucoso.ehMioma(lesao) && lesao.dataset.nomeNoMapa === 'Mioma submucoso') lesao.dataset.nomeNoMapa = 'Leiomioma';
    if (dadosCopiados?.medida1 === undefined) {
      const existentes = Array.from(camada.querySelectorAll('.lesao-editavel'));
      // Novos folículos mantêm o grupo sem nome quando o usuário já apagou o texto.
      const foliculos = existentes.filter(ehFoliculo);
      if (ehFoliculo(lesao) && foliculos.length && foliculos.every(item => !(item.dataset.nomeNoMapa || '').trim())) lesao.dataset.nomeNoMapa = '';
      const ocupados = existentes.filter(item => item.dataset.nomeNoMapa && !(
        mesmoGrupoDeFocos(lesao, item) && item.dataset.nomeNoMapa === lesao.dataset.nomeNoMapa
      ));
      let y = Number(lesao.dataset.medidaY);
      for (let tentativa = 0; tentativa < 20 && ocupados.some(item => Math.abs(Number(item.dataset.medidaX) - Number(lesao.dataset.medidaX)) < 20 && Math.abs(Number(item.dataset.medidaY) - y) < 4); tentativa++) y = y >= 86 ? 20 : y + 4;
      lesao.dataset.medidaY = String(y);
    }
    if (nome !== 'Ceco, apêndice e íleo terminal' && orgaosDaVista(vistaAtiva) && dadosCopiados?.medida1 === undefined) {
      const ladoSomp = /somp-(esquerdo|direito)\.png/.exec(src)?.[1];
      const posicao = ladoSomp && orgaosDaVista(vistaAtiva)?.estado()[ladoSomp];
      if (posicao) { lesao.dataset.x = String(Number(lesao.dataset.x) + posicao.x * 100 / 1086); lesao.dataset.y = String(Number(lesao.dataset.y) + posicao.y * 100 / 1448); }
      lesao.dataset.orgao = dadosCopiados?.orgao || orgaosDaVista(vistaAtiva)?.localizar(Number(lesao.dataset.x), Number(lesao.dataset.y)) || '';
    }
    lesao.setAttribute("aria-label", `${window.endocartaMiomaSubmucoso.ehMioma(lesao) ? "Leiomioma" : nome}. Arraste para mover.`);
    if(['sagital','coronal'].includes(vistaAtiva)&&dadosCopiados?.uteroX===undefined) vincularUtero(lesao);
    if(!['sagital','coronal'].includes(vistaAtiva)){delete lesao.dataset.uteroX;delete lesao.dataset.uteroY;}
    lesao.style.setProperty("--proporcao-lesao", proporcao);
    lesao.classList.toggle("lesao-editavel--sem-recorte", semRecorte === "true");
    lesao.innerHTML = `<img src="${src}" alt="" draggable="false" />`;
    if (nome === nomeSuperficial && dadosCopiados?.medida1 === undefined) {
      encostarFoco(lesao, vistaAtiva, lesao.dataset.peritonioTrecho === undefined
        ? { x: Number(lesao.dataset.x) * (vistaAtiva === 'coronal' ? 1086 : 1087) / 100,
            y: Number(lesao.dataset.y) * (vistaAtiva === 'coronal' ? 1448 : 1447) / 100 }
        : null);
    }
    delete lesao.dataset.peritonio;
    delete lesao.dataset.peritonioFaixa;
    delete lesao.dataset.peritonioTrecho;
    atualizarRecorte(lesao);
    lesao.addEventListener("pointerdown", iniciarMovimento);
    lesao.addEventListener("focus", () => selecionar(lesao));
    lesao.addEventListener("click", function (evento) {
      if (nome !== nomeSuperficial || evento.detail === 0) selecionar(lesao);
    });
    camada.append(lesao);
    if (vistaAtiva === 'sagital' && ehAdenomioseSagital(lesao)) {
      const imagem = lesao.querySelector('img');
      imagem.addEventListener('load', () => atualizarAdenomioseSagital(lesao), { once: true });
    }
    window.endocartaAtualizarLogoCoronal?.();
    atualizarVisual(lesao);
    if(vistaAtiva==='parede-abdominal'&&/endometrioma-parede-v[23]\.png(?:\?|$)/.test(src)&&!restaurandoMontagem){
      lesao.dataset.paredePar=crypto.randomUUID();window.endomapaParede?.inserirPar(lesao.dataset.paredePar);
    }
    criarRotuloDeMedidas(lesao);
    atualizarTodasAsLinhas();
    selecionar(lesao);
    mostrar(`${nome} adicionada. Arraste a imagem para posicioná-la.`);
    if(!restaurandoMontagem)requestAnimationFrame(()=>{
      if(selecionada!==lesao||!lesao.isConnected)return;
      definirControlesRecolhidos(nome === nomeSuperficial || matchMedia('(max-width: 700px)').matches);controles.hidden=false;
      if (matchMedia('(max-width: 700px)').matches) {
        lesao.scrollIntoView({block:'center',behavior:'instant'});
        return;
      }
      const coluna=controles.closest('.documento-ajustes');
      if(coluna)coluna.scrollTop=0;
      controles.scrollTop=0;
      const topo=controles.querySelector('.controles-lesao__topo'),r=topo.getBoundingClientRect();
      if(r.top<80||r.bottom>innerHeight-90)topo.scrollIntoView({block:'nearest',behavior:'instant'});
    });
  }

  function atualizarBotaoOrdem() {
    const botao = document.querySelector('[data-trazer-lesao-frente]');
    if (botao) botao.textContent = selecionada?.dataset.ordemCamada === 'frente' ? 'Enviar para trás' : 'Trazer para a frente';
  }
  function limiteTamanhoLesao(nome) { return nome === 'Endometrioma' ? 500 : 250; }

  function desmarcarLesaoSelecionada() {
    if (!selecionada) return;
    selecionada.classList.remove('lesao-editavel--selecionada');
    selecoesPorVista.delete(vistaAtiva);
    selecionada = null;
    controles.hidden = true;
    atualizarAlcasDiretas();
    atualizarBotaoOrdem();
  }

  function selecionar(lesao) {
    window.endocartaManto?.fechar();
    window.endocartaIdentidade?.desselecionar();
    document.querySelector('[data-remover-lesao]').textContent = lesao.dataset.nome === 'Ceco, apêndice e íleo terminal' ? 'Excluir estrutura' : 'Excluir esta lesão';

    window.endomapaParede?.editarNoPainel(false);
    if(!restaurandoMontagem&&lesao.dataset.paredePar)window.endomapaParede?.ativarPar(lesao.dataset.paredePar);
    const vista = lesao.closest("[data-camada-editor]")?.dataset.camadaEditor;
    if (vista && vista !== vistaAtiva) ativarVista(vista, false);
    window.endocartaAnastomoses.desativar(vistaAtiva);
    const superficial = lesao.dataset.nome === nomeSuperficial;
    controles.classList.toggle("controles-lesao--superficial", superficial);
    if (selecionada !== lesao) definirControlesRecolhidos(superficial);
    camada.querySelectorAll(".lesao-editavel").forEach(function (item) {
      item.classList.toggle("lesao-editavel--selecionada", item === lesao);
    });
    selecionada = lesao;
    atualizarBotaoOrdem();
    controles.hidden = false;
    giro.value = lesao.dataset.giro;
    tamanho.max = String(limiteTamanhoLesao(lesao.dataset.nome));
    tamanho.min = lesao.dataset.tamanhoMinimo || "40";
    tamanho.step = tamanho.min === "1" || superficial || /diu-(cobre|hormonal)-sagital-/.test(lesao.querySelector('img')?.getAttribute('src') || '') ? '1' : '5';
    tamanho.value = lesao.dataset.tamanho;
    if (transparenciaLesao) {
      transparenciaLesao.value = String(transparenciaDaLesao(lesao.dataset));
      valorTransparenciaLesao.textContent = transparenciaLesao.value + '%';
    }
    const painelIntestinal=document.querySelector('[data-medidas-intestinais]');
    painelIntestinal.hidden=!ehIntestinal(lesao);
    document.querySelectorAll('[data-intestinal]').forEach(campo=>{campo.value=ehIntestinal(lesao)?lesao.dataset[campo.dataset.intestinal]||'':'';});
    const istmocele=lesao.dataset.nome==='Istmocele';
    for(const controle of [eixoX,eixoY]){controle.min=istmocele?'5':'40';controle.max=istmocele?'400':'250';controle.step=istmocele?'1':'5';}
    eixoX.closest('label').querySelector('span').firstChild.textContent=istmocele?'Profundidade na parede ':'Eixo X · horizontal ';
    eixoY.closest('label').querySelector('span').firstChild.textContent=istmocele?'Largura da abertura ':'Eixo Y · vertical ';
    document.querySelectorAll('[data-medida]').forEach(campo=>{
      const i=Number(campo.dataset.medida)-1,label=campo.closest('label');label.hidden=i>=3&&!istmocele;
      label.querySelector('span').textContent=istmocele?nomesMedidasIstmocele[i]:["1ª medida","2ª medida","3ª medida · opcional"][i]||'';
    });
    eixoX.value = lesao.dataset.eixoX;
    eixoY.value = lesao.dataset.eixoY;
    nomeNoMapa.value = lesao.dataset.nomeNoMapa || "";
    if (campoFigo) campoFigo.hidden = !ehLeiomioma(lesao);
    if (controleFigo) controleFigo.value = lesao.dataset.figo || '';
    document.querySelectorAll("[data-medida]").forEach(function (campo) {
      campo.value = converterMedida(lesao.dataset[`medida${campo.dataset.medida}`] || '', unidadeMedidas === 'mm' ? 10 : 1);
    });
    document.querySelector("[data-nome-lesao]").textContent = window.endocartaMiomaSubmucoso.ehMioma(lesao) ? "Leiomioma" : lesao.dataset.nome;
    window.endomapaParede?.mostrarDistancias(lesao.dataset.paredePar);
    atualizarValoresControles();
    atualizarAlcasDiretas();
  }

  // As alças pertencem ao editor, não à imagem exportada.
  function atualizarAlcasDiretas() {
    const lesao = selecionada;
    const area = lesao?.closest('[data-camada-editor]');
    if (!area || area !== camada || !lesao.isConnected || !lesao.classList.contains('lesao-editavel--selecionada') || controles.hidden || canetaAtiva || borrachaAtiva ||
        restaurandoMontagem || window.endomapaParede?.geometriaEmEdicao()) {
      alcasDiretas?.remove();
      observadorAlcas?.disconnect();
      alvoDasAlcas = null;
      return;
    }
    if (!alcasDiretas) {
      alcasDiretas = document.createElement('div');
      alcasDiretas.className = 'alcas-lesao';
      const caixa = document.createElement('span');
      caixa.className = 'contorno-selecao';
      alcasDiretas.append(caixa);
      for (const [tipo, icone, nome, direcao] of [
        ['giro','↻','Girar lesão'],
        ...direcoesDaCaixa.map(([d,,,nome]) => ['tamanho','','Redimensionar lesão pelo '+nome,d])
      ]) {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.dataset.ajusteDireto = tipo;
        if (direcao) botao.dataset.direcao = direcao;
        botao.setAttribute('aria-label', nome);
        botao.title = nome;
        botao.innerHTML = '<span aria-hidden="true">'+icone+'</span>';
        botao.addEventListener('pointerdown', iniciarAjusteDireto);
        botao.addEventListener('click', e => e.stopPropagation());
        botao.addEventListener('keydown', e => {
          if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key) || !selecionada) return;
          if (exportacaoEmAndamento || window.endomapaHistoricoManual?.ocupado()) return;
          e.preventDefault(); e.stopPropagation();
          const sinal = ['ArrowRight','ArrowUp'].includes(e.key) ? 1 : -1;
          aplicarAjusteDireto(selecionada,tipo,Number(selecionada.dataset[tipo])+sinal*(tipo==='giro'?5:Number(tamanho.step)));
        });
        alcasDiretas.append(botao);
      }
      observadorAlcas = new ResizeObserver(atualizarAlcasDiretas);
      new MutationObserver(atualizarAlcasDiretas).observe(controles,{attributes:true,attributeFilter:['hidden']});
    }
    if (alcasDiretas.parentElement !== area) area.append(alcasDiretas);
    if (alvoDasAlcas !== lesao) {
      observadorAlcas.disconnect();
      observadorAlcas.observe(lesao);
      observadorAlcas.observe(area);
      alvoDasAlcas = lesao;
    }
    if (!area.clientWidth || !area.clientHeight) return;
    const x = area.clientWidth * Number(lesao.dataset.x)/100;
    const y = area.clientHeight * Number(lesao.dataset.y)/100;
    const a = Number(lesao.dataset.giro)*Math.PI/180;
    const w = lesao.offsetWidth*Number(lesao.dataset.tamanho)*Number(lesao.dataset.eixoX)/20000;
    const h = lesao.offsetHeight*Number(lesao.dataset.tamanho)*Number(lesao.dataset.eixoY)/20000;
    const pos = (dx,dy) => [
      limitar(x+dx*Math.cos(a)-dy*Math.sin(a),22,area.clientWidth-22),
      limitar(y+dx*Math.sin(a)+dy*Math.cos(a),22,area.clientHeight-22)
    ];
    const caixa=alcasDiretas.firstElementChild;
    caixa.style.cssText = `left:${x}px;top:${y}px;width:${2*w}px;height:${2*h}px;transform:translate(-50%,-50%) rotate(${a}rad)`;
    const margem = 26;
    [pos(0,-Math.max(margem,h)-28),...direcoesDaCaixa.map(([,sx,sy]) => pos(sx*Math.max(margem,w),sy*Math.max(margem,h)))].forEach(([px,py],i)=>{
      const botao=alcasDiretas.children[i+1];
      botao.style.left=px+'px'; botao.style.top=py+'px';
    });
  }

  function aplicarAjusteDireto(lesao,tipo,valor) {
    if (lesao !== selecionada || !lesao.isConnected) return;
    if (tipo === 'giro') {
      giro.value = String(Math.round(((valor+180)%360+360)%360-180));
      lesao.dataset.giro = giro.value;
    } else {
      const min=Number(tamanho.min), passo=Number(tamanho.step);
      tamanho.value=String(limitar(min+Math.round((valor-min)/passo)*passo,min,Number(tamanho.max)));
      lesao.dataset.tamanho=tamanho.value;
    }
    atualizarVisual(lesao);
    atualizarValoresControles();
    atualizarRotuloDeMedidas(lesao);
  }

  function iniciarAjusteDireto(e) {
    if (e.button!==0 || e.isPrimary===false || !selecionada || exportacaoEmAndamento ||
        window.endomapaHistoricoManual?.ocupado()) return;
    e.preventDefault(); e.stopPropagation();
    const botao=e.currentTarget, lesao=selecionada, tipo=botao.dataset.ajusteDireto;
    const area=lesao.closest('[data-camada-editor]');
    const vetor = ev => {
      const r=area.getBoundingClientRect();
      return [ev.clientX-r.left-r.width*Number(lesao.dataset.x)/100,
              ev.clientY-r.top-r.height*Number(lesao.dataset.y)/100];
    };
    const [dx,dy]=vetor(e);
    let angulo=Math.atan2(dy,dx), valor=Number(lesao.dataset[tipo]);
    const [,sx,sy] = direcoesDaCaixa.find(([d]) => d === botao.dataset.direcao) || [];
    const rotacao = Number(lesao.dataset.giro)*Math.PI/180;
    const inicialX = Number(lesao.dataset.eixoX), inicialY = Number(lesao.dataset.eixoY);
    const w = lesao.offsetWidth*valor*inicialX/10000, h = lesao.offsetHeight*valor*inicialY/10000;
    if(e.pointerType==='mouse')botao.focus({preventScroll:true});
    botao.setPointerCapture(e.pointerId);
    const mover=ev=>{
      if (ev.pointerId!==e.pointerId || selecionada!==lesao) return;
      ev.preventDefault();ev.stopPropagation();
      const [px,py]=vetor(ev);
      if(tipo==='giro'){
        if(Math.hypot(px,py)<4)return;
        const proximo=Math.atan2(py,px);
        valor+=Math.atan2(Math.sin(proximo-angulo),Math.cos(proximo-angulo))*180/Math.PI;
        angulo=proximo;
        aplicarAjusteDireto(lesao,tipo,valor);
      }else{
        const [lx,ly] = girarVetor(px-dx,py-dy,-rotacao);
        const [fx,fy] = fatoresDaCaixa(lx,ly,sx,sy,w,h,!ev.shiftKey);
        if (!ev.shiftKey) {
          // Mantém as dimensões atuais se Shift for solto durante o gesto.
          eixoX.value = String(inicialX); eixoY.value = String(inicialY);
          lesao.dataset.eixoX = eixoX.value; lesao.dataset.eixoY = eixoY.value;
          aplicarAjusteDireto(lesao,tipo,valor*fx);
        } else {
          lesao.dataset.tamanho = String(valor); tamanho.value = String(valor);
          eixoX.value = String(limitar(inicialX*fx,Number(eixoX.min),Number(eixoX.max)));
          eixoY.value = String(limitar(inicialY*fy,Number(eixoY.min),Number(eixoY.max)));
          lesao.dataset.eixoX = eixoX.value; lesao.dataset.eixoY = eixoY.value;
          atualizarVisual(lesao);
          atualizarValoresControles();
          atualizarRotuloDeMedidas(lesao);
        }
      }
    };
    const terminar=ev=>{
      if(ev.pointerId!==e.pointerId)return;
      botao.removeEventListener('pointermove',mover);
      for(const evt of ['pointerup','pointercancel','lostpointercapture'])botao.removeEventListener(evt,terminar);
      if(botao.hasPointerCapture(e.pointerId))botao.releasePointerCapture(e.pointerId);
    };
    botao.addEventListener('pointermove',mover);
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])botao.addEventListener(evt,terminar);
  }

  function iniciarMovimento(evento) {
    let lesao = evento.currentTarget;
    const camadaDoMovimento = lesao.closest("[data-camada-editor]");
    const superficial = lesao.dataset.nome === nomeSuperficial;
    let deslocamentoX = 0;
    let deslocamentoY = 0;
    if (superficial) {
      const area = camadaDoMovimento.getBoundingClientRect();
      const distancia = item => Math.hypot(
        area.left + Number(item.dataset.x) * area.width / 100 - evento.clientX,
        area.top + Number(item.dataset.y) * area.height / 100 - evento.clientY,
      );
      for (const foco of camadaDoMovimento.querySelectorAll('.lesao-editavel--superficial')) {
        if (distancia(foco) < distancia(lesao)) lesao = foco;
      }
      deslocamentoX = area.left + Number(lesao.dataset.x) * area.width / 100 - evento.clientX;
      deslocamentoY = area.top + Number(lesao.dataset.y) * area.height / 100 - evento.clientY;
    }
    selecionar(lesao);
    if (matchMedia('(max-width: 700px)').matches) definirControlesRecolhidos(true);
    evento.preventDefault();
    lesao.focus({ preventScroll: true });
    lesao.setPointerCapture(evento.pointerId);
    const inicio=[evento.clientX,evento.clientY];
    const mover = function (movimento) {
      const area = camadaDoMovimento.getBoundingClientRect();
      if (!area.width || !area.height) return;
      const x = (movimento.clientX + deslocamentoX - area.left) / area.width;
      const y = (movimento.clientY + deslocamentoY - area.top) / area.height;
      const margem = superficial ? 0 : 3;
      lesao.dataset.x = limitar(x * 100, margem, 100 - margem).toFixed(1);
      lesao.dataset.y = limitar(y * 100, margem, 100 - margem).toFixed(1);
      if (ehAdenomioseSagital(lesao)) vincularUtero(lesao);
      atualizarVisual(lesao);
      atualizarRotuloDeMedidas(lesao);
    };
    const terminar = function () {
      if (lesao.dataset.nome !== 'Ceco, apêndice e íleo terminal' && orgaosDaVista(camadaDoMovimento.dataset.camadaEditor)) lesao.dataset.orgao = orgaosDaVista(camadaDoMovimento.dataset.camadaEditor)?.localizar(Number(lesao.dataset.x), Number(lesao.dataset.y)) || '';
      if (['sagital','coronal'].includes(camadaDoMovimento.dataset.camadaEditor)) vincularUtero(lesao);
      lesao.removeEventListener("pointermove", mover);
      lesao.removeEventListener("pointerup", terminar);
      lesao.removeEventListener("pointercancel", terminar);
    };
    lesao.addEventListener("pointermove", mover);
    lesao.addEventListener("pointerup", terminar);
    lesao.addEventListener("pointercancel", terminar);
  }

  function aplicarControles() {
    if(window.endomapaParede?.geometriaEmEdicao()){
      window.endomapaParede.aplicarGeometria({giro:Number(giro.value),tamanho:Number(tamanho.value),eixoX:Number(eixoX.value),eixoY:Number(eixoY.value)});
      atualizarValoresControles();return;
    }
    if (!selecionada) return;
    selecionada.dataset.giro = giro.value;
    selecionada.dataset.tamanho = tamanho.value;
    selecionada.dataset.eixoX = eixoX.value;
    selecionada.dataset.eixoY = eixoY.value;
    atualizarVisual(selecionada);
    atualizarValoresControles();
  }

  function alterarGiro(passo) {
    if (!selecionada&&!window.endomapaParede?.geometriaEmEdicao()) return;
    giro.value = String(limitar(Number(giro.value) + passo, -180, 180));
    aplicarControles();
  }

  function alterarTamanho(passo) {
    if (!selecionada&&!window.endomapaParede?.geometriaEmEdicao()) return;
    if (Number(tamanho.min) < 40) passo = Math.sign(passo) * Number(tamanho.step);
    tamanho.value = String(limitar(Number(tamanho.value) + passo, Number(tamanho.min), Number(tamanho.max)));
    aplicarControles();
  }

  function aplicarMedidas(evento) {
    if (!selecionada) return;
    const campo = evento.currentTarget;
    campo.value = limparMedida(campo.value);
    // A montagem continua armazenando centímetros, inclusive para mapas antigos.
    atualizarDadosDaLegenda(selecionada,()=>{selecionada.dataset[`medida${campo.dataset.medida}`] = converterMedida(campo.value, unidadeMedidas === 'mm' ? 0.1 : 1);});
    atualizarRotuloDeMedidas(selecionada);
  }

  function criarRotuloDeMedidas(lesao) {
    const linha = document.createElement("span");
    linha.className = "linha-medida-editavel";
    linha.dataset.linhaId = lesao.dataset.id;
    linha.hidden = true;
    const rotulo = document.createElement("span");
    rotulo.className = "medida-lesao-editavel";
    rotulo.dataset.medidaId = lesao.dataset.id;
    rotulo.hidden = true;
    rotulo.setAttribute("aria-label", "Arraste para mover o nome e as medidas");
    rotulo.addEventListener("pointerdown", iniciarMovimentoDaMedida);
    rotulo.addEventListener("click", e => { if(rotulo.dataset.arrastou === "true"||rotulo.isContentEditable) return; editarLegenda(lesao,e); });
    camada.append(linha, rotulo);
    atualizarRotuloDeMedidas(lesao);
  }

  function atualizarRotuloDeMedidas(lesao) {
    const camadaDaLesao = lesao.closest("[data-camada-editor]");
    const rotulo = camadaDaLesao?.querySelector(`[data-medida-id="${lesao.dataset.id}"]`);
    if (!rotulo) return;
    const linhas = linhasDoRotulo(lesao);
    if(rotulo.isContentEditable)return;
    rotulo.textContent = linhas.join("\n");
    rotulo.hidden = !linhas.length;
    rotulo.style.left = `${lesao.dataset.medidaX}%`;
    rotulo.style.top = `${lesao.dataset.medidaY}%`;
    if(ehIntestinal(lesao)&&camadaDaLesao.clientWidth&&linhas.length){
      const margem=100*(rotulo.offsetWidth/2+6)/camadaDaLesao.clientWidth;
      const altura=100*(rotulo.offsetHeight+6)/camadaDaLesao.clientHeight;
      lesao.dataset.medidaX=String(limitar(Number(lesao.dataset.medidaX),Math.min(50,margem),Math.max(50,100-margem)));
      lesao.dataset.medidaY=String(limitar(Number(lesao.dataset.medidaY),1,Math.max(1,100-altura)));
      rotulo.style.left=lesao.dataset.medidaX+'%';rotulo.style.top=lesao.dataset.medidaY+'%';
    }
    atualizarLinhaDeMedida(lesao, Boolean(linhas.length));
  }

  function mesmoGrupoDeFocos(lesao, item) {
    return (ehFoliculo(lesao) && ehFoliculo(item)) ||
      (lesao.dataset.nome === nomeSuperficial && item.dataset.nome === nomeSuperficial);
  }

  function ehFoliculo(lesao) {
    return normalizarNomeLesao(lesao.dataset.nome).toLocaleLowerCase('pt-BR') === 'folículo';
  }

  function ehLeiomioma(lesao) {
    return window.endocartaMiomaSubmucoso.ehMioma(lesao) || /^Leiomioma\b/i.test(normalizarNomeLesao(lesao.dataset.nome));
  }

  function atualizarDadosDaLegenda(lesao,alterar) {
    const personalizado=lesao.dataset.textoPersonalizado;
    const antes=personalizado!==undefined?linhasDoRotulo(lesao,undefined,true):null;
    alterar();
    if(antes)lesao.dataset.textoPersonalizado=window.endocartaSincronizarLegenda(personalizado,antes,linhasDoRotulo(lesao,undefined,true));
  }
  function ehAdenomioseSagital(lesao) {
    return /^Adenomiose (difusa|discreta) sagital$/.test(lesao.dataset.nome);
  }

  function linhasDoRotulo(lesao, grupo, automatico = false) {
    // Exportações usam a escolha capturada no clique, mesmo se o botão mudar depois.
    if (lesao.linhasAnastomose) return lesao.linhasAnastomose;
    if (!automatico && (lesao.anotacoesOcultas ?? anotacoesOcultas)) return [];
    if (!automatico && lesao.dataset.textoPersonalizado !== undefined) return lesao.dataset.textoPersonalizado.split("\n").filter(Boolean);
    let nome = (lesao.dataset.nomeNoMapa || "").trim();
    const itens = grupo || Array.from(lesao.closest?.('[data-camada-editor]')?.querySelectorAll('.lesao-editavel') || []);
    const primeiro = itens.find(item => mesmoGrupoDeFocos(lesao, item) && (item.dataset.nomeNoMapa || '').trim().toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'));
    if (ehLeiomioma(lesao)) {
      if (/^(?:[0-8]|2-5)$/.test(lesao.dataset.figo || '')) {
        nome = (nome || 'Leiomioma').replace(/\s*\(FIGO (?:[0-8]|2-5)\)/gi, '');
        nome = /Leiomioma\b/i.test(nome)
          ? nome.replace(/Leiomioma\b/i, `Leiomioma (FIGO ${lesao.dataset.figo})`)
          : `Leiomioma (FIGO ${lesao.dataset.figo}) ${nome}`;
      }
    } else if (primeiro && primeiro !== lesao) nome = '';
    const unidade = lesao.unidadeMedidas || unidadeMedidas;
    if(lesao.dataset.nome==='Istmocele')return [nome,...nomesMedidasIstmocele.map((titulo,i)=>{
      const v=lesao.dataset['medida'+(i+1)];return v?titulo+': '+formatarMedida(converterMedida(v,unidade==='mm'?10:1))+' '+unidade:'';
    })].filter(Boolean);
    const valores = [lesao.dataset.medida1, lesao.dataset.medida2, lesao.dataset.medida3]
      .filter(Boolean).map(valor => formatarMedida(converterMedida(valor, unidade === 'mm' ? 10 : 1)));
    const linhas=[nome, valores.length ? `${valores.join(" × ")} ${unidade}` : ""].filter(Boolean);
    if(ehIntestinal(lesao)){
      if(lesao.dataset.distanciaBordaAnal)linhas.push('Distância da borda anal: '+formatarMedida(lesao.dataset.distanciaBordaAnal)+' cm');
      if(lesao.dataset.extensaoCircunferencial)linhas.push('Extensão circunferencial: '+Number(lesao.dataset.extensaoCircunferencial.replace(',','.')).toLocaleString('pt-BR')+'%');
      if(lesao.dataset.profundidadeParietal)linhas.push('Profundidade de infiltração parietal: '+lesao.dataset.profundidadeParietal);
    }
    // Quebras explícitas mantêm o mesmo texto na tela e no PDF.
    return ehIntestinal(lesao)?linhas.flatMap(texto=>{
      const partes=[];let linha='';
      for(const palavra of texto.split(' ')){if(linha&&(linha+' '+palavra).length>35){partes.push(linha);linha=palavra}else linha+=(linha?' ':'')+palavra;}
      if(linha)partes.push(linha);return partes;
    }):linhas;
  }

  function editarLegenda(lesao,evento) {
    if(anotacoesOcultas){anotacoesOcultas=false;atualizarBotaoAnotacoes();}
    const el=lesao.closest("[data-camada-editor]")?.querySelector(`[data-medida-id="${lesao.dataset.id}"]`);
    window.endocartaEditarLegenda(el,lesao.dataset.textoPersonalizado??linhasDoRotulo(lesao).join("\n"),(valor,terminou,alterado)=>{if(alterado)lesao.dataset.textoPersonalizado=valor;if(terminou)atualizarRotuloDeMedidas(lesao);},evento);
  }
  function iniciarMovimentoDaMedida(evento) {
    const rotulo = evento.currentTarget;
    if(rotulo.isContentEditable){evento.stopPropagation();return;}
    const camadaDoMovimento = rotulo.closest("[data-camada-editor]");
    const lesao = camadaDoMovimento.querySelector(`[data-id="${rotulo.dataset.medidaId}"]`);
    if (!lesao) return;
    selecionar(lesao);
    evento.preventDefault();
    rotulo.dataset.arrastou = "false"; const inicio = [evento.clientX, evento.clientY];
    rotulo.setPointerCapture(evento.pointerId);
    const mover = function (movimento) {
      if(Math.hypot(movimento.clientX-inicio[0],movimento.clientY-inicio[1])<5)return;rotulo.dataset.arrastou="true";
      const area = camadaDoMovimento.getBoundingClientRect();
      if (!area.width || !area.height) return;
      lesao.dataset.medidaX = limitar(((movimento.clientX - area.left) / area.width) * 100, 4, 96).toFixed(1);
      lesao.dataset.medidaY = limitar(((movimento.clientY - area.top) / area.height) * 100, 4, 96).toFixed(1);
      atualizarRotuloDeMedidas(lesao);
    };
    const terminar = function () {
      rotulo.removeEventListener("pointermove", mover);
      rotulo.removeEventListener("pointerup", terminar);
      rotulo.removeEventListener("pointercancel", terminar);
    };
    rotulo.addEventListener("pointermove", mover);
    rotulo.addEventListener("pointerup", terminar);
    rotulo.addEventListener("pointercancel", terminar);
  }

  function pontaDaIndicacao(lesao, largura, altura) {
    const g = geometriaDaLesao(lesao, largura, altura);
    const nome = lesao.dataset.nome || '';
    if (!/^Adenomiose (difusa|discreta) (sagital|coronal)$/.test(nome)) return { x: largura * Number(lesao.dataset.x) / 100, y: altura * Number(lesao.dataset.y) / 100 };
    // Ponto dentro da trama, em vez do centro transparente da cavidade.
    const sagital = nome.endsWith('sagital');
    const dx = g.largura * (sagital ? 0.12 : 0);
    const dy = g.altura * (sagital ? -0.21 : -0.32);
    return { x: g.x + dx * Math.cos(g.giro) - dy * Math.sin(g.giro), y: g.y + dx * Math.sin(g.giro) + dy * Math.cos(g.giro) };
  }

  function atualizarLinhaDeMedida(lesao, visivel) {
    const camadaDaLesao = lesao.closest("[data-camada-editor]");
    const linha = camadaDaLesao?.querySelector(`[data-linha-id="${lesao.dataset.id}"]`);
    if (!linha) return;
    linha.hidden = !visivel;
    if (!visivel) return;
    const area = camadaDaLesao.getBoundingClientRect();
    const ponta = pontaDaIndicacao(lesao, area.width, area.height);
    const inicioX = ponta.x;
    const inicioY = ponta.y;
    const fimX = area.width * Number(lesao.dataset.medidaX) / 100;
    const fimY = area.height * Number(lesao.dataset.medidaY) / 100;
    const distancia = Math.hypot(fimX - inicioX, fimY - inicioY);
    const angulo = Math.atan2(fimY - inicioY, fimX - inicioX) * 180 / Math.PI;
    linha.style.left = `${inicioX}px`;
    linha.style.top = `${inicioY}px`;
    linha.style.width = `${distancia}px`;
    linha.style.transform = `rotate(${angulo}deg)`;
  }

  window.addEventListener('endocarta:istmocele-pronta',atualizarTodasAsLinhas);
  function atualizarTodasAsLinhas() {
    document.querySelectorAll("[data-camada-editor] .lesao-editavel").forEach(function (lesao) {
      if(lesao.dataset.nome==='Istmocele')atualizarVisual(lesao);
      atualizarRotuloDeMedidas(lesao);
    });
    atualizarAlcasDiretas();
  }

  function limparMedida(valor) {
    const partes = String(valor).replace(".", ",").replace(/[^0-9,]/g, "").split(",");
    return partes.length > 1 ? `${partes.shift()},${partes.join("").slice(0, 2)}` : partes[0];
  }

  function converterMedida(valor, fator) {
    if (!valor || fator === 1) return valor;
    const numero = Number(String(valor).replace(',', '.'));
    return Number.isFinite(numero) ? String(Number((numero * fator).toFixed(8))).replace('.', ',') : valor;
  }

  function formatarMedida(valor) {
    const numero = Number(String(valor).replace(",", "."));
    if (!Number.isFinite(numero)) return valor;
    return numero.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }

  function atualizarVisual(lesao) {
    afastarDaIdentificacao(lesao);
    lesao.querySelector('img').style.opacity = String(opacidadeLesao(lesao.dataset));
    lesao.classList.toggle("lesao-editavel--superficial", lesao.dataset.nome === nomeSuperficial);
    lesao.style.left = `${lesao.dataset.x}%`;
    lesao.style.top = `${lesao.dataset.y}%`;
    lesao.style.setProperty("--giro-editor", `${lesao.dataset.giro}deg`);
    lesao.style.setProperty("--tamanho-editor", Number(lesao.dataset.tamanho) / 100);
    lesao.style.setProperty("--escala-x-editor", Number(lesao.dataset.eixoX) / 100);
    lesao.style.setProperty("--escala-y-editor", Number(lesao.dataset.eixoY) / 100);
    if(lesao.dataset.nome==='Istmocele')window.endocartaIstmocele.atualizar(lesao);
    if (lesao === selecionada) atualizarAlcasDiretas();
    if (lesao.isConnected && ehAdenomioseSagital(lesao)) atualizarAdenomioseSagital(lesao);
  }

  function afastarDaIdentificacao(lesao) {
    const camadaDaLesao = lesao.closest('[data-camada-editor]');
    const mapa = camadaDaLesao?.closest('[data-mapa-editor]');
    const largura = camadaDaLesao?.clientWidth;
    const altura = camadaDaLesao?.clientHeight;
    if (!mapa || !largura || !altura) return;
    const zonas = zonasDeIdentificacao(mapa, camadaDaLesao);
    if (!zonas.length) return;
    const g = geometriaDaLesao(lesao, largura, altura);
    const c = Math.abs(Math.cos(g.giro)), s = Math.abs(Math.sin(g.giro));
    const rx = (g.largura * c + g.altura * s) / 2 / largura;
    const ry = (g.largura * s + g.altura * c) / 2 / altura;
    const x = g.x / largura, y = g.y / altura;
    const livres = (px, py) => zonas.every(z =>
      px + rx <= z.x || px - rx >= z.x + z.w ||
      py + ry <= z.y || py - ry >= z.y + z.h);
    if (livres(x, y)) return;
    const xs = [x, ...zonas.flatMap(z => [z.x - rx - .002, z.x + z.w + rx + .002])];
    const ys = [y, ...zonas.flatMap(z => [z.y - ry - .002, z.y + z.h + ry + .002])];
    const opcoes = xs.flatMap(px => ys.map(py => ({ px, py })))
      .filter(({ px, py }) => px >= 0 && px <= 1 && py >= 0 && py <= 1 && livres(px, py));
    const distancia = ({ px, py }) => Math.hypot((px - x) * largura, (py - y) * altura);
    opcoes.sort((a, b) => distancia(a) - distancia(b));
    if (!opcoes.length) return;
    lesao.dataset.x = String(opcoes[0].px * 100);
    lesao.dataset.y = String(opcoes[0].py * 100);
  }

  function atualizarAdenomioseSagital(lesao) {
    const imagem = lesao.querySelector('img');
    const anterior = lesao.querySelector('canvas');
    const angulo = window.endomapaUtero?.estado().angulo;
    const dados = lesao.dataset;
    if (!angulo || dados.uteroX === undefined || !imagem.naturalWidth) {
      anterior?.remove();
      imagem.style.visibility = '';
      return;
    }
    const geometria = geometriaDaLesao(lesao, 1087, 1447);
    geometria.x = Number(dados.uteroX);
    geometria.y = Number(dados.uteroY);
    geometria.giro -= angulo * Math.PI / 180;
    const tela = window.endomapaUtero.desenharLesaoNoCorpo(ctx => desenharLesao(ctx, imagem, lesao, geometria));
    if (!tela) return;
    const escalaX = Number(dados.tamanho) * Number(dados.eixoX) / 10000;
    const escalaY = Number(dados.tamanho) * Number(dados.eixoY) / 10000;
    Object.assign(tela.style, {
      position: 'absolute', left: '50%', top: '50%', width: `${100 / 0.13}%`,
      height: 'auto', pointerEvents: 'none',
      transform: `translate(-50%, -50%) scale(${1 / escalaX}, ${1 / escalaY}) rotate(${-Number(dados.giro)}deg) translate(${50 - Number(dados.x)}%, ${50 - Number(dados.y)}%)`,
    });
    imagem.style.visibility = 'hidden';
    if (anterior) anterior.replaceWith(tela);
    else lesao.append(tela);
  }

  function atualizarValoresControles() {
    document.querySelector("[data-valor-giro]").textContent = `${giro.value}°`;
    document.querySelector("[data-valor-tamanho]").textContent = `${tamanho.value}%`;
    document.querySelector("[data-valor-eixo-x]").textContent = `${eixoX.value}%`;
    document.querySelector("[data-valor-eixo-y]").textContent = `${eixoY.value}%`;
  }

  function removerSelecionada() {
    if (!selecionada) return;
    const nome = selecionada.dataset.nome;
    if(selecionada.dataset.paredePar)window.endomapaParede?.removerPar(selecionada.dataset.paredePar);
    camada.querySelector(`[data-medida-id="${selecionada.dataset.id}"]`)?.remove();
    camada.querySelector(`[data-linha-id="${selecionada.dataset.id}"]`)?.remove();
    selecionada.remove();
    window.endocartaAtualizarLogoCoronal?.();
    atualizarTodasAsLinhas();
    selecionada = null;
    controles.hidden = true;
    mostrar(`${nome.replace("Mioma submucoso", "Leiomioma")} excluída do mapa.`);
  }

  function limparMapa() {
    window.endocartaAnastomoses.limpar(vistaAtiva);
    if (vistaAtiva === 'coronal') window.endomapaUteroCoronal?.restaurar();
    if (vistaAtiva === 'parede-abdominal') window.endomapaParede?.restaurar();
    orgaosDaVista(vistaAtiva)?.restaurar();
    if (ehVistaSagital(vistaAtiva)) uteroDaVista(vistaAtiva)?.restaurar();
    if (vistaAtiva === vistaFalha) window.endocartaFalhaPeritoneal.restaurar();
    window.endomapaTubas?.restaurar(vistaAtiva);
    const caneta = canetas.get(vistaAtiva);
    if (caneta) {
      caneta.limparBorracha();
      finalizarTraco(caneta); caneta.tracos.length = 0; redesenharCaneta(caneta); caneta.atualizar();
    }
    documento?.limpar(vistaAtiva);
    window.endocartaManto?.restaurar(vistaAtiva);
    for (const item of [...camada.children]) if (!item.hasAttribute('data-manto-serosa')) item.remove();
    window.endocartaAtualizarLogoCoronal?.();
    selecionada = null;
    atualizarAlcasDiretas();
    controles.hidden = true;
    selecoesPorVista.delete(vistaAtiva);
    mostrar(`Vista ${nomeDaVista(vistaAtiva)} limpa. Escolha uma lesão para começar novamente.`);
  }

  window.addEventListener('endomapa:excluir-par-parede',evento=>{
    const alvo=Array.from(document.querySelectorAll('[data-camada-editor="parede-abdominal"] .lesao-editavel')).find(l=>l.dataset.paredePar===evento.detail);
    if(alvo){selecionar(alvo);removerSelecionada();}else window.endomapaParede?.removerPar(evento.detail);
  });
  window.addEventListener('endomapa:selecionar-par-parede',evento=>{
    const alvo=Array.from(document.querySelectorAll('[data-camada-editor="parede-abdominal"] .lesao-editavel')).find(l=>l.dataset.paredePar===evento.detail);
    if(alvo){selecionar(alvo);definirControlesRecolhidos(false);window.endomapaParede?.editarNoPainel(true);atualizarAlcasDiretas();}
  });

  function mostrar(texto) { mensagem.textContent = texto; }
  function normalizarNomeLesao(nome) {
    if (/^aderência v[ée]sico[ -]?uterina$/i.test(nome || '')) return 'Aderência vesicouterina';
    const submucoso=/^mioma submucoso( [123])?$/i.exec(String(nome||''));
    if(submucoso)return 'Mioma submucoso'+(submucoso[1]||'');
    return String(nome||'').replace(/\bmiomas?\b/gi,m=>m.toLowerCase().endsWith('s')?'Leiomiomas':'Leiomioma').replace(/^Adenomiose 1$/i,'Adenomiose').replace(/Leiomioma endocavitário/gi,'Leiomioma 4').replace(/Leiomioma pediculado/gi,'Leiomioma 5');
  }
  function vincularUtero(lesao) {
    if (lesao.dataset.nome === 'Ceco, apêndice e íleo terminal') { delete lesao.dataset.uteroX; delete lesao.dataset.uteroY; return; }

    const vista=lesao.closest('[data-camada-editor]')?.dataset.camadaEditor || vistaAtiva;
    const p = lesao.dataset.nome === nomeSuperficial ? null : uteroDaVista(vista)?.vincular(Number(lesao.dataset.x), Number(lesao.dataset.y));
    if(p){lesao.dataset.uteroX=String(p.x);lesao.dataset.uteroY=String(p.y)}
    else {delete lesao.dataset.uteroX;delete lesao.dataset.uteroY;}
  }
  function uteroDaVista(vista) { return vista==='coronal'?window.endomapaUteroCoronal:vista==='sagital'?window.endomapaUtero:vista===vistaFalha?window.endocartaFalhaPeritoneal?.utero:null; }
  function orgaosDaVista(vista) { return window.endomapaOrgaos?.paraVista?.(vista)||(vista==='coronal'?window.endomapaOrgaos:null); }
  function fotografarOrgaos(vista, divulgacao = false) { return window.endocartaColoSagital?.fotografar(vista) || window.endocartaTamanhoOrgaos?.fotografar(vista, divulgacao === true)||window.endocartaFalhaPeritoneal.fotografar(vista)||window.endomapaParede?.fotografar(vista)||window.endomapaUteroCoronal?.fotografar(vista)||window.endomapaTubas?.fotografar(vista)||window.endomapaUtero?.fotografar(vista)||orgaosDaVista(vista)?.fotografar(vista); }
  window.addEventListener('endomapa:movimentar-parede',()=>{ativarVista('parede-abdominal');definirCaneta(null);controles.hidden=true;});
  document.querySelector('[data-inserir-lesao-uterina]')?.addEventListener('click', () => {
    if (!window.endocartaManto?.inserir(vistaAtiva)) mostrar('Escolha a vista coronal ou sagital e aguarde o carregamento do mapa.');
  });
  window.addEventListener('endocarta:antes-editar-lesao-uterina', registrarPasso);
  window.addEventListener('endocarta:manto-alterado', () => atualizarBotoesExportacao());
  window.addEventListener('endocarta:editar-manto',evento=>{
    window.endocartaManto.fechar();
    ativarVista(evento.detail);
    definirCaneta(null);
    selecionada?.classList.remove('lesao-editavel--selecionada');
    selecionada = null;
    controles.hidden=true;
    atualizarAlcasDiretas();
    window.endomapaTubas?.desativar();
    uteroDaVista(evento.detail)?.desativar();
    orgaosDaVista(evento.detail)?.desativar();
    mostrar('Arraste I e T para ajustar o início e o término do segmento selecionado.');
  });
  window.addEventListener('endomapa:alterar-tubas',()=>{definirCaneta(null);controles.hidden=true;});
  window.addEventListener('endomapa:movimentar-utero',evento=>{
    const vista=evento.detail?.vista||'sagital';
    ativarVista(vista);definirCaneta(null);controles.hidden=true;
    document.querySelectorAll(`[data-camada-editor="${vista}"] .lesao-editavel`).forEach(vincularUtero);
    mostrar('Arraste o corpo do útero. Toque novamente em Movimentar útero para voltar a ajustar lesões.');
  });
  window.addEventListener('endomapa:utero-movido',evento=>{
    const vista=evento.detail?.vista||'sagital',w=vista==='coronal'?1086:1087,h=vista==='coronal'?1448:1447;
    const variacao = Number(evento.detail?.depois) - Number(evento.detail?.antes);
    document.querySelectorAll(`[data-camada-editor="${vista}"] .lesao-editavel`).forEach(l=>{
      if(l.dataset.uteroX===undefined)return;
      const p=uteroDaVista(vista).posicao(Number(l.dataset.uteroX),Number(l.dataset.uteroY));
      if(!p)return;l.dataset.x=String(limitar(p.x*100/w,0,100));l.dataset.y=String(limitar(p.y*100/h,0,100));
      if (vista === 'sagital' && ehAdenomioseSagital(l) && Number.isFinite(variacao)) {
        l.dataset.giro = String(Number(l.dataset.giro) + variacao);
      }
      if(vista==='sagital'&&Number.isFinite(variacao)&&/^DIU\b/.test(l.dataset.nome||'')){
        l.dataset.giro=String(window.endomapaUtero.orientar(Number(l.dataset.uteroX),Number(l.dataset.uteroY),Number(l.dataset.giro),evento.detail.antes,evento.detail.depois));
      }
      atualizarVisual(l);atualizarRotuloDeMedidas(l);
    });
  });
  window.addEventListener('endomapa:alterar-trajeto-ureteres', evento => {
    ativarVista(evento.detail.vista); definirCaneta(null); controles.hidden = true;
  });
  window.addEventListener('endomapa:movimentar-ovarios', evento => {
    const vista=evento.detail?.vista||'coronal';
    ativarVista(vista); definirCaneta(null); controles.hidden = true;
    document.querySelectorAll(`[data-camada-editor="${vista}"] .lesao-editavel`).forEach(l => {
      if (l.dataset.nome !== 'Ceco, apêndice e íleo terminal' && !l.dataset.orgao) l.dataset.orgao = orgaosDaVista(vista).localizar(Number(l.dataset.x), Number(l.dataset.y)) || '';
    });
    mostrar('Arraste um ovário. Toque novamente em Movimentar ovários para voltar a ajustar lesões.');
  });
  window.addEventListener('endomapa:ovario-movido', e => {
    const {lado,antes,depois,vista='coronal'} = e.detail;
    document.querySelectorAll(`[data-camada-editor="${vista}"] .lesao-editavel`).forEach(l => {
      if (l.dataset.orgao !== lado) return;
      l.dataset.x = String(limitar(Number(l.dataset.x)+(depois.x-antes.x)*100/1086,0,100));
      l.dataset.y = String(limitar(Number(l.dataset.y)+(depois.y-antes.y)*100/1448,0,100));
      atualizarVisual(l); atualizarRotuloDeMedidas(l);
    });
  });
  function limitar(valor, minimo, maximo) { return Math.min(maximo, Math.max(minimo, valor)); }

  function fotografarLesoes(camadaDaCaptura = camada) {
    window.endocartaMiomaSubmucoso?.sincronizar(camadaDaCaptura.dataset.camadaEditor);
    // O desenho e suas máscaras precisam pertencer ao mesmo instante do editor.
    const fotos = Array.from(camadaDaCaptura.querySelectorAll(".lesao-editavel"), function (lesao) {
      return { dataset: { ...lesao.dataset }, src: lesao.querySelector("img").src, anotacoesOcultas, unidadeMedidas,
        imagemRecortadaPeloUtero: ehAdenomioseSagital(lesao) ? lesao.querySelector('canvas') : null,
        estiloRotulo: fotografarEstiloRotulo(lesao, camadaDaCaptura) };
    });
    fotos.mantoSerosa = window.endocartaManto?.fotografar(camadaDaCaptura.dataset.camadaEditor);
    fotos.vistaMioma=camadaDaCaptura.dataset.camadaEditor;
    fotos.configMioma=window.endocartaMiomaSubmucoso?.configurarVista(fotos.vistaMioma);
    // Cópias também podem ser inseridas no final do DOM; a captura segue a camada visual.
    fotos.sort((a, b) => Number(b.dataset.ordemCamada === 'tras') - Number(a.dataset.ordemCamada === 'tras'));
    if (fotos.some(l => l.dataset.ordemCamada === 'tras')) fotos.frenteOrgaos = window.endocartaOrdemLesoes?.fotografar(camadaDaCaptura.dataset.camadaEditor);
    return fotos;
  }

  function fotografarEstiloRotulo(lesao, camadaDaCaptura) {
    const rotulo = camadaDaCaptura.querySelector(`[data-medida-id="${lesao.dataset.id}"]`);
    if (!rotulo) return null;
    return fotografarEstilo(rotulo,camadaDaCaptura);
  }

  function fotografarEstilo(rotulo,camadaDaCaptura){
    const estilo = getComputedStyle(rotulo);
    // Vistas ocultas usam a largura da vista visível, sem trocar a tela do usuário.
    const largura = camadaDaCaptura.getBoundingClientRect().width || camada.getBoundingClientRect().width;
    return {
      largura, familia: estilo.fontFamily, peso: estilo.fontWeight,
      fonte: parseFloat(estilo.fontSize), alturaLinha: parseFloat(estilo.lineHeight),
      margemX: parseFloat(estilo.paddingLeft), margemY: parseFloat(estilo.paddingTop),
      raio: parseFloat(estilo.borderTopLeftRadius), cor: estilo.color, fundo: estilo.backgroundColor,
    };
  }

  window.endocartaIdentidade?.configurar(vista=>{
    if(vista!==vistaAtiva)ativarVista(vista,false);
    selecionada?.classList.remove('lesao-editavel--selecionada');selecionada=null;selecoesPorVista.delete(vistaAtiva);controles.hidden=true;
    window.endocartaAnastomoses.desativar(vistaAtiva);atualizarAlcasDiretas();
  },()=>exportacaoEmAndamento||window.endomapaHistoricoManual?.ocupado());
  function capturarMontagemEditavel() {
    const vistas = {};
    mapasManuais.forEach(mapa => {
      const vista = mapa.dataset.mapaEditor;
      vistas[vista] = {
        identidade: window.endocartaIdentidade?.capturar(vista),
        anastomoses: window.endocartaAnastomoses.capturar(vista),
        lados: window.endomapaLados?.ativo(vista),
        ovarios: orgaosDaVista(vista)?.estado(),
        ureteres: orgaosDaVista(vista)?.ureteres(),
        trajetoUreteres: orgaosDaVista(vista)?.trajetoUreteres(),
        mantoSerosa: window.endocartaManto?.estado(vista),
        utero: uteroDaVista(vista)?.estado(),
        tubas: window.endomapaTubas?.estado(vista),
        parede: vista === 'parede-abdominal' ? window.endomapaParede?.estado() : undefined,
        falhaPeritoneal: vista === vistaFalha ? window.endocartaFalhaPeritoneal.estado() : undefined,
        lesoes: fotografarLesoes(mapa.querySelector('[data-camada-editor]')).map(lesao => {
          const dados = { ...lesao.dataset }; delete dados.id;
          const src = dados.imagemImportada === 'true' ? lesao.src : new URL(lesao.src, document.baseURI).pathname.replace(/^\//, '');
          return { src, dados };
        }),
        tracos: JSON.parse(JSON.stringify(canetas.get(vista).tracos)),
      };
    });
    return { versao: 1, coloSagital: window.endocartaColoSagital?.estado(), tamanhosOrgaos: window.endocartaTamanhoOrgaos?.capturar(), anotacoesOcultas, histerectomia: window.endocartaHisterectomias.capturar(), especialSagital: incluirSagital.checked, especialCoronal: incluirCoronalAbdominal.checked, documento: documento?.capturar(), escalaCinza: Boolean(opcaoEscalaCinza?.checked), transparenciaCinza: obterTransparenciaCinza(), escolha: document.querySelector('input[name="vistas-editor"]:checked')?.value || 'coronal', especial: document.querySelector('[data-mapa-especial]').value==='malformacoes-mullerianas' ? window.endocartaMullerianas.vista() : document.querySelector('[data-mapa-especial]').value, hidrosalpinge: document.querySelector('[data-lado-hidrosalpinge]')?.value || 'hidrosalpinge-direita', ativa: vistaAtiva, vistas };
  }

  function chaveModelo(src, nome) {
    // Os focos superficiais reaproveitam a imagem retrocervical.
    if (window.endocartaImagensEditor?.imagemValida(src)) return `${src}#${nome}`;
    return nome === nomeSuperficial ? `${src}#superficial` : src;
  }

  function validarMontagemEditavel(montagem) {
    // O histórico guarda o caminho sem a versão de cache. Compara no mesmo formato,
    // somente contra imagens conhecidas; ao reabrir usa a URL atual da biblioteca.
    documento?.validar(montagem?.documento);
    window.endocartaTamanhoOrgaos?.validar(montagem?.tamanhosOrgaos);
    const modelos = new Map(Array.from(document.querySelectorAll('[data-modelo]'), botao => [
      chaveModelo(new URL(botao.dataset.modelo, document.baseURI).pathname.replace(/^\//, ''), botao.dataset.nome), botao.dataset,
    ]));
    const aderenciaEntrelacada = modelos.get('assets/lesoes/aderencia-vesicouterina-entrelacada-v11.png');
    if (aderenciaEntrelacada) {
      for (const versao of ['v8','v9-hd']) {
        const anterior = `assets/lesoes/aderencia-vesicouterina-entrelacada-${versao}.png`;
        modelos.set(anterior,{ ...aderenciaEntrelacada, modelo:anterior, nome:'Aderências entrelaçadas entre útero e bexiga' });
      }
      for (const [versao,proporcao] of [['v3','1.6666666666666667'],['v7','1.52']]) {
        const anterior = `assets/lesoes/aderencia-vesicouterina-preta-${versao}.png`;
        modelos.set(anterior,{ ...aderenciaEntrelacada, modelo:anterior, nome:'Aderências entre útero e bexiga', proporcao });
      }
    }
    // Preserva as imagens e os ajustes das montagens anteriores.
    for (let i=1;i<=3;i++) {
      const src=`assets/lesoes/mioma-${i}-referencia.png`;
      modelos.set(src,{modelo:src,nome:`Leiomioma ${i}`,proporcao:'1',semRecorte:'true',tamanhoInicial:'65',giroInicial:'0',tamanhoMinimo:'5'});
    }
    const modeloParede = modelos.get('assets/lesoes/endometrioma-parede-v3.png');
    if (modeloParede) modelos.set('assets/lesoes/endometrioma-parede-v2.png', {...modeloParede,modelo:'assets/lesoes/endometrioma-parede-v2.png'});
    document.querySelectorAll('[data-modelo-sagital]').forEach(botao => {
      const d = botao.dataset;
      modelos.set(new URL(d.modeloSagital, document.baseURI).pathname.replace(/^\//, ''), {...d, modelo:d.modeloSagital, proporcao:d.proporcaoSagital});
    });
    const ids = mapasManuais.map(m => m.dataset.mapaEditor);
    const especiais = Array.from(document.querySelector('[data-mapa-especial]').options, o => o.value);
    especiais.push(...window.endocartaMullerianas.modelos.map(m=>m.id));
    especiais.splice(especiais.indexOf('malformacoes-mullerianas'),1);
    especiais.push('utero-retrofletido'); // Compatibilidade com montagens anteriores.
    const falhar = () => { throw new Error('Esta montagem contém dados incompatíveis. O mapa aberto foi preservado.'); };
    if (montagem?.versao !== 1 || !montagem.vistas || !['coronal','sagital','ambas','especiais'].includes(montagem.escolha) || !especiais.includes(montagem.especial) || !ids.includes(montagem.ativa)) falhar();
    window.endocartaHisterectomias.validar(montagem.histerectomia);
    window.endocartaColoSagital?.validar(montagem.coloSagital);
    const lados = ['hidrosalpinge-direita','hidrosalpinge-esquerda','hidrosalpinge-bilateral'];
    if(montagem.anotacoesOcultas!==undefined&&typeof montagem.anotacoesOcultas!=="boolean")falhar();
    if (montagem.escalaCinza !== undefined && typeof montagem.escalaCinza !== 'boolean') falhar();
    if (montagem.transparenciaCinza !== undefined && (!Number.isInteger(montagem.transparenciaCinza) || montagem.transparenciaCinza < 0 || montagem.transparenciaCinza > 100)) falhar();
    for (const chave of ['especialSagital', 'especialCoronal']) {
      if (montagem[chave] !== undefined && typeof montagem[chave] !== 'boolean') falhar();
    }
    if (montagem.hidrosalpinge !== undefined && !lados.includes(montagem.hidrosalpinge)) falhar();
    if (montagem.especial === 'hidrosalpinge' && !lados.includes(montagem.hidrosalpinge)) falhar();
    // Montagens anteriores à hidrosalpinge não possuem as três novas vistas.
    const vistas = { ...montagem.vistas };
    for (const id of ids.filter(id => id.startsWith("mulleriana-"))) if (!Object.hasOwn(vistas,id)) vistas[id]={lesoes:[],tracos:[]};
    for (const modelo of [...window.endocartaHisterectomias.modelos, ...window.endocartaHisterectomias.sagitais]) if (!Object.hasOwn(vistas, modelo.id)) vistas[modelo.id] = {lesoes:[],tracos:[]};
    // Mapas salvos antes do mapa abdominal continuam abrindo sem esta vista.
    if (!Object.hasOwn(vistas, 'ceco-apendice-ileo-diafragma')) vistas['ceco-apendice-ileo-diafragma'] = {lesoes:[],tracos:[]};
    if (!Object.hasOwn(vistas, 'parede-abdominal')) vistas['parede-abdominal'] = {lesoes:[],tracos:[]};
    if (!Object.hasOwn(vistas, vistaFalha)) vistas[vistaFalha] = {lesoes:[],tracos:[]};
    window.endocartaFalhaPeritoneal.validar(vistas[vistaFalha].falhaPeritoneal);
    window.endomapaParede?.validar(vistas['parede-abdominal']?.parede);
    for (const lado of lados) if (!Object.hasOwn(vistas, lado)) vistas[lado] = { lesoes: [], tracos: [] };
    // Valida tudo antes de remover a montagem aberta. Fontes vêm somente da biblioteca.
    for (const id of ids) {
      const vista = vistas[id];
      window.endocartaIdentidade?.validar(vista?.identidade);
      window.endocartaAnastomoses.validar(id,vista?.anastomoses);
      if (vista?.lados !== undefined && typeof vista.lados !== 'boolean') falhar();
      orgaosDaVista(id)?.validar(vista?.ovarios);
      orgaosDaVista(id)?.validarTrajeto(vista?.trajetoUreteres);
      if (orgaosDaVista(id) && vista?.ureteres !== undefined && typeof vista.ureteres !== 'boolean') falhar();
      window.endocartaManto?.validar(id,vista?.mantoSerosa);
      uteroDaVista(id)?.validar(vista?.utero);
      window.endomapaTubas?.validar(id,vista?.tubas);
      if (!vista || !Array.isArray(vista.lesoes) || vista.lesoes.length > 500 || !Array.isArray(vista.tracos) || vista.tracos.length > 2000) falhar();
      vista.lesoes.forEach(l => {
        if (!l.dados) falhar();
        if (l.dados.imagemImportada === 'true') {
          const item = window.endocartaImagensEditor?.modelo(l.src, l.dados.nome, Number(l.dados.proporcao));
          if (!item) falhar();
          modelos.set(chaveModelo(l.src, l.dados.nome), item);
        }
        if (!modelos.has(chaveModelo(l.src, l.dados.nome))) falhar();
        const transparencia = l.dados.transparencia;
        if (transparencia !== undefined && (typeof transparencia !== 'string' ||
            !/^(?:100|[1-9]?[0-9])$/.test(transparencia))) falhar();
        if (l.dados.apagamentos !== undefined) {
          let pontos; try { pontos = JSON.parse(l.dados.apagamentos); } catch { falhar(); }
          if (!Array.isArray(pontos) || pontos.length > 100000 || pontos.some(p => !Array.isArray(p) || p.length !== 4 || p.some(n => !Number.isFinite(n) || Math.abs(n) > 10000) || p[2] <= 0 || p[3] <= 0)) falhar();
        }
        for(const c of camposIntestinais){
          const v=l.dados[c];if(v===undefined)continue;
          if(typeof v!=='string'||v.length>40)falhar();
          if(c==='profundidadeParietal'){if(v!=="Muscular própria"&&!profundidadesIntestinais.includes(v))falhar();}
          else if(v&&(!numeroIntestinal(v)||Number(v.replace(',','.'))<0||(c==='extensaoCircunferencial'&&Number(v.replace(',','.'))>100)))falhar();
        }
        if(l.dados.miomaParede!==undefined||l.dados.miomaSentido!==undefined){
          if(!/^assets\/lesoes\/mioma-submucoso-[123]\.png$/.test(l.src)||!['','0','1','2'].includes(l.dados.miomaParede)||!['1','-1'].includes(l.dados.miomaSentido))falhar();
          if(id==='sagital'&&l.dados.miomaParede==='2')falhar();
        }
        if (l.dados.figo !== undefined && (typeof l.dados.figo !== 'string' || !/^(?:[0-8]|2-5)?$/.test(l.dados.figo))) falhar();
        if(l.dados.paredePar!==undefined&&(id!=='parede-abdominal'||!/^assets\/lesoes\/endometrioma-parede-v[23]\.png$/.test(l.src)||typeof l.dados.paredePar!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(l.dados.paredePar)))falhar();
        if (l.dados.orgao !== undefined && !['','esquerdo','direito'].includes(l.dados.orgao)) falhar();
        if (l.dados.uteroX !== undefined || l.dados.uteroY !== undefined) {
          if(!uteroDaVista(id)||!Number.isFinite(Number(l.dados.uteroX))||!Number.isFinite(Number(l.dados.uteroY))||Number(l.dados.uteroX)<0||Number(l.dados.uteroX)>1087||Number(l.dados.uteroY)<0||Number(l.dados.uteroY)>1447) falhar();
        }
        const istmocele=l.src==='assets/lesoes/istmocele-v9.png';
        if(istmocele&&!ehVistaSagital(id))falhar();
        for(const c of ['medida4','medida5'])if(l.dados[c]!==undefined&&(typeof l.dados[c]!=='string'||l.dados[c].length>40))falhar();
        for (const [campo,min,max] of [['x',0,100],['y',0,100],['medidaX',0,100],['medidaY',0,100],['tamanho',modelos.get(chaveModelo(l.src, l.dados.nome)).tamanhoMinimo === '1' ? 1 : 5,limiteTamanhoLesao(l.dados.nome)],['giro',-180,180],['eixoX',istmocele?5:10,istmocele?400:300],['eixoY',istmocele?5:10,istmocele?400:300]]) {
          if (!Number.isFinite(Number(l.dados[campo])) || Number(l.dados[campo]) < min || Number(l.dados[campo]) > max) falhar();
        }
        for (const campo of ['nomeNoMapa','medida1','medida2','medida3']) if (typeof l.dados[campo] !== 'string' || l.dados[campo].length > 1000) falhar();
      });
      vista.tracos.forEach(t => {
        if (t.giroCaixa !== undefined && (!Number.isFinite(t.giroCaixa) || Math.abs(t.giroCaixa)>2*Math.PI)) falhar();
        if (!/^#[a-f0-9]{6}$/i.test(t.cor) || !Number.isFinite(t.largura) || t.largura < 1 || t.largura > 30 || !Array.isArray(t.pontos) || !t.pontos.length || t.pontos.length > 100000) falhar();
        if (t.tipo !== undefined && (!["livre","curvo","reto","elipse","circulo","retangulo","triangulo"].includes(t.tipo) || (t.tipo==="curvo" && !t.controles && t.pontos.length!==129) || (t.tipo==="reto" && t.pontos.length>2))) falhar();
        if (t.controles !== undefined && (t.tipo !== 'curvo' || !Array.isArray(t.controles) || t.controles.length < 2 || t.controles.length > 60
          || t.pontos.length !== (t.controles.length - 1)*16 + 1 || t.controles.some(p => !Array.isArray(p) || p.length !== 2 || p.some(n => !Number.isFinite(n) || n < 0 || n > 1)))) falhar();
        if(t.opacidade!==undefined&&(!Number.isFinite(t.opacidade)||t.opacidade<0||t.opacidade>1))falhar();
        if(t.preenchido!==undefined&&typeof t.preenchido!=="boolean")falhar();
        if (t.estilo !== undefined && !["continuo","pontilhado"].includes(t.estilo)) falhar();
        if (t.pontos.some(p => !Array.isArray(p) || p.length !== 2 || p.some(n => !Number.isFinite(n) || n < 0 || n > 1))) falhar();
      });
    }
    const parede=vistas['parede-abdominal'],pares=parede.lesoes.map(l=>l.dados.paredePar).filter(Boolean),axiais=[parede.parede?.axial,...(parede.parede?.axiais||[])].filter(a=>a?.parId).map(a=>a.parId);
    if(new Set(pares).size!==pares.length||pares.length!==axiais.length||pares.some(id=>!axiais.includes(id)))falhar();
    return { modelos, ids, vistas };
  }

  function restaurarMontagemEditavel(montagem, navegandoEdicao = false) {
    if (exportacaoEmAndamento) throw new Error('Aguarde a exportação terminar.');
    const { modelos, ids, vistas } = validarMontagemEditavel(montagem);
    window.endocartaAnastomoses.restaurar(vistas);
    restaurandoMontagem=true;
    try {
    window.endocartaIdentidade?.restaurar(vistas);
    window.endomapaLados?.restaurar(Object.fromEntries(ids.map(id => [id, vistas[id].lados])));
    ids.forEach(id=>window.dispatchEvent(new CustomEvent('endocarta:identidade-redesenhar',{detail:id})));
    if(window.endomapaOrgaos?.restaurarTodas)window.endomapaOrgaos.restaurarTodas(vistas);
    else window.endomapaOrgaos?.restaurar(vistas.coronal.ovarios,vistas.coronal.ureteres,vistas.coronal.trajetoUreteres);
    window.endocartaTamanhoOrgaos?.restaurar(montagem.tamanhosOrgaos);
    window.endomapaUtero?.restaurar(vistas.sagital.utero);
    window.endomapaUteroCoronal?.restaurar(vistas.coronal.utero);
    window.endomapaParede?.restaurar(vistas['parede-abdominal'].parede);
    uteroDaVista(vistaFalha)?.restaurar(vistas[vistaFalha].utero);
    window.endocartaFalhaPeritoneal.restaurar(vistas[vistaFalha].falhaPeritoneal);
    window.endomapaTubas?.restaurarTodas(vistas).catch(erro=>mostrar(erro.message));
    if (opcaoEscalaCinza) opcaoEscalaCinza.checked = montagem.escalaCinza === true;
    if (controleTransparenciaCinza) controleTransparenciaCinza.value = String(montagem.transparenciaCinza ?? 0);
    atualizarEscalaCinza();
    definirCaneta(null);
    if (!navegandoEdicao) {
      passosParaDesfazer.length = 0;
      passosParaRefazer.length = 0;
      estadoAposDesfazer = null;
      imagemCopiada = null;
    }
    selecionada = null; selecoesPorVista.clear();
    mapasManuais.forEach(mapa => {
      const camadaMapa = mapa.querySelector('[data-camada-editor]');
      for (const item of [...camadaMapa.children]) if (!item.hasAttribute('data-manto-serosa')) item.remove();
      window.endocartaManto?.restaurar(mapa.dataset.mapaEditor,vistas[mapa.dataset.mapaEditor].mantoSerosa);
      const c = canetas.get(mapa.dataset.mapaEditor); c.limparBorracha(); c.tracos = []; c.atualizar(); redesenharCaneta(c);
    });
    ids.forEach(id => {
      aplicarVistasManuais(id);
      vistas[id].lesoes.forEach(l => {
        const modelo = modelos.get(chaveModelo(l.src, l.dados.nome));
        const dados = {};
        if (l.dados.imagemImportada === 'true') dados.imagemImportada = 'true';
        if (l.dados.apagamentos !== undefined) dados.apagamentos = l.dados.apagamentos;
        if (l.dados.transparencia !== undefined) dados.transparencia = l.dados.transparencia;
        if(l.dados.paredePar!==undefined)dados.paredePar=l.dados.paredePar;
        if (['frente','tras'].includes(l.dados.ordemCamada)) dados.ordemCamada = l.dados.ordemCamada;
        if (l.dados.orgao !== undefined) dados.orgao = l.dados.orgao;
        if(l.dados.uteroX!==undefined){dados.uteroX=l.dados.uteroX;dados.uteroY=l.dados.uteroY;}
        for (const campo of ['x','y','medidaX','medidaY','tamanho','giro','eixoX','eixoY','nomeNoMapa','medida1','medida2','medida3']) dados[campo] = String(l.dados[campo]);
        for(const c of ['medida4','medida5'])if(l.dados[c]!==undefined)dados[c]=l.dados[c];
        for(const c of camposIntestinais)if(l.dados[c]!==undefined)dados[c]=l.dados[c];
        if (dados.profundidadeParietal === "Muscular própria") dados.profundidadeParietal = "Muscular";
        if (typeof l.dados.textoPersonalizado === "string") dados.textoPersonalizado = l.dados.textoPersonalizado.slice(0,1000);
        if (l.dados.figo !== undefined) dados.figo = l.dados.figo;
        if(l.dados.miomaParede!==undefined){dados.miomaParede=l.dados.miomaParede;dados.miomaSentido=l.dados.miomaSentido;}
        adicionarLesao(modelo.modelo, modelo.nome, modelo.proporcao, modelo.semRecorte, modelo.tamanhoInicial, modelo.giroInicial, modelo.tamanhoMinimo, dados);
      });
      const c = canetas.get(id); c.tracos = JSON.parse(JSON.stringify(vistas[id].tracos)); redesenharCaneta(c); c.atualizar();
    });
    anotacoesOcultas=Boolean(montagem.anotacoesOcultas);atualizarBotaoAnotacoes();
    const seletorEspecial=document.querySelector('[data-mapa-especial]');
    if(montagem.especial==='utero-retrofletido'&&!seletorEspecial.querySelector('[value="utero-retrofletido"]')) {
      const legado=document.createElement('option');legado.value='utero-retrofletido';
      legado.textContent='Útero retrofletido (mapa salvo)';legado.hidden=true;legado.disabled=true;seletorEspecial.append(legado);
    }
    if (window.endocartaMullerianas.selecionar(montagem.especial)) seletorEspecial.value='malformacoes-mullerianas';
    else seletorEspecial.value = montagem.especial;
    const histerectomia = montagem.especial === 'histerectomia' && !montagem.histerectomia?.plano &&
      montagem.especialSagital && (montagem.histerectomia?.ovarios ?? 'preservados') === 'preservados'
        ? { tipo: 'parcial', ovarios: 'preservados', ...montagem.histerectomia, plano: 'ambas' }
        : montagem.histerectomia;
    window.endocartaHisterectomias.restaurar(histerectomia);
    window.endocartaColoSagital?.restaurar(montagem.coloSagital);
    const ladoHidrosalpinge = document.querySelector('[data-lado-hidrosalpinge]');
    if (ladoHidrosalpinge) ladoHidrosalpinge.value = montagem.hidrosalpinge || 'hidrosalpinge-direita';
    incluirSagital.checked = montagem.especialSagital === true;
    incluirCoronalAbdominal.checked = montagem.especialCoronal === true;
    document.querySelector(`input[name="vistas-editor"][value="${montagem.escolha}"]`).checked = true;
    aplicarVistasManuais(montagem.escolha); ativarVista(montagem.ativa);
    documento?.restaurar(montagem.documento);
    documento?.ativar(vistaAtiva);
    controles.hidden = !selecionada;
    mostrar('Montagem aberta. Você pode continuar editando.');
    } finally {restaurandoMontagem=false; atualizarAlcasDiretas(); window.endocartaAtualizarLogoCoronal?.();}
  }

  function paisagemTemConteudo() {
    return vistasDaPaisagem().some(vista => {
      const mapa = mapasManuais.find(item => item.dataset.mapaEditor === vista);
      return window.endocartaHisterectomias.ehSagital(vista) || ehVistaAbdominal(vista) || vista === vistaFalha ||
        window.endocartaTamanhoOrgaos?.alterada(vista) || window.endocartaAnastomoses.tem(vista) ||
        mapa.querySelector(".lesao-editavel") || window.endocartaManto?.estado(vista) || canetas.get(vista)?.tracos.length ||
        documento?.temTexto(vista) || fotografarOrgaos(vista);
    });
  }
  function vistaTemConteudo() {
    if (window.endocartaHisterectomias.ehSagital(vistaAtiva)) return true;
    return !(!window.endocartaManto?.estado(vistaAtiva) && !window.endocartaTamanhoOrgaos?.alterada(vistaAtiva) && !window.endocartaAnastomoses.tem(vistaAtiva) && !camada.querySelector(".lesao-editavel") && !canetas.get(vistaAtiva)?.tracos.length && !documento?.temTexto(vistaAtiva) && !orgaosDaVista(vistaAtiva)?.alterado(vistaAtiva) && !window.endomapaUtero?.alterado(vistaAtiva) && !window.endomapaUteroCoronal?.alterado(vistaAtiva) && !window.endomapaTubas?.alterado(vistaAtiva) && vistaAtiva !== 'parede-abdominal' && vistaAtiva !== vistaFalha);
  }

  function conferirIdentificacaoParaExportar() {
    const campos = documento?.capturar()?.cabecalho?.campos || [];
    if (!campos.some(campo => campo.valor.trim())) return true;

    const cfg = window.endomapaMedico?.configuracoes;
    const nome = String(cfg?.nome_medico || '').trim().replace(/^dr(?:a)?\.?\s+/iu, '');
    const partesDoNome = nome.split(/\s+/).filter(parte =>
      !/^(?:da|das|de|do|dos|e)$/iu.test(parte) &&
      /^\p{L}{2,}(?:[-'’]\p{L}+)*$/u.test(parte)
    );
    const crm = String(cfg?.crm || '').trim();
    estadoMapa.hidden = false;
    if (partesDoNome.length < 2 || !/[0-9]/.test(crm)) {
      const janela = document.createElement('dialog');
      janela.className = 'config-dialog';
      janela.dataset.avisoIdentificacao = '';
      janela.setAttribute('aria-labelledby', 'titulo-aviso-identificacao');
      const corpo = document.createElement('div');
      corpo.className = 'config-form';
      const titulo = document.createElement('h2');
      titulo.id = 'titulo-aviso-identificacao';
      titulo.textContent = 'Identificação profissional';
      const aviso = document.createElement('p');
      aviso.className = 'config-intro';
      aviso.textContent = 'Em respeito à LGPD e para proteger os dados pessoais, o Endocarta exige o nome completo e o CRM do médico para copiar ou baixar um laudo com dados da paciente.';
      const orientacao = document.createElement('p');
      orientacao.className = 'config-intro';
      orientacao.textContent = 'Acesse as Configurações (engrenagem na parte superior da tela). Em Identificação profissional, preencha seu nome completo e CRM e toque em Salvar alterações. Depois, tente novamente.';
      const engrenagem = document.querySelector('.config-engrenagem');
      const atalho = document.createElement('button');
      atalho.type = 'button';
      atalho.className = 'botao';
      atalho.dataset.abrirConfiguracoesIdentificacao = '';
      atalho.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;width:100%';
      const icone = engrenagem?.querySelector('svg')?.cloneNode(true);
      if (icone) atalho.append(icone);
      atalho.append('Abrir Configurações');
      const fechar = document.createElement('button');
      fechar.type = 'button';
      fechar.className = 'botao botao--secundario';
      fechar.dataset.fecharAvisoIdentificacao = '';
      fechar.style.cssText = 'width:100%;margin-top:10px';
      fechar.textContent = 'Voltar ao mapa';
      const encerrar = () => { janela.close(); janela.remove(); };
      fechar.addEventListener('click', encerrar);
      janela.addEventListener('close', () => janela.remove(), { once: true });
      atalho.addEventListener('click', () => { encerrar(); engrenagem?.click(); });
      corpo.append(titulo, aviso, orientacao, atalho, fechar);
      janela.append(corpo);
      document.body.append(janela);
      estadoMapa.textContent = 'Preencha seu nome completo e CRM nas Configurações antes de exportar.';
      janela.showModal();
      return false;
    }
    if (podeExportarDivulgacao && exportarDivulgacao?.checked) {
      estadoMapa.textContent = 'Para exportar um mapa com dados da paciente, desmarque Exportar para divulga\u00e7\u00e3o para manter sua identifica\u00e7\u00e3o profissional.';
      return false;
    }
    return true;
  }

  async function copiarMontagemManual() {
    if (exportacaoEmAndamento || window.endomapaHistoricoManual?.ocupado()) return;
    if (!conferirIdentificacaoParaExportar()) return;
    estadoMapa.hidden = false;
    if (!(paisagemAtiva()?paisagemTemConteudo():vistaTemConteudo())) {
      estadoMapa.textContent = `Adicione pelo menos uma lesão, um texto ou um desenho à vista ${nomeDaVista(vistaAtiva)} antes de copiar a montagem.`;
      return;
    }
    if (!window.endocartaExportacoes?.copiar) {
      estadoMapa.textContent = 'Não foi possível carregar o controle de cópia. Atualize a página e tente novamente.';
      return;
    }
    const divulgacao = podeExportarDivulgacao && Boolean(exportarDivulgacao?.checked);
    definirExportacaoEmAndamento(true);
    estadoMapa.textContent = 'Preparando e registrando o mapa para copiar…';
    try {
      const registro = await window.endocartaExportacoes.copiar(async () => {
        const imagem = await capturarMapa({ formato: 'image/png', divulgacao, paisagem:paisagemAtiva() });
        const bytes = Uint8Array.from(atob(imagem.split(',')[1]), caractere => caractere.charCodeAt(0));
        return new Blob([bytes], { type: 'image/png' });
      });
      estadoMapa.textContent = 'Mapa copiado com sucesso! Cole como imagem no seu laudo ou em outro aplicativo compatível.';
      if (!registro.acionamentoConfirmado) estadoMapa.textContent += ' O mapa foi registrado, mas a confirmação da cópia está pendente.';
    } catch (erro) {
      estadoMapa.textContent = erro.message || 'Não foi possível copiar o mapa. Sua montagem continua no editor.';
    } finally {
      definirExportacaoEmAndamento(false);
    }
  }

  async function baixarMontagemManual(formato = 'png') {
    if (exportacaoEmAndamento) return;
    const vistaDaCaptura = vistaAtiva;
    const divulgacao = podeExportarDivulgacao && Boolean(exportarDivulgacao?.checked);
    if (!conferirIdentificacaoParaExportar()) return;
    estadoMapa.hidden = false;
    if (!(paisagemAtiva()?paisagemTemConteudo():vistaTemConteudo())) {
      estadoMapa.textContent = `Adicione pelo menos uma lesão, um texto ou um desenho à vista ${nomeDaVista(vistaDaCaptura)} antes de baixar a montagem.`;
      return;
    }
    definirExportacaoEmAndamento(true);
    estadoMapa.textContent = "Preparando a montagem com os nomes e as medidas…";
    try {
      const imagem = await capturarMapa({ formato: `image/${formato}`, qualidade: 0.95, fundoBranco: formato === 'jpeg', divulgacao, paisagem:paisagemAtiva() });
      const registro = await baixarArquivoRegistrado({ endereco: imagem, nome: `endocarta-${divulgacao ? "divulgacao" : "manual"}-${paisagemAtiva()?vistasDaPaisagem().join("-")+"-paisagem":vistaDaCaptura}.${formato === 'jpeg' ? 'jpg' : 'png'}`, formato, ferramenta: 'mapa' });
      estadoMapa.hidden = false;
      estadoMapa.textContent = divulgacao
        ? `Vista ${nomeDaVista(vistaDaCaptura)} preparada para divulgação, sem logo, marca-d’água e assinatura. Confira o arquivo nos downloads.`
        : `Vista ${nomeDaVista(vistaDaCaptura)} preparada. Confira o arquivo na pasta de downloads do seu aparelho.`;
      informarConfirmacaoPendente(registro);
    } catch (erro) {
      estadoMapa.hidden = false;
      estadoMapa.textContent = erro.exportacao ? erro.message : "Não foi possível preparar a montagem. Confira se as imagens carregaram e tente novamente. Seu mapa continua no editor.";
    } finally {
      definirExportacaoEmAndamento(false);
    }
  }

  async function baixarArquivoRegistrado(opcoes) {
    if (!window.endocartaExportacoes) {
      const erro = new Error('Não foi possível carregar o controle de exportação. O arquivo não foi liberado. Sua montagem continua aberta; confira a conexão e tente novamente.');
      erro.exportacao = true;
      throw erro;
    }
    estadoMapa.textContent = 'Confirmando o registro para liberar o arquivo…';
    return window.endocartaExportacoes.baixar(opcoes);
  }

  function informarConfirmacaoPendente(registro) {
    if (!registro.acionamentoConfirmado) estadoMapa.textContent += ' O arquivo foi liberado com registro, mas a confirmação de acionamento está pendente. Confira os downloads antes de tentar novamente.';
  }

  function definirExportacaoEmAndamento(ocupado) {
    exportacaoEmAndamento = ocupado;
    if (botaoBaixar) botaoBaixar.disabled = ocupado;
    if (botaoCopiar) botaoCopiar.disabled = ocupado;
    if (botaoJpeg) botaoJpeg.disabled = ocupado;
    if (botaoPdf) botaoPdf.disabled = ocupado;
    if (exportarDivulgacao) exportarDivulgacao.disabled = ocupado;document.querySelector("[data-exportar-paisagem]").disabled=ocupado;
    if (opcaoEscalaCinza) opcaoEscalaCinza.disabled = ocupado;
    if (controleTransparenciaCinza) controleTransparenciaCinza.disabled = ocupado || !opcaoEscalaCinza?.checked;
  }

  function obterFonteDaBase(camadaDaCaptura = camada, divulgacao = false) {
    const mapa = camadaDaCaptura.closest("[data-mapa-editor]");
    const base = mapa?.querySelector("[data-mapa-base], :scope > img");
    if (divulgacao) {
      // Não usar a base da clínica como alternativa se faltar a versão neutra.
      if (!base?.dataset.srcVisitante) throw new Error("Base neutra indisponível para divulgação.");
      return base.dataset.srcVisitante;
    }
    return base?.src || "assets/mapa-base-coronal.png";
  }

  function fotografarAssinatura(camadaDaCaptura = camada, opcoes = {}) {
    window.endocartaAtualizarLogoCoronal?.();
    const assinatura = camadaDaCaptura.closest("[data-mapa-editor]")?.querySelector("[data-assinatura-manual]");
    if (!assinatura || assinatura.hidden) return null;
    if (opcoes.semLogo || opcoes.semAssinatura) return window.endomapaFotografarIdentificacao(assinatura, opcoes);
    const copia = document.createElement("canvas");
    copia.width = assinatura.width;
    copia.height = assinatura.height;
    copia.getContext("2d").drawImage(assinatura, 0, 0);
    return copia;
  }

  async function baixarPdfManual() {
    await window.endocartaVisualizacaoUtero?.aguardar();
    if (window.endomapaTubas?.ocupado()) { mostrar('Aguarde o preparo das tubas.'); return; }
    if (exportacaoEmAndamento) return;
    if (window.endomapaHistoricoManual?.ocupado()) return;
    const escalaCinza = Boolean(opcaoEscalaCinza?.checked);
    const transparenciaCinza = obterTransparenciaCinza();
    const divulgacao = podeExportarDivulgacao && Boolean(exportarDivulgacao?.checked);
    const opcaoVistas = document.querySelector('input[name="vistas-editor"]:checked')?.value || vistaAtiva;
    const paisagem = paisagemAtiva();
    const vistas = paisagem ? vistasDaPaisagem(opcaoVistas) : vistasDaEscolha(opcaoVistas);
    const escolha = paisagem ? `${vistas.join('-')}-paisagem` : vistas.length > 1 && opcaoVistas === 'especiais' ? vistas.join('-') : resolverVista(opcaoVistas);
    if (!conferirIdentificacaoParaExportar()) return;
    estadoMapa.hidden = false;
    definirExportacaoEmAndamento(true);
    estadoMapa.textContent = "Preparando o PDF A4 com os nomes e as medidas…";
    try {
      // Todas as páginas conservam base, lesões e textos do instante do clique.
      // Não é preciso trocar a vista ativa nem alterar a montagem do usuário.
      const capturas = vistas.map(function (vista, indice) {
        const mapa = mapasManuais.find(function (item) { return item.dataset.mapaEditor === vista; });
        const camadaDaCaptura = mapa.querySelector("[data-camada-editor]");
        const semLogo = paisagem && indice === 0;
        const segundaPagina = paisagem && indice === 1;
        const base = obterFonteDaBase(camadaDaCaptura, divulgacao);
        const imagemBase = mapa.querySelector("[data-mapa-base]");
        const baseSemLogo = semLogo && !divulgacao && imagemBase?.dataset.srcClinica &&
          base === new URL(imagemBase.dataset.srcClinica, document.baseURI).href
          ? obterFonteDaBase(camadaDaCaptura, true) : null;
        return { vista, segundaPagina, semContatos: semLogo, baseSemLogo, identidadeContatos:window.endocartaIdentidade?.capturar(vista)?.endocarta, rotulosAnastomoses:window.endocartaAnastomoses.capturarRotulos(vista), anastomoses: window.endocartaAnastomoses.capturar(vista), orgaos: fotografarOrgaos(vista, divulgacao), documento: documento?.capturar(true), base, assinatura: divulgacao ? null : fotografarAssinatura(camadaDaCaptura, { semLogo, semAssinatura: segundaPagina }), lesoes: fotografarLesoes(camadaDaCaptura), caneta: fotografarCaneta(camadaDaCaptura) };
      });
      if (!capturas.some(function (captura) { return window.endocartaHisterectomias.ehSagital(captura.vista) || ehVistaAbdominal(captura.vista) || captura.anastomoses.length || captura.lesoes.length || captura.lesoes.mantoSerosa || captura.orgaos || captura.caneta || captura.documento?.textos[captura.vista]?.some(t => t.texto.trim()); })) {
        estadoMapa.textContent = "Adicione pelo menos uma lesão, um texto ou um desenho às vistas selecionadas antes de gerar o PDF.";
        return;
      }
      const paginas = [];
      for (const captura of capturas) {
        const { canvas } = await renderizarMontagem(captura.lesoes, { anastomoses: captura.anastomoses, identidadeContatos:captura.identidadeContatos, escalaCinza, transparenciaCinza, semContatos: captura.semContatos, baseSemLogo: captura.baseSemLogo, folhaAbdome: window.endocartaFolhaAbdome.aceita(captura.vista) }, false, captura.base, captura.assinatura, captura.caneta, captura.orgaos);
        desenharRotulos(canvas.getContext("2d"), canvas, captura.lesoes);
        desenharRotulos(canvas.getContext("2d"), canvas, captura.rotulosAnastomoses);
        if (captura.caneta) canvas.getContext("2d").drawImage(captura.caneta, 0, 0, canvas.width, canvas.height);
        const finalizar = c => finalizarFolha(c, captura.vista, captura.assinatura, captura.identidadeContatos, captura.semContatos);
        paginas.push({ vista: captura.vista, canvas: documento?.compor(canvas, captura.documento, captura.vista, finalizar, captura.segundaPagina) || finalizar(canvas) });
      }
      if (paisagem) paginas.splice(0, 2, { canvas: juntarMapas(paginas.slice(0, 2).map(pagina => pagina.canvas)), paisagem: true });
      const arquivo = window.endomapaGerarPdfA4(paginas);
      const endereco = URL.createObjectURL(arquivo);
      let registro;
      try {
        registro = await baixarArquivoRegistrado({ endereco, nome: `endocarta-${divulgacao ? "divulgacao" : "manual"}-${escolha}-a4.pdf`, formato: 'pdf', ferramenta: 'mapa' });
      } finally {
        // O aparelho precisa de tempo para abrir ou salvar o arquivo antes da liberação.
        window.setTimeout(function () { URL.revokeObjectURL(endereco); }, 60000);
      }
      estadoMapa.hidden = false;
      estadoMapa.textContent = divulgacao
        ? `PDF A4 para divulgação preparado com ${paginas.length === 2 ? "duas páginas" : "uma página"}, sem logo, marca-d’água e assinatura.`
        : `PDF A4 preparado com ${paginas.length === 2 ? "duas páginas" : "uma página"}. Salve o arquivo para imprimir em papel A4.`;
      informarConfirmacaoPendente(registro);
    } catch (erro) {
      estadoMapa.hidden = false;
      estadoMapa.textContent = erro.historico || erro.exportacao ? erro.message : "Não foi possível preparar o PDF. Confira se as imagens carregaram e tente novamente. Seu mapa continua no editor.";
    } finally {
      definirExportacaoEmAndamento(false);
    }
  }

  function finalizarFolha(canvas, vista, assinatura, estadoIdentidade, semContatos = false) {
    const folha = window.endocartaFolhaAbdome.aceita(vista) ? window.endocartaFolhaAbdome.compor(canvas) : canvas;
    if (assinatura) folha.getContext('2d').drawImage(assinatura, 0, 0, folha.width, folha.height);
    if (!semContatos) desenharContatosEndomapa(folha,estadoIdentidade);
    return folha;
  }

  document.querySelector("[data-exportar-paisagem]").addEventListener("change", atualizarBotoesExportacao);

  function paisagemAtiva() {
    return Boolean(document.querySelector("[data-exportar-paisagem]")?.checked);
  }

  function atualizarBotoesExportacao() {
    const escolha = document.querySelector('input[name="vistas-editor"]:checked')?.value || vistaAtiva;
    const paisagem = paisagemAtiva();
    const quantidade = (paisagem ? vistasDaPaisagem(escolha) : vistasDaEscolha(escolha)).length;
    const mapas = quantidade === 3 ? 'três mapas' : 'dois mapas';
    if (botaoPdf) {
      const detalhe = quantidade === 1 ? nomeDaVista(resolverVista(escolha)) : `${quantidade} páginas`;
      const rotuloPaisagem = quantidade === 3 ? 'paisagem + mapa abdominal' : 'paisagem';
      botaoPdf.textContent = paisagem ? `Gerar PDF A4 ${rotuloPaisagem}` : `Gerar PDF A4 (${detalhe})`;
    }
    const alvo = paisagem ? mapas : `vista ${nomeDaVista(vistaAtiva)}`;
    if (botaoBaixar) botaoBaixar.textContent = `Baixar ${alvo} (PNG)`;
    if (botaoJpeg) botaoJpeg.textContent = `Baixar ${alvo} (JPEG)`;
    if (botaoCopiar) botaoCopiar.textContent = paisagem ? `Copiar ${mapas}` : 'Copiar mapa';
  }

  function juntarMapas(mapas) {
    const canvas = document.createElement("canvas");
    canvas.height = Math.max(...mapas.map(mapa => mapa.height));
    const larguraDoEspaco = Math.round(canvas.height * 297 / 210) / 2;
    canvas.width = Math.round(larguraDoEspaco * mapas.length);
    const contexto = canvas.getContext("2d");
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    mapas.forEach((mapa, indice) => {
      const escala = Math.min(larguraDoEspaco / mapa.width, canvas.height / mapa.height);
      const largura = mapa.width * escala;
      const altura = mapa.height * escala;
      contexto.drawImage(mapa, indice * larguraDoEspaco + (larguraDoEspaco - largura) / 2,
        (canvas.height - altura) / 2, largura, altura);
    });
    return canvas;
  }

  async function capturarPaisagem(opcoes) {
    const dadosDocumento = documento?.capturar(true);
    const paginas = [];
    for (const vista of vistasDaPaisagem()) {
      const mapa = mapasManuais.find(m => m.dataset.mapaEditor === vista);
      const camadaDaCaptura = mapa.querySelector("[data-camada-editor]");
      const lesoes = fotografarLesoes(camadaDaCaptura);
      const assinatura = opcoes.divulgacao ? null : fotografarAssinatura(camadaDaCaptura);
      const caneta = fotografarCaneta(camadaDaCaptura);
      const identidadeContatos = window.endocartaIdentidade?.capturar(vista)?.endocarta;
      const opcoesDaVista = {
        ...opcoes,
        anastomoses: window.endocartaAnastomoses.capturar(vista),
        identidadeContatos,
        folhaAbdome: window.endocartaFolhaAbdome.aceita(vista)
      };
      const { canvas } = await renderizarMontagem(lesoes, opcoesDaVista, false,
        obterFonteDaBase(camadaDaCaptura, opcoes.divulgacao), assinatura, caneta,
        fotografarOrgaos(vista, opcoes.divulgacao));
      const contexto = canvas.getContext("2d");
      desenharRotulos(contexto, canvas, lesoes);
      desenharRotulos(contexto, canvas, window.endocartaAnastomoses.capturarRotulos(vista));
      if (caneta) contexto.drawImage(caneta, 0, 0, canvas.width, canvas.height);
      const finalizar = folha => finalizarFolha(folha, vista, assinatura, identidadeContatos, opcoes.semContatos);
      paginas.push(documento?.compor(canvas, dadosDocumento, vista, finalizar) || finalizar(canvas));
    }
    return juntarMapas(paginas).toDataURL(opcoes.formato, opcoes.qualidade);
  }
  async function capturarMapa(opcoes = {}) {
    await window.endocartaVisualizacaoUtero?.aguardar();
    opcoes = { ...opcoes, divulgacao: podeExportarDivulgacao && Boolean(opcoes.divulgacao) };
    if(opcoes.paisagem) return capturarPaisagem(opcoes);
    const lesoes = fotografarLesoes();
    const dadosDocumento = documento?.capturar(true);
    const vistaDocumento = vistaAtiva;
    const rotulosAnastomoses=window.endocartaAnastomoses.capturarRotulos(vistaDocumento);
    const assinaturaCapturada = opcoes.divulgacao ? null : fotografarAssinatura();
    opcoes.identidadeContatos=window.endocartaIdentidade?.capturar(vistaDocumento)?.endocarta;
    opcoes.folhaAbdome = window.endocartaFolhaAbdome.aceita(vistaDocumento);
    let { canvas, caneta } = await renderizarMontagem(lesoes, opcoes, false,
      obterFonteDaBase(camada, opcoes.divulgacao), assinaturaCapturada);
    if (!opcoes.semRotulos) {
      desenharRotulos(canvas.getContext("2d"), canvas, lesoes);
      desenharRotulos(canvas.getContext("2d"), canvas, rotulosAnastomoses);
    }
    if (caneta) canvas.getContext("2d").drawImage(caneta, 0, 0, canvas.width, canvas.height);
    const finalizar = c => finalizarFolha(c, vistaDocumento, assinaturaCapturada, opcoes.identidadeContatos, opcoes.semContatos);
    if (!opcoes.semRotulos && documento) canvas = documento.compor(canvas, dadosDocumento, vistaDocumento, finalizar);
    else canvas = finalizar(canvas);
    if (opcoes.fundoBranco) {
      const contexto = canvas.getContext('2d');
      contexto.save(); contexto.globalCompositeOperation = 'destination-over';
      contexto.fillStyle = '#fff'; contexto.fillRect(0, 0, canvas.width, canvas.height); contexto.restore();
    }
    return opcoes.formato === "image/png"
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", opcoes.qualidade ?? 0.9);
  }

  async function capturarIntegracaoManual(opcoes = {}) {
    await window.endocartaVisualizacaoUtero?.aguardar();
    const lesoes = fotografarLesoes();
    const { canvas, mascaras, caneta } = await renderizarMontagem(lesoes, {}, true);
    if (caneta) canvas.getContext("2d").drawImage(caneta, 0, 0, canvas.width, canvas.height);
    const captura = {
      imagem: canvas.toDataURL("image/png"),
      largura: canvas.width,
      altura: canvas.height,
      lesoes: mascaras,
    };
    if (opcoes.comInventario) {
      captura.inventario = {
        largura_mapa: canvas.width,
        altura_mapa: canvas.height,
        lesoes: lesoes.map(function (lesao, indice) {
          const geometria = geometriaDaLesao(lesao, canvas.width, canvas.height);
          const quatroCasas = (numero) => Number(numero.toFixed(4));
          return {
            id: `L${indice + 1}`,
            modelo: identificarModeloDaBiblioteca(lesao.src),
            x: quatroCasas(geometria.x * 100 / canvas.width),
            y: quatroCasas(geometria.y * 100 / canvas.height),
            largura: quatroCasas(geometria.largura * 100 / canvas.width),
            altura: quatroCasas(geometria.altura * 100 / canvas.height),
            giro: quatroCasas(Number(lesao.dataset.giro)),
            recorte: lesao.dataset.semRecorte === "true" ? "alfa" : "elipse",
          };
        }),
      };
    }
    return captura;
  }

  function identificarModeloDaBiblioteca(src) {
    try {
      const endereco = new URL(src, document.baseURI);
      if (endereco.origin !== window.location.origin) return "";
      const trecho = /^\/assets\/lesoes\/([a-z0-9-]+)\.png$/.exec(endereco.pathname);
      return trecho ? trecho[1] : "";
    } catch (_) {
      return "";
    }
  }

  async function renderizarMontagem(lesoes, opcoes, incluirMascaras = false, fonteBase = obterFonteDaBase(), assinatura = fotografarAssinatura(), caneta = fotografarCaneta(), orgaos = fotografarOrgaos(vistaAtiva)) {
    const anastomoses = structuredClone(opcoes.anastomoses ?? window.endocartaAnastomoses.capturar(vistaAtiva));
    if(lesoes.some(l=>l.dataset.nome==='Istmocele'))await window.endocartaIstmocele.pronto;
    if (window.endomapaTubas?.ocupado()) throw Error('Aguarde o preparo das tubas.');
    // Fotografa a escolha antes de carregar imagens, inclusive em downloads demorados.
    const escalaCinza = opcoes.escalaCinza ?? Boolean(opcaoEscalaCinza?.checked);
    const transparenciaCinza = (opcoes.transparenciaCinza ?? obterTransparenciaCinza()) / 100;
    await window.endocartaAnastomoses.pronto;
    const base = await carregarImagem(fonteBase);
    const canvas = document.createElement("canvas");
    const geradoMulleriana = fonteBase.includes('malformacoes-harmonizadas/');
    canvas.width = geradoMulleriana ? 1086 : base.naturalWidth;
    canvas.height = geradoMulleriana ? 1448 : base.naturalHeight;
    const contexto = canvas.getContext("2d");
    contexto.drawImage(base, 0, 0, canvas.width, canvas.height);

    // Ajuste visual da prévia, sem alterar os PNGs aprovados.
    const paletaMulleriana = {"arqueado": [0.85, 5], "bicorno-bicolo": [0.83, 1], "bicorno": [0.83, 1], "didelfo-obstrucao-direita": [0.7, 3], "didelfo-obstrucao-esquerda": [0.7, -8], "didelfo-septo-completo": [0.68, -12], "didelfo-septo-parcial": [0.68, -10], "didelfo": [0.75, 2], "septado-completo": [0.85, 5], "septado-incompleto": [0.85, 5], "unicorno-comunicante": [0.85, -10], "unicorno-direito": [0.83, 1], "unicorno-esquerdo": [0.65, -7], "unicorno-remanescente-1": [0.8, -6], "unicorno-remanescente-2": [0.9, 0]};
    const slugMulleriana = /malformacoes\/([^/?]+)\.png/.exec(fonteBase)?.[1];
    const ajusteMulleriana = paletaMulleriana[slugMulleriana];
    const matrizesMullerianasV3 = {"malformacoes/unicorno-esquerdo.png": [[1.0671, -0.2618, 0.1947], [0.2757, 0.5661, 0.1581], [0.2908, -0.2538, 0.9629]], "malformacoes/unicorno-comunicante.png": [[1.173, -0.5337, 0.3607], [0.233, 0.5464, 0.2206], [0.2037, -0.1909, 0.9872]], "malformacoes-harmonizadas/didelfo.jpg": [[1.0108, -0.1301, 0.1192], [0.1195, 0.8097, 0.0708], [0.1097, -0.1467, 1.0369]], "malformacoes-harmonizadas/didelfo-vagina-v4.png": [[1.0108, -0.1301, 0.1192], [0.1195, 0.8097, 0.0708], [0.1097, -0.1467, 1.0369]], "malformacoes-harmonizadas/didelfo-septo-completo.jpg": [[0.9339, 0.0503, 0.0158], [-0.0178, 1.0462, -0.0284], [-0.0132, 0.0413, 0.9718]], "malformacoes-harmonizadas/didelfo-septo-parcial.jpg": [[1.0033, -0.34, 0.3367], [0.2466, 0.5152, 0.2383], [0.2138, -0.1084, 0.8947]], "malformacoes-harmonizadas/didelfo-obstrucao-direita.jpg": [[0.9651, 0.008, 0.0268], [0.0608, 0.9536, -0.0144], [0.0767, -0.0914, 1.0147]], "malformacoes-harmonizadas/didelfo-obstrucao-esquerda.jpg": [[0.9615, 0.0383, 0.0002], [-0.0069, 1.0501, -0.0432], [-0.0195, 0.0573, 0.9622]]};
    const chaveMullerianaV3=Object.keys(matrizesMullerianasV3).find(chave=>fonteBase.includes(chave));
    const matrizV3=matrizesMullerianasV3[chaveMullerianaV3];
    if (matrizV3) {
      const image = contexto.getImageData(0,0,canvas.width,canvas.height), px=image.data;
      for(let i=0;i<px.length;i+=4){
        const r=px[i],g=px[i+1],b=px[i+2];
        for(let k=0;k<3;k++)px[i+k]=matrizV3[k][0]*r+matrizV3[k][1]*g+matrizV3[k][2]*b;
      }
      contexto.putImageData(image,0,0);
    } else if (ajusteMulleriana) {
      const [sat, graus] = ajusteMulleriana;
      const t = graus * Math.PI / 180, c = Math.cos(t), u = Math.sin(t);
      const l = [.213,.715,.072];
      const U = [[-.213,-.715,.928],[.143,.140,-.283],[-.787,.715,.072]];
      const S = l.map((_,i)=>l.map((v,j)=>v*(1-sat)+(i===j?sat:0)));
      const H = l.map((_,i)=>l.map((v,j)=>v+c*((i===j?1:0)-v)+u*U[i][j]));
      const matrix = H.map(row=>l.map((_,j)=>row.reduce((sum,v,k)=>sum+v*S[k][j],0)));
      const image = contexto.getImageData(0,0,canvas.width,canvas.height), px=image.data;
      for(let i=0;i<px.length;i+=4){
        const r=px[i], g=px[i+1], b=px[i+2];
        for(let k=0;k<3;k++)px[i+k]=matrix[k][0]*r+matrix[k][1]*g+matrix[k][2]*b;
      }
      contexto.putImageData(image,0,0);
    }

    if (orgaos) contexto.drawImage(orgaos, 0, 0, canvas.width, canvas.height);
    if (opcoes.baseSemLogo) {
      // A logo da Centrus está incorporada à base, no canto superior direito.
      const neutra = await carregarImagem(opcoes.baseSemLogo);
      const x = Math.floor(canvas.width * 0.79);
      const altura = Math.ceil(canvas.height * 0.115);
      contexto.clearRect(x, 0, canvas.width - x, altura);
      contexto.drawImage(neutra, neutra.naturalWidth * x / canvas.width, 0,
        neutra.naturalWidth * (canvas.width - x) / canvas.width, neutra.naturalHeight * altura / canvas.height,
        x, 0, canvas.width - x, altura);
    }

    const miomaCuffs=await window.endocartaMiomaSubmucoso.compor(canvas,lesoes,geometriaDaLesao,carregarImagem,opcoes.semLesoes);
    window.endocartaAnastomoses.compor(canvas, anastomoses);
    if (escalaCinza || transparenciaCinza > 0) {
      // Conversão por pixels funciona também em celulares sem filtro de canvas.
      // Só a base foi desenhada neste instante; as lesões conservam suas cores.
      const imagem = contexto.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = imagem.data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (escalaCinza) {
          const cinza = Math.round(0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]);
          pixels[i] = pixels[i + 1] = pixels[i + 2] = cinza;
        }
        for (let canal = 0; canal < 3; canal++) {
          pixels[i + canal] = Math.round(pixels[i + canal] + (255 - pixels[i + canal]) * transparenciaCinza);
        }
      }
      contexto.putImageData(imagem, 0, 0);
    }
    if (orgaos?.lesoesParede && !opcoes.semLesoes) contexto.drawImage(orgaos.lesoesParede, 0, 0, canvas.width, canvas.height);
    if (orgaos?.anotacoesParede) contexto.drawImage(orgaos.anotacoesParede, 0, 0, canvas.width, canvas.height);
    if (incluirMascaras && assinatura && !opcoes.folhaAbdome) contexto.drawImage(assinatura, 0, 0, canvas.width, canvas.height);
    const mascaras = [];
    // Uma única tela reutilizada mantém a rasterização nas coordenadas absolutas
    // originais. O resultado guarda somente os recortes alfa, nunca a anatomia.
    const telaMascara = incluirMascaras && lesoes.length ? document.createElement("canvas") : null;
    if (telaMascara) {
      telaMascara.width = canvas.width;
      telaMascara.height = canvas.height;
    }
    const contextoMascara = telaMascara?.getContext("2d", { willReadFrequently: true });
    let frenteDesenhada = false;
    const desenharFrente = () => {
      if (!frenteDesenhada && lesoes.frenteOrgaos && !opcoes.semLesoes) contexto.drawImage(lesoes.frenteOrgaos, 0, 0, canvas.width, canvas.height);
      frenteDesenhada = true;
    };
    for (const lesao of opcoes.semLesoes ? [] : lesoes) {
      if (lesao.dataset.ordemCamada !== 'tras') desenharFrente();
      const imagem = await carregarImagem(lesao.src);
      const geometria = geometriaDaLesao(lesao, canvas.width, canvas.height);
      desenharLesao(contexto, imagem, lesao, geometria, opcoes);
      window.endocartaMiomaSubmucoso.desenharCuff(contexto,miomaCuffs.get(lesao.dataset.id));
      if (contextoMascara) {
        contextoMascara.clearRect(0, 0, canvas.width, canvas.height);
        desenharLesao(contextoMascara, imagem, lesao, geometria);
        const areaMascara = lesao.imagemRecortadaPeloUtero
          ? { x: canvas.width / 2, y: canvas.height / 2, largura: canvas.width, altura: canvas.height, giro: 0 }
          : geometria;
        mascaras.push(recortarAlfa(contextoMascara, areaMascara, canvas.width, canvas.height));
      }
    }
    desenharFrente();
    if (lesoes.mantoSerosa && !opcoes.semLesoes) contexto.drawImage(lesoes.mantoSerosa,0,0,canvas.width,canvas.height);
    return { canvas, mascaras, caneta };
  }

  function geometriaDaLesao(lesao, larguraMapa, alturaMapa) {
    const tamanhoGeral = Number(lesao.dataset.tamanho) / 100;
    if(lesao.dataset.nome==='Istmocele'){
      const largura=larguraMapa*.085*tamanhoGeral*Number(lesao.dataset.eixoX)/100;
      const altura=alturaMapa*.03765625*tamanhoGeral*Number(lesao.dataset.eixoY)/100;
      const giro=Number(lesao.dataset.giro)*Math.PI/180;
      return {x:larguraMapa*Number(lesao.dataset.x)/100-.24*largura*Math.cos(giro),y:alturaMapa*Number(lesao.dataset.y)/100-.24*largura*Math.sin(giro),largura,altura,giro};
    }
    return {
      x: larguraMapa * Number(lesao.dataset.x) / 100,
      y: alturaMapa * Number(lesao.dataset.y) / 100,
      largura: larguraMapa * 0.13 * tamanhoGeral * Number(lesao.dataset.eixoX) / 100,
      altura: larguraMapa * 0.13 / Number(lesao.dataset.proporcao || 1.8) * tamanhoGeral * Number(lesao.dataset.eixoY) / 100,
      giro: Number(lesao.dataset.giro) * Math.PI / 180,
    };
  }

  function desenharLesao(contexto, imagem, lesao, geometria, opcoes = {}) {
    if (lesao.imagemRecortadaPeloUtero) {
      contexto.drawImage(lesao.imagemRecortadaPeloUtero, 0, 0, contexto.canvas.width, contexto.canvas.height);
      return;
    }
    if(lesao.dataset.nome==='Istmocele')imagem=window.endocartaIstmocele.imagem(lesao.dataset)||imagem;
    if (lesao.dataset.apagamentos) {
      const recorte = document.createElement('canvas');
      recorte.width = imagem.naturalWidth || imagem.width; recorte.height = imagem.naturalHeight || imagem.height;
      const ctx = recorte.getContext('2d'); ctx.drawImage(imagem, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mascaraBorracha(lesao.dataset.apagamentos, recorte.width, recorte.height), 0, 0);
      imagem = recorte;
    }
    const { x, y, largura, altura, giro } = geometria;
    contexto.save();
    contexto.globalAlpha *= opacidadeLesao(lesao.dataset);
    contexto.translate(x, y);
    contexto.rotate(giro);
    if (lesao.dataset.semRecorte !== "true") {
      contexto.beginPath();
      contexto.ellipse(0, 0, largura / 2, altura / 2, 0, 0, Math.PI * 2);
      contexto.clip();
    }
    if (opcoes.miomaIntegradoId === lesao.dataset.id && /^(?:Leio)?mioma/i.test(lesao.dataset.nome)) {
      // A sombra é isolada em outra camada para preservar até os pixels translúcidos do mioma.
      const margem = Math.ceil(Math.max(20, largura * 0.35));
      const sombra = document.createElement("canvas");
      sombra.width = Math.ceil(largura + 2 * margem);
      sombra.height = Math.ceil(altura + 2 * margem);
      const contextoSombra = sombra.getContext("2d");
      contextoSombra.shadowColor = "rgba(69, 27, 24, 0.72)";
      contextoSombra.shadowBlur = Math.max(7, largura * 0.14);
      contextoSombra.shadowOffsetX = Math.max(1, largura * 0.015);
      contextoSombra.shadowOffsetY = Math.max(2, altura * 0.06);
      contextoSombra.drawImage(imagem, margem, margem, largura, altura);
      const mascara = document.createElement("canvas");
      mascara.width = sombra.width;
      mascara.height = sombra.height;
      const contextoMascara = mascara.getContext("2d");
      contextoMascara.drawImage(imagem, margem, margem, largura, altura);
      const pixelsSombra = contextoSombra.getImageData(0, 0, sombra.width, sombra.height);
      const pixelsMascara = contextoMascara.getImageData(0, 0, sombra.width, sombra.height).data;
      for (let indice = 3; indice < pixelsSombra.data.length; indice += 4) {
        if (pixelsMascara[indice] > 0) pixelsSombra.data[indice] = 0;
      }
      contextoSombra.putImageData(pixelsSombra, 0, 0);
      contexto.drawImage(sombra, -largura / 2 - margem, -altura / 2 - margem);
    }
    contexto.drawImage(imagem, -largura / 2, -altura / 2, largura, altura);
    contexto.restore();
  }

  function recortarAlfa(contexto, geometria, larguraMapa, alturaMapa) {
    const { x, y, largura, altura, giro } = geometria;
    const raioX = (Math.abs(Math.cos(giro) * largura) + Math.abs(Math.sin(giro) * altura)) / 2;
    const raioY = (Math.abs(Math.sin(giro) * largura) + Math.abs(Math.cos(giro) * altura)) / 2;
    // A margem inclui os pixels de suavização de borda antes do recorte exato.
    const esquerda = limitar(Math.floor(x - raioX) - 2, 0, larguraMapa);
    const topo = limitar(Math.floor(y - raioY) - 2, 0, alturaMapa);
    const direita = limitar(Math.ceil(x + raioX) + 2, 0, larguraMapa);
    const fundo = limitar(Math.ceil(y + raioY) + 2, 0, alturaMapa);
    const larguraRecorte = direita - esquerda;
    const alturaRecorte = fundo - topo;
    const vazia = () => ({ x: 0, y: 0, largura: 0, altura: 0, alfa: new Uint8ClampedArray(0) });
    if (larguraRecorte <= 0 || alturaRecorte <= 0) return vazia();
    const pixels = contexto.getImageData(esquerda, topo, larguraRecorte, alturaRecorte).data;
    let inicioX = larguraRecorte;
    let inicioY = alturaRecorte;
    let fimX = -1;
    let fimY = -1;
    for (let py = 0; py < alturaRecorte; py++) {
      for (let px = 0; px < larguraRecorte; px++) {
        if (!pixels[(py * larguraRecorte + px) * 4 + 3]) continue;
        inicioX = Math.min(inicioX, px);
        inicioY = Math.min(inicioY, py);
        fimX = Math.max(fimX, px);
        fimY = Math.max(fimY, py);
      }
    }
    if (fimX < 0) return vazia();
    const larguraAlfa = fimX - inicioX + 1;
    const alturaAlfa = fimY - inicioY + 1;
    const alfa = new Uint8ClampedArray(larguraAlfa * alturaAlfa);
    for (let py = 0; py < alturaAlfa; py++) {
      for (let px = 0; px < larguraAlfa; px++) {
        alfa[py * larguraAlfa + px] = pixels[((inicioY + py) * larguraRecorte + inicioX + px) * 4 + 3];
      }
    }
    return { x: esquerda + inicioX, y: topo + inicioY, largura: larguraAlfa, altura: alturaAlfa, alfa };
  }

  function desenharRotulos(contexto, canvas, lesoes = fotografarLesoes()) {
    contexto.save();
    contexto.strokeStyle = "#000";
    contexto.fillStyle = "#000";
    contexto.lineWidth = Math.max(1.5, canvas.width / 700);
    contexto.lineCap = "round";
    contexto.setLineDash([0, contexto.lineWidth * 3]);
    contexto.textAlign = "center";
    contexto.textBaseline = "alphabetic";
    for (const lesao of lesoes) {
      const linhas = linhasDoRotulo(lesao, lesoes);
      if (!linhas.length) continue;
      const estilo = lesao.estiloRotulo;
      if (!estilo) continue;
      const escala = canvas.width / estilo.largura;
      contexto.font = `${estilo.peso} ${estilo.fonte * escala}px ${estilo.familia}`;
      const ponta = pontaDaIndicacao(lesao, canvas.width, canvas.height);
      const inicioX = ponta.x;
      const inicioY = ponta.y;
      const fimX = canvas.width * Number(lesao.dataset.medidaX) / 100;
      const fimY = canvas.height * Number(lesao.dataset.medidaY) / 100;
      contexto.beginPath();
      contexto.moveTo(inicioX, inicioY);
      contexto.lineTo(fimX, fimY);
      contexto.stroke();
      contexto.beginPath();
      contexto.arc(inicioX, inicioY, 3, 0, Math.PI * 2);
      contexto.fill();
      const alturaLinha = estilo.alturaLinha * escala;
      const margemY = estilo.margemY * escala;
      const larguraTexto = Math.max(...linhas.map((texto) => contexto.measureText(texto).width)) + 2 * estilo.margemX * escala;
      contexto.fillStyle = estilo.fundo;
      contexto.beginPath();
      contexto.roundRect(fimX - larguraTexto / 2, fimY, larguraTexto,
        alturaLinha * linhas.length + 2 * margemY, estilo.raio * escala);
      contexto.fill();
      contexto.fillStyle = estilo.cor;
      const metrica = contexto.measureText("Mg");
      const linhaBase = (alturaLinha + metrica.fontBoundingBoxAscent - metrica.fontBoundingBoxDescent) / 2;
      linhas.forEach((texto, indice) => {
        contexto.fillText(texto, fimX, fimY + margemY + alturaLinha * indice + linhaBase);
      });
      contexto.fillStyle = "#000";
    }
    contexto.restore();
  }

  window.endocartaMiomaSubmucoso.iniciar({fotografarOrgaos,geometriaDaLesao,mascaraBorracha});

  function carregarImagem(src) {
    return new Promise(function (resolver, rejeitar) {
      const imagem = new Image();
      imagem.onload = function () { resolver(imagem); };
      imagem.onerror = function () { rejeitar(new Error("Uma imagem do mapa não pôde ser carregada.")); };
      imagem.src = src;
    });
  }
})();
