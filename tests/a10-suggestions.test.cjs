const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),P=require('../js/suggestions-core.js'),S=require('../js/sync-core.js'),Shop=require('../js/shopping-core.js');
const week='2026-12-28',today='2026-12-30';
const recipe=(id,name,category='Sonstiges',ext={})=>({...C.recipeDefaults(),id,name,category,minutes:30,source:'',ingredients:[{name:'Kartoffeln',amount:400,unit:'g'}],notes:'Kochen.',...ext});
const base=()=>C.validate({...C.initial(),recipes:[recipe('a','A','Fleisch'),recipe('b','B','Fisch'),recipe('c','C','Vegetarisch'),recipe('d','D','Suppen & Eintöpfe'),recipe('e','E','Nudeln'),recipe('f','F','Kartoffeln')]});
const entry=(type='out',recipeId=null)=>({type,recipeId,text:'',note:'',portions:type==='cook'?4:null,sourceDate:null});
test('draft deterministic and immutable, fills selected free days with linked leftovers but never beyond selected week',()=>{
 let s=base();s.plan['2026-12-31']={...entry(),reservationStatus:'booked'};
 s=C.saveDay(s,'2026-12-29',entry('cook','f'),false);
 const before=JSON.stringify(s),p=P.generate(s,week,today);
 assert.deepEqual(p,P.generate(s,week,today));assert.equal(JSON.stringify(s),before);
 assert.equal(p.openCount,4);assert.deepEqual(p.groups.map(g=>[g.date,g.warmDate,g.portions]),[['2026-12-30',null,2],['2027-01-01','2027-01-02',4],['2027-01-03',null,2]]);
 const next=P.apply(s,week,today,p.groups,p.options);
 assert.deepEqual(next.plan['2026-12-31'],s.plan['2026-12-31']);assert.deepEqual(next.plan['2026-12-29'],s.plan['2026-12-29']);assert.equal(next.plan['2027-01-04'],undefined);
 assert.equal(next.plan['2027-01-02'].sourceDate,'2027-01-01');assert.deepEqual(next.cooked,s.cooked);assert.deepEqual(next.recipes,s.recipes);
 assert.equal(JSON.stringify(s),before);
});
test('confirmed today protects empty day; previous planned dates are not interpreted as cooking',()=>{
 let s=C.confirmCook(base(),today,'a',2,'',today);s=C.saveDay(s,'2026-12-28',entry('cook','b'),false);
 const p=P.generate(s,week,today,{leftovers:false});
 assert.ok(p.groups.every(g=>g.date>today&&g.recipeId!=='a'));assert.equal(p.openCount,4);
 assert.ok(p.groups.find(g=>g.recipeId==='b')?.reasons.includes('Noch keine Kochbestätigung'));
 assert.equal(P.generate(s,'2026-12-21',today).openCount,0);
});
test('wishes and ratings, last confirmed preparation and season affect ranking with explicit reasons',()=>{
 let s=base();s.recipes[0].favorite=true;s.recipes[0].ratingA=10;s.recipes[0].ratingB=9;s.wishes.a={A:true,B:true};
 assert.equal(P.generate(s,week,today).groups[0].recipeId,'a');
 assert.ok(P.generate(s,week,today).groups[0].reasons.includes('Von beiden gewünscht'));
 s=base();s=C.confirmCook(s,'2026-12-29','a',2,'',today);s=C.confirmCook(s,'2026-11-01','b',2,'',today);s.recipes[1].tags=['Winter'];
 const g=P.generate(s,week,today).groups[0];assert.equal(g.recipeId,'b');assert.ok(g.reasons.includes('Saison-Stichwort passt'));
 assert.match(g.reasons.join(' '),/Zuletzt bestätigt/);
});
test('season hints conservative, explicit tags take precedence, month follows planned date',()=>{
 const r=recipe('x','Test','Fleisch',{ingredients:[{name:'Grünkohl',amount:100,unit:'g'}]});
 assert.ok(P.seasonal(r,'2027-01-01').score>0);assert.ok(P.seasonal(r,'2027-07-01').score<0);
 assert.equal(P.seasonal({...r,tags:['Sommer']},'2027-07-01').score,5);
 assert.equal(P.seasonal({...r,tags:['Ganzjährig']},'2027-07-01').score,0);
 assert.equal(P.seasonal({...r,ingredients:[{name:'TK Grünkohl',amount:100,unit:'g'}]},'2027-07-01').score,0);
});
test('strict duration limit, unknown duration or missing ingredients excluded; no duplicates or silent relaxation',()=>{
 const s=base();s.recipes[0].minutes=null;s.recipes[1].minutes=45;s.recipes[2].ingredients=[];s.recipes[3].name=s.recipes[4].name;s.recipes[5].minutes=60;
 const p=P.generate(s,week,today,{maxMinutes:30,leftovers:false});
 assert.equal(p.eligibleCount,2);assert.equal(p.missingIngredients,1);assert.equal(p.groups.length,1);assert.equal(p.unfilled.length,4);assert.equal(p.groups[0].portions,2);
});
test('salads and explicit freshness tags not paired; alternative changes highest-ranked proposal where possible',()=>{
 const s=base();s.recipes[0].category='Salat';s.recipes[0].favorite=true;s.wishes.a={A:true,B:true};
 let p=P.generate(s,week,today);assert.equal(p.groups[0].recipeId,'a');assert.equal(p.groups[0].warmDate,null);
 assert.notEqual(P.generate(s,week,today,{variant:1}).groups[0].recipeId,'a');
 s.recipes[0].category='Fleisch';s.recipes[0].tags=['Nicht aufwärmen'];p=P.generate(s,week,today);assert.equal(p.groups[0].warmDate,null);
});
test('select individual groups; replay as one plan-only event; competing day remains conflict not overwrite',()=>{
 const s=base(),p=P.generate(s,week,today);const first=p.groups[0],next=P.apply(s,week,today,[first],p.options);
 assert.equal(Object.keys(next.plan).length,2);
 const shopping=Shop.calculate(next,week,today);assert.equal(shopping.cooks,1);assert.equal(shopping.items[0].amount,400);assert.equal(shopping.items[0].sources.length,1);
 const m={id:'a10-base',device:'A',time:'2026-12-30T12:00:00Z'},b=S.replay([S.createEvent(S.blank(),s,m)]).projection;
 const event=S.createEvent(b,next,{...m,id:'a10-draft'});assert.equal(event.changes.length,2);assert.ok(event.changes.every(c=>c.key.startsWith('p:')));
 const other=S.createEvent(b,C.saveDay(b.data,today,entry(),false),{...m,id:'a10-other',device:'B'});
 const merged=S.replay([other,event],b).projection;assert.equal(merged.conflicts.length,1);assert.equal(merged.data.plan[today].type,'out');assert.equal(merged.data.plan[first.warmDate],undefined);
 const nonoverlap=S.createEvent(b,C.setWish(b.data,'a','B',true),{...m,id:'a10-wish',device:'B'});
 const independent=S.replay([event,nonoverlap],b).projection;assert.equal(independent.conflicts.length,0);assert.equal(independent.data.wishes.a.B,true);
});
test('revalidation rejects occupied days, removed recipe, stale date, invalid grouping and duplicate selections without mutation',()=>{
 const s=base(),p=P.generate(s,week,today),g=p.groups[0],withPlan=C.saveDay(s,g.warmDate,entry(),false),saved=JSON.stringify(withPlan);
 assert.throws(()=>P.apply(withPlan,week,today,[g],p.options),/Aufwärmtag/);assert.equal(JSON.stringify(withPlan),saved);
 assert.throws(()=>P.apply(s,week,C.add(today,1),[g],p.options),/geändert/);
 assert.throws(()=>P.apply(s,week,today,[{...g,portions:24}],p.options),/Aufwärmtag/);
 assert.throws(()=>P.apply(s,week,today,[g,g],p.options),/geändert/);
 assert.throws(()=>P.apply(s,week,today,[],p.options),/auswählen/);
 assert.throws(()=>P.apply({...s,recipes:s.recipes.filter(r=>r.id!==g.recipeId)},week,today,[g],p.options),/geändert/);
});
