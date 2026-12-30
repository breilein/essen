const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),Q=require('../js/shopping-core.js'),B=require('../js/bring-core.js');
const week='2026-12-28',wed=C.add(week,2),fri=C.add(week,4);
const cook=recipeId=>({type:'cook',recipeId,text:'',portions:4,note:'',sourceDate:null});
const ing=(name,amount,unit)=>({name,amount,unit});
function fixture(){
 let s=C.initial();
 s.recipes[0].ingredients=[ing('Schlagsahne',200,'ml'),ing('Salz',1,'TL'),ing('Kartoffel',500,'g'),ing('Schmand',1,'Becher')];
 s.recipes[1].ingredients=[ing('Schlagsahne',100,'g'),ing('Salz',2,'Prisen'),ing('Salz',null,''),ing('Kartoffeln',0.5,'kg')];
 s=C.saveDay(s,week,cook('demo-1'),true);s=C.saveDay(s,wed,cook('demo-2'),true);s=C.saveDay(s,fri,cook('demo-3'),false);
 return Q.saveExtra(s,week,'extra-test',ing('Kartoffeln',1,'kg'));
}
test('selection filters cooks, open and missing warnings, never warm/past; extras remain',()=>{
 const s=fixture(),before=JSON.stringify(s),a=Q.calculate(s,week,week,[week,wed,fri,C.add(week,1),C.add(week,5),'2027-01-04']);
 assert.equal(a.cooks,3);assert.equal(a.missing.length,1);assert.deepEqual(a.open,[C.add(week,5)]);assert.equal(a.selectedDays.includes(C.add(week,1)),false);
 const b=Q.calculate(s,week,week,[wed]);assert.equal(b.cooks,1);assert.equal(b.missing.length,0);assert.equal(b.open.length,0);assert.equal(b.extras.length,1);
 assert.equal(Q.calculate(s,week,wed,[week]).items.length,0);
 assert.equal(Q.calculate(s,week,week,[]).items.length,0);assert.equal(Q.calculate(s,week,week,[]).extras.length,1);assert.equal(JSON.stringify(s),before);
});
test('mixed units and safe inflections produce one food per group and Bring line; distinct ingredients preserved',()=>{
 const l=Q.calculate(fixture(),week,week,[week,wed]),groups=Q.articleGroups(l);
 const cream=groups.find(g=>g.name==='Schlagsahne'),salt=groups.find(g=>g.name==='Salz'),potatoes=groups.find(g=>g.name==='Kartoffeln');
 assert.equal(cream.parts.length,2);assert.match(Q.articleQuantity(salt.parts),/Menge offen/);
 assert.deepEqual(potatoes.parts,[{amount:2,unit:'kg',unknown:0}]);assert.ok(groups.some(g=>g.name==='Schmand'));
 const lines=B.ingredientLines(l);assert.equal(lines.filter(x=>x.includes('Schlagsahne')).length,1);assert.match(lines.find(x=>x.includes('Schlagsahne')),/100 g|200 ml/);assert.match(lines.find(x=>x.includes('Schlagsahne')),/200 ml/);assert.match(lines.find(x=>x.includes('Schlagsahne')),/100 g/);
 assert.equal(lines.filter(x=>x.includes('Salz')).length,1);assert.match(lines.find(x=>x.includes('Salz')),/Menge offen/);
 assert.equal(lines.filter(x=>x.includes('Kartoffeln')).length,1);
});
test('group stock changes are atomic, partial selection does not silently reuse stale quantities',()=>{
 let s=fixture();s.recipes[1].ingredients.push(ing('Schlagsahne',100,'ml'));
 const l=Q.calculate(s,week,week,[week,wed]),g=Q.groupItems(l.items).find(x=>x.name==='Schlagsahne');
 assert.equal(g.items.length,2);s=Q.setGroupExcluded(s,week,g.items,true,week,[week,wed]);
 assert.ok(Q.calculate(s,week,week,[week,wed]).items.filter(x=>x.name==='Schlagsahne').every(x=>x.excluded));
 const changed=Q.calculate(s,week,week,[week]).items.find(x=>x.name==='Schlagsahne');assert.equal(changed.excluded,false);assert.equal(changed.changed,true);
 assert.throws(()=>Q.setGroupExcluded(s,week,g.items,false,week,[week]),/geändert/);
 assert.throws(()=>Q.setExcluded(s,week,changed.key,true,g.items.find(x=>x.key===changed.key).signature,week,[week]),/geändert/);
 const restored=Q.setGroupExcluded(s,week,g.items,false,week,[week,wed]);assert.ok(Q.calculate(restored,week,week,[week,wed]).items.filter(x=>x.name==='Schlagsahne').every(x=>!x.excluded));
});
test('manual quantity overrides use selected basis and are flagged on a different selection',()=>{
 let s=fixture();s.recipes[1].ingredients.push(ing('Schlagsahne',100,'ml'));
 const row=Q.calculate(s,week,week,[week]).items.find(x=>x.name==='Schlagsahne');
 s=Q.setOverride(s,week,row.key,row.signature,{name:'Cremefine',amount:250,unit:'ml',basis:row.basis},week,[week]);
 assert.equal(Q.calculate(s,week,week,[week]).items.find(x=>x.key===row.key).amount,250);
 assert.equal(Q.calculate(s,week,week,[week,wed]).items.find(x=>x.key===row.key).quantityStale,true);
});
