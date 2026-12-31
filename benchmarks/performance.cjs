'use strict';
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),Storage=require('../js/storage.js'),G=require('../js/suggestions-core.js'),Q=require('../js/shopping-core.js');
const {fixture,FILE}=require('./fixture.cjs');
const bytes=v=>Buffer.byteLength(JSON.stringify(v));
const measure=async fn=>{const t=performance.now(),value=await fn();return {value,ms:Math.round((performance.now()-t)*10)/10};};
const median=async fn=>{const times=[];for(let i=0;i<5;i++)times.push((await measure(fn)).ms);return times.sort((a,b)=>a-b)[2];};
async function run(days,recipes=500){
 const f=fixture({days,recipes}),rows=[S.HEADER,...f.events.map(S.row)],api={read:async()=>JSON.parse(JSON.stringify(rows))};
 const inspect=await measure(()=>E.inspect(api,FILE)),online=inspect.value;
 assert.equal(online.base.conflicts.length,0);
 assert.equal(online.count,f.events.length);
 assert.deepEqual(online.base.data,f.data);
 assert.deepEqual(online.base.revisions,f.revisions);
 const meta=E.begin(online,f.data,'online','A',{id:'join',device:'A',time:f.today+'T12:00:00.000Z'});
 assert.equal(meta.pending.length,0);
 let raw=null;const memory={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
 const open=()=>Storage.create(()=>memory,'perf-test',C,S);
 const store=open();
 const saveMs=await median(()=>store.save(f.data,false,meta));
 const loadMs=await median(()=>{const s=open();assert.equal(s.problem,'');return s;});
 const proposalMs=await median(()=>{const p=G.generateSelected(f.data,f.today,[f.today,C.add(f.today,3)],{leftovers:false});assert.equal(p.unfilled.length,0);});
 const shoppingMs=await median(()=>Q.calculateRange(f.data,C.monday(f.today),C.date(f.today),[C.add(f.today,2)],7));
 const searchMs=await median(()=>C.sortRecipes(f.data.recipes.filter(r=>C.matchesRecipe(r,'Paprika')), 'alpha',f.data.imports));
 return {days,recipes,events:online.count,planDays:Object.keys(f.data.plan).length,cooked:Object.keys(f.data.cooked).length,shoppingWeeks:Object.keys(f.data.shopping).length,protocolUtf8Bytes:bytes(rows),localUtf8Bytes:Buffer.byteLength(raw),localUtf16CodeUnits:raw.length,inspectMs:inspect.ms,saveMs,loadMs,proposalMs,shoppingMs,searchMs};
}
if(require.main===module)(async()=>{
 const days=(process.env.PERF_DAYS||'30,365,3650').split(',').map(Number),recipes=Number(process.env.PERF_RECIPES||500);
 console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,recipes,days,writeLimit:S.WRITE_LIMIT,modelAt10EventsPerDay:Math.floor((S.WRITE_LIMIT-Math.ceil(recipes/50)-1)/10)}));
 for(const d of days)console.log(JSON.stringify(await run(d,recipes)));
})().catch(err=>{console.error(err);process.exitCode=1;});
module.exports={run};
