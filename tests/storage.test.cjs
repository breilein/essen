const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),{create}=require('../js/storage.js');
const key='unser-wochenmenue-v1';
function memory(value=null){let raw=value,fail=false;return {getItem(){return raw},setItem(k,v){if(fail)throw new Error('quota');raw=v},raw(){return raw},fail(){fail=true}}}
const cook={type:'cook',recipeId:'demo-1',portions:4,text:'',note:'',sourceDate:null};
const plan=()=>C.saveDay(C.initial(),'2026-12-31',cook,true);
test('fresh storage, persisted edits, reload and backup retain linked dates',()=>{
  const storage=memory(),first=create(()=>storage,key,C);
  assert.deepEqual(first.data,C.initial());
  first.save(plan());
  const second=create(()=>storage,key,C);
  assert.deepEqual(second.data,plan());
  assert.deepEqual(JSON.parse(second.backup().content),plan());
});
test('existing version-1 backup migrates in memory, raw data unchanged until a successful write',()=>{
  const old=plan();old.version=1;old.recipes=old.recipes.map(({id,name,category,minutes,source})=>({id,name,category,minutes,source}));
  old.recipes[0].source='Eigenes Kochbuch, S. 34';const raw=JSON.stringify(old);
  const storage=memory(raw),session=create(()=>storage,key,C);
  assert.equal(session.problem,'');assert.equal(storage.raw(),raw);
  assert.equal(session.data.version,C.version);assert.deepEqual(session.data.plan,old.plan);
  assert.equal(session.data.recipes[0].basePortions,4);assert.equal(session.data.recipes[0].source,old.recipes[0].source);
  assert.deepEqual(JSON.parse(session.backup().content),session.data);
  session.save(session.data);assert.equal(JSON.parse(storage.raw()).version,C.version);
  assert.deepEqual(create(()=>storage,key,C).data,session.data);
});
test('damaged data is not replaced implicitly; raw recovery is exact',()=>{
  const storage=memory('{broken '),session=create(()=>storage,key,C);
  assert.ok(session.problem);assert.equal(session.backup().raw,true);
  assert.equal(session.backup().content,'{broken ');
  assert.throws(()=>session.save(plan()),/Rohdaten/);
  assert.equal(storage.raw(),'{broken ');
  session.save(plan(),true);assert.equal(session.problem,'');assert.equal(session.backup().raw,false);
});
test('malformed import cannot overwrite previous valid data',()=>{
  const storage=memory(JSON.stringify(plan())),session=create(()=>storage,key,C),before=storage.raw();
  assert.throws(()=>session.save({version:99},true));
  assert.equal(storage.raw(),before);
});
test('quota error retains preceding data and reports failure',()=>{
  const storage=memory(JSON.stringify(C.initial())),session=create(()=>storage,key,C),before=storage.raw();
  storage.fail();assert.throws(()=>session.save(plan()),/Speichern nicht möglich/);
  assert.equal(storage.raw(),before);assert.deepEqual(session.data,C.initial());
});
test('blocked storage never claims a successful save, export or restore',()=>{
  const session=create(()=>{throw Error('disabled')},key,C);
  assert.ok(session.problem);
  assert.throws(()=>session.save(plan(),true),/nicht verfügbar/);
  assert.throws(()=>session.backup(),/nicht verfügbar/);
});
test('stale tab cannot silently overwrite or export a superseded data snapshot',()=>{
  const storage=memory(),first=create(()=>storage,key,C),second=create(()=>storage,key,C);
  first.save(plan());assert.equal(second.hasChanged(),true);
  assert.throws(()=>second.save(C.initial(),true),/anderen Fenster/);
  assert.throws(()=>second.backup(),/anderen Fenster/);
  assert.deepEqual(JSON.parse(storage.raw()),plan());
});
