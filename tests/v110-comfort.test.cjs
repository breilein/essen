const test=require('node:test'),assert=require('node:assert/strict'),C=require('../js/core.js'),G=require('../js/suggestions-core.js'),S=require('../js/sync-core.js');
const today='2026-12-30',tomorrow=C.add(today,1);
const meal=(id='demo-1')=>({type:'cook',recipeId:id,text:'',note:'',portions:4,sourceDate:null});
function fixture(){const s=C.initial();for(const r of s.recipes){r.ingredients=[{name:'Kartoffeln',amount:400,unit:'g'}];r.minutes=30;}return C.validate(s);}
test('v8 migration preserves old plan shape; linked status shared and reset on replacement',()=>{
 const old=C.saveDay(fixture(),today,meal(),true);old.version=8;
 let s=C.validate(old);assert.equal(s.version,C.version);assert.deepEqual(s.plan,old.plan);
 assert.equal(C.purchaseStatus(s,tomorrow),'notSent');assert.throws(()=>C.setPurchaseStatus(s,today,['sent']),/Einkaufsstatus/);
 s=C.setPurchaseStatus(s,tomorrow,'purchased');assert.equal(C.purchaseStatus(s,today),'purchased');assert.equal(C.purchaseStatus(s,tomorrow),'purchased');
 assert.equal(C.purchaseStatus(C.saveDay(s,today,{...meal(),note:'Notiz'},true),today),'purchased');
 assert.equal(C.purchaseStatus(C.saveDay(s,today,meal('demo-2'),true),today),'notSent');
 assert.equal(C.purchaseStatus(C.markBringDays(s,[today]),today),'purchased');
});
test('mark selected dates even if no ingredients, never mark unselected dates or downgrade purchased',()=>{
 let s=C.saveDay(fixture(),today,meal(),false);s=C.saveDay(s,tomorrow,meal('demo-2'),false);
 s=C.markBringDays(s,[today]);assert.equal(C.purchaseStatus(s,today),'sent');assert.equal(C.purchaseStatus(s,tomorrow),'notSent');
});
test('rolling dates cross year, replacement explicit, protected and linked days guard',()=>{
 let s=C.saveDay(fixture(),today,meal(),true);assert.equal(G.rollingDays(today).at(-1),'2027-01-05');
 assert.throws(()=>G.generateSelected(s,today,[today]),/Aufwärmtag/);
 let p=G.generateSelected(s,today,[today,tomorrow]);assert.equal(p.unfilled.length,0);assert.notEqual(p.groups[0].recipeId,'demo-1');
 const next=G.applySelected(s,today,[today,tomorrow],p.groups,p.options);assert.notEqual(next.plan[today].recipeId,'demo-1');assert.equal(s.plan[today].recipeId,'demo-1');
 s=C.setPurchaseStatus(s,today,'purchased');assert.throws(()=>G.generateSelected(s,today,[today,tomorrow]),/geschützt/);
 assert.throws(()=>G.applySelected(s,today,[today,tomorrow],p.groups,p.options),/geschützt/);
});
test('linked warm-only replacement guards source slot in sync diff',()=>{
 const s=C.saveDay(fixture(),today,meal(),true),p=G.generateSelected(s,today,[tomorrow]),next=G.applySelected(s,today,[tomorrow],p.groups,p.options);
 assert.ok(S.diff(s,next).some(c=>c.key==='p:'+today));assert.equal(next.plan[today].recipeId,'demo-1');
});
