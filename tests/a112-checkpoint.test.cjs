'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),C=require('../js/core.js'),{fixture,FILE}=require('../benchmarks/fixture.cjs');
const now='2037-01-01T12:00:00.000Z',eventMeta=(id,device='A')=>({id,device,time:now});
const clone=x=>JSON.parse(JSON.stringify(x));
function remote(events){
 let rows=[S.HEADER,...events.map(S.row)],snapshot=null;
 return {read:async()=>clone(rows),append:async(id,r)=>rows.push(...clone(r)),readCheckpoint:async()=>clone(snapshot),writeCheckpoint:async(id,r)=>{snapshot=clone(r);},rows:()=>rows,setSnapshot:r=>{snapshot=clone(r);}};
}
async function setup(){
 const f=fixture({recipes:12,days:14}),api=remote(f.events),online=await E.inspect(api,FILE),meta=E.begin(online,f.data,'online','A',eventMeta('join'));
 return {f,api,online,meta};
}
function change(meta,id,device='A'){
 const d=clone(S.project(meta).data);d.recipes[0].favorite=!d.recipes[0].favorite;
 return E.enqueue(meta,d,eventMeta(id,device));
}
test('verified local base replays only the tail, old metadata reconstructs once',async()=>{
 const {api,meta,online}=await setup();
 assert.equal((await E.inspect(api,FILE,meta)).replayed,0);
 const next=change(meta,'new-favorite');
 await api.append(FILE,next.pending.map(S.row));
 const tail=await E.inspect(api,FILE,meta),full=await E.inspect(api,FILE);
 assert.equal(tail.replayed,1);assert.deepEqual(tail.base,full.base);
 assert.equal(E.reconcile(next,tail,now).pending.length,0);
 assert.equal((await E.inspect(api,FILE,{...meta,baseDigest:null})).replayed,full.count);
 const corrupt=clone(meta);corrupt.base.data.recipes[0].favorite=!corrupt.base.data.recipes[0].favorite;
 assert.deepEqual((await E.inspect(api,FILE,corrupt)).base,full.base);
 assert.ok(online.count>0);
});
test('prefix tampering and conflicting duplicate IDs still stop incremental sync',async()=>{
 const {api,meta,f}=await setup();
 const next=change(meta,'new-favorite');
 const wrong=clone(next.pending[0]);wrong.id=f.events[0].id;
 await api.append(FILE,[S.row(wrong)]);
 await assert.rejects(E.inspect(api,FILE,meta),/doppelte Ereignis-ID/);
 api.rows().pop();await api.append(FILE,[S.row(f.events[0])]);
 assert.deepEqual((await E.inspect(api,FILE,meta)).base,meta.base);
 api.rows()[1]=S.row({...f.events[0],time:now});
 await assert.rejects(E.inspect(api,FILE,meta),/außerhalb/);
});
test('shared checkpoint preserves originals, import receipts and pending offline edits; appends during creation are retained',async()=>{
 const {api,meta}=await setup(),original=clone(api.rows()),offline=change(meta,'offline-edit','B'),other=clone(meta.base.data);
 other.recipes[1].favorite=!other.recipes[1].favorite;
 const event=S.createEvent(meta.base,other,eventMeta('during-write'));
 const write=api.writeCheckpoint;api.writeCheckpoint=async(id,r)=>{await write(id,r);await api.append(id,[S.row(event)]);};
 const result=await E.createCheckpoint(api,offline);
 assert.equal(result.archiveCount,meta.count);assert.equal(result.count,meta.count+1);
 assert.deepEqual(api.rows().slice(0,original.length),original);
 const fresh=await E.inspect(api,FILE);assert.equal(fresh.replayed,1);
 assert.deepEqual(fresh.base,result.base);assert.deepEqual(fresh.base.data.imports,meta.base.data.imports);
 let current=E.reconcile(offline,result,now);assert.equal(current.pending.length,1);
 await E.exchange(api,{current:()=>current,commit:async m=>{current=m;return true;}});
 assert.equal(current.pending.length,0);assert.equal(current.base.data.recipes[0].favorite,offline.pending[0].changes[0].after);
 assert.deepEqual(current.base,(await E.inspect({read:api.read},FILE)).base);
});
test('invalid checkpoint, wrong file, altered prefix or inconsistent independently verified base are rejected',async()=>{
 const {api,meta,online,f}=await setup();
 const rows=await E.checkpointRows(FILE,online);
 const bad=clone(rows);bad[1][0]='x'+bad[1][0].slice(1);
 api.setSnapshot(bad);await assert.rejects(E.inspect(api,FILE),/Prüfsumme/);
 await assert.rejects(E.readCheckpoint(rows,'other-file-1234567',f.events),/gehört nicht/);
 const altered=clone(f.events);altered[0].time=now;
 await assert.rejects(E.readCheckpoint(rows,FILE,altered),/Prüfsumme/);
 const forged=clone(online);forged.base.data.recipes[0].favorite=!forged.base.data.recipes[0].favorite;
 api.setSnapshot(await E.checkpointRows(FILE,forged));
 await assert.rejects(E.inspect(api,FILE,meta,{checkSnapshot:true}),/widerspricht/);
});
test('checkpoint renews active capacity without deleting original rows and supports legacy-sized log',async()=>{
 const f=fixture({recipes:2,days:0}),events=[...f.events,...Array(S.MAX_EVENTS-f.events.length).fill(f.events.at(-1))],api=remote(events);
 const online=await E.inspect(api,FILE),meta=E.begin(online,f.data,'online','A',eventMeta('join'));
 const snapshot=await E.createCheckpoint(api,meta);assert.equal(snapshot.archiveCount,S.MAX_EVENTS);
 assert.equal(api.rows().length,S.MAX_EVENTS+1);
 let current=change(E.reconcile(meta,snapshot,now),'after-limit');
 await E.exchange(api,{current:()=>current,commit:async m=>{current=m;return true;}});
 assert.equal(current.pending.length,0);assert.equal(current.count,S.MAX_EVENTS+1);
 assert.equal((await E.inspect(api,FILE)).replayed,1);
});
