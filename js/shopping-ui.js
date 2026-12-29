(function(root){
'use strict';
const C=root.MealCore,Q=root.MealShoppingCore,$=id=>document.getElementById(id);
function create({getState,getWeek,changeWeek,save,announce,id}){
 const dateFmt=new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'short',year:'numeric'});
 const shortDate=new Intl.DateTimeFormat('de-DE',{weekday:'short',day:'numeric',month:'numeric'});
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 let busy=false,editId=null,editWeek=null,lastToday=C.key(new Date());
 const currentList=()=>Q.calculate(getState(),getWeek());
 const error=message=>{$('shopExtraError').textContent=message;$('shopExtraError').hidden=!message;};
 function render(){
   lastToday=C.key(new Date());
   const list=currentList(),active=list.items.filter(x=>!x.excluded),excluded=list.items.length-active.length,unknown=active.filter(x=>x.unknown).length;
   const week=C.isoWeek(list.week),focus=document.activeElement?.dataset.shopFocus;
   $('shopWeekLabel').textContent='KW '+week.week+' · '+week.year;
   $('shopWeekDates').textContent=dateFmt.format(C.date(list.week))+' – '+dateFmt.format(C.date(C.add(list.week,6)));
   $('shopSummary').replaceChildren(el('strong','',(active.length+list.extras.length)+' Artikel zum Einkauf'),el('span','',list.cooks+' '+(list.cooks===1?'Kochtag':'Kochtage')));
   const warnings=$('shopWarnings');warnings.replaceChildren();
   if(list.pastWeek)warnings.append(el('p','','Diese Woche ist vergangen. Ihre Einkäufe werden nicht mehr angezeigt. Der Wochenplan bleibt erhalten.'));
   if(list.open.length)warnings.append(el('p','',list.open.length+' '+(list.open.length===1?'Tag ist':'Tage sind')+' noch offen. Die Liste kann unvollständig sein.'));
   if(list.missing.length){
     warnings.append(el('p','','Für diese Kochtage fehlen Zutaten:'));
     const ul=el('ul');for(const m of list.missing)ul.append(el('li','',shortDate.format(C.date(m.day))+': '+m.name));warnings.append(ul);
   }
   if(unknown)warnings.append(el('p','',unknown+' '+(unknown===1?'Zutat hat':'Zutaten haben')+' offene Mengen – bitte prüfen.'));
   warnings.hidden=warnings.childElementCount===0;
   $('shopCopy').disabled=$('shopBring').disabled=busy||!active.length&&!list.extras.length;
   $('shopExtraAdd').disabled=busy||list.pastWeek||list.extras.length>=100;
   for(const name of ['shopPrev','shopNext','shopToday'])$(name).disabled=busy;
   $('shopReset').hidden=list.pastWeek||!Object.keys(getState().shopping[list.week]?.excluded||{}).length;
   $('shopReset').disabled=busy;
   const items=$('shopItems');items.replaceChildren();
   if(!list.items.length)items.append(el('p','empty-state',list.cooks?'Noch keine berechenbaren Zutaten. Ergänze sie in den Gerichten.':'Keine weiteren Kochtage in dieser Woche.'));
   // Active rows first; hidden-by-stock rows remain visible and can be restored.
   for(const item of [...active,...list.items.filter(x=>x.excluded)]){
     const label=el('label','shop-row'+(item.excluded?' stocked':'')),check=el('input','shop-check');
     check.type='checkbox';check.checked=!item.excluded;check.disabled=busy;check.dataset.shopFocus=item.key;
     check.setAttribute('aria-label','Einkaufen: '+item.name+' · '+Q.quantity(item.amount,item.unit,item.unknown));
     const info=el('span','shop-info');
     info.append(el('strong','shop-name',item.name),el('span','shop-quantity',Q.quantity(item.amount,item.unit,item.unknown)));
     if(item.excluded)info.append(el('span','shop-tag','Vorrat reicht'));
     if(item.changed)info.append(el('span','shop-tag shop-review','Menge geändert – erneut prüfen'));
     const sources=el('span','shop-sources');
     for(const source of item.sources){
       const day=shortDate.format(C.date(source.day)),detail=el('span','shop-source');
       const full=day+' · '+source.name;detail.title=full;detail.setAttribute('aria-label',full);
       detail.append(el('strong','shop-source-day',day),el('span','shop-source-name',Q.shortRecipeName(source.name)));
       sources.append(detail);
     }
     info.append(sources);
     label.append(check,info);items.append(label);
     check.addEventListener('change',()=>mutate(()=>Q.setExcluded(getState(),list.week,item.key,!check.checked,item.signature)));
   }
   if(excluded)items.append(el('p','hint',excluded+' '+(excluded===1?'Zutat als Vorrat markiert':'Zutaten als Vorrat markiert')+'.'));
   const extras=$('shopExtras');extras.replaceChildren();
   if(!list.extras.length)extras.append(el('p','empty-state',list.pastWeek?'Woche abgeschlossen.':'Noch keine Zusatzartikel.'));
   for(const item of list.extras){
     const btn=el('button','shop-extra-row');btn.type='button';btn.disabled=busy;btn.dataset.shopFocus='extra:'+item.id;btn.setAttribute('aria-label','Zusatzartikel bearbeiten: '+item.name);
     const info=el('span','shop-info');info.append(el('strong','shop-name',item.name));
     if(item.amount!==null||item.unit)info.append(el('span','shop-quantity',Q.quantity(item.amount,item.unit)));
     btn.append(info,el('span','row-action','›'));btn.addEventListener('click',()=>openExtra(item.id));extras.append(btn);
   }
   if($('shopBringDialog').open)renderBring();
   if($('shopCopyDialog').open)$('shopCopyText').value=Q.exportText(list);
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
   if(currentList().pastWeek)return;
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
   if(C.add(editWeek,6)<C.key(new Date())){error('Diese Einkaufswoche ist inzwischen vergangen.');return;}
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
   const value=Q.exportText(currentList());
   if(!value)return;
   try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(value);announce('Einkaufsliste kopiert.');}
   catch(e){$('shopCopyText').value=value;$('shopCopyDialog').showModal();selectText();}
 });
 function bringMessage(message){$('shopBringMessage').textContent=message;}
 function canShare(text){
   if(!text||typeof navigator.share!=='function')return false;
   try{return typeof navigator.canShare!=='function'||navigator.canShare({text});}catch(e){return false;}
 }
 function renderBring(){
   const list=currentList(),rows=Q.bringRows(list),text=rows.map(row=>row.text).join('\n'),kw=C.isoWeek(list.week),share=canShare(text);
   $('shopBringText').value=text;
   $('shopBringInfo').textContent=rows.length+' Artikel · KW '+kw.week+' · '+kw.year;
   $('shopBringShare').hidden=!share;$('shopBringShare').disabled=!share;
   $('shopBringCopy').disabled=!text;
   $('shopBringHelp').textContent=share?'Wähle beim Teilen Bring!, falls es angeboten wird. Prüfe anschließend die Zielliste. Ein Textimport ist nicht garantiert.':'Eine direkte Teilen-Funktion ist hier nicht verfügbar. Kopiere die Liste oder einzelne Artikel und füge sie in Bring! ein.';
   const box=$('shopBringRows');box.replaceChildren();
   for(const row of rows){
     const button=el('button','secondary bring-item','');
     button.type='button';button.append(el('span','',row.text),el('span','bring-copy-label','Kopieren'));
     button.setAttribute('aria-label','Kopieren: '+row.text);
     button.addEventListener('click',()=>{
       const updated=Q.bringRows(currentList()).find(x=>x.key===row.key&&x.text===row.text);
       if(!updated){renderBring();bringMessage('Die Einkaufsliste hat sich geändert. Bitte erneut auswählen.');return;}
       copyBring(updated.text,'Artikel kopiert. In die Bring!-Suchleiste einfügen.');
     });
     box.append(button);
   }
 }
 async function copyBring(text,success){
   if(!text)return;
   $('shopBringText').value=text;
   try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(text);bringMessage(success);}
   catch(e){const input=$('shopBringText');if(!$('shopBringDialog').open)return;input.focus();input.select();input.setSelectionRange(0,input.value.length);bringMessage('Text ist zum manuellen Kopieren markiert.');}
 }
 $('shopBring').addEventListener('click',()=>{
   if(!Q.bringText(currentList()))return;
   bringMessage('');$('shopBringItems').open=false;renderBring();$('shopBringDialog').showModal();
 });
 $('shopBringShare').addEventListener('click',async()=>{
   const text=Q.bringText(currentList());
   if(!canShare(text)){renderBring();bringMessage('Teilen ist nicht verfügbar. Verwende die Kopierfunktion.');return;}
   // Invoke native sharing directly from the user gesture. No third-party request or app credentials.
   try{await navigator.share({text});bringMessage('Teilen abgeschlossen. Ob Bring! die Artikel übernommen hat, bitte dort prüfen.');}
   catch(e){if(e.name==='AbortError')bringMessage('Teilen abgebrochen.');else bringMessage('Teilen nicht möglich. Verwende die Kopierfunktion.');}
 });
 $('shopBringCopy').addEventListener('click',()=>copyBring(Q.bringText(currentList()),'Liste kopiert. In Bring! einfügen; bei Bedarf Artikel einzeln kopieren.'));
 function refreshDate(){
   if(lastToday!==C.key(new Date())){render();if($('shopBringDialog').open)bringMessage('Tageswechsel: Liste wurde aktualisiert.');}
 }
 root.addEventListener('focus',refreshDate);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate();});
 setInterval(()=>{if(!document.hidden)refreshDate();},30000);
 return {render};
}
root.MealShoppingUI={create};
})(window);
