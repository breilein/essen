'use strict';
// Independently constructed fixture: no user data, no Google requests.
const assert=require('node:assert/strict');
const S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),R=require('../js/retention-core.js');
const {fixture,FILE}=require('./fixture.cjs');
const bytes=s=>Buffer.byteLength(s,'utf8');
async function prepare(days,recipes){
 const f=fixture({days,recipes}),digest=await E.digest(f.events);
 const base=S.validateMeta({fileId:FILE,device:'A',base:{data:f.data,revisions:f.revisions,conflicts:[],
  importTimes:Object.fromEntries(Object.entries(f.data.imports).map(([id,r])=>[id,r.acceptedAt]))},pending:[],count:f.events.length,digest,lastSync:null}).base;
 const meta={fileId:FILE,device:'A',base,pending:[],count:f.events.length,digest,baseDigest:await E.seal(FILE,f.events.length,digest,base),lastSync:null};
 return {f,meta,rows:[S.HEADER,...f.events.map(S.row)]};
}
function encoded(meta){return JSON.stringify({...S.project(meta).data,sync:meta});}
async function cleanup(days,recipes){
 const {f,meta,rows}=await prepare(days,recipes),archived={...meta,archiveCount:meta.count};
 let n=0;
 const queued=R.enqueue(archived,f.today,()=>({id:'a115-cleanup-'+(++n),device:'A',time:f.today+'T12:00:00.000Z'}));
 const all=[...rows,...queued.meta.pending.map(S.row)];
 const online=await E.inspect({read:async()=>all},FILE,archived);
 const confirmed=E.reconcile(queued.meta,online,f.today+'T12:01:00.000Z');
 assert.equal(confirmed.pending.length,0);assert.equal(confirmed.base.conflicts.length,0);
 assert.deepEqual(S.diff(confirmed.base.data,queued.preview.next),[]);
 assert.deepEqual(confirmed.base.data.recipes,f.data.recipes);
 assert.deepEqual(confirmed.base.data.imports,f.data.imports);
 let checkpointBytes=null,checkpointError=null;
 try{const snapshot=await E.checkpointRows(FILE,{...confirmed});checkpointBytes=bytes(snapshot.slice(1).map(r=>r[0]).join(''));}
 catch(e){if(!/Checkpoint ist zu groß/.test(e.message))throw e;checkpointError=e.message;}
 const states={before:encoded(archived),queued:encoded(queued.meta),after:encoded(confirmed)};
 return {states,counts:queued.preview.counts,eventsBefore:f.events.length,eventsAfter:all.length-1,checkpointBytes,checkpointError};
}
module.exports={prepare,cleanup,encoded,bytes};
