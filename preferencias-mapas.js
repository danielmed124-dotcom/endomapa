(() => {
  'use strict';
  const dialog = document.querySelector('.config-dialog');
  if (!dialog) return;
  const painel = document.createElement('fieldset');
  painel.innerHTML = `<legend>Preferências dos mapas</legend>
    <label>Vista inicial <select name="vista-inicial">
      <option value="">Seguir a seleção do editor</option><option value="coronal">Coronal</option>
      <option value="sagital">Sagital</option><option value="ambas">Coronal e sagital</option>
    </select></label>
    <label><input type="checkbox" name="lado-a-lado"> Mostrar coronal e sagital lado a lado</label>
    <label>Inserir os lados nos mapas compatíveis <select name="lados-iniciais">
      <option value="">Padrão da conta</option><option value="sim">Ligado</option><option value="nao">Desligado</option>
    </select></label>
    <div data-campos-padrao></div>
    <button type="button" data-nome-campo>Adicionar campo ao cabeçalho</button>
    <p>Os nomes dos campos ficam salvos na conta. Os valores são preenchidos a cada exame.</p>
    <p role="status" data-estado-padroes></p>`;
  dialog.querySelector('footer').before(painel);
  const buscar = seletor => painel.querySelector(seletor);
  const campos = buscar('[data-campos-padrao]');
  const ladoALado = buscar('[name="lado-a-lado"]');
  const status = buscar('[data-estado-padroes]');
  const padrao = () => ({ vista: '', ladoALado: true, lados: null, cabecalho: null });
  let dados = padrao(), conta = '', leitura, podeSalvar = false, layoutAnterior;
  function avisar() {
    window.dispatchEvent(new CustomEvent('endocarta:preferencias-mapas', { detail: { conta, dados } }));
  }
  function incluirCampo(nome = '') {
    if (campos.children.length >= 12) return;
    const linha = document.createElement('div');
    const rotulo = document.createElement('label');
    rotulo.textContent = 'Nome do campo ';
    const entrada = document.createElement('input');
    entrada.maxLength = 60; entrada.value = nome;
    rotulo.append(entrada);
    const remover = document.createElement('button');
    remover.type = 'button'; remover.textContent = 'Remover campo';
    remover.onclick = () => linha.remove();
    linha.append(rotulo, remover); campos.append(linha);
    return entrada;
  }
  function preencher() {
    buscar('[name="vista-inicial"]').value = dados.vista;
    ladoALado.checked = dados.ladoALado;
    buscar('[name="lados-iniciais"]').value = dados.lados === null ? '' : dados.lados ? 'sim' : 'nao';
    campos.replaceChildren();
    dados.cabecalho?.nomes.forEach(nome => incluirCampo(nome));
    painel.disabled = !podeSalvar;
  }
  buscar('[data-nome-campo]').onclick = () => incluirCampo()?.focus();
  window.endocartaPreferenciasMapas = {
    conta: () => podeSalvar ? conta : '', dados: () => dados, salvar: salvarPreferencias,
    cabecalho: () => ({
      ativo: false,
      campos: (dados.cabecalho?.nomes || []).map(nome => ({ nome, valor: '' })),
    }),
  };
  const simulado = () => window.ENDOMAPA_SUPABASE?.projectUrl === 'simulado';
  window.addEventListener('endomapa:perfil-carregado', evento => {
    const id = evento.detail.user_id;
    if (!id || conta === id) return;
    conta = id; dados = padrao(); podeSalvar = false; preencher();
    leitura = (async () => {
      try {
        let registro;
        if (simulado()) registro = JSON.parse(localStorage.getItem('endocarta-padroes-' + id) || 'null');
        else {
          const resposta = await window.endomapaSupabase.from('personalizacao_mapas').select('preferencias').eq('user_id', id).maybeSingle();
          if (resposta.error) throw resposta.error;
          registro = resposta.data?.preferencias;
        }
        if (conta !== id) return;
        dados = { ...padrao(), ...registro }; podeSalvar = true; status.textContent = '';
      } catch {
        if (conta !== id) return;
        status.textContent = 'Não foi possível carregar as preferências dos mapas.';
      }
      if (conta === id) { preencher(); avisar(); }
    })();
  });
  document.querySelector('.config-engrenagem')?.addEventListener('click', async () => {
    layoutAnterior = document.querySelector('[data-lado-a-lado-editor]')?.checked;
    await leitura;
    preencher();
  });
  function preverLayout(valor) {
    window.dispatchEvent(new CustomEvent('endocarta:prever-layout-mapas', { detail: valor }));
  }
  ladoALado.addEventListener('change', () => preverLayout(ladoALado.checked));
  dialog.addEventListener('close', () => {
    if (layoutAnterior !== undefined) preverLayout(layoutAnterior);
    layoutAnterior = undefined;
  });
  async function salvarPreferencias() {
    if (!podeSalvar) return;
    const id = conta, lados = buscar('[name="lados-iniciais"]').value;
    const registro = {
      vista: buscar('[name="vista-inicial"]').value,
      ladoALado: ladoALado.checked,
      lados: lados ? lados === 'sim' : null,
      cabecalho: {
        nomes: [...campos.querySelectorAll('input')].map(input => input.value.trim()).filter(Boolean),
      },
    };
    if (JSON.stringify(registro) === JSON.stringify(dados)) return;
    painel.disabled = true;
    try {
      if (simulado()) localStorage.setItem('endocarta-padroes-' + id, JSON.stringify(registro));
      else {
        const { error } = await window.endomapaSupabase.from('personalizacao_mapas').upsert({ user_id: id, preferencias: registro });
        if (error) throw error;
      }
      if (conta !== id) return;
      dados = registro; layoutAnterior = registro.ladoALado; avisar();
    } catch {
      throw new Error('As preferências dos mapas não foram salvas. Confira a conexão e tente novamente.');
    } finally { if (conta === id) painel.disabled = false; }
  }
})();
