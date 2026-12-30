(function(root,factory){const S=typeof module==='object'&&module.exports?require('./sync-core.js'):root.MealSyncCore;const api=factory(S);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealSyncEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(S){
'use strict';
async function digest(events){
 const buffer=new TextEncoder().encode(JSON.stringify(events));
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function inspect(api,id,previous=null){
 const events=S.decode(await api.read(id));
 if(previous&&(events.length<previous.count||await digest(events.slice(0,previous.count))!==previous.digest))throw Error('Das gemeinsame Protokoll wurde außerhalb der App verändert oder verkürzt. Abgleich gestoppt; lokale Daten bleiben erhalten.');
 const {projection,seen}=S.replay(events);
 return {fileId:id,base:projection,seen,count:events.length,digest:await digest(events)};
}
function pendingAfter(meta,online){
 return meta.pending.filter(e=>{
   if(!online.seen.has(e.id))return true;
   if(online.seen.get(e.id)!==JSON.stringify(S.validateEvent(e)))throw Error('Ereignis-ID stimmt nicht mit der gespeicherten Vormerkung überein.');
   return false;
 });
}
function reconcile(meta,online,now){
 if(meta.fileId!==online.fileId)throw Error('Falsche gemeinsame Datei.');
 const pending=pendingAfter(meta,online);
 return S.validateMeta({...meta,base:online.base,pending,count:online.count,digest:online.digest,lastSync:now});
}
function begin(online,local,choice,device,eventMeta){
 const merged=S.mergeInitial(local,online.base.data,choice);
 const event=S.createEvent(online.base,merged,eventMeta);
 return S.validateMeta({fileId:online.fileId,device,base:online.base,pending:event?[event]:[],count:online.count,digest:online.digest,lastSync:null});
}
function enqueue(meta,next,eventMeta,protectedDays=[]){
 const e=S.createEvent(S.project(meta),next,eventMeta,protectedDays);
 return e?S.validateMeta({...meta,pending:[...meta.pending,e]}):meta;
}
function enqueueResolution(meta,id,choice,eventMeta){
 return S.validateMeta({...meta,pending:[...meta.pending,S.resolution(S.project(meta),id,choice,eventMeta)]});
}
// Store the result of reading before transmitting. A lost append response leaves identical IDs queued.
// Hooks reread current metadata after every await and commit it together with the local projection.
async function exchange(api,hooks){
 let meta=hooks.current();if(!meta)throw Error('Keine gemeinsame Datei verbunden.');
 const id=meta.fileId;
 const update=async()=>{
   const before=hooks.current();if(!before||before.fileId!==id)throw Error('Dateiverbindung geändert.');
   const online=await inspect(api,id,before);
   const current=hooks.current();if(!current||current.fileId!==id||current.count!==before.count||current.digest!==before.digest)throw Error('Der lokale gemeinsame Stand wurde inzwischen verändert.');
   // Local edits during the request have a newer pending list: never replace it with an old copy.
   const next=reconcile(current,online,new Date().toISOString());
   if(!await hooks.commit(next))return null;
   return next;
 };
 meta=await update();if(!meta)return false;
 // Bound each pass to respect API quotas; a later foreground pass drains the rest.
 for(let batch=0;batch<4&&meta.pending.length;batch++){
   let size=0;const sending=[];
   for(const e of meta.pending){const row=S.row(e),n=new TextEncoder().encode(JSON.stringify(row)).length;if(sending.length&&(size+n>850000||sending.length>=20))break;size+=n;sending.push(e);}
   // Leave one full batch in reserve for the other household device.
   if(meta.count+meta.pending.length>S.WRITE_LIMIT)throw Error('Das gemeinsame Protokoll ist fast voll. Änderungen bleiben lokal vorgemerkt. Bitte beide Geräte sichern und Wartung klären.');
   await api.append(id,sending.map(S.row));
   meta=await update();if(!meta)return false;
   if(sending.some(e=>meta.pending.some(p=>p.id===e.id)))throw Error('Google hat die Änderungen noch nicht bestätigt. Sie bleiben lokal vorgemerkt.');
 }
 return true;
}
return {digest,inspect,reconcile,begin,enqueue,enqueueResolution,exchange};
});
