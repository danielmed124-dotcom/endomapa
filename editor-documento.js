(function () {
  'use strict';
  window.endomapaCriarDocumento = function (mapas, ativar, {direcoesDaCaixa,girarVetor,fatoresDaCaixa}) {
    const copiar = valor => JSON.parse(JSON.stringify(valor));
    const limite = (n, max) => Math.max(0, Math.min(max, n));
    const vistas = {};
    const itensDosBotoes = new WeakMap();
    const ajustes = document.createElement('div'); ajustes.className = 'documento-ajustes';
    const controles = document.querySelector('[data-controles-lesao]');
    controles.before(ajustes); ajustes.append(controles);
    let cabecalho = { ativo: false, campos: [] };
    const painel = document.createElement('details');
    painel.className = 'documento-opcoes';
    painel.innerHTML = `<summary>Dados da paciente (opcional)</summary><div data-campos-paciente></div><button type="button" class="botao botao--secundario" data-novo-campo>Adicionar campo</button><p>Os valores do cabeçalho aparecem no laudo exportado, mas não são enviados ao salvar na biblioteca. A biblioteca guarda o modelo e os nomes dos campos. Não coloque identificação de pacientes no título, nos nomes dos campos ou nas caixas de texto: esses conteúdos são salvos. Baixar PDF, PNG ou JPEG não salva o modelo na biblioteca.</p>`;
    document.querySelector('.editor-manual__area').prepend(painel);
    const campos = painel.querySelector('[data-campos-paciente]');
    function formulario() {
      campos.replaceChildren();
      cabecalho.campos.forEach((campo, indice) => {
        const linha = document.createElement('div'); linha.className = 'documento-campo';
        ['nome', 'valor'].forEach(chave => {
          const label = document.createElement('label'); label.textContent = chave === 'nome' ? 'Nome do campo' : 'Informação';
          const input = document.createElement('input'); input.value = campo[chave]; input.maxLength = chave === 'nome' ? 60 : 200;
          input.addEventListener('input', () => { campo[chave] = input.value; atualizarCabecalho(); });
          label.append(input); linha.append(label);
        });
        const remover = document.createElement('button'); remover.type = 'button'; remover.textContent = 'Remover campo';
        remover.onclick = () => { cabecalho.campos.splice(indice, 1); formulario(); atualizarCabecalho(); };
        linha.append(remover); campos.append(linha);
      });
      painel.querySelector('[data-novo-campo]').disabled = cabecalho.campos.length >= 12;
    }
    painel.querySelector('[data-novo-campo]').onclick = () => {
      if (cabecalho.campos.length >= 12) return;
      cabecalho.campos.push({ nome: '', valor: '' }); formulario(); campos.lastChild.querySelector('input').focus();
    };
    function linhas(ctx, texto, largura) {
      const resultado = [];
      String(texto).split('\n').forEach(paragrafo => {
        let linha = '';
        for (const letra of paragrafo) {
          if (linha && ctx.measureText(linha + letra).width > largura) { resultado.push(linha); linha = ''; }
          linha += letra;
        }
        resultado.push(linha);
      });
      return resultado;
    }
    function estiloTexto(id) {
      const amostra = document.createElement('span'); amostra.className = 'medida-lesao-editavel documento-amostra-texto';
      amostra.style.visibility = 'hidden'; vistas[id].camada.append(amostra);
      const css = getComputedStyle(amostra);
      const largura = vistas[id].camada.getBoundingClientRect().width || mapas.map(m => m.querySelector('.mapa-editor__desenho').getBoundingClientRect().width).find(Boolean) || 320;
      const escala = 1086 / largura;
      const estilo = { fonte: parseFloat(css.fontSize) * escala, familia: css.fontFamily, peso: css.fontWeight,
        linha: parseFloat(css.lineHeight) * escala, px: parseFloat(css.paddingLeft) * escala,
        py: parseFloat(css.paddingTop) * escala, raio: parseFloat(css.borderRadius) * escala, cor: css.color, fundo: css.backgroundColor };
      amostra.remove(); return estilo;
    }
    function imagemTexto(texto, estilo) {
      const tela = document.createElement('canvas');
      tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', texto);
      let ctx = tela.getContext('2d'); const fonte = `${estilo.peso} ${estilo.fonte}px ${estilo.familia}`;
      ctx.font = fonte;
      const trechos = linhas(ctx, texto, 434 - 2 * estilo.px);
      tela.width = Math.ceil(Math.max(...trechos.map(t => ctx.measureText(t).width), 1) + 2 * estilo.px);
      tela.height = Math.ceil(trechos.length * estilo.linha + 2 * estilo.py);
      ctx = tela.getContext('2d'); ctx.fillStyle = estilo.fundo;
      ctx.beginPath(); ctx.roundRect(0, 0, tela.width, tela.height, estilo.raio); ctx.fill();
      ctx.fillStyle = estilo.cor; ctx.font = fonte; ctx.textAlign = 'center';
      const metrica = ctx.measureText('Mg');
      const base = (estilo.linha + metrica.fontBoundingBoxAscent - metrica.fontBoundingBoxDescent) / 2;
      trechos.forEach((linha, i) => ctx.fillText(linha, tela.width / 2, estilo.py + i * estilo.linha + base));
      return tela;
    }
    function imagemCabecalho(dados) {
      const campos = dados.campos.filter(c => c.nome.trim() && c.valor.trim());
      if (!campos.length) return null;
      const tela = document.createElement('canvas'); tela.width = 1086;
      const ctx = tela.getContext('2d'); const larguras = [570, 230, 230], posicoes = [28, 598, 828];
      const blocos = campos.map((campo, i) => {
        ctx.font = '16px Arial'; const nomes = linhas(ctx, campo.nome.trim(), larguras[i % 3] - 20);
        ctx.font = 'bold 20px Arial'; const valores = linhas(ctx, campo.valor.trim(), larguras[i % 3] - 20);
        return { nomes, valores, altura: nomes.length * 19 + valores.length * 23 + 12 };
      });
      const alturas = [];
      for (let i = 0; i < blocos.length; i += 3) alturas.push(Math.max(...blocos.slice(i, i + 3).map(b => b.altura)));
      tela.height = alturas.reduce((a, b) => a + b, 0) + 32;
      tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', campos.map(c => `${c.nome}: ${c.valor}`).join('; '));
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tela.width, tela.height);
      ctx.strokeStyle = '#303030'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(10, 8, 1066, tela.height - 16, 24); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.textBaseline = 'top';
      let y = 18;
      blocos.forEach((bloco, i) => {
        if (i && i % 3 === 0) y += alturas[i / 3 - 1];
        ctx.font = '16px Arial'; bloco.nomes.forEach((t, n) => ctx.fillText(t, posicoes[i % 3], y + n * 19));
        ctx.font = 'bold 20px Arial'; bloco.valores.forEach((t, n) => ctx.fillText(t, posicoes[i % 3], y + bloco.nomes.length * 19 + n * 23));
      });
      return tela;
    }
    function atualizarCabecalho() {
      // Mantém o formato dos mapas salvos; a visibilidade depende dos dados.
      cabecalho.ativo = cabecalho.campos.some(c => c.nome.trim() && c.valor.trim());
      mapas.forEach(mapa => {
        const previa = vistas[mapa.dataset.mapaEditor].previa;
        const tela = imagemCabecalho(cabecalho); previa.replaceChildren(); previa.hidden = !tela;
        if (tela) previa.append(tela);
      });
    }
    mapas.forEach(mapa => {
      const id = mapa.dataset.mapaEditor;
      const previa = document.createElement('div'); previa.className = 'documento-cabecalho'; previa.hidden = true; mapa.before(previa);
      const barra = document.createElement('div'); barra.className = 'documento-textos';
      barra.innerHTML = `<button type="button" class="botao botao--secundario" data-adicionar-texto>Adicionar caixa de texto</button><div data-edicao-texto hidden><label>Texto livre<textarea maxlength="500" rows="3" data-texto-livre></textarea></label><p>Arraste a caixa diretamente no mapa com o dedo ou o mouse para ajustar a posição.</p><button type="button" data-excluir-texto>Excluir caixa de texto</button></div>`;
      barra.dataset.textosVista = id; barra.hidden = id !== 'coronal'; controles.before(barra);
      const desenho = mapa.querySelector('.mapa-editor__desenho');
      const camada = document.createElement('div'); camada.className = 'documento-camada'; desenho.append(camada);
      const alcas = document.createElement('div');
      alcas.className = 'alcas-lesao alcas-texto';
      alcas.hidden = true;
      desenho.append(alcas);
      const contorno = document.createElement('span');
      contorno.className = 'contorno-selecao';
      alcas.append(contorno);
      const estado = vistas[id] = { textos: [], previa, camada, selecionado: null, barra };
      const edicao = barra.querySelector('[data-edicao-texto]');
      const campo = barra.querySelector('textarea');
      function selecionar(item, navegar = true) {
        if (navegar) {
          ativar(id);
          Object.values(vistas).forEach(v => { if (v !== estado) v.selecionar(null,false); });
        }
        estado.selecionado = item; edicao.hidden = !item;
        if (item) campo.value = item.texto;
        atualizarAlcas();
      }
      function atualizarBotao(botao,item) {
        const imagem = botao.firstChild;
        botao.style.width = `${imagem.width*(item.escalaX ?? 1)/1086*100}%`;
        botao.style.height = `${imagem.height*(item.escalaY ?? 1)/1448*100}%`;
        botao.style.left = `${item.x}%`;
        botao.style.top = `${item.y}%`;
        botao.style.transform = `rotate(${item.giro ?? 0}rad)`;
      }
      function atualizarAlcas() {
        const item = estado.selecionado;
        const alvo = [...camada.children].find(b => itensDosBotoes.get(b) === item);
        alcas.hidden = !alvo;
        if (!alvo || !desenho.clientWidth || !desenho.clientHeight) return;
        const w = alvo.offsetWidth, h = alvo.offsetHeight, a = item.giro ?? 0;
        const cx = desenho.clientWidth*item.x/100+w/2, cy = desenho.clientHeight*item.y/100+h/2;
        contorno.style.cssText = `left:${cx}px;top:${cy}px;width:${w}px;height:${h}px;transform:translate(-50%,-50%) rotate(${a}rad)`;
        for (const botao of alcas.querySelectorAll('button')) {
          const direcao = direcoesDaCaixa.find(([d]) => d === botao.dataset.direcao);
          const [dx,dy] = direcao ? girarVetor(direcao[1]*Math.max(26,w/2),direcao[2]*Math.max(26,h/2),a)
            : girarVetor(0,-Math.max(26,h/2)-28,a);
          botao.style.left = `${Math.max(13,Math.min(desenho.clientWidth-13,cx+dx))}px`;
          botao.style.top = `${Math.max(13,Math.min(desenho.clientHeight-13,cy+dy))}px`;
        }
      }
      function iniciarAjuste(evento,direcao) {
        const item = estado.selecionado;
        const alvo = [...camada.children].find(b => itensDosBotoes.get(b) === item);
        if (!alvo || evento.button !== 0 || !evento.isPrimary) return;
        evento.preventDefault(); evento.stopPropagation();
        const botao = evento.currentTarget, ponteiro = evento.pointerId;
        const area = desenho.getBoundingClientRect();
        const w = alvo.offsetWidth, h = alvo.offsetHeight, a = item.giro ?? 0;
        const escalaX = item.escalaX ?? 1, escalaY = item.escalaY ?? 1;
        const cx = area.width*item.x/100+w/2, cy = area.height*item.y/100+h/2;
        const x = evento.clientX, y = evento.clientY;
        const angulo = (px,py) => Math.atan2(py-area.top-cy,px-area.left-cx);
        botao.setPointerCapture(ponteiro);
        const mover = e => {
          if (e.pointerId !== ponteiro || estado.selecionado !== item) return;
          if (!direcao) {
            item.giro = (a+angulo(e.clientX,e.clientY)-angulo(x,y)) % (2*Math.PI);
          } else {
            const [,sx,sy] = direcao;
            const [dx,dy] = girarVetor(e.clientX-x,e.clientY-y,-a);
            let [fx,fy] = fatoresDaCaixa(dx,dy,sx,sy,w,h,e.shiftKey);
            const maxX = Math.min(4/escalaX,2*Math.min(cx,area.width-cx)/w);
            const maxY = Math.min(4/escalaY,2*Math.min(cy,area.height-cy)/h);
            if (e.shiftKey) {
              fx = fy = Math.min(maxX,maxY,Math.max(.25/escalaX,.25/escalaY,fx));
            } else {
              fx = Math.min(maxX,Math.max(.25/escalaX,fx));
              fy = Math.min(maxY,Math.max(.25/escalaY,fy));
            }
            item.escalaX = Math.max(.001,escalaX*fx); item.escalaY = Math.max(.001,escalaY*fy);
            item.x = Math.max(0,(cx-w*fx/2)/area.width*100);
            item.y = Math.max(0,(cy-h*fy/2)/area.height*100);
          }
          atualizarBotao(alvo,item); atualizarAlcas();
        };
        const terminar = e => {
          if (e.pointerId !== ponteiro) return;
          botao.removeEventListener('pointermove',mover);
          botao.removeEventListener('lostpointercapture',terminar);
        };
        botao.addEventListener('pointermove',mover);
        botao.addEventListener('lostpointercapture',terminar);
      }
      for (const direcao of [null,...direcoesDaCaixa]) {
        const botao = document.createElement('button');
        botao.type = 'button';
        const nome = direcao ? 'Redimensionar texto pelo '+direcao[3] : 'Girar texto';
        botao.setAttribute('aria-label',nome); botao.title = nome;
        const icone = document.createElement('span');
        icone.setAttribute('aria-hidden','true');
        if (direcao) botao.dataset.direcao = direcao[0]; else icone.textContent = '↻';
        botao.append(icone);
        botao.onpointerdown = e => iniciarAjuste(e,direcao);
        alcas.append(botao);
      }
      estado.atualizarAlcas = atualizarAlcas;
      estado.selecionar = selecionar;
      barra.querySelector('[data-adicionar-texto]').onclick = () => {
        if (estado.textos.length >= 50) return;
        const item = { texto: '', x: 5, y: 15 }; estado.textos.push(item); selecionar(item); desenhar(id); campo.focus();
      };
      campo.oninput = () => { if (estado.selecionado) { estado.selecionado.texto = campo.value; desenhar(id); } };
      barra.querySelector('[data-excluir-texto]').onclick = () => { estado.textos = estado.textos.filter(t => t !== estado.selecionado); selecionar(null); desenhar(id); };
      estado.criarBotao = item => {
        const botao = document.createElement('button'); botao.type = 'button'; botao.className = 'documento-texto';
        itensDosBotoes.set(botao, item);
        botao.setAttribute('aria-label', item.texto || 'Caixa de texto vazia');
        const imagem = imagemTexto(item.texto || 'Digite seu texto', estiloTexto(id));
        botao.append(imagem); atualizarBotao(botao,item);
        botao.onclick = () => selecionar(item);
        botao.onpointerdown = evento => {
          evento.preventDefault(); botao.focus({ preventScroll: true }); selecionar(item); botao.setPointerCapture(evento.pointerId);
          const rect = desenho.getBoundingClientRect(), inicio = { x: evento.clientX, y: evento.clientY, px: item.x, py: item.y };
          botao.onpointermove = e => {
            item.x = limite(inicio.px + (e.clientX - inicio.x) / rect.width * 100, Math.max(0, 100 - botao.offsetWidth / rect.width * 100));
            item.y = limite(inicio.py + (e.clientY - inicio.y) / rect.height * 100, Math.max(0, 100 - botao.offsetHeight / rect.height * 100));
            botao.style.left = `${item.x}%`; botao.style.top = `${item.y}%`; selecionar(item);
          };
          botao.onpointerup = botao.onpointercancel = () => { botao.onpointermove = null; };
        };
        return botao;
      };
    });
    function desenhar(id) {
      const estado = vistas[id];
      // Biblioteca restaura com editor oculto. Não rasterizar nem limitar
      // posições usando a largura provisória de uma vista sem dimensões.
      if (!estado.camada.getBoundingClientRect().width) return;
      estado.camada.replaceChildren();
      estado.textos.forEach(item => {
        const botao = estado.criarBotao(item);
        // Mantém a caixa inteira no mapa após editar o texto ou mudar a tela.
        const largura = botao.firstChild.width * (item.escalaX ?? 1) / 1086 * 100;
        item.x = limite(item.x, Math.max(0, 100 - largura)); botao.style.left = `${item.x}%`;
        const altura = botao.firstChild.height * (item.escalaY ?? 1) / 1448 * 100;
        item.y = limite(item.y, Math.max(0, 100 - altura)); botao.style.top = `${item.y}%`;
        estado.camada.append(botao);
      });
      estado.atualizarAlcas();
    }
    formulario();
    const larguras = new Map();
    const observador = new ResizeObserver(entradas => {
      entradas.forEach(entrada => {
        const id = Object.keys(vistas).find(id => vistas[id].camada === entrada.target);
        const largura = entrada.contentRect.width;
        if (id && largura !== larguras.get(id)) {
          larguras.set(id, largura);
          if (largura > 0) desenhar(id);
        }
      });
    });
    Object.values(vistas).forEach(v => observador.observe(v.camada));
    window.addEventListener('resize', () => Object.keys(vistas).forEach(desenhar));
    return {
      textoDoBotao: botao => itensDosBotoes.get(botao),
      excluirTexto(id, item) {
        const estado = vistas[id];
        estado.textos = estado.textos.filter(texto => texto !== item);
        estado.selecionar(null);
        desenhar(id);
        estado.camada.closest('[data-mapa-editor]').focus({ preventScroll: true });
      },
      colarTexto(id, texto) {
        const estado = vistas[id];
        if (estado.textos.length >= 50) return false;
        const item = { ...texto, x: texto.x + 3, y: texto.y + 3 };
        estado.textos.push(item);
        estado.selecionar(item);
        desenhar(id);
        estado.camada.lastElementChild.focus({ preventScroll: true });
        return true;
      },
      atualizarFonte(){Object.keys(vistas).forEach(desenhar);},
      ativar(id) { Object.entries(vistas).forEach(([vista, estado]) => { estado.barra.hidden = vista !== id; }); },
      capturar: (aparencia = false) => copiar({ cabecalho, textos: Object.fromEntries(Object.entries(vistas).map(([id, v]) => [id, v.textos])), ...(aparencia ? { estilos: Object.fromEntries(Object.keys(vistas).map(id => [id, estiloTexto(id)])) } : {}) }),
      validar(dados) {
        if (dados === undefined) return;
        const falhar = () => { throw new Error('Textos ou cabeçalho incompatíveis. O mapa aberto foi preservado.'); };
        if (!dados || typeof dados.cabecalho?.ativo !== 'boolean' || !Array.isArray(dados.cabecalho.campos) || dados.cabecalho.campos.length > 12 || !dados.textos) falhar();
        dados.cabecalho.campos.forEach(c => { if (!c || typeof c.nome !== 'string' || c.nome.length > 60 || typeof c.valor !== 'string' || c.valor.length > 200) falhar(); });
        Object.entries(dados.textos).forEach(([id, textos]) => {
          if (!Object.hasOwn(vistas, id) || !Array.isArray(textos) || textos.length > 50) falhar();
          textos.forEach(t => {
            if (!t || typeof t.texto !== 'string' || t.texto.length > 500 || !Number.isFinite(t.x) || t.x < 0 || t.x > 100 || !Number.isFinite(t.y) || t.y < 0 || t.y > 100) falhar();
            for (const fator of [t.escalaX,t.escalaY]) if (fator !== undefined && (!Number.isFinite(fator) || fator < .001 || fator > 4)) falhar();
            if (t.giro !== undefined && (!Number.isFinite(t.giro) || Math.abs(t.giro)>2*Math.PI)) falhar();
          });
        });
      },
      definirCabecalho(dados) {
        cabecalho = copiar(dados); formulario(); atualizarCabecalho();
      },
      restaurar(dados) {
        cabecalho = copiar(dados?.cabecalho || { ativo: false, campos: [] });
        Object.entries(vistas).forEach(([id, estado]) => { estado.textos = copiar(dados?.textos[id] || []); estado.selecionar(null); desenhar(id); });
        formulario(); atualizarCabecalho();
      },
      limpar(id) { vistas[id].textos = []; vistas[id].selecionar(null); desenhar(id); },
      apagarTexto(id,x,y){const e=vistas[id];const botoes=[...e.camada.children];e.textos=e.textos.filter((t,i)=>{const r=botoes[i]?.getBoundingClientRect();return !r||x<r.left||x>r.right||y<r.top||y>r.bottom});e.selecionar(null,false);desenhar(id);},
      restaurarTextos(id,textos){const e=vistas[id];e.textos=copiar(textos||[]);e.selecionar(null,false);desenhar(id);},
      temTexto: id => vistas[id].textos.some(t => t.texto.trim()),
      compor(canvas, dados, id, finalizar = c => c, ocultarCabecalho = false) {
        if (!dados) return finalizar(canvas);
        const ctx = canvas.getContext('2d');
        (dados.textos[id] || []).filter(t => t.texto.trim()).forEach(t => {
          const imagem = imagemTexto(t.texto, dados.estilos?.[id] || estiloTexto(id)); const escala = canvas.width / 1086;
          const w = imagem.width*escala*(t.escalaX ?? 1), h = imagem.height*escala*(t.escalaY ?? 1);
          ctx.save();
          ctx.translate(t.x*canvas.width/100+w/2,t.y*canvas.height/100+h/2);
          ctx.rotate(t.giro ?? 0);
          ctx.drawImage(imagem,-w/2,-h/2,w,h);
          ctx.restore();
        });
        canvas = finalizar(canvas);
        const topo = imagemCabecalho(dados.cabecalho); if (!topo) return canvas;
        const resultado = document.createElement('canvas'); resultado.width = canvas.width;
        const altura = Math.round(topo.height * canvas.width / topo.width); resultado.height = canvas.height + altura;
        if (!ocultarCabecalho) resultado.getContext('2d').drawImage(topo, 0, 0, canvas.width, altura);
        resultado.getContext('2d').drawImage(canvas, 0, altura); return resultado;
      },
    };
  };
})();
