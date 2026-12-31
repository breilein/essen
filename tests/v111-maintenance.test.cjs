const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),Q=require('../js/shopping-core.js'),G=require('../js/suggestions-core.js');
const S=require('../js/sync-core.js'),E=require('../js/sync-engine.js');
const d='2026-12-30',tom=C.add(d,1),week=C.monday(d),now=new Date(2026,11,30,10);
const meal=(id='demo-1')=>({type:'cook',recipeId:id,text:'',note:'',portions:4,sourceDate:null});
const meta=(id,device='A')=>({id,device,time:'2026-12-30T09:00:00Z'});
function fixture(){
 const s=C.initial();
 for(const r of s.recipes)r.ingredients=[{name:'Sahne',amount:200,unit:'ml'}];
 return C.saveDay(s,d,meal(),true);
}
test('schema 9 exclusions need review, equal totals from other days or meals do not hide an article',()=>{
 let s=C.saveDay(fixture(),tom,meal('demo-2'),false);
 const row=(s,date)=>Q.calculate(s,week,d,[date]).items[0],x=row(s,d);
 s=Q.setExcluded(s,week,x.key,true,x.signature,d,[d]);
 assert.ok(row(s,d).excluded);assert.ok(row(s,tom).changed);assert.ok(!row(s,tom).excluded);
 const other=C.saveDay(s,d,meal('demo-2'),false);
 assert.ok(!row(other,d).excluded);
 const legacy=C.clone(s);legacy.version=9;legacy.shopping[week].excluded[x.key]='[200,0]';
 const migrated=C.validate(legacy);assert.equal(migrated.version,11);
 assert.ok(row(migrated,d).changed);assert.equal(row(migrated,d).excluded,false);
 assert.equal(legacy.version,9);assert.deepEqual(S.fromSlots(S.slots(migrated)),migrated);
});
test('editing a linked cook preserves the individual warm day fields',()=>{
 let s=fixture();s=C.saveDay(s,tom,{...s.plan[tom],note:'Salat dazu',text:'Reste'},false);
 const next=C.saveDay(s,d,{...meal(),note:'Neue Notiz'},true);
 assert.deepEqual(next.plan[tom],s.plan[tom]);assert.ok(!C.saveDay(next,d,meal(),false).plan[tom]);
});
test('only open purchases selected by default, deliberate reselection remains possible',()=>{
 for(const status of ['sent','without','purchased','notSent']){
  const s=C.setPurchaseStatus(fixture(),d,status);
  assert.equal(Q.calculateRange(s,week,now).items.length,status==='notSent'?1:0);
  assert.equal(Q.calculateRange(s,week,now,[d]).items.length,1);
 }
});
test('unresolved baguette never gets a transfer marker, confirmed buy does',()=>{
 const s=C.saveDay(fixture(),d,{...meal(),type:'baguette',recipeId:null,portions:null},false);
 assert.deepEqual(Q.calculateRange(s,week,now).pendingBaguette,[d]);
 assert.equal(C.markBringDays(s,[d]).plan[d].purchaseStatus,undefined);
 assert.equal(C.markBringDays(C.setMealStatus(s,d,'buy','baguette'),[d]).plan[d].purchaseStatus,'sent');
});
test('affected shopping days include sent or purchased cooks only, ignore text and ratings',()=>{
 for(const status of ['sent','purchased']){
  const s=C.setPurchaseStatus(fixture(),d,status),r=s.recipes[0];
  assert.deepEqual(C.changedShoppingDays(s,{...r,notes:'Tipp',ratingA:9},d),[]);
  assert.deepEqual(C.changedShoppingDays(s,{...r,ingredients:[]},d),[d]);
  assert.deepEqual(C.changedShoppingDays(s,{...r,basePortions:2},d),[d]);
  assert.deepEqual(C.changedShoppingDays(s,{...r,basePortions:2},tom),[]);
 }
});
test('resolving old warm-only conflicts cannot revert guarded shopping status',()=>{
 const s=fixture(),base={...S.blank(),data:s};
 const p=G.generateSelected(s,d,[tom]),next=G.applySelected(s,d,[tom],p.groups,p.options);
 const change=S.createEvent(base,next,meta('replace'));
 const paid=S.createEvent(base,C.setPurchaseStatus(s,d,'purchased'),meta('paid','B'));
 const conflict=S.replay([paid,change],base).projection;
 assert.equal(conflict.conflicts.length,1);
 const resolved=S.replay([S.resolution(conflict,'replace','proposal',meta('choice'))],conflict).projection;
 assert.equal(C.purchaseStatus(resolved.data,d),'purchased');assert.equal(resolved.data.plan[tom].type,'cook');
});
test('a concurrent cooking confirmation protects the suggested date, in either append order',()=>{
 const s=fixture(),base={...S.blank(),data:s},p=G.generateSelected(s,d,[d,tom]);
 const next=G.applySelected(s,d,p.selected,p.groups,p.options);
 const change=S.createEvent(base,next,meta('replace'),p.selected);
 const cooked=S.createEvent(base,C.confirmCook(s,d,'demo-1',4,'',d),meta('done','B'));
 const result=S.replay([cooked,change],base).projection;
 assert.equal(result.conflicts.length,1);assert.deepEqual(result.data.plan,s.plan);
 assert.throws(()=>S.resolution(result,'replace','proposal',meta('choice')),/gekocht/);
 assert.equal(S.replay([change,cooked],base).projection.conflicts.length,1);
});
test('joint ranking finds a complete assignment when first preference would block the second day',()=>{
 const later=C.add(d,2),s=C.saveDay(C.removeDay(fixture(),d),later,meal('demo-2'),false);
 s.recipes=s.recipes.slice(0,2);s.recipes[0].favorite=true;s.wishes['demo-1']={A:true,B:true};
 for(let variant=0;variant<3;variant++){
  const p=G.generateSelected(s,d,[d,later],{variant});
  assert.deepEqual(p.groups.map(g=>g.recipeId),['demo-2','demo-1']);assert.deepEqual(p.unfilled,[]);
 }
});
test('at protocol limit no append occurs and pending edits survive',async()=>{
 const seed=S.createEvent(S.blank(),fixture(),meta('seed')),file='test-file-1234567';
 const rows=[S.HEADER,...Array(S.MAX_EVENTS).fill(S.row(seed))];
 let written=0;
 const api={read:async()=>rows,append:async()=>{written++;}};
 let m=E.begin(await E.inspect(api,file),fixture(),'online','A',meta('join'));
 m=E.enqueue(m,C.setPurchaseStatus(fixture(),d,'sent'),meta('pending'));
 await assert.rejects(E.exchange(api,{current:()=>m,commit:async next=>{m=next;return true;}}),/Protokoll/);
 assert.equal(written,0);assert.equal(m.pending[0].id,'pending');assert.equal(S.project(m).data.plan[d].purchaseStatus,'sent');
});
