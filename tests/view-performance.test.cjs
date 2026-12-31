'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),{create}=require('../js/storage.js');
const {fixture,FILE}=require('../benchmarks/fixture.cjs');
test('lazy recipe index matches original search, sort, wishes and favorites over all recipes',()=>{
 const f=fixture({recipes:130,days:30}),d=f.data;
 d.wishes[d.recipes[120].id]={A:true,B:false};
 const index=C.recipeIndex(d);
 const times=Object.fromEntries(Object.entries(d.imports).map(([id,r])=>[id,r.acceptedAt]));
 for(const q of ['', 'Testgericht 0129','KARTOFFELN  SALZ','Synthetische Testquelle','ungültig'])
 for(const category of ['',C.categories[2]])
 for(const use of ['alpha','favorite','favorite-first','recent','wishA','wishB','wishAny']){
   const expected=C.sortRecipes(d.recipes.filter(r=>C.matchesRecipe(r,q,category,use)&&(!use.startsWith('wish')||(use==='wishA'?d.wishes[r.id]?.A:use==='wishB'?d.wishes[r.id]?.B:d.wishes[r.id]?.A||d.wishes[r.id]?.B))),use,d.imports,times);
   assert.deepEqual(index.find(q,category,use,times).map(r=>r.id),expected.map(r=>r.id));
 }
 assert.equal(index.get(d.recipes[129].id),d.recipes[129]);
 assert.deepEqual(index.statistics(),C.cookStatistics(d));
 const changed=C.clone(d);changed.recipes[129].name='Neues Suchwort';
 assert.equal(C.recipeIndex(changed).find('Neues Suchwort').length,1);
 assert.equal(index.find('Neues Suchwort').length,0);
});
test('verified storage summary and projected import times are defensive and change only after a successful save',()=>{
 const f=fixture({recipes:12,days:10});
 const sync=S.validateMeta({fileId:FILE,device:'A',base:{data:f.data,revisions:f.revisions,conflicts:[],importTimes:{}},pending:[],count:f.events.length,digest:'a'.repeat(64),lastSync:null});
 let raw=JSON.stringify({...f.data,sync}),fail=false;
 const disk={getItem:()=>raw,setItem:(k,v)=>{if(fail)throw Error('quota');raw=v;}};
 const session=create(()=>disk,'test',C,S);
 assert.equal(session.problem,'');
 assert.equal(session.syncSummary.count,sync.count);
 assert.equal(session.syncSummary.pendingCount,0);
 assert.deepEqual(session.conflicts,[]);
 assert.deepEqual(session.importTimes,S.project(sync).importTimes);
 const summary=session.syncSummary;summary.count=-1;assert.equal(session.syncSummary.count,sync.count);
 const receipts=session.receipts;delete receipts[Object.keys(receipts)[0]];assert.deepEqual(session.receipts,f.data.imports);
 const rewritten={...sync,lastSync:'2027-01-03T00:00:00.000Z'};
 fail=true;assert.throws(()=>session.save(f.data,false,rewritten),/Speichern nicht möglich/);
 assert.equal(session.syncSummary.lastSync,null);
 fail=false;session.save(f.data,false,rewritten);
 assert.equal(session.syncSummary.lastSync,rewritten.lastSync);
 assert.deepEqual(S.validateMetaWithProjection(sync).projection,S.project(sync));
 session.save(f.data,false,null);assert.equal(session.syncSummary,null);assert.deepEqual(session.importTimes,{});
});
