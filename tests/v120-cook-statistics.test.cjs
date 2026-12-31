'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),R=require('../js/retention-core.js'),E=require('../js/sync-engine.js');
const d='2026-12-31',today='2027-01-03',meal=id=>({type:'cook',recipeId:id,portions:4,sourceDate:null,note:'',text:''}),meta=id=>({id,device:'A',time:'2028-03-01T12:00:00Z'});
test('release cutoff, midnight, leftovers, rename and ingredients, replacement, deletion and correction',()=>{
 let s=C.saveDay(C.initial(),'2026-12-29',meal('demo-1'),true);
 s=C.saveDay(s,d,meal('demo-1'),true);
 assert.equal(C.cookStats(s,'demo-1',d).count,0);
 assert.deepEqual(C.cookStats(s,'demo-1','2027-01-01'),{count:1,last:d});
 assert.deepEqual(C.cookStats(s,'demo-1',today),{count:1,last:d});
 s.recipes[0].name='Anderer Titel';s.recipes[0].ingredients=[{name:'Salz',amount:1,unit:'TL'}];s=C.validate(s);
 assert.deepEqual(C.cookStats(s,'demo-1',today),{count:1,last:d});
 assert.equal(C.cookStats(C.removeDay(s,d),'demo-1',today).count,0);
 const replaced=C.saveDay(s,d,meal('demo-2'),true);assert.equal(C.cookStats(replaced,'demo-1',today).count,0);assert.equal(C.cookStats(replaced,'demo-2',today).count,1);
 s=C.confirmCook(s,d,'demo-2',3,'tatsächlich',today);assert.equal(C.cookStats(s,'demo-1',today).count,0);assert.equal(C.cookStats(s,'demo-2',today).count,1);
 s=C.removeCook(s,d);assert.equal(Object.keys(C.cookingHistory(s,today)).length,0);
 s=C.confirmCook(s,d,'demo-1',4,'',today);assert.equal(C.cookStats(s,'demo-1',today).count,1);
 assert.equal(C.recipeIndex(s,today).find('','','cooked-most')[0].id,'demo-1');
 assert.equal(C.recipeIndex(s,today).find('','','cooked-oldest').at(-1).id,'demo-1');
});
test('plan retention freezes automatic date, archive preserves totals and cannot double-count protected plan',()=>{
 let s=C.saveDay(C.initial(),d,meal('demo-1'),true);
 const frozen=R.preview(s,'2027-05-01').next;assert.equal(frozen.plan[d],undefined);assert.equal(frozen.cooked[d].source,'auto');
 assert.deepEqual(C.cookStats(frozen,'demo-1','2027-05-01'),{count:1,last:d});
 const archived=R.preview(frozen,'2028-02-01').next;assert.equal(archived.cooked[d],undefined);assert.deepEqual(C.cookStats(archived,'demo-1','2028-02-01'),{count:1,last:d});
 s.plan[d].purchaseStatus='notSent';s.shopping[C.monday(d)]={excluded:{},overrides:{},extras:{extra:{name:'Brot',amount:1,unit:'Stück'}}};
 const kept=R.preview(s,'2028-02-01').next;assert.ok(kept.plan[d]);assert.equal(C.cookStats(kept,'demo-1','2028-02-01').count,1);
 assert.equal(R.preview(kept,'2028-02-01').archiveStages.length,0);
 assert.throws(()=>C.confirmCook(archived,d,'demo-1',4,'','2028-02-01'),/archiviert/);
});
test('two devices use same dates, concurrent archival conflicts and same-date explicit override',async()=>{
 const s=C.saveDay(C.initial(),d,meal('demo-1'),true),seed=S.createEvent(S.blank(),s,meta('seed')),events=[seed];
 const base=S.replay(events).projection,online=await E.inspect({read:async()=>[S.HEADER,...events.map(S.row)]},'shared-fixture-123');
 const a=E.begin(online,s,'online','A',meta('a')),b=E.begin(online,s,'online','B',meta('b'));
 assert.equal(C.cookStats(S.project(a).data,'demo-1',today).count,1);assert.equal(C.cookStats(S.project(b).data,'demo-1',today).count,1);
 let n=0;const archive=R.enqueue(a,'2028-03-01',()=>meta('arch-'+(++n)));
 const edit=S.createEvent(base,C.confirmCook(s,d,'demo-2',4,'',today),{...meta('edit'),device:'B'});
 const merged=S.replay([edit,...archive.meta.pending],base).projection;
 assert.ok(merged.conflicts.length);assert.equal(C.cookStats(merged.data,'demo-2','2028-03-01').count,1);
 const clean=S.replay(archive.meta.pending,base).projection;assert.equal(C.cookStats(clean.data,'demo-1','2028-03-01').count,1);
 assert.equal(C.cookStats(S.replay([seed,...archive.meta.pending,...archive.meta.pending]).projection.data,'demo-1','2028-03-01').count,1);
});
test('real schema-10 checkpoint canonical hash migrates without discarding history',async()=>{
 const s=C.confirmCook(C.initial(),'2026-12-29','demo-1',4,'','2026-12-31'),e=S.createEvent(S.blank(),s,meta('legacy-event')),events=[e],base=(await E.inspect({read:async()=>[S.HEADER,S.row(e)]},'legacy-file-123')).base;
 const {cookArchive,cookSkipped,archiveBefore,...old}=base.data,oldBase={...base,data:{...old,version:10}},fileId='legacy-file-123',digest=await E.digest(events);
 const payload=JSON.stringify({fileId,count:1,digest,base:oldBase});const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))).toString('hex');
 const result=await E.readCheckpoint([[S.CHECKPOINT_MARKER,'1',digest,hash,String(payload.length)],[payload]],fileId,events);
 assert.equal(result.base.data.version,11);assert.deepEqual(result.base.data.cooked,s.cooked);assert.deepEqual(result.base.data.cookArchive,{});
});
