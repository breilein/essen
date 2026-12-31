(function(root){
'use strict';
const PAGE=8;
function create({container,getIndex,onChange=()=>{}}){
 const input=container.querySelector('[data-picker-input]'),clear=container.querySelector('[data-picker-clear]'),toggle=container.querySelector('[data-picker-toggle]');
 const panel=container.querySelector('[data-picker-panel]'),list=container.querySelector('[data-picker-list]'),count=container.querySelector('[data-picker-count]');
 const status=container.querySelector('[data-picker-status]'),more=container.querySelector('[data-picker-more]');
 let selected='',previous='',historical=null,required=false,enabled=true,limit=PAGE,active=-1,matches=[],opened=false;
 const option=id=>getIndex().get(id)||(historical?.id===id?historical:null);
 function validity(){
  const pending=!!input.value.trim()&&!selected;
  input.setCustomValidity(enabled&&(pending||required&&!selected)?'Bitte ein Gericht aus den Treffern auswählen.':'');
  clear.hidden=!input.value;
  status.textContent=selected?'✓ Gericht ausgewählt':pending?'Bitte einen Treffer auswählen.':'';
 }
 function highlight(i,scroll=false){
  active=i;
  [...list.children].forEach((el,n)=>el.classList.toggle('is-active',n===i));
  if(i>=0&&list.children[i]){
   input.setAttribute('aria-activedescendant',list.children[i].id);
   if(scroll)list.children[i].scrollIntoView({block:'nearest'});
  }else input.removeAttribute('aria-activedescendant');
 }
 function draw(){
  matches=getIndex().pick(selected?'':input.value,historical);
  count.textContent=matches.length===0?'Keine passenden Gerichte gefunden.':matches.length+' '+(matches.length===1?'Gericht':'Gerichte')+(matches.length>limit?' · '+limit+' angezeigt':'');
  const fragment=document.createDocumentFragment();
  for(const [i,result] of matches.slice(0,limit).entries()){
   const r=result.recipe,row=document.createElement('div'),title=document.createElement('strong');
   row.id=input.id+'-option-'+i;row.className='picker-option';row.setAttribute('role','option');row.setAttribute('aria-selected',String(r.id===selected));row.dataset.recipeId=r.id;
   title.textContent=r.name;row.append(title);
   const detail=[r.category,result.detail].filter(Boolean).join(' · ');
   if(detail){const sub=document.createElement('span');sub.textContent=detail;row.append(sub);}
   fragment.append(row);
  }
  list.replaceChildren(fragment);more.hidden=matches.length<=limit;highlight(-1);
 }
 function show({reset=true}={}){
  if(!enabled)return;
  if(reset)limit=PAGE;
  opened=true;panel.hidden=false;input.setAttribute('aria-expanded','true');toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Gerichteliste schließen');
  draw();
 }
 function close(){
  opened=false;panel.hidden=true;input.setAttribute('aria-expanded','false');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Gerichteliste öffnen');highlight(-1);
 }
 function apply(id,notify=true){
  const r=id?option(id):null,old=selected;
  selected=r?.id||'';previous=selected;input.value=r?.name||'';validity();close();
  if(notify&&old!==selected)onChange();
 }
 function choose(id,pointer=false){
  if(!enabled||!option(id))return;
  apply(id);
  // Hide the mobile keyboard after tapping a result; keyboard users keep focus.
  if(pointer&&document.activeElement===input)toggle.focus({preventScroll:true});
 }
 function reset(id='',fallback=null){
  historical=fallback;limit=PAGE;apply(id||'',false);
 }
 function configure({enabled:nextEnabled=true,required:nextRequired=false}={}){
  enabled=nextEnabled;required=nextRequired;input.disabled=toggle.disabled=clear.disabled=!enabled;
  input.required=enabled&&required;input.setAttribute('aria-required',String(enabled&&required));
  if(!enabled)close();
  validity();
 }
 input.addEventListener('focus',()=>{if(!opened)show();});
 input.addEventListener('click',()=>{if(!opened)show();});
 input.addEventListener('input',()=>{
  const changed=!!selected;
  if(changed)previous=selected;
  selected='';validity();show();
  if(changed)onChange();
 });
 input.addEventListener('invalid',()=>{if(enabled)show();});
 input.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();if(!opened)show();
   if(!matches.length)return;
   let next=active<0?(e.key==='ArrowDown'?0:Math.min(limit,matches.length)-1):active+(e.key==='ArrowDown'?1:-1);
   if(next>=limit&&next<matches.length){limit+=PAGE;draw();}
   highlight(Math.max(0,Math.min(next,matches.length-1,limit-1)),true);
  }else if(e.key==='Enter'){
   // An exact string is not a selection. Enter only confirms a highlighted result.
   e.preventDefault();if(opened&&active>=0)choose(matches[active].recipe.id);
   else if(!opened&&!selected)show();
  }else if(e.key==='Escape'&&opened){
   e.preventDefault();e.stopPropagation();
   if(!selected&&previous)apply(previous);else close();
  }
 });
 toggle.addEventListener('click',e=>{
  if(opened)close();
  else{if(e.detail===0)input.focus({preventScroll:true});if(!opened)show();}
 });
 clear.addEventListener('click',()=>{
  const changed=!!selected;selected=previous='';input.value='';validity();
  input.focus({preventScroll:true});show();if(changed)onChange();
 });
 // Do not steal focus on a mouse press in the result list. Touch can still
 // scroll the containing dialog; clicking a result explicitly commits its ID.
 list.addEventListener('mousedown',e=>{if(e.target.closest('[data-recipe-id]'))e.preventDefault();});
 list.addEventListener('click',e=>{const row=e.target.closest('[data-recipe-id]');if(row)choose(row.dataset.recipeId,true);});
 more.addEventListener('click',e=>{
  const first=limit;limit+=PAGE;draw();
  if(e.detail===0){input.focus({preventScroll:true});highlight(first,true);}
  else{if(more.hidden)toggle.focus({preventScroll:true});list.children[first]?.scrollIntoView({block:'nearest'});}
 });
 container.addEventListener('focusout',e=>{if(e.relatedTarget&&!container.contains(e.relatedTarget))close();});
 document.addEventListener('pointerdown',e=>{if(opened&&!container.contains(e.target))close();});
 container.closest('dialog')?.addEventListener('close',close);
 configure();
 return {reset,configure,get value(){return selected;}};
}
root.MealRecipePicker={create};
})(window);
