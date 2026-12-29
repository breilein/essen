(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.MealCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealBringCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
const PENDING='wochenmenue-bring-temp-v1',TESTED='wochenmenue-bring-tested-v1',TTL=15*60*1000;
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{10,150}$/.test(s);
const validMarker=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s);
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const example=()=>['2 Äpfel','1 Banane','200 g Naturjoghurt'];
const fmt=new Intl.NumberFormat('de-DE',{maximumFractionDigits:6,useGrouping:false});
function ingredientLines(list){
 const line=x=>{
   const amount=x.amount===null||x.amount<0.000001?'':fmt.format(x.amount);
   return [amount,amount?x.unit:'',x.name].filter(Boolean).join(' ');
 };
 return [...list.items.filter(x=>!x.excluded).map(line),...list.extras.map(line)];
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
function validatePending(v){
 if(!v||!validId(v.id)||!validMarker(v.marker)||!validEmail(v.account)||!Number.isFinite(v.created)||!['reserved','sharing'].includes(v.stage)||typeof v.test!=='boolean')throw Error('Die lokale Bring!-Datei-Vormerkung ist beschädigt. Bitte prüfe Google Drive manuell auf Dateien mit dem Namen Wochenmenue-Bring-.');
 return {id:v.id,marker:v.marker,account:v.account,created:v.created,stage:v.stage,test:v.test};
}
const filename=record=>'Wochenmenue-Bring-'+record.marker+'.html';
function create({storage,api,protectedId,uuid,now=()=>Date.now(),lock=fn=>fn()}){
 const read=()=>{const v=storage.getItem(PENDING);return v===null?null:validatePending(JSON.parse(v));};
 const write=v=>storage.setItem(PENDING,JSON.stringify(validatePending(v)));
 const tested=()=>storage.getItem(TESTED)==='yes';
 const account=()=>{const a=api.currentAccount();if(!validEmail(a)||!api.connected())throw Error('Bitte mit Deinem Google-Konto verbinden. Die bestätigte E-Mail ist zum sicheren Löschen erforderlich.');return a.toLowerCase();};
 function requireRecord(r){
   if(!r||r.id===protectedId()||r.account.toLowerCase()!==account())throw Error('Bitte mit dem Google-Konto verbinden, das die separate Übergabedatei angelegt hat. Die gemeinsame Tabelle bleibt unangetastet.');
 }
 async function cleanupInner(markTest=false){
   const r=read();if(!r)return {removed:false};requireRecord(r);
   const result=await api.bringRemove(r);
   if(result==='not-found'&&r.stage==='sharing')throw Error('Die freigegebene Datei konnte nicht überprüft werden. Bitte in Google Drive nach '+filename(r)+' suchen, Linkfreigabe entfernen und die Datei endgültig löschen.');
   if(result!=='deleted'&&result!=='not-found')throw Error('Löschen der Übergabedatei nicht bestätigt.');
   storage.removeItem(PENDING);
   if(markTest&&r.test)storage.setItem(TESTED,'yes');
   return {removed:true,tested:markTest&&r.test};
 }
 async function prepare(list,test=false){
   return lock(async()=>{
     if(read())throw Error('Bitte zuerst die letzte Übergabedatei löschen.');
     if(!test&&!tested())throw Error('Bitte zuerst den fiktiven Importtest erfolgreich bestätigen.');
     if(!test&&list.items.some(x=>x.quantityStale))throw Error('Bitte zuerst alle geänderten Zutatenmengen prüfen.');
     const lines=test?example():ingredientLines(list),html=recipeHtml(lines),owner=account();
     const id=await api.bringReserve();const marker=uuid();
     if(!validId(id)||id===protectedId()||!validMarker(marker))throw Error('Die separate Drive-Datei konnte nicht sicher reserviert werden.');
     const r={id,marker,account:owner,created:now(),test,stage:'reserved'};
     // Durable cleanup reference before any file is created/shared, never keep the payload or link here.
     write(r);
     try{
       requireRecord(r);
       await api.bringUpload(r,html);
       requireRecord(r);
       write({...r,stage:'sharing'});
       const download=await api.bringShare(r);
       requireRecord(r);
       return {url:linkForDownload(download,id),count:lines.length,test};
     }catch(e){
       try{await cleanupInner();}catch(clean){throw Error(e.message+' Bereinigung noch offen: '+clean.message);}
       throw e;
     }
   });
 }
 function cleanup(markTest=false){return lock(()=>cleanupInner(markTest));}
 function forgetAfterManual(){
   // Explicitly acknowledge manual verification, never silently discard the recovery reference.
   return lock(()=>{const r=read();if(!r)return;requireRecord(r);storage.removeItem(PENDING);});
 }
 return {pending:read,tested,prepare,cleanup,forgetAfterManual,expired:()=>{const r=read();return !!r&&now()-r.created>=TTL;}};
}
return {PENDING,TESTED,TTL,validId,validMarker,filename,example,ingredientLines,recipeHtml,linkForDownload,create};
});
