const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),P=require('../js/suggestions-core.js'),S=require('../js/sync-core.js'),Shop=require('../js/shopping-core.js');
const week='2026-12-28',today='2026-12-30';
const recipe=(id,name,category='Sonstiges',ext={})=>({...C.recipeDefaults(),id,name,category,minutes:30,source:'',ingredients:[{name:'Kartoffeln',amount:400,unit:'g'}],notes:'Kochen.',...ext});
const base=()=>C.validate({...C.initial(),recipes:[recipe('a','A','Fleisch'),recipe('b','B','Fisch'),recipe('c','C','Vegetarisch'),recipe('d','D','Suppen & Eintöpfe'),recipe('e','E','Nudeln'),recipe('f','F','Kartoffeln')]});
const entry=(type='out',recipeId=null)=>({type,recipeId,text:'',note:'',portions:type==='cook'?4:null,sourceDate:null});
const later=C.add(today,2),pair=[today,C.add(today,1)];
test('selected rolling draft deterministic and immutable, keeps other days across week boundary',()=>{
 let s=base();s.plan['2026-12-31']={...entry(),reservationStatus:'booked'};
 s=C.saveDay(s,'2026-12-29',entry('cook','f'),false);
 const days=['2027-01-03','2027-01-04'],before=JSON.stringify(s),p=P.generateSelected(s,today,days);
 assert.deepEqual(p,P.generateSelected(s,today,days));assert.equal(JSON.stringify(s),before);
 assert.deepEqual(p.groups.map(g=>[g.date,g.warmDate,g.portions]),[['2027-01-03','2027-01-04',4]]);
 const next=P.applySelected(s,today,days,p.groups,p.options);
 assert.deepEqual(next.plan['2026-12-31'],s.plan['2026-12-31']);assert.deepEqual(next.plan['2026-12-29'],s.plan['2026-12-29']);assert.equal(next.plan['2027-01-05'],undefined);
 assert.equal(next.plan['2027-01-04'].sourceDate,'2027-01-03');assert.deepEqual(next.cooked,s.cooked);assert.deepEqual(next.recipes,s.recipes);
 assert.equal(JSON.stringify(s),before);
});
test('confirmed today protects empty day; previous planned dates are not interpreted as cooking',()=>{
 let s=C.confirmCook(base(),today,'a',2,'',today);s=C.saveDay(s,'2026-12-28',entry('cook','b'),false);
 const p=P.generateSelected(s,today,[later],{leftovers:false});
 assert.ok(p.groups.every(g=>g.date>today&&g.recipeId!=='a'));assert.throws(()=>P.generateSelected(s,today,[today]),/geschützt/);
 assert.ok(p.groups.find(g=>g.recipeId==='b')?.reasons.includes('Keine Kochbestätigung im gespeicherten Verlauf'));
 assert.throws(()=>P.generateSelected(s,today,['2026-12-21']),/außerhalb/);
});
test('wishes and ratings, last confirmed preparation and season affect ranking with explicit reasons',()=>{
 let s=base();s.recipes[0].favorite=true;s.recipes[0].ratingA=10;s.recipes[0].ratingB=9;s.wishes.a={A:true,B:true};
 assert.equal(P.generateSelected(s,today,pair).groups[0].recipeId,'a');
 assert.ok(P.generateSelected(s,today,pair).groups[0].reasons.includes('Von beiden gewünscht'));
 s=base();s=C.confirmCook(s,'2026-12-29','a',2,'',today);s=C.confirmCook(s,'2026-11-01','b',2,'',today);s.recipes[1].tags=['Winter'];
 const g=P.generateSelected(s,today,pair).groups[0];assert.equal(g.recipeId,'b');assert.ok(g.reasons.includes('Saison-Stichwort passt'));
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
 const p=P.generateSelected(s,today,[today,later],{maxMinutes:30,leftovers:false});
 assert.equal(p.eligibleCount,2);assert.equal(p.missingIngredients,1);assert.equal(p.groups.length,1);assert.equal(p.unfilled.length,1);assert.equal(p.groups[0].portions,2);
});
test('salads and explicit freshness tags not paired; alternative changes highest-ranked proposal where possible',()=>{
 const s=base();s.recipes[0].category='Salat';s.recipes[0].favorite=true;s.wishes.a={A:true,B:true};
 let p=P.generateSelected(s,today,pair);assert.equal(p.groups[0].recipeId,'a');assert.equal(p.groups[0].warmDate,null);
 assert.notEqual(P.generateSelected(s,today,pair,{variant:1}).groups[0].recipeId,'a');
 s.recipes[0].category='Fleisch';s.recipes[0].tags=['Nicht aufwärmen'];p=P.generateSelected(s,today,pair);assert.equal(p.groups[0].warmDate,null);
});
test('select individual groups; replay as one plan-only event; competing day remains conflict not overwrite',()=>{
 const s=base(),p=P.generateSelected(s,today,pair);const first=p.groups[0],next=P.applySelected(s,today,pair,[first],p.options);
 assert.equal(Object.keys(next.plan).length,2);
 const shopping=Shop.calculate(next,week,today);assert.equal(shopping.cooks,1);assert.equal(shopping.items[0].amount,400);assert.equal(shopping.items[0].sources.length,1);
 const m={id:'a10-base',device:'A',time:'2026-12-30T12:00:00Z'},b=S.replay([S.createEvent(S.blank(),s,m)]).projection;
 const event=S.createEvent(b,next,{...m,id:'a10-draft'});assert.equal(event.changes.length,2);assert.ok(event.changes.every(c=>c.key.startsWith('p:')));
 const other=S.createEvent(b,C.saveDay(b.data,today,entry(),false),{...m,id:'a10-other',device:'B'});
 const merged=S.replay([other,event],b).projection;assert.equal(merged.conflicts.length,1);assert.equal(merged.data.plan[today].type,'out');assert.equal(merged.data.plan[first.warmDate],undefined);
 const nonoverlap=S.createEvent(b,C.setWish(b.data,'a','B',true),{...m,id:'a10-wish',device:'B'});
 const independent=S.replay([event,nonoverlap],b).projection;assert.equal(independent.conflicts.length,0);assert.equal(independent.data.wishes.a.B,true);
});
test('revalidation rejects changed plans, removed recipe, stale date and invalid grouping',()=>{
 const s=base(),p=P.generateSelected(s,today,pair),g=p.groups[0],changed=C.saveDay(s,g.warmDate,entry('cook',g.recipeId),false),saved=JSON.stringify(changed);
 assert.throws(()=>P.applySelected(changed,today,pair,[g],p.options),/geändert/);assert.equal(JSON.stringify(changed),saved);
 assert.throws(()=>P.applySelected(s,C.add(today,1),pair,[g],p.options),/außerhalb/);
 assert.throws(()=>P.applySelected(s,today,pair,[{...g,portions:24}],p.options),/geändert/);
 assert.throws(()=>P.applySelected(s,today,pair,[g,g],p.options),/geändert/);
 assert.throws(()=>P.applySelected(s,today,[],[],p.options),/auswählen/);
 assert.throws(()=>P.applySelected({...s,recipes:s.recipes.filter(r=>r.id!==g.recipeId)},today,pair,[g],p.options),/geändert/);
 assert.equal(JSON.stringify(s),JSON.stringify(base()));
});
test('two separate dishes from a large collection, changed selections never affect existing plans',()=>{
 const s=base();
 s.recipes=Array.from({length:350},(_,i)=>recipe('large-'+i,'Gericht '+i,C.categories[i%C.categories.length],{minutes:i%4===0?null:30}));
 const a=C.add(today,1),b=C.add(today,3);
 s.plan[a]=entry('cook','large-0');s.plan[b]=entry('cook','large-1');s.plan[C.add(today,2)]=entry('cook','large-2');
 const before=JSON.stringify(s);
 for(const dates of [[a,b],[b,a],[today,b]]){
  const p=P.generateSelected(s,today,dates,{maxMinutes:30,leftovers:false});
  assert.equal(p.groups.length,2);assert.equal(p.unfilled.length,0);
  assert.notEqual(p.groups[0].recipeId,p.groups[1].recipeId);
  assert.ok(p.groups.every(g=>g.portions===2&&g.warmDate===null&&g.recipeId!==s.plan[g.date]?.recipeId));
  const next=P.applySelected(s,today,dates,p.groups,p.options);
  assert.deepEqual(next.plan[C.add(today,2)],s.plan[C.add(today,2)]);
  assert.equal(JSON.stringify(s),before);
 }
});
test('linked cook requires its own warm day, unrelated two-day choice cannot silently delete it',()=>{
 let s=C.saveDay(base(),today,entry('cook','a'),true);
 const before=JSON.stringify(s);
 assert.throws(()=>P.generateSelected(s,today,[today,later]),/Aufwärmtag am Donnerstag.*abwählen/);
 for(const leftovers of [true,false]){
  const p=P.generateSelected(s,today,pair,{leftovers});
  assert.equal(p.unfilled.length,0);assert.equal(p.groups.length,leftovers?1:2);
  assert.equal(JSON.stringify(s),before);
 }
 s=C.setPurchaseStatus(s,pair[1],'purchased');
 assert.ok(P.lockReason(s,pair[0],today));assert.ok(P.lockReason(s,pair[1],today));
});
test('incomplete draft shows a candidate on the second day when the first day has no replacement',()=>{
 const s=base();s.recipes=s.recipes.slice(0,1);s.plan[today]=entry('cook','a');
 const p=P.generateSelected(s,today,[today,later],{leftovers:false});
 assert.deepEqual(p.groups.map(g=>g.date),[later]);assert.deepEqual(p.unfilled,[today]);
 assert.throws(()=>P.applySelected(s,today,[today,later],p.groups,p.options),/Nicht alle Tage/);
});
