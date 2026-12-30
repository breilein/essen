const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),Q=require('../js/shopping-core.js'),S=require('../js/sync-core.js');
const w='2026-12-28',next='2027-01-04',fri='2027-01-01',sun='2027-01-03';
const entry=type=>({type,recipeId:type==='cook'?'demo-1':null,text:'',portions:type==='cook'?4:null,note:'',sourceDate:null});
const at=(y,m,d,h,min=0)=>new Date(y,m-1,d,h,min);
test('v7 migration keeps legacy plan entries unchanged and status choices are exclusive and validated',()=>{
 let s=C.saveDay(C.initial(),fri,entry('baguette'),false);
 const old={...s,version:7};s=C.validate(old);
 assert.equal(s.version,C.version);assert.deepEqual(s.plan,old.plan);
 s=C.setMealStatus(s,fri,'buy','baguette');assert.equal(s.plan[fri].baguetteStatus,'buy');
 s=C.setMealStatus(s,fri,'stock','baguette');assert.equal(s.plan[fri].baguetteStatus,'stock');
 assert.throws(()=>C.setMealStatus(s,fri,'pending','baguette'),/geändert/);
 assert.throws(()=>C.validate({...s,plan:{[fri]:{...entry('baguette'),baguetteStatus:['buy']}}}),/status/i);
 s=C.saveDay(s,fri,entry('out'),false);assert.equal(s.plan[fri].baguetteStatus,undefined);
 s=C.setMealStatus(s,fri,'booked','out');assert.equal(s.plan[fri].reservationStatus,'booked');
 assert.throws(()=>C.validate({...s,plan:{[fri]:{...s.plan[fri],baguetteStatus:'buy'}}}),/status/i);
});
test('legacy and new status-bearing plan slots round-trip through shared protocol',()=>{
 const old=C.saveDay(C.initial(),fri,entry('baguette'),false),fresh=C.setMealStatus(old,fri,'buy','baguette');
 assert.deepEqual(S.fromSlots(S.slots(fresh)).plan,fresh.plan);
 const p={...S.blank(),data:old},e=S.createEvent(p,fresh,{id:'status-1',device:'A',time:'2026-12-30T12:00:00Z'});
 assert.equal(e.changes.length,1);assert.equal(e.changes[0].before.baguetteStatus,undefined);assert.equal(e.changes[0].after.baguetteStatus,'buy');
 assert.doesNotThrow(()=>S.validateEvent(e));
});
test('rolling horizon starts at 13:00 local, crosses years and filters Baguette without fabricating a quantity',()=>{
 let s=C.saveDay(C.initial(),fri,entry('baguette'),false);
 assert.deepEqual(Q.calculateRange(s,w,at(2027,1,1,12,59),null,3).pendingBaguette,[fri]);
 s=C.setMealStatus(s,fri,'buy','baguette');
 let l=Q.calculateRange(s,w,at(2027,1,1,12,59),null,3);
 assert.deepEqual(l.dates,[fri,'2027-01-02',sun]);assert.equal(l.items[0].amount,null);assert.equal(l.items[0].name,'Baguette');
 l=Q.calculateRange(s,w,at(2027,1,1,13),null,3);
 assert.deepEqual(l.dates,['2027-01-02',sun,next]);assert.equal(l.items.length,0);
 s=C.setMealStatus(s,fri,'stock','baguette');
 assert.equal(Q.calculateRange(s,w,at(2027,1,1,12),null,7).eligible.includes(fri),false);
 assert.deepEqual(Q.calculateRange(s,w,at(2027,1,4,0),null,7).dates,[]);
});
test('cross-week grouped exclusion and override remain owned by the source weeks',()=>{
 let s=C.initial();s.recipes[0].ingredients=[{name:'Salz',amount:1,unit:'TL'}];
 s=C.saveDay(s,sun,entry('cook'),false);s=C.saveDay(s,next,entry('cook'),false);
 const now=at(2027,1,3,12),l=Q.calculateRange(s,w,now,null,3);
 assert.equal(l.items.length,2);assert.equal(Q.articleGroups(l).length,1);assert.equal(Q.articleGroups(l)[0].parts[0].amount,2);
 s=Q.setRangeExcluded(s,l,l.items,true,now);assert.equal(Object.keys(s.shopping[w].excluded).length,1);assert.equal(Object.keys(s.shopping[next].excluded).length,1);
 const row=l.items.find(x=>x.sourceWeek===next);
 s=Q.setOverride(s,row.sourceWeek,row.sourceKey,row.signature,{name:'Meersalz',amount:null,unit:'',basis:null},Q.shoppingStart(now),l.selectedDays);
 assert.equal(Q.calculateRange(s,w,now,null,3).items.find(x=>x.sourceWeek===next).name,'Meersalz');
 assert.equal(Q.calculateRange(s,next,now,null,3).items[0].name,'Meersalz');
 assert.throws(()=>Q.setRangeExcluded(s,l,l.items,true,now),/geändert/);
});
