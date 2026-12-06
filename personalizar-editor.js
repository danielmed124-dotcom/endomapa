(()=>{
 const editor=document.querySelector('[data-tela="editor-manual"]'); if(!editor)return;
 // A própria legenda vira uma área editável, com seleção e cursor nativos.
 window.endocartaEditarLegenda=(el,texto,fn,evento)=>{
   if(!el||el.isContentEditable)return;
   el.hidden=false;el.textContent=texto;el.contentEditable='plaintext-only';el.setAttribute('role','textbox');el.setAttribute('aria-multiline','true');el.focus({preventScroll:true});
   const selecao=getSelection();let r=null;
   if(evento){r=document.caretRangeFromPoint?.(evento.clientX,evento.clientY);if(!r&&document.caretPositionFromPoint){const c=document.caretPositionFromPoint(evento.clientX,evento.clientY);if(c){r=document.createRange();r.setStart(c.offsetNode,c.offset);r.collapse(true);}}}
   if(!r||!el.contains(r.startContainer)){r=document.createRange();r.selectNodeContents(el);r.collapse(false);}selecao.removeAllRanges();selecao.addRange(r);
   const textoAtual=()=>el.innerText.replace(/\r/g,'').replace(/\n$/,'').slice(0,1000);
   const input=()=>fn(textoAtual(),false);
   const key=e=>{if(e.key==='Escape'){e.preventDefault();el.blur();}e.stopPropagation();};
   const fim=()=>{const valor=textoAtual();el.removeEventListener('input',input);el.removeEventListener('keydown',key);el.removeAttribute('contenteditable');el.removeAttribute('role');el.removeAttribute('aria-multiline');fn(valor,true);};
   el.addEventListener('input',input);el.addEventListener('keydown',key);el.addEventListener('blur',fim,{once:true});
 };
 const comandos=editor.querySelector('#comandos-exportacao');const status=editor.querySelector('[data-estado-mapa-manual]');comandos.append(status);
 const atalho=document.querySelector('[data-atalho-exportacao]');
 atalho?.addEventListener('click',()=>{document.activeElement?.blur();if(editor.hidden)window.endomapaAbrirTela('editor-manual');requestAnimationFrame(()=>{comandos.scrollIntoView({behavior:'smooth',block:'start'});comandos.focus({preventScroll:true});});});
})();
(()=>{const editor=document.querySelector('[data-tela="editor-manual"]');if(!editor)return;const atualizar=()=>{const visivel=[...editor.querySelectorAll('[data-mapa-editor]')].some(m=>{const r=m.getBoundingClientRect();return r.height>0&&r.bottom>innerHeight*.35&&r.top<innerHeight*.65});editor.classList.toggle('ferramentas-fora-mapa',!visivel)};addEventListener('scroll',atualizar,{passive:true});addEventListener('resize',atualizar);atualizar()})();
