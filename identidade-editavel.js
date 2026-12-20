(() => {
  'use strict';
  const nomes = { assinatura: 'Assinatura', clinica: 'Logo da clínica', endocarta: 'Logo do Endocarta' };
  const tipos = Object.keys(nomes);
  const escalaMin = .25, escalaMax = 3;
  const estados = new Map(), areas = new Map();
  const zonasProtegidas = new WeakMap();
  let dono = null, escolha = null, bloqueado = false, cancelarLesao = null, ocupado = () => false;
  let preferencias = null, fila = Promise.resolve(), revisao = 0;
  const painel = document.querySelector('[data-identidade-preferencias]');
  const lembrar = painel?.querySelector('[data-identidade-lembrar]');
  const status = painel?.querySelector('[data-identidade-status]');
  const repetir = painel?.querySelector('[data-identidade-repetir]');
  const permitido = () => window.endomapaMedico?.pode_ajustar_identidade === true;
  const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
  const vistaDe = canvas => canvas.closest('[data-mapa-editor]')?.dataset.mapaEditor;
  function dados(vista, tipo) { return estados.get(vista)?.[tipo]; }
  function validarPreferencias(valor) {
    const p = valor || { lembrar: false, posicoes: {} };
    if (typeof p.lembrar !== 'boolean' || !p.posicoes || typeof p.posicoes !== 'object' || Array.isArray(p.posicoes)) throw Error('Preferência inválida.');
    const vistas = new Set([...document.querySelectorAll('[data-mapa-editor]')].map(m=>m.dataset.mapaEditor));
    for (const [vista, dados] of Object.entries(p.posicoes)) {
      if (!vistas.has(vista)) throw Error('Vista inválida.');
      window.endocartaIdentidade.validar(dados);
    }
    return { lembrar: p.lembrar, posicoes: p.lembrar ? structuredClone(p.posicoes) : {} };
  }
  async function carregarPreferencias(perfil) {
    const {data,error} = await window.endomapaSupabase.from('preferencias_identidade').select('lembrar,posicoes').eq('user_id',perfil.user_id).maybeSingle();
    if(error) throw error;
    return validarPreferencias(data);
  }
  function mensagem(texto, erro=false) {
    if(status) status.textContent=texto;
    if(repetir) repetir.hidden=!erro;
  }
  function enviar() {
    if(!permitido() || !preferencias || !dono) return;
    const usuario=dono, valor=structuredClone(preferencias), numero=++revisao;
    mensagem('Salvando posições na sua conta…');
    fila=fila.catch(()=>{}).then(async()=>{
      if(dono!==usuario || !permitido() || numero!==revisao) return;
      try {
        const {error}=await window.endomapaSupabase.rpc('salvar_preferencias_identidade',{p_lembrar:valor.lembrar,p_posicoes:valor.posicoes});
        if(error) throw error;
        if(dono===usuario && numero===revisao) mensagem(valor.lembrar?'Posições lembradas nos próximos mapas.':'As próximas montagens usarão as posições originais.');
      } catch {
        if(dono===usuario && numero===revisao) mensagem('Não foi possível confirmar o salvamento. Tente novamente.',true);
      }
    });
  }
  function lembrarPosicao(vista,tipo) {
    if(!permitido() || !preferencias?.lembrar || !dados(vista,tipo)) return;
    preferencias.posicoes[vista] ||= {};
    preferencias.posicoes[vista][tipo]=structuredClone(dados(vista,tipo));
    enviar();
  }
  lembrar?.addEventListener('change',()=>{
    if(!permitido() || !preferencias) return;
    preferencias={lembrar:lembrar.checked,posicoes:lembrar.checked?Object.fromEntries([...estados].map(([v,d])=>[v,structuredClone(d)])):{}};
    enviar();
  });
  repetir?.addEventListener('click',enviar);
  function preencherNovo(montagem) {
    if(!permitido()) return;
    for(const [vista,dados] of Object.entries(montagem.vistas)) {
      const pos=preferencias?.lembrar?preferencias.posicoes[vista]:undefined;
      if(pos) dados.identidade=structuredClone(pos);
      else delete dados.identidade;
    }
  }

  function geometria(rect, W, H, estado, tipo) {
    const escala = tipo === 'endocarta' ? 1 : Math.min(estado?.escala ?? 1, W / rect.w, H / rect.h);
    const w = rect.w * escala, h = rect.h * escala;
    const x = estado ? limitar(estado.x * W, w / 2, W - w / 2) - w / 2 : rect.x;
    const y = estado ? limitar(estado.y * H, h / 2, H - h / 2) - h / 2 : rect.y;
    return { x, y, w, h, escala };
  }
  function limparEscolha() { escolha = null; atualizarSelecao(); }
  function atualizarSelecao() {
    for (const a of areas.values()) for (const [tipo,item] of a.itens) {
      const ativo = escolha?.vista === a.vista && escolha.tipo === tipo && !bloqueado;
      item.botao.classList.toggle('identidade-selecionada', ativo);
      item.botao.setAttribute('aria-pressed', String(ativo));
      if (item.alca) item.alca.hidden = !ativo || item.botao.hidden;
    }
  }
  function limparAreas() { for (const a of areas.values()) a.camada.remove(); areas.clear(); escolha = null; }
  function selecionar(a, tipo) {
    if (!permitido() || bloqueado || ocupado()) return false;
    cancelarLesao?.(a.vista); escolha = { vista:a.vista, tipo }; atualizarSelecao(); return true;
  }
  function gravar(a, tipo, x, y, escala) {
    const item = a.itens.get(tipo); if (!item || !permitido() || bloqueado || ocupado()) return;
    const { rect,W,H } = item;
    const g=geometria(rect,W,H,{x,y,escala},tipo);
    const atual=estados.get(a.vista)||{};
    atual[tipo]={x:(g.x+g.w/2)/W,y:(g.y+g.h/2)/H,escala:g.escala};
    estados.set(a.vista,atual);
    window.endocartaRedesenharIdentidade?.(a.vista);
    window.dispatchEvent(new CustomEvent('endocarta:identidade-redesenhar',{detail:a.vista}));
    return true;
  }
  function gesto(e,a,tipo,modo) {
    if(e.button!==0 || e.isPrimary===false || !selecionar(a,tipo))return;
    e.preventDefault();e.stopPropagation();
    const item=a.itens.get(tipo),area=a.camada.getBoundingClientRect();
    if(!area.width||!area.height)return;
    const {g,W,H}=item, x=(g.x+g.w/2)/W, y=(g.y+g.h/2)/H;
    const alvo=e.currentTarget, cx=area.left+x*area.width,cy=area.top+y*area.height;
    const inicial=Math.max(5,Math.hypot(e.clientX-cx,e.clientY-cy));
    const px=e.clientX,py=e.clientY,id=e.pointerId;
    alvo.setPointerCapture(id);
    let mudou=false;
    const mover=m=>{if(m.pointerId!==id)return; m.preventDefault();
      if(modo==='tamanho') mudou=gravar(a,tipo,x,y,limitar(g.escala*Math.hypot(m.clientX-cx,m.clientY-cy)/inicial,escalaMin,escalaMax))||mudou;
      else mudou=gravar(a,tipo,x+(m.clientX-px)/area.width,y+(m.clientY-py)/area.height,g.escala)||mudou;
    };
    const terminar=m=>{if(m.pointerId!==id)return;alvo.removeEventListener('pointermove',mover);alvo.removeEventListener('pointerup',terminar);alvo.removeEventListener('pointercancel',terminar);if(alvo.hasPointerCapture(id))alvo.releasePointerCapture(id);if(mudou)lembrarPosicao(a.vista,tipo);};
    alvo.addEventListener('pointermove',mover);alvo.addEventListener('pointerup',terminar);alvo.addEventListener('pointercancel',terminar);
  }
  function registrar(canvas,tipo,rect,W,H,g) {
    const vista=vistaDe(canvas); if(!vista || !permitido())return;
    let a=areas.get(vista);
    if(!a){const camada=document.createElement('div');camada.className='identidade-editavel';camada.dataset.identidadeVista=vista;canvas.parentElement.append(camada);a={vista,camada,itens:new Map()};areas.set(vista,a);}
    a.camada.classList.toggle('identidade-bloqueada',bloqueado);
    let item=a.itens.get(tipo);
    if(!item){
      const botao=document.createElement('button');botao.type='button';botao.className='identidade-alvo';botao.dataset.identidadeTipo=tipo;botao.setAttribute('aria-label',`Mover ${nomes[tipo]}`);botao.title=`Arraste para mover ${nomes[tipo]}`;
      botao.addEventListener('pointerdown',e=>gesto(e,a,tipo,'mover'));
      botao.addEventListener('click',e=>{e.stopPropagation();selecionar(a,tipo)});
      botao.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||!selecionar(a,tipo))return;e.preventDefault();e.stopPropagation();const {g,W,H}=a.itens.get(tipo);gravar(a,tipo,(g.x+g.w/2)/W+(e.key==='ArrowRight'?.01:e.key==='ArrowLeft'?-.01:0),(g.y+g.h/2)/H+(e.key==='ArrowDown'?.01:e.key==='ArrowUp'?-.01:0),g.escala);lembrarPosicao(a.vista,tipo);});
      a.camada.append(botao);let alca=null;
      if(tipo!=='endocarta'){
        const grupo=document.createElement('div');grupo.className='alcas-lesao identidade-alcas';
        alca=document.createElement('button');alca.type='button';alca.dataset.identidadeTamanho=tipo;alca.dataset.ajusteDireto='tamanho';alca.setAttribute('aria-label',`Redimensionar ${nomes[tipo]}`);alca.title=`Redimensionar ${nomes[tipo]}`;alca.innerHTML='<span aria-hidden="true">↘</span>';alca.hidden=true;grupo.append(alca);a.camada.append(grupo);
        alca.addEventListener('pointerdown',e=>gesto(e,a,tipo,'tamanho'));alca.addEventListener('click',e=>e.stopPropagation());
        alca.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||!selecionar(a,tipo))return;e.preventDefault();e.stopPropagation();const {g,W,H}=a.itens.get(tipo);gravar(a,tipo,(g.x+g.w/2)/W,(g.y+g.h/2)/H,limitar(g.escala+(['ArrowRight','ArrowUp'].includes(e.key)?.05:-.05),escalaMin,escalaMax));lembrarPosicao(a.vista,tipo);});
      }
      item={botao,alca};a.itens.set(tipo,item);
    }
    Object.assign(item,{rect,W,H,g});item.botao.hidden=false;if(item.alca)item.alca.hidden=!(escolha?.vista===vista&&escolha.tipo===tipo&&!bloqueado);
    Object.assign(item.botao.style,{left:`${(g.x+g.w/2)/W*100}%`,top:`${(g.y+g.h/2)/H*100}%`,width:`${g.w/W*100}%`,height:`${g.h/H*100}%`});
    if(item.alca){item.alca.style.left=`clamp(22px,${(g.x+g.w)/W*100}%,calc(100% - 22px))`;item.alca.style.top=`clamp(22px,${(g.y+g.h)/H*100}%,calc(100% - 22px))`;}
    atualizarSelecao();
  }
  window.endocartaIdentidade={
    permitido, carregarPreferencias, preencherNovo, configurar(fn,ocupada){cancelarLesao=fn;ocupado=ocupada;}, desselecionar:limparEscolha,
    bloquear(v){bloqueado=Boolean(v);if(bloqueado)limparEscolha();for(const a of areas.values())a.camada.classList.toggle('identidade-bloqueada',bloqueado);},
    zonaProtegida(canvas){return zonasProtegidas.get(canvas);},
    ocultar(canvas,tipo){if(tipo==='assinatura')zonasProtegidas.delete(canvas);const item=areas.get(vistaDe(canvas))?.itens.get(tipo);if(item){item.botao.hidden=true;if(item.alca)item.alca.hidden=true;}},
    transformar(canvas,ctx,tipo,rect,W=canvas.width,H=canvas.height,estadoExportado){
      const vista=vistaDe(canvas),estado=permitido()?(vista?dados(vista,tipo):estadoExportado):undefined;
      const g=geometria(rect,W,H,estado,tipo);
      if(tipo==='assinatura'||tipo==='endocarta'){
        const margem=6;
        const zona={x:g.x-margem,y:g.y-margem,w:g.w+2*margem,h:g.h+2*margem};
        if(ctx.canvas===canvas)zonasProtegidas.set(canvas,{x:zona.x/W,y:zona.y/H,w:zona.w/W,h:zona.h/H});
        ctx.save();
        ctx.fillStyle='#fff';
        ctx.fillRect(zona.x,zona.y,zona.w,zona.h);
        ctx.restore();
      }
      if(vista&&permitido())registrar(canvas,tipo,rect,W,H,g);
      if(!estado)return;
      ctx.translate(g.x,g.y);ctx.scale(g.escala,g.escala);ctx.translate(-rect.x,-rect.y);
    },
    capturar(vista){if(!permitido())return undefined;const s=estados.get(vista);return s?structuredClone(s):undefined;},
    validar(d){if(d===undefined)return;if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).some(k=>!tipos.includes(k)))throw Error('Posição de identidade inválida.');for(const [tipo,v] of Object.entries(d)){if(!v||Object.keys(v).length!==3||!['x','y','escala'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k]))||v.x<0||v.x>1||v.y<0||v.y>1||v.escala<escalaMin||v.escala>escalaMax||(tipo==='endocarta'&&v.escala!==1))throw Error('Posição de identidade inválida.');}},
    restaurar(vistas){estados.clear();limparEscolha();if(permitido())for(const [v,d] of Object.entries(vistas))if(d.identidade)estados.set(v,structuredClone(d.identidade));},
  };
  window.addEventListener('endomapa:perfil-carregado',e=>{
    const novo=e.detail.pode_ajustar_identidade===true?e.detail.user_id:null;
    if(novo!==dono){
      dono=novo;revisao++;estados.clear();limparAreas();preferencias=null;
      if(novo && e.detail.preferencias_identidade) {
        preferencias=validarPreferencias(e.detail.preferencias_identidade);
        if(preferencias.lembrar)for(const [vista,pos] of Object.entries(preferencias.posicoes))estados.set(vista,structuredClone(pos));
      }
      if(lembrar){lembrar.checked=Boolean(preferencias?.lembrar);lembrar.disabled=!preferencias;}
      mensagem(preferencias?.lembrar?'Posições lembradas nos próximos mapas.':preferencias?'Marque para guardar a última posição de cada elemento por vista.':'Não foi possível carregar as posições. Atualize a página para tentar novamente.');
    }
    if(painel)painel.hidden=!novo;
    if(!novo)limparAreas();
  });
})();
