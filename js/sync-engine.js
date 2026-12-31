(function(root,factory){const S=typeof module==='object'&&module.exports?require('./sync-core.js'):root.MealSyncCore;const api=factory(S);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealSyncEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(S){
'use strict';
async function hashText(text){
 const buffer=new TextEncoder().encode(text);
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
const digest=value=>hashText(JSON.stringify(value));
const seal=(id,count,logDigest,base)=>digest({fileId:id,count,digest:logDigest,base:validatedBase(id,count,logDigest,base)});
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const int=s=>typeof s==='string'&&/^(0|[1-9][0-9]{0,8})$/.test(s)?Number(s):NaN;
function validatedBase(id,count,logDigest,base){
 return S.validateMeta({fileId:id,device:'A',base,pending:[],count,digest:logDigest,lastSync:null}).base;
}
async function checkpointRows(id,online){
 if(online.fileId!==id||!Number.isInteger(online.count)||online.count<1||online.count>S.MAX_TOTAL_EVENTS||!hex(online.digest))throw Error('Ungültiger Checkpoint-Ausgangsstand.');
 const base=validatedBase(id,online.count,online.digest,online.base);
 if(base.conflicts.length)throw Error('Bitte zuerst alle Synchronisationskonflikte lösen.');
 const payload=JSON.stringify({fileId:id,count:online.count,digest:online.digest,base}),hash=await hashText(payload);
 const rows=[[S.CHECKPOINT_MARKER,String(online.count),online.digest,hash,String(payload.length)]];
 for(let i=0;i<payload.length;){
  let end=Math.min(i+S.CHUNK,payload.length);
  if(end<payload.length&&/[\uD800-\uDBFF]/.test(payload[end-1]))end--;
  rows.push([payload.slice(i,end)]);i=end;
 }
 // Bound API request and sheet size. No history is deleted if the checkpoint cannot fit.
 if(rows.length>S.CHECKPOINT_ROWS||new TextEncoder().encode(payload).length>4000000)throw Error('Der Checkpoint ist zu groß. Bitte zuerst eine Datensicherung erstellen und Wartung klären.');
 return rows;
}
async function readCheckpoint(rows,id,events){
 if(rows===null)return null;
 const h=rows?.[0],count=int(h?.[1]),length=int(h?.[4]);
 if(!Array.isArray(rows)||rows.length<2||rows.length>S.CHECKPOINT_ROWS||!Array.isArray(h)||h.length!==5||h[0]!==S.CHECKPOINT_MARKER||!Number.isInteger(count)||count<1||count>events.length||!hex(h[2])||!hex(h[3])||!Number.isInteger(length)||rows.slice(1).some(r=>!Array.isArray(r)||r.length!==1||typeof r[0]!=='string'||r[0].length>S.CHUNK))throw Error('Der gemeinsame Checkpoint ist beschädigt. Das unveränderte Protokoll bleibt erhalten.');
 const payload=rows.slice(1).map(r=>r[0]).join('');
 if(payload.length!==length||await hashText(payload)!==h[3]||await digest(events.slice(0,count))!==h[2])throw Error('Checkpoint-Prüfsumme stimmt nicht mit dem Protokoll überein. Abgleich gestoppt.');
 let x;try{x=JSON.parse(payload);}catch(e){throw Error('Beschädigter Checkpoint.');}
 if(x.fileId!==id||x.count!==count||x.digest!==h[2])throw Error('Checkpoint gehört nicht zu dieser Datei oder diesem Protokollstand.');
 const base=validatedBase(id,count,h[2],x.base);
 // A schema-10 checkpoint was hashed before the new empty statistics fields existed.
 // Verify its original canonical shape, then return the validated migrated base.
 let canonical=base;
 if(x.base?.data?.version===10){
   const {cookSkipped,cookArchive,archiveBefore,...oldData}=base.data;
   canonical={...base,data:{...oldData,version:10}};
   // Version is the first property in the canonical data order already.
 }
 if(base.conflicts.length||JSON.stringify({fileId:id,count,digest:h[2],base:canonical})!==payload)throw Error('Ungültiger Checkpoint-Datenstand.');
 const seen=S.indexEvents(events.slice(0,count));
 if(Object.values(base.revisions).some(e=>!seen.has(e)))throw Error('Checkpoint enthält eine unbekannte Revision.');
 return {count,base,digest:h[2]};
}
async function inspect(api,id,previous=null,{checkSnapshot=false}={}){
 const events=S.decode(await api.read(id),S.MAX_TOTAL_EVENTS);
 const count=events.length,logDigest=await digest(events);
 if(previous&&(previous.fileId!==id||count<previous.count||(previous.count===count?logDigest:await digest(events.slice(0,previous.count)))!==previous.digest))throw Error('Das gemeinsame Protokoll wurde außerhalb der App verändert oder verkürzt. Abgleich gestoppt; lokale Daten bleiben erhalten.');
 // A verified local checkpoint is the previously confirmed base, never the projected
 // state containing unsent local events. Old metadata gets one full reconstruction.
 let start=0,base=S.blank(),archiveCount=previous?.archiveCount??0;
 if(previous?.baseDigest&&await seal(id,previous.count,previous.digest,previous.base)===previous.baseDigest){
  start=previous.count;base=previous.base;
 }
 // On first connection, explicit refresh, or before the active log fills, check
 // the optional shared checkpoint. The original event rows are never removed.
 let snapshot=null;
 if(api.readCheckpoint&&(!previous||checkSnapshot||count-archiveCount>=Math.floor(S.WRITE_LIMIT*.8))){
  snapshot=await readCheckpoint(await api.readCheckpoint(id),id,events);
  archiveCount=snapshot?.count??0;
  // A device with an independently verified prefix always reconstructs its own tail.
  // Never replace that prefix with a checkpoint supplied by the other device.
  if(snapshot&&start===0){start=snapshot.count;base=snapshot.base;}
 }
 let seen=S.indexEvents(events.slice(0,start)),projection=base;
 if(snapshot&&start<=snapshot.count){
  const prefix=S.replay(events.slice(start,snapshot.count),projection,seen);
  projection=prefix.projection;seen=prefix.seen;
  if(!S.eq(validatedBase(id,snapshot.count,snapshot.digest,projection),snapshot.base))throw Error('Checkpoint widerspricht dem bestätigten Datenstand. Abgleich gestoppt.');
 }
 const tail=S.replay(events.slice(snapshot&&start<=snapshot.count?snapshot.count:start),projection,seen);
 projection=validatedBase(id,count,logDigest,tail.projection);
 return {fileId:id,base:projection,seen:tail.seen,count,digest:logDigest,baseDigest:await seal(id,count,logDigest,projection),archiveCount,replayed:count-start};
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
 return S.validateMeta({...meta,base:online.base,pending,count:online.count,digest:online.digest,baseDigest:online.baseDigest,archiveCount:online.archiveCount??0,lastSync:now});
}
function begin(online,local,choice,device,eventMeta){
 const merged=S.mergeInitial(local,online.base.data,choice);
 const event=S.createEvent(online.base,merged,eventMeta);
 return S.validateMeta({fileId:online.fileId,device,base:online.base,pending:event?[event]:[],count:online.count,digest:online.digest,baseDigest:online.baseDigest,archiveCount:online.archiveCount??0,lastSync:null});
}
function enqueue(meta,next,eventMeta,protectedDays=[]){
 const e=S.createEvent(S.project(meta),next,eventMeta,protectedDays);
 return e?S.validateMeta({...meta,pending:[...meta.pending,e]}):meta;
}
function enqueueResolution(meta,id,choice,eventMeta){
 return S.validateMeta({...meta,pending:[...meta.pending,S.resolution(S.project(meta),id,choice,eventMeta)]});
}
// Write only an optional separate snapshot of a verified prefix. No original log
// rows are changed; a simultaneous append remains in the tail. A lost response
// leaves the old or the new valid checkpoint, with the original log available.
async function createCheckpoint(api,meta){
 if(!meta||meta.base.conflicts.length)throw Error('Bitte zuerst alle Synchronisationskonflikte lösen.');
 if(!api.writeCheckpoint||!api.readCheckpoint)throw Error('Checkpoint wird von dieser Datenverbindung nicht unterstützt.');
 const online=await inspect(api,meta.fileId,meta,{checkSnapshot:true});
 if(online.base.conflicts.length)throw Error('Bitte zuerst alle Konflikte lösen.');
 if(online.count===online.archiveCount) return online;
 const rows=await checkpointRows(meta.fileId,online);
 await api.writeCheckpoint(meta.fileId,rows);
 const verified=await inspect(api,meta.fileId,meta,{checkSnapshot:true});
 if(verified.archiveCount<online.count)throw Error('Checkpoint wurde nicht bestätigt. Das ursprüngliche Protokoll bleibt erhalten.');
 return verified;
}
// Store the result of reading before transmitting. A lost append response leaves identical IDs queued.
// Hooks reread current metadata after every await and commit it together with the local projection.
async function exchange(api,hooks,{checkSnapshot=false}={}){
 let meta=hooks.current();if(!meta)throw Error('Keine gemeinsame Datei verbunden.');
 const id=meta.fileId;
 const update=async(check=false)=>{
   const before=hooks.current();if(!before||before.fileId!==id)throw Error('Dateiverbindung geändert.');
   const online=await inspect(api,id,before,{checkSnapshot:check});
   const current=hooks.current();if(!current||current.fileId!==id||current.count!==before.count||current.digest!==before.digest)throw Error('Der lokale gemeinsame Stand wurde inzwischen verändert.');
   // Local edits during the request have a newer pending list: never replace it with an old copy.
   const next=reconcile(current,online,new Date().toISOString());
   if(!await hooks.commit(next))return null;
   return next;
 };
 meta=await update(checkSnapshot);if(!meta)return false;
 // Bound each pass to respect API quotas; a later foreground pass drains the rest.
 for(let batch=0;batch<4&&meta.pending.length;batch++){
   let size=0;const sending=[];
   for(const e of meta.pending){const row=S.row(e),n=new TextEncoder().encode(JSON.stringify(row)).length;if(sending.length&&(size+n>850000||sending.length>=20))break;size+=n;sending.push(e);}
   // A checkpoint resets only the active replay window; retain the physical limit.
   if(meta.count-(meta.archiveCount??0)+meta.pending.length>S.WRITE_LIMIT||meta.count+meta.pending.length>S.MAX_TOTAL_EVENTS-20)throw Error('Das gemeinsame Protokoll ist fast voll. Änderungen bleiben lokal vorgemerkt. Bitte beide Geräte sichern und Wartung klären.');
   await api.append(id,sending.map(S.row));
   meta=await update();if(!meta)return false;
   if(sending.some(e=>meta.pending.some(p=>p.id===e.id)))throw Error('Google hat die Änderungen noch nicht bestätigt. Sie bleiben lokal vorgemerkt.');
 }
 return true;
}
return {digest,seal,inspect,reconcile,begin,enqueue,enqueueResolution,exchange,checkpointRows,readCheckpoint,createCheckpoint};
});
