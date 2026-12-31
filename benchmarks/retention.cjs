'use strict';
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),R=require('../js/retention-core.js'),{fixture,FILE}=require('./fixture.cjs');
async function run(days=3650,recipes=500){
 const f=fixture({days,recipes}),digest=await E.digest(f.events),base=S.validateMeta({fileId:FILE,device:'A',base:{data:f.data,revisions:f.revisions,conflicts:[],importTimes:Object.fromEntries(Object.entries(f.data.imports).map(([id,r])=>[id,r.acceptedAt]))},pending:[],count:f.events.length,digest,lastSync:null}).base;
 const meta={fileId:FILE,device:'A',base,pending:[],count:f.events.length,digest,baseDigest:await E.seal(FILE,f.events.length,digest,base),archiveCount:f.events.length,lastSync:null};
 const start=performance.now();let n=0;
 const x=R.enqueue(meta,f.today,()=>({id:'perf-'+(++n),device:'A',time:f.today+'T12:00:00.000Z'})),t=performance.now()-start;
 const all=[...f.events,...x.meta.pending],rows=[S.HEADER,...all.map(S.row)],online=await E.inspect({read:async()=>rows},FILE,meta);
 const next=E.reconcile(x.meta,online,f.today+'T12:00:00.000Z');
 assert.equal(next.pending.length,0);assert.equal(next.base.conflicts.length,0);assert.deepEqual(S.diff(next.base.data,x.preview.next),[]);
 const bytes=v=>Buffer.byteLength(JSON.stringify(v));
 return {days,recipes,counts:x.preview.counts,events:x.eventIds.length,compileMs:Math.round(t),activeDataBefore:bytes(base.data),activeDataAfter:bytes(next.base.data),localBefore:bytes({...base.data,sync:meta}),localAfter:bytes({...next.base.data,sync:next}),originalLogRetained:f.events.length};
}
if(require.main===module)run().then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
