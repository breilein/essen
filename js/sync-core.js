(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.MealCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealSyncCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
const TAB='Wochenmenue_Protokoll',TITLE='Unser Wochenmenü – gemeinsam',CHUNKS=40,CHUNK=20000,MAX_EVENTS=12000;
const WRITE_LIMIT=MAX_EVENTS-20,MAX_TOTAL_EVENTS=80000;
const CHECKPOINT_TAB='Wochenmenue_Checkpoint',CHECKPOINT_MARKER='WOCHENMENUE-CHECKPOINT-1',CHECKPOINT_ROWS=401;
const HEADER=['WOCHENMENUE-PRODUKTIV-1',...Array.from({length:CHUNKS},(_,i)=>'Datenteil '+(i+1))];
const empty=()=>({version:C.version,recipes:[],plan:{},imports:{},shopping:{},wishes:{},cooked:{},recipeLinks:{},cookSkipped:{},cookArchive:{},archiveBefore:null});
const blank=()=>({data:empty(),revisions:{},conflicts:[],importTimes:{}});
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clone=C.clone;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const eventId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
const shoppingKey=k=>['x:','s:','o:'].includes(k.slice(0,2));
const keyValid=k=>typeof k==='string'&&(shoppingKey(k)
  ?k[12]===':'&&C.validShoppingWeek(k.slice(2,12))&&(k[0]!=='s'?C.validShoppingKey(k.slice(13)):C.validExtraId(k.slice(13)))
  :/^[rfabpiuvhlnjz]:.+$/s.test(k)&&k.length<=152&&(k[0]!=='i'||C.validImportId(k.slice(2)))&&(!['p','h','n'].includes(k[0])||C.validDate(k.slice(2)))&&(k[0]!=='z'||k==='z:archive'));
const val=(m,k)=>m.get(k)??null;
const rev=(p,k)=>Object.hasOwn(p.revisions,k)?p.revisions[k]:null;
function fileId(raw){
 const s=String(raw).trim();if(/^[a-zA-Z0-9_-]{10,150}$/.test(s))return s;
 try{const u=new URL(s);if(u.origin==='https://docs.google.com'){const m=u.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,150})(?:\/|$)/);if(m)return m[1];}}catch(e){}
 throw Error('Bitte einen gültigen Google-Tabellenlink oder die Datei-ID eingeben.');
}
function slots(data){
 const m=new Map();
 for(const r of data.recipes){const {favorite,ratingA,ratingB,...content}=r;m.set('r:'+r.id,content);m.set('f:'+r.id,favorite);m.set('a:'+r.id,ratingA);m.set('b:'+r.id,ratingB);}
 for(const [id,w] of Object.entries(data.wishes||{})){if(w.A)m.set('u:'+id,true);if(w.B)m.set('v:'+id,true);}
 for(const [d,c] of Object.entries(data.cooked||{}))m.set('h:'+d,c);
 for(const d of Object.keys(data.cookSkipped||{}))m.set('n:'+d,true);
 for(const [id,v] of Object.entries(data.cookArchive||{}))m.set('j:'+id,v);
 if(data.archiveBefore)m.set('z:archive',data.archiveBefore);
 for(const [id,target] of Object.entries(data.recipeLinks||{}))m.set('l:'+id,target);
 for(const [id,r] of Object.entries(data.imports||{}))m.set('i:'+id,r);
 for(const [d,p] of Object.entries(data.plan))m.set('p:'+d,p);
 for(const [w,items] of Object.entries(data.shopping||{})){
   for(const [k,v] of Object.entries(items.excluded))m.set('x:'+w+':'+k,v);
   for(const [k,v] of Object.entries(items.overrides||{}))m.set('o:'+w+':'+k,v);
   for(const [id,v] of Object.entries(items.extras))m.set('s:'+w+':'+id,v);
 }
 return m;
}
function fromSlots(m){
 const data=empty();
 for(const [k,v] of m){if(v===null)continue;const id=k.slice(2);if(k.startsWith('r:'))data.recipes.push({...v,favorite:val(m,'f:'+id)??false,ratingA:val(m,'a:'+id),ratingB:val(m,'b:'+id)});else if(k.startsWith('p:'))data.plan[id]=v;else if(k.startsWith('i:'))data.imports[id]=v;
 else if(k.startsWith('h:'))data.cooked[id]=v;else if(k.startsWith('n:'))data.cookSkipped[id]=v;else if(k.startsWith('j:'))Object.defineProperty(data.cookArchive,id,{value:v,enumerable:true});else if(k==='z:archive')data.archiveBefore=v;else if(k.startsWith('l:'))data.recipeLinks[id]=v;else if(k.startsWith('u:')||k.startsWith('v:')){if(!m.get('r:'+id))throw Error('Das zugehörige Wunschgericht fehlt.');if(!Object.hasOwn(data.wishes,id))Object.defineProperty(data.wishes,id,{value:{A:false,B:false},enumerable:true});data.wishes[id][k[0]==='u'?'A':'B']=v;}
 else if(shoppingKey(k)){
   const week=k.slice(2,12),item=k.slice(13);
   if(!keyValid(k))throw Error('Ungültiger Einkaufsbezug.');
   const list=data.shopping[week]??={excluded:{},extras:{},overrides:{}};
   list[k[0]==='x'?'excluded':k[0]==='o'?'overrides':'extras'][item]=v;
 }else if(!m.get('r:'+id))throw Error('Das zugehörige Gericht fehlt.');}
 // Stable order makes comparison independent of which device joined first.
 data.recipes.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 data.imports=Object.fromEntries(Object.entries(data.imports).sort(([a],[b])=>a.localeCompare(b)));
 data.plan=Object.fromEntries(Object.entries(data.plan).sort(([a],[b])=>a.localeCompare(b)));
 return C.validate(data);
}
function diff(before,after){
 const a=slots(before),b=slots(after),keys=new Set([...a.keys(),...b.keys()]);
 // Guard all preference slots atomically when creating or deleting a recipe.
 const guard=new Set();
 for(const k of keys)if(k.startsWith('r:')&&((val(a,k)===null)!==(val(b,k)===null)))for(const prefix of ['r','f','a','b'])guard.add(prefix+k.slice(1));
 // A linked reheating day's replacement must not race with a changed shopping
 // status of its cooking day on the other device.
 for(const k of keys)if(k.startsWith('p:')){const old=val(a,k),next=val(b,k);if(old?.sourceDate&&next?.sourceDate!==old.sourceDate)guard.add('p:'+old.sourceDate);}
 return [...new Set([...keys,...guard])].sort().filter(k=>guard.has(k)||!eq(val(a,k),val(b,k))).map(key=>({key,before:val(a,key),after:val(b,key)}));
}
function checkValue(k,v){
 if(v===null)return;
 const t=k[0],id=k.slice(2);
 if(t==='r'){
   if(!obj(v)||v.id!==id)throw Error('Ungültiger Rezeptbezug im Protokoll.');
   const {favorite,ratingA,ratingB,...canonical}=C.validateRecipe({...v,favorite:false,ratingA:null,ratingB:null});
   if(!eq(v,canonical))throw Error('Ungültiges Rezept im Protokoll.');
 }else if(t==='i'){if(!eq(v,C.validateReceipt(id,v)))throw Error('Ungültige Importquittung im Protokoll.');}
 else if(t==='x'){C.validateExclusion(v);}
 else if(t==='o'){if(!eq(v,C.validateOverride(v)))throw Error('Ungültige Zutatenanpassung im Protokoll.');}
 else if(t==='s'){if(!eq(v,C.validateExtra(v)))throw Error('Ungültiger Zusatzartikel im Protokoll.');}
 else if(t==='h'){if(!eq(v,C.validateCooked(v)))throw Error('Ungültige Kochbestätigung im Protokoll.');}
 else if(t==='n'){if(v!==true)throw Error('Ungültiger ausgeschlossener Kochtag.');}
 else if(t==='j'){if(!eq(v,C.validateArchiveEntry(v)))throw Error('Ungültige Kochstatistik.');}
 else if(t==='z'){if(!C.validDate(v))throw Error('Ungültiger Archivstichtag.');}
 else if(t==='l'){if(!C.validLink(id,v))throw Error('Ungültige historische Rezeptverknüpfung.');}
 else if(t==='u'||t==='v'){if(v!==true)throw Error('Ungültiger Wunsch.');}
 else if(t==='f'){if(typeof v!=='boolean')throw Error('Ungültiger Favorit.');}
 else if(t==='a'||t==='b'){if(!C.ratingValue(v))throw Error('Ungültige Bewertung.');}
 else{
   if(!obj(v)||!['cook','warm','out','free','baguette'].includes(v.type)||!(v.recipeId===null||typeof v.recipeId==='string'&&v.recipeId.length<=150)||!(v.sourceDate===null||typeof v.sourceDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.sourceDate))||typeof v.text!=='string'||v.text.length>160||typeof v.note!=='string'||v.note.length>500||!(v.portions===null||Number.isInteger(v.portions)&&v.portions>=1&&v.portions<=24)||Object.keys(v).sort().join(',')!==['note','portions','recipeId','sourceDate','text','type',...Object.keys(C.statusFields(v))].sort().join(','))throw Error('Ungültiger Planungseintrag im Protokoll.');
 }
}
function validateEvent(e){
 if(!obj(e)||!eventId(e.id)||!['A','B'].includes(e.device)||typeof e.time!=='string'||!Number.isFinite(Date.parse(e.time))||!(e.resolves===null||eventId(e.resolves)&&e.resolves!==e.id)||!Array.isArray(e.changes)||e.changes.length>70000||(!e.resolves&&!e.changes.length))throw Error('Ungültiges Änderungsereignis.');
 const keys=new Set();
 for(const ch of e.changes){
   if(!obj(ch)||!keyValid(ch.key)||keys.has(ch.key)||!(ch.base===null||eventId(ch.base))||!Object.hasOwn(ch,'before')||!Object.hasOwn(ch,'after'))throw Error('Ungültiger Änderungsbezug.');
   keys.add(ch.key);checkValue(ch.key,ch.before);checkValue(ch.key,ch.after);
 }
 const clean={id:e.id,device:e.device,time:e.time,resolves:e.resolves,changes:e.changes.map(ch=>({key:ch.key,base:ch.base,before:ch.before,after:ch.after}))};
 if(new TextEncoder().encode(JSON.stringify(clean)).length>700000)throw Error('Diese einzelne Änderung ist zu groß. Bitte in kleineren Schritten speichern.');
 return clean;
}
function createEvent(projection,next,meta,protectedDays=[]){
 const changes=diff(projection.data,C.validate(next)).map(ch=>({...ch,base:rev(projection,ch.key)}));
 if(!changes.length)return null;
 // Suggestions depend on the absence of a cooking confirmation. Record a
 // read-only condition in the existing event format, including its revision.
 for(const d of new Set(protectedDays)){
   if(!C.validDate(d)||projection.data.cooked[d]||next.cooked[d]||C.purchaseStatus(projection.data,d)==='purchased')throw Error('Der Tag ist bereits geschützt.');
   changes.push({key:'h:'+d,base:rev(projection,'h:'+d),before:null,after:null});
 }
 return validateEvent({...meta,resolves:null,changes});
}
function readGuard(ch){return ['p','h','n','z'].includes(ch.key[0])&&eq(ch.before,ch.after);}
const isRetention=event=>typeof event?.id==='string'&&event.id.startsWith('retention-');
function blockedProposal(data,event){
 if(isRetention(event))return true;
 return event.changes.some(ch=>{
   if(!ch.key.startsWith('h:')||!readGuard(ch))return false;
   const d=ch.key.slice(2);
   return !!data.cooked[d]||C.purchaseStatus(data,d)==='purchased';
 });
}
function resolution(projection,conflictId,choice,meta){
 const conflict=projection.conflicts.find(x=>x.event.id===conflictId);
 if(!conflict||!['online','proposal'].includes(choice))throw Error('Dieser Konflikt ist nicht mehr verfügbar.');
 if(choice==='proposal'&&blockedProposal(projection.data,conflict.event))throw Error(isRetention(conflict.event)?'Eine Bereinigung ist inzwischen veraltet. Bitte den gemeinsamen Stand behalten und eine neue Vorschau prüfen.':'Ein vorgeschlagener Tag ist schon gekocht oder eingekauft. Bitte den gemeinsamen Stand behalten.');
 const m=slots(projection.data);
 const changes=conflict.event.changes.map(ch=>({key:ch.key,base:rev(projection,ch.key),before:val(m,ch.key),after:choice==='online'||readGuard(ch)?val(m,ch.key):ch.after}));
 const e=validateEvent({...meta,resolves:conflictId,changes});
 const preview=apply(projection,e);
 if(preview.conflicts.some(x=>x.event.id===conflictId))throw Error('Der Vorschlag ist nicht mit der aktuellen Planung vereinbar. Behalte den gemeinsamen Stand und bearbeite die betroffenen Einträge danach gezielt.');
 return e;
}
// Events are transactions: verify every touched revision and then validate the whole graph.
// Only the append order defines the canonical shared state. Rejected proposals remain in the log.
function apply(p,e){
 const m=slots(p.data),target=e.resolves&&p.conflicts.find(x=>x.event.id===e.resolves);
 if(e.resolves&&!target)return p; // another device has already resolved it
 function reject(reason){
   if(e.resolves)return p; // original proposal remains unresolved; stale resolution changes nothing
   return {...p,conflicts:[...p.conflicts,{event:e,reason}]};
 }
 // An identical, already confirmed import is a no-op, even after subsequent recipe edits/deletion.
 const receipts=e.changes.filter(ch=>ch.key.startsWith('i:'));
 if(!e.resolves&&receipts.length===1){
   const q=receipts[0],r=q.after,others=e.changes.filter(ch=>ch!==q);
   const prior=val(m,q.key);
   const same=eq(prior,r)||!!(prior?.contentDigest&&r?.contentDigest&&eq({...prior,acceptedAt:null},{...r,acceptedAt:null}));
   if(q.before===null&&r&&same&&(
     r.status==='dismissed'&&others.length===0||
     r.status==='accepted'&&others.length===4&&others.every(ch=>ch.key.slice(2)===r.recipeId&&['r','f','a','b'].includes(ch.key[0])&&ch.before===null)&&others.some(ch=>ch.key==='r:'+r.recipeId&&ch.after?.basePortions===r.basePortions)
   ))return p;
 }
 // The identical result of a single concurrent pantry/extra action needs no conflict.
 if(!e.resolves&&e.changes.length===1&&(shoppingKey(e.changes[0].key)||['u','v','h','n'].includes(e.changes[0].key[0]))&&eq(val(m,e.changes[0].key),e.changes[0].after))return p;
 for(const ch of e.changes){if(rev(p,ch.key)!==ch.base||!eq(val(m,ch.key),ch.before))return reject('Ein betroffener Eintrag wurde inzwischen geändert.');}
 if(!e.resolves&&isRetention(e)&&e.changes.some(ch=>ch.key==='z:archive'&&!readGuard(ch))){
   try{
     const cutoff=e.changes.find(ch=>ch.key==='z:archive').after;
     const expected=diff(p.data,C.archiveUntil(p.data,cutoff));
     const actual=e.changes.filter(ch=>!readGuard(ch)).map(({key,before,after})=>({key,before,after})).sort((a,b)=>a.key.localeCompare(b.key));
     const ordered=expected.sort((a,b)=>a.key.localeCompare(b.key));
     if(!eq(actual,ordered))return reject('Die zu archivierenden Kochtage wurden inzwischen geändert.');
   }catch(err){return reject('Die Kochstatistik wurde inzwischen geändert.');}
 }
 for(const ch of e.changes){if(ch.after===null)m.delete(ch.key);else m.set(ch.key,ch.after);}
 let data;
 try{data=fromSlots(m);}catch(err){return reject('Die Änderung passt nicht zum aktuellen Rezept- und Wochenplan: '+err.message);}
 const revisions={...p.revisions};for(const ch of e.changes)if(!eq(ch.before,ch.after)||!e.resolves)revisions[ch.key]=e.id;
 const importTimes={...p.importTimes};
 for(const ch of receipts){
   const id=ch.key.slice(2);
   if(ch.after?.status==='accepted'){if(!importTimes[id]||!eq(ch.before,ch.after))importTimes[id]=ch.after.acceptedAt||e.time;}
   else delete importTimes[id];
 }
 return {data,revisions,importTimes,conflicts:e.resolves?p.conflicts.filter(x=>x.event.id!==e.resolves):p.conflicts};
}
function row(e){
 const s=JSON.stringify(validateEvent(e)),r=[e.id];
 // Avoid splitting surrogate pairs (emoji) across cells.
 let i=0;while(i<s.length){let end=Math.min(i+CHUNK,s.length);if(end<s.length&&/[\uD800-\uDBFF]/.test(s[end-1]))end--;r.push(s.slice(i,end));i=end;}
 if(r.length>CHUNKS+1)throw Error('Änderung zu groß. Bitte in kleineren Schritten speichern.');
 return r;
}
function decode(rows,max=MAX_EVENTS){
 if(!Array.isArray(rows)||!eq(rows[0],HEADER))throw Error('Keine gültige produktive Wochenmenü-Tabelle. Die A03-Testdatei darf nicht verwendet werden.');
 if(rows.length>max+1)throw Error('Das Änderungsprotokoll ist zu groß. Bitte vor weiteren Änderungen eine Sicherung erstellen und Wartung klären.');
 return rows.slice(1).map(r=>{
   if(!Array.isArray(r)||r.length<2||r.length>CHUNKS+1||r.some(x=>typeof x!=='string'))throw Error('Beschädigte Protokollzeile.');
   let e;try{e=validateEvent(JSON.parse(r.slice(1).join('')));}catch(err){throw Error('Beschädigtes Änderungsprotokoll: '+err.message);}
   if(e.id!==r[0])throw Error('Widersprüchliche Ereignis-ID.');
   return e;
 });
}
function indexEvents(events){
 const seen=new Map();
 for(const e of events){const serial=JSON.stringify(e);if(seen.has(e.id)&&seen.get(e.id)!==serial)throw Error('Widersprüchliche doppelte Ereignis-ID. Abgleich gestoppt.');seen.set(e.id,serial);}
 return seen;
}
function replay(events,start=blank(),seen=new Map()){
 let projection=start;
 for(const raw of events){
   const e=validateEvent(raw),serial=JSON.stringify(e);
   if(seen.has(e.id)){if(seen.get(e.id)!==serial)throw Error('Widersprüchliche doppelte Ereignis-ID. Abgleich gestoppt.');continue;}
   seen.set(e.id,serial);projection=apply(projection,e);
 }
 return {projection,seen};
}
function project(meta){return replay(meta.pending,meta.base).projection;}
function validateMetaWithProjection(m){
 if(!obj(m)||fileId(m.fileId)!==m.fileId||!['A','B'].includes(m.device)||!obj(m.base)||!obj(m.base.revisions)||!Array.isArray(m.base.conflicts)||!Array.isArray(m.pending)||m.pending.length>1000||!Number.isInteger(m.count)||m.count<0||m.count>MAX_TOTAL_EVENTS||typeof m.digest!=='string'||!/^[a-f0-9]{64}$/.test(m.digest)||!(m.lastSync===null||typeof m.lastSync==='string'&&Number.isFinite(Date.parse(m.lastSync))))throw Error('Lokale Synchronisationsdaten sind beschädigt.');
 const data=C.validate(m.base.data);
 for(const [k,v] of Object.entries(m.base.revisions))if(!keyValid(k)||!eventId(v))throw Error('Ungültige lokale Revision.');
 const conflicts=m.base.conflicts.map(x=>{if(!obj(x)||typeof x.reason!=='string')throw Error('Ungültiger Konflikt.');return {event:validateEvent(x.event),reason:x.reason};});
 const pending=m.pending.map(validateEvent);if(new Set(pending.map(e=>e.id)).size!==pending.length)throw Error('Doppelte lokale Vormerkung.');
 const importTimes=m.base.importTimes??{};
 if(!obj(importTimes)||Object.entries(importTimes).some(([id,t])=>data.imports[id]?.status!=='accepted'||typeof t!=='string'||!Number.isFinite(Date.parse(t))))throw Error('Ungültige lokale Importzeit.');
 const archiveCount=m.archiveCount??0,baseDigest=m.baseDigest??null;
 if(!Number.isInteger(archiveCount)||archiveCount<0||archiveCount>m.count||!(baseDigest===null||typeof baseDigest==='string'&&/^[a-f0-9]{64}$/.test(baseDigest)))throw Error('Ungültiger lokaler Checkpoint.');
 const clean={fileId:m.fileId,device:m.device,base:{data,revisions:clone(m.base.revisions),conflicts,importTimes:clone(importTimes)},pending,count:m.count,digest:m.digest,lastSync:m.lastSync,...(archiveCount?{archiveCount}:{}),...(baseDigest?{baseDigest}:{})};
 return {meta:clean,projection:project(clean)};
}
function validateMeta(m){return validateMetaWithProjection(m).meta;}
function mergeInitial(local,online,choice){
 const l=slots(C.validate(local)),o=slots(C.validate(online)),m=new Map(o);
 if(!['merge-online','merge-local','online'].includes(choice))throw Error('Bitte eine Zusammenführung auswählen.');
 if(choice!=='online'){
   if((local.archiveBefore||online.archiveBefore)&&(!eq(local.archiveBefore??null,online.archiveBefore??null)||!eq(local.cookArchive||{},online.cookArchive||{})))throw Error('Die archivierten Kochstatistiken unterscheiden sich. Sichere beide Datenstände und wähle den gemeinsamen Stand; archivierte Zeiträume dürfen nicht addiert werden.');
   for(const [k,v] of l){
     // When a recipe exists on both sides its content/preferences are compared independently.
     const recipeKey='r:'+k.slice(2);
     if(!o.has(k)||choice==='merge-local'||(['a','b'].includes(k[0])&&val(o,k)===null&&v!==null))m.set(k,v);
     // unmatched preferences are already registered by the corresponding new recipe
     if(['r','f','a','b'].includes(k[0])&&!l.has(recipeKey))throw Error('Ungültiger lokaler Bestand.');
   }
 }
 return fromSlots(m);
}
function compareInitial(local,online){
 const l=slots(local),o=slots(online);
 return [...l].filter(([k,v])=>o.has(k)&&!eq(v,val(o,k))).map(([key,value])=>({key,local:value,online:val(o,key)}));
}
return {readGuard,blockedProposal,isRetention,TAB,TITLE,HEADER,CHUNKS,CHUNK,MAX_EVENTS,WRITE_LIMIT,MAX_TOTAL_EVENTS,CHECKPOINT_TAB,CHECKPOINT_MARKER,CHECKPOINT_ROWS,empty,blank,eq,slots,fromSlots,diff,fileId,createEvent,resolution,validateEvent,row,decode,indexEvents,replay,project,validateMeta,validateMetaWithProjection,mergeInitial,compareInitial};
});
