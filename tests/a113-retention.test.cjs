'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),R=require('../js/retention-core.js'),{fixture,FILE}=require('../benchmarks/fixture.cjs');
const TODAY='2027-05-31',time='2027-05-31T12:00:00.000Z';
const meta=(id,device='A')=>({id,device,time});
const shopKey=JSON.stringify(['Salz','g']);
const meal=(type='cook',sourceDate=null,status='purchased')=>({type,recipeId:'demo-1',text:'',portions:type==='cook'?4:null,note:'',sourceDate,...(sourceDate?{}:{purchaseStatus:status})});
const cooked={recipeId:'demo-1',name:'Test',portions:4,note:''};
const list=(extras={})=>({excluded:{[shopKey]:'[10,0]'},overrides:{},extras});
function data(){
 const x=C.initial();
 x.plan={'2025-01-05':meal(),'2025-01-06':meal('warm','2025-01-05'),'2027-02-27':meal(),'2027-02-28':meal('warm','2027-02-27'),'2027-03-01':meal(),'2027-04-04':meal(),'2027-04-18':meal('cook',null,'sent'),'2027-05-01':meal(),'2027-05-31':meal()};
 x.cooked={'2025-01-01':cooked,'2026-05-30':cooked,'2026-05-31':cooked,'2027-05-31':cooked};
 x.shopping={'2024-12-30':list(),'2025-01-06':list({extra:{name:'Brot',amount:1,unit:'Stück'}}),'2027-04-12':list(),'2027-04-26':list(),'2027-05-03':list()};
 x.recipes[0].favorite=true;x.recipes[0].ratingA=9;x.wishes['demo-1']={A:true,B:false};
 return C.validate(x);
}
async function online(d){
 const e=S.createEvent(S.blank(),d,meta('seed')),events=[e],r=await E.inspect({read:async()=>[S.HEADER,...events.map(S.row)]},FILE);
 return {events,r,m:E.begin(r,d,'online','A',meta('join'))};
}
test('calendar cutoffs clamp leap and non-leap dates; exact cutoff kept',()=>{
 assert.equal(R.monthsBefore('2027-05-31',3),'2027-02-28');
 assert.equal(R.monthsBefore('2024-05-31',3),'2024-02-29');
 assert.equal(R.monthsBefore('2024-02-29',12),'2023-02-28');
 const d=data(),p=R.preview(d,TODAY);
 assert.deepEqual(p.cutoffs,{history:'2026-05-31',plan:'2027-02-28',shopping:'2027-05-03'});
 assert.deepEqual(Object.keys(p.next.cooked),['2026-05-31','2027-05-31']);
 assert.deepEqual(Object.keys(p.next.plan),['2025-01-05','2025-01-06','2027-02-27','2027-02-28','2027-03-01','2027-04-04','2027-04-18','2027-05-01','2027-05-31']);
 // Open extras protect source plan and linked counterpart across week boundary.
 assert.deepEqual(Object.keys(p.next.shopping),['2025-01-06','2027-04-12','2027-05-03']);
 assert.equal(p.counts.protectedWeeks,2);assert.equal(p.counts.shopping,2);
 assert.deepEqual(p.next.recipes,d.recipes);assert.deepEqual(p.next.wishes,d.wishes);assert.deepEqual(p.next.imports,d.imports);
 assert.deepEqual(d,data(),'preview must not mutate anything');
});
test('fully expired linked pair removed atomically; an old open-shopping week protects its plan',async()=>{
 const d=data();d.shopping['2025-01-06']=list();d.plan['2025-01-06'].note='linked';
 d.plan['2025-01-20']=meal('cook',null,'notSent');d.shopping['2025-01-20']=list();
 const {m}=await online(d);let n=0;
 const x=R.enqueue(m,TODAY,()=>meta('ret-'+(++n)));
 assert.ok(x.meta.pending.every(e=>S.isRetention(e)));
 const pair=x.meta.pending.find(e=>e.changes.some(ch=>ch.key==='p:2025-01-05'&&ch.after===null));
 assert.ok(pair.changes.some(ch=>ch.key==='p:2025-01-06'&&ch.after===null));
 const projected=S.project(x.meta);
 assert.ok(!projected.data.plan['2025-01-05']);assert.ok(!projected.data.plan['2025-01-06']);assert.ok(projected.data.plan['2025-01-20']);
 assert.ok(projected.data.shopping['2025-01-20']);
 assert.deepEqual(S.diff(projected.data,x.preview.next),[]);
 assert.ok(x.meta.pending.flatMap(e=>e.changes).every(ch=>['h','p','x','o','j','z','n'].includes(ch.key[0])&&(ch.after===null||S.readGuard(ch)||['j','z'].includes(ch.key[0])||ch.key.startsWith('h:')&&ch.after.source==='auto')));
 assert.equal(R.preview(projected.data,TODAY).groups.length,0);
});
test('pending or conflicts block cleanup; concurrent targeted edit conflicts instead of overwrite; stale cleanup cannot be forced',async()=>{
 const d=data(),{m,r}=await online(d);let n=0;
 const queued=R.enqueue(m,TODAY,()=>meta('ret-'+(++n)));
 assert.throws(()=>R.enqueue(queued.meta,TODAY,()=>meta('never')),/zuerst/);
 const edit=C.clone(d);edit.cooked['2025-01-01'].note='other-device update';const competing=S.createEvent(r.base,edit,meta('other','B'));
 const merged=S.replay([competing,...queued.meta.pending],r.base).projection;
 assert.equal(merged.data.cooked['2025-01-01'].note,'other-device update');assert.ok(merged.conflicts.some(x=>S.isRetention(x.event)));
 const c=merged.conflicts.find(x=>S.isRetention(x.event));assert.throws(()=>S.resolution(merged,c.event.id,'proposal',meta('bad')),/veraltet/);
 const resolved=S.replay([S.resolution(merged,c.event.id,'online',meta('keep'))],merged).projection;
 assert.equal(resolved.data.cooked['2025-01-01'].note,'other-device update');
 const stale=S.replay([...queued.meta.pending,competing],r.base).projection;
 assert.ok(stale.conflicts.some(c=>c.event.id==='other'));assert.ok(!stale.data.cooked['2025-01-01']);
});
test('concurrent purchase-status downgrade guards old shopping settings; newly added extra survives',async()=>{
 const d=data(),{m,r}=await online(d);let n=0;
 const queued=R.enqueue(m,TODAY,()=>meta('ret-'+(++n)));
 const edit=C.clone(d);edit.plan['2027-05-01'].purchaseStatus='notSent';edit.shopping['2027-04-26'].extras.new={name:'Brot',amount:1,unit:'Stück'};
 const e=S.createEvent(r.base,edit,meta('other','B')),combined=S.replay([e,...queued.meta.pending],r.base).projection;
 assert.ok(combined.data.shopping['2027-04-26'].extras.new);assert.ok(combined.data.shopping['2027-04-26'].excluded[shopKey]);assert.ok(combined.conflicts.some(x=>S.isRetention(x.event)));
});
test('large multi-batch cleanup preserves recipes, import receipts and exact verified projection; old log still reconstructs',async()=>{
 const f=fixture({recipes:12,days:800}),r=await E.inspect({read:async()=>[S.HEADER,...f.events.map(S.row)]},FILE);
 const m=E.begin(r,f.data,'online','A',meta('join'));let n=0;
 const x=R.enqueue(m,f.today,()=>meta('batch-'+(++n)));
 assert.ok(x.meta.pending.length>1);assert.deepEqual(x.preview.next.imports,f.data.imports);assert.deepEqual(x.preview.next.recipes,f.data.recipes);
 const events=[...f.events,...x.meta.pending],remote=await E.inspect({read:async()=>[S.HEADER,...events.map(S.row)]},FILE,m);
 assert.equal(remote.base.conflicts.length,0);assert.deepEqual(S.diff(remote.base.data,x.preview.next),[]);
 assert.equal(E.reconcile(x.meta,remote,time).pending.length,0);
 assert.ok(x.preview.counts.plan>0&&x.preview.counts.history>0);
});
test('lost append response is recovered by the existing queue, not repeated deletion',async()=>{
 const d=data(),{events,m}=await online(d);let n=0;
 let current=R.enqueue(m,TODAY,()=>meta('ret-'+(++n))).meta,drop=true;
 const sent=current.pending.length,rows=[S.HEADER,...events.map(S.row)];
 const api={read:async()=>JSON.parse(JSON.stringify(rows)),append:async(id,r)=>{rows.push(...r);if(drop){drop=false;throw Error('response lost');}}};
 const hooks={current:()=>current,commit:async next=>{current=next;return true;}};
 await assert.rejects(E.exchange(api,hooks),/response lost/);
 assert.equal(current.pending.length,sent);assert.equal(rows.length,events.length+sent+1);
 await E.exchange(api,hooks);assert.equal(current.pending.length,0);assert.equal(rows.length,events.length+sent+1);
 assert.deepEqual(S.diff(current.base.data,R.preview(d,TODAY).next),[]);
});
