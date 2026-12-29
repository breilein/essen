(function(root){
'use strict';
const C=root.MealCore,Q=root.MealShoppingCore,$=id=>document.getElementById(id);
function create({getState,getWeek,changeWeek,save,announce,id}){
 const dateFmt=new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'short',year:'numeric'});
 const shortDate=new Intl.DateTimeFormat('de-DE',{weekday:'short',day:'numeric',month:'numeric'});
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 let busy=false,editId=null,editWeek=null;
 const error=message=>{$('shopExtraError').textContent=message;$('shopExtraError').hidden=!message;};
 function render(){
   const list=Q.calculate(getState(),getWeek()),active=list.items.filter(x=>!x.excluded),excluded=list.items.length-active.length,unknown=active.filter(x=>x.unknown).length;
   const week=C.isoWeek(list.week),focus=document.activeElement?.dataset.shopFocus;
   $('shopWeekLabel').textContent='KW '+week.week+' · '+week.year;
   $('shopWeekDates').textContent=dateFmt.format(C.date(list.week))+' – '+dateFmt.format(C.date(C.add(list.week,6)));
   $('shopSummary').replaceChildren(el('strong','',(active.length+list.extras.length)+' Artikel zum Einkauf'),el('span','',list.cooks+' '+(list.cooks===1?'Kochtag':'Kochtage')));
   const warnings=$('shopWarnings');warnings.replaceChildren();
   if(list.open.length)warnings.append(el('p','',list.open.length+' '+(list.open.length===1?'Tag ist':'Tage sind')+' noch offen. Die Liste kann unvollständig sein.'));
   if(list.missing.length){
     warnings.append(el('p','','Für diese Kochtage fehlen Zutaten:'));
     const ul=el('ul');for(const m of list.missing)ul.append(el('li','',shortDate.format(C.date(m.day))+': '+m.name));warnings.append(ul);
   }
   if(unknown)warnings.append(el('p','',unknown+' '+(unknown===1?'Zutat hat':'Zutaten haben')+' offene Mengen – bitte prüfen.'));
   warnings.hidden=warnings.childElementCount===0;
   $('shopCopy').disabled=busy||!active.length&&!list.extras.length;
   $('shopExtraAdd').disabled=busy||list.extras.length>=100;
   for(const name of ['shopPrev','shopNext','shopToday'])$(name).disabled=busy;
   $('shopReset').hidden=!Object.keys(getState().shopping[list.week]?.excluded||{}).length;
   $('shopReset').disabled=busy;
   const items=$('shopItems');items.replaceChildren();
   if(!list.items.length)items.append(el('p','empty-state',list.cooks?'Noch keine berechenbaren Zutaten. Ergänze sie in den Gerichten.':'Für diese Woche sind keine Kochtage geplant.'));
   // Active rows first; hidden-by-stock rows remain visible and can be restored.
   for(const item of [...active,...list.items.filter(x=>x.excluded)]){
     const label=el('label','shop-row'+(item.excluded?' stocked':'')),check=el('input','shop-check');
     check.type='checkbox';check.checked=!item.excluded;check.disabled=busy;check.dataset.shopFocus=item.key;
     check.setAttribute('aria-label','Einkaufen: '+item.name+' · '+Q.quantity(item.amount,item.unit,item.unknown));
     const info=el('span','shop-info');
     info.append(el('strong','shop-name',item.name),el('span','shop-quantity',Q.quantity(item.amount,item.unit,item.unknown)));
     if(item.excluded)info.append(el('span','shop-tag','Vorrat reicht'));
     if(item.changed)info.append(el('span','shop-tag shop-review','Menge geändert – erneut prüfen'));
     info.append(el('span','shop-sources',item.sources.map(s=>shortDate.format(C.date(s.day))+' '+s.name).join(' · ')));
     label.append(check,info);items.append(label);
     check.addEventListener('change',()=>mutate(()=>Q.setExcluded(getState(),list.week,item.key,!check.checked,item.signature)));
   }
   if(excluded)items.append(el('p','hint',excluded+' '+(excluded===1?'Zutat als Vorrat markiert':'Zutaten als Vorrat markiert')+'.'));
   const extras=$('shopExtras');extras.replaceChildren();
   if(!list.extras.length)extras.append(el('p','empty-state','Noch keine Zusatzartikel.'));
   for(const item of list.extras){
     const btn=el('button','shop-extra-row');btn.type='button';btn.disabled=busy;btn.dataset.shopFocus='extra:'+item.id;btn.setAttribute('aria-label','Zusatzartikel bearbeiten: '+item.name);
     const info=el('span','shop-info');info.append(el('strong','shop-name',item.name));
     if(item.amount!==null||item.unit)info.append(el('span','shop-quantity',Q.quantity(item.amount,item.unit)));
     btn.append(info,el('span','row-action','›'));btn.addEventListener('click',()=>openExtra(item.id));extras.append(btn);
   }
   if(focus&&!busy&&!$('shoppingView').hidden){const match=[...$('shoppingView').querySelectorAll('[data-shop-focus]')].find(x=>x.dataset.shopFocus===focus);match?.focus({preventScroll:true});}
 }
 async function mutate(fn){
   if(busy)return false;
   busy=true;
   // Disable current controls without replacing the focused checkbox before saving.
   $('shoppingView').querySelectorAll('button,input').forEach(n=>{n.disabled=true;});
   const modalControls=[...$('shopExtraDialog').querySelectorAll('button,input')];modalControls.forEach(n=>{n.disabled=true;});
   try{await save(fn());return true;}catch(e){announce(e.message,true);return false;}finally{busy=false;modalControls.forEach(n=>{n.disabled=false;});render();}
 }
 function openExtra(itemId){
   editWeek=getWeek();editId=itemId;
   const existing=itemId?getState().shopping[editWeek]?.extras[itemId]:null;
   if(itemId&&!existing){announce('Der Zusatzartikel ist nicht mehr vorhanden.',true);return;}
   $('shopExtraTitle').textContent=existing?'Zusatzartikel bearbeiten':'Zusatzartikel hinzufügen';
   $('shopExtraName').value=existing?.name||'';$('shopExtraAmount').value=existing?.amount??'';$('shopExtraUnit').value=existing?.unit||'';
   $('shopExtraDelete').hidden=!existing;error('');$('shopExtraDialog').showModal();$('shopExtraName').focus();
 }
 $('shopExtraAdd').addEventListener('click',()=>openExtra(null));
 $('shopExtraForm').addEventListener('submit',async e=>{
   e.preventDefault();if(busy)return;error('');
   let item;try{item=C.validateExtra({name:$('shopExtraName').value,amount:C.parseAmount($('shopExtraAmount').value),unit:$('shopExtraUnit').value});}catch(e){error(e.message);return;}
   if(await mutate(()=>Q.saveExtra(getState(),editWeek,editId||id(),item))){$('shopExtraDialog').close();announce('Zusatzartikel gespeichert.');}
   else error('Speichern fehlgeschlagen. Prüfe den Datenstatus; Deine Eingabe bleibt erhalten.');
 });
 $('shopExtraDelete').addEventListener('click',async()=>{
   if(!editId||busy||!confirm('Diesen Zusatzartikel löschen?'))return;
   if(await mutate(()=>Q.saveExtra(getState(),editWeek,editId,null))){$('shopExtraDialog').close();announce('Zusatzartikel gelöscht.');}
 });
 $('shopExtraDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 $('shopReset').addEventListener('click',async()=>{
   if(!confirm('Alle Vorratsmarkierungen dieser Woche zurücksetzen? Die Zutaten stehen anschließend wieder auf der Einkaufsliste.'))return;
   await mutate(()=>Q.clearExcluded(getState(),getWeek()));
 });
 $('shopPrev').addEventListener('click',()=>changeWeek(-7));
 $('shopNext').addEventListener('click',()=>changeWeek(7));
 $('shopToday').addEventListener('click',()=>changeWeek(0));
 function selectText(){$('shopCopyText').focus();$('shopCopyText').select();$('shopCopyText').setSelectionRange(0,$('shopCopyText').value.length);}
 $('shopSelectText').addEventListener('click',selectText);
 $('shopCopy').addEventListener('click',async()=>{
   const value=Q.exportText(Q.calculate(getState(),getWeek()));
   if(!value)return;
   try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(value);announce('Einkaufsliste kopiert.');}
   catch(e){$('shopCopyText').value=value;$('shopCopyDialog').showModal();selectText();}
 });
 return {render};
}
root.MealShoppingUI={create};
})(window);
