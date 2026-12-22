(()=>{'use strict';
const modelos=[{"tipo":"parcial","ovarios":"preservados","id":"histerectomia-parcial-preservados","nome":"Histerectomia parcial — ovários preservados","arquivo":"parcial-ovarios-preservados.png"},{"tipo":"parcial","ovarios":"direita","id":"histerectomia-parcial-direita","nome":"Histerectomia parcial — ooforectomia direita","arquivo":"parcial-ooforectomia-direita-v1.png"},{"tipo":"parcial","ovarios":"esquerda","id":"histerectomia-parcial-esquerda","nome":"Histerectomia parcial — ooforectomia esquerda","arquivo":"parcial-ooforectomia-esquerda-v1.png"},{"tipo":"parcial","ovarios":"bilateral","id":"histerectomia-parcial-bilateral","nome":"Histerectomia parcial — ooforectomia bilateral","arquivo":"parcial-ooforectomia-bilateral-v1.png"},{"tipo":"total","ovarios":"preservados","id":"histerectomia-total-preservados","nome":"Histerectomia total — ovários preservados","arquivo":"total-ovarios-preservados-v3.png"},{"tipo":"total","ovarios":"direita","id":"histerectomia-total-direita","nome":"Histerectomia total — ooforectomia direita","arquivo":"total-ooforectomia-direita-v3.png"},{"tipo":"total","ovarios":"esquerda","id":"histerectomia-total-esquerda","nome":"Histerectomia total — ooforectomia esquerda","arquivo":"total-ooforectomia-esquerda-v3.png"},{"tipo":"total","ovarios":"bilateral","id":"histerectomia-total-bilateral","nome":"Histerectomia total — ooforectomia bilateral","arquivo":"total-ooforectomia-bilateral-v3.png"}];
const sagitais = [
  { id: 'histerectomia-parcial-sagital', tipo: 'parcial', nome: 'Histerectomia parcial — sagital' },
  { id: 'histerectomia-total-sagital', tipo: 'total', nome: 'Histerectomia total — sagital' },
];
const tipo = document.querySelector('[data-tipo-histerectomia]');
const ovarios = document.querySelector('[data-ovarios-histerectomia]');
const plano = document.querySelector('[data-plano-histerectomia]');
const aviso = document.querySelector('[data-aviso-plano-histerectomia]');
const planos = ['coronal', 'sagital', 'ambas'];
const ehSagital = id => sagitais.some(modelo => modelo.id === id);
const vistas = () => {
  const coronal = modelos.find(m => m.tipo === tipo.value && m.ovarios === ovarios.value).id;
  const sagital = sagitais.find(m => m.tipo === tipo.value).id;
  if (ovarios.value !== 'preservados' || plano.value === 'coronal') return [coronal];
  return plano.value === 'sagital' ? [sagital] : [coronal, sagital];
};
const capturar = () => ({ tipo: tipo.value, ovarios: ovarios.value, plano: plano.value });
function validar(d) {
  if (d === undefined) return;
  if (!d || !['parcial', 'total'].includes(d.tipo) ||
      !['preservados', 'direita', 'esquerda', 'bilateral'].includes(d.ovarios) ||
      (d.plano !== undefined && !planos.includes(d.plano)) ||
      (d.ovarios !== 'preservados' && d.plano && d.plano !== 'coronal')) {
    throw Error('Combinação de histerectomia inválida.');
  }
}
function atualizarPlanos() {
  const temSagital = ovarios.value === 'preservados';
  for (const item of plano.options) item.disabled = item.value !== 'coronal' && !temSagital;
  if (!temSagital) plano.value = 'coronal';
  aviso.hidden = temSagital;
}
window.endocartaHisterectomias = {
  modelos, sagitais, ehSagital, vistas, capturar, validar,
  vista: () => vistas()[0],
  nome: id => [...modelos, ...sagitais].find(m => m.id === id)?.nome,
  restaurar(d) {
    validar(d);
    tipo.value = d?.tipo || 'parcial';
    ovarios.value = d?.ovarios || 'preservados';
    plano.value = d?.plano || 'coronal';
    atualizarPlanos();
  },
  semOvario(id, lado) {
    const modelo = modelos.find(m => m.id === id);
    return Boolean(modelo && (modelo.ovarios === 'bilateral' ||
      modelo.ovarios === (lado === 'direito' ? 'direita' : 'esquerda')));
  },
};
for (const select of [tipo, ovarios, plano]) select.addEventListener('change', () => {
  atualizarPlanos();
  document.querySelector('[data-mapa-especial]').value = 'histerectomia';
  const radio = document.querySelector('input[name="vistas-editor"][value="especiais"]');
  radio.checked = true;
  radio.dispatchEvent(new Event('change', { bubbles: true }));
});
atualizarPlanos();
})();
