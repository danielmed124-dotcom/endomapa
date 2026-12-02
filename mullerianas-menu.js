(()=>{'use strict';
const modelos=[{"grupo": "Arqueado", "id": "mulleriana-arqueado", "nome": "Útero arqueado"}, {"grupo": "Septados", "id": "mulleriana-septado-incompleto", "nome": "Útero septado incompleto"}, {"grupo": "Septados", "id": "mulleriana-septado-completo", "nome": "Útero septado completo"}, {"grupo": "Bicornos", "id": "mulleriana-bicorno", "nome": "Útero bicorno unicolo"}, {"grupo": "Bicornos", "id": "mulleriana-bicorno-bicolo", "nome": "Útero bicorno bicolo"}, {"grupo": "Unicornos", "id": "mulleriana-unicorno-direito", "nome": "Útero unicorno direito"}, {"grupo": "Unicornos", "id": "mulleriana-unicorno-esquerdo", "nome": "Útero unicorno esquerdo"}, {"grupo": "Unicornos", "id": "mulleriana-unicorno-remanescente-1", "nome": "Unicorno com remanescente uterino atrófico (1)"}, {"grupo": "Unicornos", "id": "mulleriana-unicorno-remanescente-2", "nome": "Unicorno com remanescente uterino atrófico (2)"}, {"grupo": "Unicornos", "id": "mulleriana-unicorno-comunicante", "nome": "Unicorno com corno comunicante"}, {"grupo": "Didelfos", "id": "mulleriana-didelfo", "nome": "Útero didelfo"}, {"grupo": "Didelfos", "id": "mulleriana-didelfo-septo-parcial", "nome": "Didelfo com septo parcial"}, {"grupo": "Didelfos", "id": "mulleriana-didelfo-septo-completo", "nome": "Didelfo com septo completo"}, {"grupo": "Didelfos", "id": "mulleriana-didelfo-obstrucao-direita", "nome": "Didelfo com obstrução da hemivagina direita"}, {"grupo": "Didelfos", "id": "mulleriana-didelfo-obstrucao-esquerda", "nome": "Didelfo com obstrução da hemivagina esquerda"}];
const especial=document.querySelector('[data-mapa-especial]'),menu=document.querySelector('[data-menu-especial]'),lista=document.querySelector('[data-lista-menu-especial]'),texto=document.querySelector('[data-texto-menu-especial]');
let atual=modelos[0].id;
const botoes=new Map(),categorias=new Map();
let grupoMullerianas;
function botao(label,id,callback){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.especialItem=id;b.setAttribute('aria-pressed','false');
 b.addEventListener('click',callback);botoes.set(id,b);return b;
}
function detalhes(label,classe){
 const d=document.createElement('details');d.className=classe;const s=document.createElement('summary');s.textContent=label;d.append(s);return d;
}
function nome(id){return modelos.find(m=>m.id===id)?.nome;}
function atualizar(){
 const id=especial.value==='malformacoes-mullerianas'?atual:especial.value;
 texto.textContent=especial.value==='malformacoes-mullerianas'?'Malformações müllerianas — '+nome(atual):(especial.selectedOptions[0]?.textContent||'Selecione o mapa');
 for(const [key,b] of botoes)b.setAttribute('aria-pressed',String(key===id));
 if(especial.value==='malformacoes-mullerianas'){
  grupoMullerianas.open=true;const atualGrupo=modelos.find(m=>m.id===atual)?.grupo;
  for(const [g,d] of categorias)d.open=g===atualGrupo;
 }
}
function escolher(espec,id){
 if(id)atual=id;especial.value=espec;especial.dispatchEvent(new Event('change',{bubbles:true}));atualizar();menu.open=false;
}
for(const o of [...especial.options]){
 if(o.value!=='malformacoes-mullerianas'){lista.append(botao(o.textContent,o.value,()=>escolher(o.value)));continue;}
 grupoMullerianas=detalhes('Malformações müllerianas','menu-especial-unico__grupo');
 for(const grupo of [...new Set(modelos.map(m=>m.grupo))]){
  const d=detalhes(grupo,'menu-especial-unico__categoria');categorias.set(grupo,d);
  d.querySelector('summary').addEventListener('click',()=>{for(const [g,other] of categorias)if(g!==grupo)other.open=false;});
  for(const m of modelos.filter(m=>m.grupo===grupo))d.append(botao(m.nome,m.id,()=>escolher('malformacoes-mullerianas',m.id)));
  grupoMullerianas.append(d);
 }
 lista.append(grupoMullerianas);
}
menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}});
especial.addEventListener('change',atualizar);
window.endocartaMullerianas={modelos,nome,vista:()=>atual,selecionar(id){if(!nome(id))return false;atual=id;return true;},mostrar(){atualizar();}};
atualizar();
})();