(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SyncTest=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const HEADER=['A03_EVENT_V1','Geraet','Zeit_UTC','Testtag','Basis_ID','Testwert'];
const TAB='A03_Testdaten';
const TITLE='Unser Wochenmenü – A03 Synchronisationstest';
const SLOTS=['Montag','Donnerstag'];
const DEVICES=['A','B'];
const VALUES=['Testgericht 1','Testgericht 2','Testgericht 3','Noch offen'];
const ROOT='ROOT';
const MAX=10000;
const idPattern=/^[a-zA-Z0-9_-]{20,100}$/;
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function fileId(raw){
  const value=String(raw||'').trim();
  if(idPattern.test(value))return value;
  let url;try{url=new URL(value);}catch(e){throw Error('Bitte gib einen gültigen Google-Tabellen-Link oder die Datei-ID ein.');}
  const match=url.hostname==='docs.google.com'&&url.protocol==='https:'&&url.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,100})(?:\/|$)/);
  if(!match)throw Error('Nur Links zu Google Tabellen werden unterstützt.');
  return match[1];
}
function validateEvent(row){
  if(!Array.isArray(row)||row.length!==6||!row.every(x=>typeof x==='string')||!uuidPattern.test(row[0])||!DEVICES.includes(row[1])||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(row[2])||Number.isNaN(Date.parse(row[2]))||!SLOTS.includes(row[3])||!(row[4]===ROOT||uuidPattern.test(row[4]))||!VALUES.includes(row[5]))throw Error('Ungültige Testzeile. Das Protokoll wird nicht verändert.');
  return {id:row[0],device:row[1],time:row[2],slot:row[3],base:row[4],value:row[5]};
}
function row(event){return [event.id,event.device,event.time,event.slot,event.base,event.value];}
function equal(a,b){return JSON.stringify(row(a))===JSON.stringify(row(b));}
function decode(rows){
  if(!Array.isArray(rows)||JSON.stringify(rows[0])!==JSON.stringify(HEADER))throw Error('Keine gültige A03-Testtabelle. Andere Dateien werden niemals beschrieben.');
  if(rows.length>MAX+1)throw Error('Testprotokoll zu groß. Bitte eine neue separate Testtabelle anlegen.');
  return rows.slice(1).map(validateEvent);
}
function reduce(events){
  const current=Object.fromEntries(SLOTS.map(s=>[s,{id:ROOT,value:'Noch offen',device:'–'}]));
  const conflicts=[],seen=new Map();let duplicates=0;
  for(const entry of events){
    const e=validateEvent(row(entry)),prior=seen.get(e.id);
    if(prior){if(!equal(prior,e))throw Error('Eine Ereignis-ID wurde mit verschiedenen Inhalten verwendet. Schreiben gesperrt.');duplicates++;continue;}
    seen.set(e.id,e);
    if(current[e.slot].id!==e.base){conflicts.push({event:e,kept:{...current[e.slot]}});continue;}
    current[e.slot]={id:e.id,value:e.value,device:e.device};
  }
  return {current,conflicts,seen,duplicates};
}
function createEvent({id,device,time,slot,value,events}){
  const snapshot=reduce(events);
  return validateEvent([id,device,time,slot,snapshot.current[slot]?.id,value]);
}
function reconcile(events,pending){
  const state=reduce(events),remaining=[];
  for(const item of pending){const valid=validateEvent(row(item)),seen=state.seen.get(valid.id);if(!seen)remaining.push(valid);else if(!equal(seen,valid))throw Error('Lokale und entfernte Ereignisse widersprechen sich. Schreiben gesperrt.');}
  return {remaining,state};
}
return {HEADER,TAB,TITLE,SLOTS,DEVICES,VALUES,ROOT,fileId,validateEvent,row,equal,decode,reduce,createEvent,reconcile};
});
