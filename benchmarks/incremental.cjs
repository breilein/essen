'use strict';
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),C=require('../js/core.js'),{fixture,FILE}=require('./fixture.cjs');
async function run(days=3650,recipes=500){
 const f=fixture({days,recipes}),digest=await E.digest(f.events),base=S.validateMeta({fileId:FILE,device:'A',base:{data:f.data,revisions:f.revisions,conflicts:[],importTimes:Object.fromEntries(Object.entries(f.data.imports).map(([id,r])=>[id,r.acceptedAt]))},pending:[],count:f.events.length,digest,lastSync:null}).base;
 const meta={fileId:FILE,device:'A',base,pending:[],count:f.events.length,digest,baseDigest:await E.seal(FILE,f.events.length,digest,base),lastSync:null};
 const rows=[S.HEADER,...f.events.map(S.row)];
 const snapshot=await E.checkpointRows(FILE,meta);
 const api={read:async()=>JSON.parse(JSON.stringify(rows)),readCheckpoint:async()=>JSON.parse(JSON.stringify(snapshot))};
 const measure=async(fn,expected)=>{const t=performance.now(),x=await fn();assert.equal(x.replayed,expected);return {x,ms:Math.round((performance.now()-t)*10)/10};};
 const unchanged=await measure(()=>E.inspect(api,FILE,meta),0);
 const next=C.clone(base.data);next.recipes[0].favorite=!next.recipes[0].favorite;
 const event=S.createEvent(base,next,{id:'perf-added-1',device:'B',time:f.today+'T13:00:00.000Z'});rows.push(S.row(event));
 const tail=await measure(()=>E.inspect(api,FILE,meta),1);
 const join=await measure(()=>E.inspect(api,FILE),1);
 assert.deepEqual(tail.x.base,join.x.base);assert.deepEqual(tail.x.base.data,next);
 return {days,recipes,events:rows.length-1,checkpointBytes:Buffer.byteLength(JSON.stringify(snapshot)),unchangedMs:unchanged.ms,tailMs:tail.ms,newDeviceMs:join.ms};
}
if(require.main===module)run().then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
