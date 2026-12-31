(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.MealCore,typeof module==='object'&&module.exports?require('./shopping-core.js'):root.MealShoppingCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealBringCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,Q){
'use strict';
const PENDING='wochenmenue-bring-temp-v1',TTL=15*60*1000;
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{10,150}$/.test(s);
const validMarker=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s);
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
function ingredientLines(list){
 return Q.bringRows(list,true).map(x=>x.text);
}
// Static HTML, just like the previously successful public recipe test. No executable script,
// personal metadata, actual recipe title, dates, source links or credentials.
function recipeHtml(lines){
 if(!Array.isArray(lines)||!lines.length||lines.length>800||lines.some(x=>typeof x!=='string'||!x.trim()||x.length>240))throw Error('Die Einkaufsliste ist leer oder zu groß.');
 const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const title='Einkaufsliste';
 const schema={'@context':'https://schema.org','@type':'Recipe',name:title,author:{'@type':'Organization',name:'Unser Wochenmenü'},recipeYield:'1 Portion',recipeIngredient:lines,recipeInstructions:[{'@type':'HowToStep',text:'Artikel nach Bedarf einkaufen.'}]};
 const json=JSON.stringify(schema).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>'+title+'</title><script type="application/ld+json">'+json+'</script></head><body><h1>'+title+'</h1><p>1 Portion</p><ul>'+lines.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul></body></html>';
}
function linkForDownload(url,id){
 let u;try{u=new URL(url);}catch(e){throw Error('Google hat keinen nutzbaren Downloadlink zurückgegeben.');}
 if(!validId(id)||u.protocol!=='https:'||!['drive.google.com','drive.usercontent.google.com'].includes(u.hostname)||u.port||u.username||u.password||u.searchParams.get('id')!==id)throw Error('Google hat keinen sicheren Downloadlink zur Übergabedatei zurückgegeben.');
 const link=new URL('https://api.getbring.com/rest/bringrecipes/deeplink');
 link.searchParams.set('url',u.href);link.searchParams.set('source','web');link.searchParams.set('baseQuantity','1');link.searchParams.set('requestedQuantity','1');
 return link.href;
}
// The receipt is local only. It binds the exact exported extra IDs and values
// to their original shopping week and data file, not to the current UI selection.
function validateExtras(v){
 if(!v||!C.validShoppingWeek(v.week)||!(v.tableId===null||validId(v.tableId))||typeof v.opened!=='boolean'||!Array.isArray(v.items)||!v.items.length||v.items.length>100)throw Error('Ungültige Bring!-Zusatzartikel-Vormerkung.');
 const seen=new Set(),items=v.items.map(x=>{
  if(!x||!C.validExtraId(x.id)||seen.has(x.id))throw Error('Ungültige Bring!-Zusatzartikel-ID.');
  seen.add(x.id);return {id:x.id,...C.validateExtra(x)};
 });
 return {week:v.week,tableId:v.tableId,opened:v.opened,items};
}
function removeTransferredExtras(state,receipt){
 const r=validateExtras(receipt);
 if(!r.opened)throw Error('Der Bring!-Import wurde nicht geöffnet.');
 const next=C.clone(state),extras=next.shopping[r.week]?.extras;
 let removed=0,changed=0;
 for(const {id,...expected} of r.items){
  if(!extras||!Object.hasOwn(extras,id))continue;
  if(JSON.stringify(C.validateExtra(extras[id]))===JSON.stringify(expected)){delete extras[id];removed++;}
  else changed++;
 }
 return {state:C.validate(next),removed,changed};
}
function validatePending(v){
 if(!v||!validId(v.id)||!validMarker(v.marker)||!validEmail(v.account)||!Number.isFinite(v.created)||!['reserved','sharing'].includes(v.stage)||typeof v.test!=='boolean')throw Error('Die lokale Bring!-Datei-Vormerkung ist beschädigt. Bitte prüfe Google Drive manuell auf Dateien mit dem Namen Wochenmenue-Bring-.');
 return {id:v.id,marker:v.marker,account:v.account,created:v.created,stage:v.stage,test:v.test,...(v.extraTransfer?{extraTransfer:validateExtras(v.extraTransfer)}:{})};
}
const filename=record=>'Wochenmenue-Bring-'+record.marker+'.html';
function create({storage,api,protectedId,uuid,now=()=>Date.now(),lock=fn=>fn()}){
 const read=()=>{const v=storage.getItem(PENDING);return v===null?null:validatePending(JSON.parse(v));};
 const write=v=>storage.setItem(PENDING,JSON.stringify(validatePending(v)));
 const account=()=>{const a=api.currentAccount();if(!validEmail(a)||!api.connected())throw Error('Bitte mit Deinem Google-Konto verbinden. Die bestätigte E-Mail ist zum sicheren Löschen erforderlich.');return a.toLowerCase();};
 function requireRecord(r){
   if(!r||r.id===protectedId()||r.account.toLowerCase()!==account())throw Error('Bitte mit dem Google-Konto verbinden, das die separate Übergabedatei angelegt hat. Die gemeinsame Tabelle bleibt unangetastet.');
 }
 async function cleanupInner(){
   const r=read();if(!r)return {removed:false};requireRecord(r);
   const result=await api.bringRemove(r);
   if(result==='not-found'&&r.stage==='sharing')throw Error('Die freigegebene Datei konnte nicht überprüft werden. Bitte in Google Drive nach '+filename(r)+' suchen, Linkfreigabe entfernen und die Datei endgültig löschen.');
   if(result!=='deleted'&&result!=='not-found')throw Error('Löschen der Übergabedatei nicht bestätigt.');
   storage.removeItem(PENDING);
   return {removed:true};
 }
 async function prepare(list){
   return lock(async()=>{
     if(read())throw Error('Bitte zuerst die letzte Übergabedatei löschen.');
     if(list.items.some(x=>x.quantityStale))throw Error('Bitte zuerst alle geänderten Zutatenmengen prüfen.');
     const lines=ingredientLines(list),html=recipeHtml(lines),owner=account();
     const id=await api.bringReserve();const marker=uuid();
     if(!validId(id)||id===protectedId()||!validMarker(marker))throw Error('Die separate Drive-Datei konnte nicht sicher reserviert werden.');
     // Keep the legacy record shape so already reserved/shared files can be
     // recovered after upgrading. New handoffs always contain real articles.
     const extraTransfer=list.extras.length&&C.validShoppingWeek(list.week)?validateExtras({week:list.week,tableId:protectedId()??null,opened:false,items:list.extras}):null;
     const r={id,marker,account:owner,created:now(),test:false,stage:'reserved',...(extraTransfer?{extraTransfer}:{})};
     // Durable cleanup reference before any file is created/shared, never keep the HTML payload or link here. Only extra-item receipt data is local.
     write(r);
     try{
       requireRecord(r);
       await api.bringUpload(r,html);
       requireRecord(r);
       write({...r,stage:'sharing'});
       const download=await api.bringShare(r);
       requireRecord(r);
       return {url:linkForDownload(download,id),count:lines.length};
     }catch(e){
       try{await cleanupInner();}catch(clean){throw Error(e.message+' Bereinigung noch offen: '+clean.message);}
       throw e;
     }
   });
 }
 function markOpened(id){return lock(()=>{
   const r=read();requireRecord(r);
   if(r.id!==id||r.test||r.stage!=='sharing')throw Error('Die Übergabedatei hat sich geändert.');
   if(r.extraTransfer){
    if(r.extraTransfer.tableId!==(protectedId()??null))throw Error('Der gemeinsame Datenbestand hat sich geändert.');
    write({...r,extraTransfer:{...r.extraTransfer,opened:true}});
   }
 });}
 // The caller confirms successful import via the existing completion step.
 // Save first, retaining the durable receipt until cleanup succeeds. Repeating
 // after a failure is safe: absent/edited extras are not removed again.
 function finish(id,consume){return lock(async()=>{
   const r=read();requireRecord(r);
   if(r.id!==id||r.test||!r.extraTransfer?.opened||r.extraTransfer.tableId!==(protectedId()??null))throw Error('Keine passende bestätigbare Übergabe. Zusatzartikel bleiben erhalten.');
   const result=await consume(r.extraTransfer);
   await cleanupInner();
   return result;
 });}
 function cleanup(){return lock(()=>cleanupInner());}
 function forgetAfterManual(){
   // Explicitly acknowledge manual verification, never silently discard the recovery reference.
   return lock(()=>{const r=read();if(!r)return;requireRecord(r);storage.removeItem(PENDING);});
 }
 return {pending:read,prepare,markOpened,finish,cleanup,forgetAfterManual,expired:()=>{const r=read();return !!r&&now()-r.created>=TTL;}};
}
return {PENDING,TTL,validId,validMarker,filename,ingredientLines,removeTransferredExtras,recipeHtml,linkForDownload,create};
});
