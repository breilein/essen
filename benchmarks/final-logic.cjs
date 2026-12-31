'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{performance}=require('node:perf_hooks');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),{FILE}=require('./fixture.cjs'),{prepare}=require('./final-data.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
const round=x=>Math.round(x*10)/10;
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
async function measured(fn){const t=performance.now(),value=await fn();return {value,ms:round(performance.now()-t)};}
async function compare(baselineRoot,days=365,repeats=3){
 const oldS=require(path.join(baselineRoot,'js/sync-core.js')),oldE=require(path.join(baselineRoot,'js/sync-engine.js'));
 assert.equal(oldS.MAX_EVENTS,12000);assert.equal(oldE.seal,undefined,'must use A11.1 baseline');
 const {f,meta,rows}=await prepare(days,500),api={read:async()=>clone(rows)};
 const oldMeta=oldS.validateMeta(meta);
 // Same prefix and one new event for both versions; both read identical rows.
 const revised=C.clone(f.data);revised.recipes[0].favorite=!revised.recipes[0].favorite;
 rows.push(S.row(S.createEvent(meta.base,revised,{id:'a115-one-new-edit',device:'B',time:f.today+'T13:00:00.000Z'})));
 const results={old:[],current:[]};
 for(let i=0;i<repeats;i++){
  const order=i%2?['current','old']:['old','current'];
  for(const name of order){
   const result=await measured(()=>name==='old'?oldE.inspect(api,FILE,oldMeta):E.inspect(api,FILE,meta));
   assert.deepEqual(result.value.base.data,revised);assert.equal(result.value.count,rows.length-1);
   if(name==='current')assert.equal(result.value.replayed,1);
   results[name].push(result.ms);
  }
 }
 return {days,recipes:500,events:rows.length-1,repeats,baselineMs:median(results.old),currentMs:median(results.current),
  baselineReplay:rows.length-1,currentReplay:1,baselineSamples:results.old,currentSamples:results.current};
}
async function tenYears(){
 const {f,meta,rows}=await prepare(3650,500);
 const revised=C.clone(meta.base.data);revised.recipes[0].favorite=!revised.recipes[0].favorite;
 const snapshot=await E.checkpointRows(FILE,meta),api={read:async()=>clone(rows),readCheckpoint:async()=>clone(snapshot)};
 const unchanged=await measured(()=>E.inspect(api,FILE,meta));assert.equal(unchanged.value.replayed,0);
 rows.push(S.row(S.createEvent(meta.base,revised,{id:'a115-ten-year-edit',device:'B',time:f.today+'T13:00:00.000Z'})));
 const tail=await measured(()=>E.inspect(api,FILE,meta)),newDevice=await measured(()=>E.inspect(api,FILE));
 assert.equal(tail.value.replayed,1);assert.equal(newDevice.value.replayed,1);
 assert.deepEqual(tail.value.base,newDevice.value.base);assert.deepEqual(newDevice.value.base.data,revised);
 return {days:3650,recipes:500,events:rows.length-1,unchangedMs:unchanged.ms,tailMs:tail.ms,newDeviceMs:newDevice.ms};
}
async function legacyRisk(baselineRoot){
 const oldS=require(path.join(baselineRoot,'js/sync-core.js')),R=require('../js/retention-core.js');
 const d=C.initial(),day='2025-01-01',today='2027-01-01',time=today+'T12:00:00.000Z';
 const event=id=>({id,device:'A',time});
 d.cooked[day]={recipeId:'demo-1',name:d.recipes[0].name,portions:4,note:'Ursprüngliche Notiz'};
 const initial=S.createEvent(S.blank(),C.validate(d),event('a115-seed'));
 const online=await E.inspect({read:async()=>[S.HEADER,S.row(initial)]},FILE);
 const meta=E.begin(online,d,'online','A',event('a115-join'));
 const cleanup=R.enqueue(meta,today,()=>event('a115-risk'));
 const changed=C.clone(d);changed.cooked[day].note='Neuere Notiz';
 const edit=S.createEvent(online.base,C.validate(changed),event('a115-new-history-note'));
 const projection=S.replay([edit,...cleanup.meta.pending],online.base).projection;
 const conflict=projection.conflicts.find(c=>S.isRetention(c.event));assert.ok(conflict);
 assert.throws(()=>S.resolution(projection,conflict.event.id,'proposal',event('a115-new-version-resolution')),/veraltet/);
 const legacyAllowed=!oldS.blockedProposal(projection.data,conflict.event);
 // This deliberately exposes an unsupported mixed-version case, not a feature guarantee.
 // No production data is involved: the old client can actively force the stale cleanup.
 assert.ok(legacyAllowed);
 const oldResolution=oldS.resolution(projection,conflict.event.id,'proposal',event('a115-old-version-resolution'));
 const acceptedByCurrent=S.replay([oldResolution],projection).projection;
 const oldResolutionRemovesNewerNote=acceptedByCurrent.data.cooked[day]===undefined;
 // A later protocol upgrade may safely reject this event. Do not require the vulnerability.
 return {currentBlocksStaleCleanup:true,legacyAllowsStaleCleanup:legacyAllowed,oldResolutionRemovesNewerNote,mitigation:'Update both devices before sync or conflict resolution; no mixed-version maintenance.'};
}
if(require.main===module)(async()=>{
 const baseline=process.env.PERF_BASELINE_ROOT;if(!baseline)throw Error('PERF_BASELINE_ROOT is required (verified A11.1 source tree)');
 console.log('A115_LOGIC '+JSON.stringify(await compare(path.resolve(baseline),365,3)));
 console.log('A115_TEN_YEARS '+JSON.stringify(await tenYears()));
 console.log('A115_LEGACY_RISK '+JSON.stringify(await legacyRisk(path.resolve(baseline))));
})().catch(e=>{console.error(e);process.exitCode=1;});

module.exports={compare,tenYears,legacyRisk};
