'use strict';
// Combined lifecycle on two independent stores: late pre-checkpoint metadata,
// confirmed cleanup, lost response, conflict resolution and recovery.
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),R=require('../js/retention-core.js'),Storage=require('../js/storage.js');
const {FILE}=require('../benchmarks/fixture.cjs');
const {prepare}=require('../benchmarks/final-data.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
const key='unser-wochenmenue-v1';
function disk(){let raw=null;return {getItem:()=>raw,setItem:(k,v)=>{raw=v;}};}
function client(meta,storage=disk()){
 const open=()=>Storage.create(()=>storage,key,C,S);
 let store=open();if(meta)store.save(S.project(meta).data,false,meta);
 return {get store(){return store;},reload(){store=open();assert.equal(store.problem,'');},
  hooks:{current:()=>store.sync,commit:async m=>{store.save(S.project(m).data,false,m);return true;}},
  set(m){store.save(S.project(m).data,false,m);}};
}
test('A11.5: late device upgrades, offline pending changes survive retention, lost response, checkpoint and restore',async()=>{
 const {f,meta,rows}=await prepare(800,12),time=f.today+'T12:00:00.000Z';
 const event=(id,device='A')=>({id,device,time});
 const original=clone(rows);let checkpoint=null,lose=false,offline=false;
 const api={read:async()=>{if(offline)throw Error('offline');return clone(rows);},
  append:async(id,r)=>{if(offline)throw Error('offline');rows.push(...clone(r));if(lose){lose=false;throw Error('response lost');}},
  readCheckpoint:async()=>clone(checkpoint),writeCheckpoint:async(id,r)=>{checkpoint=clone(r);}};
 const a=client(meta);
 // v1.1.3-compatible metadata had no sealed base or archiveCount.
 const {baseDigest,archiveCount,...legacy}=meta;
 const b=client({...legacy,device:'B'}),oldDay=Object.keys(f.data.cooked)[0];
 const rating=C.clone(b.store.data);rating.recipes[0].ratingB=rating.recipes[0].ratingB===10?9:10;
 b.set(E.enqueue(b.store.sync,rating,event('offline-rating','B')));
 const edited=C.clone(b.store.data);edited.cooked[oldDay].note='Verspätete Offline-Korrektur';
 b.set(E.enqueue(b.store.sync,edited,event('offline-old-history','B')));
 offline=true;await assert.rejects(E.exchange(api,b.hooks),/offline/);offline=false;
 b.reload();assert.equal(b.store.sync.pending.length,2);
 // A compacts before cleanup, applies explicit confirmed cleanup and loses an append response.
 const archived=await E.createCheckpoint(api,a.store.sync);
 a.set(E.reconcile(a.store.sync,archived,time));
 let n=0;const cleanup=R.enqueue(a.store.sync,f.today,()=>event('cleanup-'+(++n)));
 assert.ok(cleanup.eventIds.length>1);a.set(cleanup.meta);
 const pending=a.store.sync.pending.map(e=>e.id);lose=true;
 await assert.rejects(E.exchange(api,a.hooks),/response lost/);
 assert.equal(rows.length,original.length+pending.length);a.reload();
 assert.deepEqual(a.store.sync.pending.map(e=>e.id),pending);
 await E.exchange(api,a.hooks);
 assert.equal(a.store.sync.pending.length,0);assert.equal(rows.length,original.length+pending.length);
 assert.equal(a.store.data.cooked[oldDay],undefined);
 const completed=await E.createCheckpoint(api,a.store.sync);a.set(E.reconcile(a.store.sync,completed,time));
 assert.deepEqual(rows.slice(0,original.length),original);
 // B uses the new app with its actual older local metadata and pending queue.
 await E.exchange(api,b.hooks);assert.equal(b.store.sync.pending.length,0);
 assert.equal(b.store.data.recipes[0].ratingB,rating.recipes[0].ratingB);
 assert.equal(b.store.data.cooked[oldDay],undefined);
 const conflict=b.store.sync.base.conflicts.find(c=>c.event.id==='offline-old-history');
 assert.ok(conflict,'deleted history must not be silently recreated');
 await E.exchange(api,a.hooks);assert.deepEqual(a.store.data,b.store.data);
 b.set(E.enqueueResolution(b.store.sync,conflict.event.id,'online',event('keep-confirmed-state','B')));
 await E.exchange(api,b.hooks);await E.exchange(api,a.hooks);
 assert.equal(a.store.sync.base.conflicts.length,0);assert.deepEqual(a.store.data,b.store.data);
 const fresh=await E.inspect(api,FILE);
 assert.deepEqual(fresh.base,a.store.sync.base);assert.ok(fresh.replayed<fresh.count);
 // A JSON export restores the visible state locally, not authentication or a live queue.
 const restored=client(null);restored.store.save(C.validate(JSON.parse(a.store.backup().content)),true);
 assert.equal(restored.store.sync,null);assert.deepEqual(restored.store.data,a.store.data);
 // A separate fresh connection to the same online data can be explicitly joined.
 const joined=E.begin(fresh,restored.store.data,'online','A',event('restore-join'));
 assert.equal(joined.pending.length,0);assert.deepEqual(S.project(joined).data,a.store.data);
});
