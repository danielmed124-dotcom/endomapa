(()=>{
 const editor=document.querySelector('[data-tela="editor-manual"]'); if(!editor)return;
 // Atualiza apenas os trechos automáticos modificados nos controles, preservando o restante do texto.
 window.endocartaSincronizarLegenda=(texto,antes,depois)=>{
   if(typeof texto!=='string')return texto;
   let inicio=0,fa=antes.length,fd=depois.length;
   while(inicio<fa&&inicio<fd&&antes[inicio]===depois[inicio])inicio++;
   while(fa>inicio&&fd>inicio&&antes[fa-1]===depois[fd-1]){fa--;fd--;}
   const antigo=antes.slice(inicio,fa),novo=depois.slice(inicio,fd),linhas=texto?texto.split('\n'):[];
   if(!antigo.length&&!novo.length)return texto;
   const pos=antigo.length?linhas.findIndex((_,i)=>antigo.every((l,j)=>linhas[i+j]===l)):-1;
   if(pos>=0)linhas.splice(pos,antigo.length,...novo);
   else if(novo.length&&!linhas.some((_,i)=>novo.every((l,j)=>linhas[i+j]===l)))linhas.push(...novo);
   return linhas.join('\n').slice(0,1000);
 };
 // A própria legenda vira uma área editável, com seleção e cursor nativos.
 window.endocartaEditarLegenda=(el,texto,fn,evento)=>{
   if(!el||el.isContentEditable)return;
   el.hidden=false;el.textContent=texto;el.contentEditable='plaintext-only';el.setAttribute('role','textbox');el.setAttribute('aria-multiline','true');el.focus({preventScroll:true});
   const selecao=getSelection();let r=null;
   if(evento){r=document.caretRangeFromPoint?.(evento.clientX,evento.clientY);if(!r&&document.caretPositionFromPoint){const c=document.caretPositionFromPoint(evento.clientX,evento.clientY);if(c){r=document.createRange();r.setStart(c.offsetNode,c.offset);r.collapse(true);}}}
   if(!r||!el.contains(r.startContainer)){r=document.createRange();r.selectNodeContents(el);r.collapse(false);}selecao.removeAllRanges();selecao.addRange(r);
   const textoAtual=()=>el.innerText.replace(/\r/g,'').replace(/\n$/,'').slice(0,1000);
   let alterado=false;const input=()=>{alterado=true;fn(textoAtual(),false,true);};
   const key=e=>{if(e.key==='Escape'){e.preventDefault();el.blur();}e.stopPropagation();};
   const fim=()=>{const valor=textoAtual();el.removeEventListener('input',input);el.removeEventListener('keydown',key);el.removeAttribute('contenteditable');el.removeAttribute('role');el.removeAttribute('aria-multiline');fn(valor,true,alterado);};
   el.addEventListener('input',input);el.addEventListener('keydown',key);el.addEventListener('blur',fim,{once:true});
 };
 const comandos=editor.querySelector('#comandos-exportacao');const status=editor.querySelector('[data-estado-mapa-manual]');comandos.append(status);
 const atalho=document.querySelector('[data-atalho-exportacao]');
 atalho?.addEventListener('click',()=>{document.activeElement?.blur();if(editor.hidden)window.endomapaAbrirTela('editor-manual');requestAnimationFrame(()=>{comandos.scrollIntoView({behavior:'smooth',block:'start'});comandos.focus({preventScroll:true});});});
})();
(()=>{const editor=document.querySelector('[data-tela="editor-manual"]');if(!editor)return;const atualizar=()=>{const visivel=[...editor.querySelectorAll('[data-mapa-editor]')].some(m=>{const r=m.getBoundingClientRect();return r.height>0&&r.bottom>innerHeight*.35&&r.top<innerHeight*.65});editor.classList.toggle('ferramentas-fora-mapa',!visivel)};addEventListener('scroll',atualizar,{passive:true});addEventListener('resize',atualizar);atualizar()})();
