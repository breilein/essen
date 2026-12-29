const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../js/core.js'),Q=require('../js/shopping-core.js');
const week='2026-12-28',tue='2026-12-29',wed='2026-12-30',thu='2026-12-31',next='2027-01-04';
const cook=(recipeId,portions=4)=>({type:'cook',recipeId,portions,text:'',note:'',sourceDate:null});
const item=(name,amount,unit)=>({name,amount,unit});
function fixture(){
 const s=C.initial();
 s.recipes[0].ingredients=[item('Kartoffeln',500,'g'),item('Alte Zutat',1,'Stück')];
 s.recipes[1].ingredients=[item('Kartoffeln',1,'kg'),item('Pfeffer',null,''),item('Öl',2,'EL'),item('Öl',null,'EL')];
 let n=C.saveDay(s,week,cook('demo-1'),true);
 n=C.saveDay(n,wed,cook('demo-2'),true);
 n=Q.saveExtra(n,week,'extra-test',item('Baguette',2,'Stück'));
 return n;
}
test('A07 yesterday expires, today stays, shared totals shrink and attribution only has remaining days',()=>{
 const s=fixture(),before=JSON.stringify(s),m=Q.calculate(s,week,week),w=Q.calculate(s,week,wed);
 assert.equal(m.items.find(x=>x.name==='Kartoffeln').amount,1.5);
 const potatoes=w.items.find(x=>x.name==='Kartoffeln');
 assert.equal(potatoes.amount,1);assert.equal(potatoes.unit,'kg');
 assert.deepEqual(potatoes.sources,[{day:wed,name:'Spaghetti Bolognese'}]);
 assert.equal(w.pastDays,2);assert.equal(w.cooks,1);assert.equal(w.items.some(x=>x.name==='Alte Zutat'),false);
 assert.equal(Q.calculate(s,week,thu).items.length,0);
 assert.equal(Q.calculate(s,week,tue).items.find(x=>x.name==='Kartoffeln').amount,1);
 assert.equal(JSON.stringify(s),before);
});
test('past week disappears including its undated extras but does not mutate plan or backup; future week retained',()=>{
 let s=fixture();s=Q.saveExtra(s,next,'future-extra',item('Kaffee',null,''));
 const original=JSON.stringify(s),past=Q.calculate(s,week,next);
 assert.ok(past.pastWeek);assert.equal(past.items.length,0);assert.equal(past.extras.length,0);assert.equal(past.open.length,0);
 assert.equal(Q.calculate(s,week,thu).extras.length,1);
 assert.equal(Q.calculate(s,next,week).extras.length,1);assert.equal(JSON.stringify(s),original);
 assert.equal(Q.bringText(past),'');assert.equal(Q.exportText(past),'');
});
test('stock flags are reevaluated after days expire; stale clicks rejected; same day and future remain included',()=>{
 let s=fixture();const p=Q.calculate(s,week,week).items.find(x=>x.name==='Kartoffeln');
 s=Q.setExcluded(s,week,p.key,true,p.signature,week);
 assert.ok(Q.calculate(s,week,week).items.find(x=>x.name==='Kartoffeln').excluded);
 const remaining=Q.calculate(s,week,tue).items.find(x=>x.name==='Kartoffeln');assert.equal(remaining.excluded,false);assert.equal(remaining.changed,true);
 assert.throws(()=>Q.setExcluded(s,week,p.key,true,p.signature,tue),/geändert/);
});
test('Bring handoff known amounts before name; unknown explicit, excludes stock and expired days, no recipe/source metadata',()=>{
 let s=fixture();const p=Q.calculate(s,week,wed).items.find(x=>x.name==='Kartoffeln');
 s=Q.setExcluded(s,week,p.key,true,p.signature,wed);
 const l=Q.calculate(s,week,wed),text=Q.bringText(l);
 assert.match(text,/2 EL Öl \(weitere Menge offen\)/);
 assert.match(text,/Pfeffer \(Menge offen\)/);
 assert.match(text,/2 Stück Baguette/);
 assert.doesNotMatch(text,/Kartoffeln|Alte Zutat|Spaghetti Bolognese|2026-/);
 assert.equal(text.split('\n').length,Q.bringRows(l).length);
});
test('date validation and short recipe source labels are deterministic',()=>{
 assert.throws(()=>Q.calculate(fixture(),week,'2026-02-31'),/Ungültig/);
 assert.equal(Q.shortRecipeName('Nudeln'), 'Nudeln');
 const label=Q.shortRecipeName('Eine sehr lange Bezeichnung für ein erfundenes Rezept mit vielen weiteren Wörtern');
 assert.ok(label.endsWith('…'));assert.ok(Array.from(label).length<=44);
});
test('official test page uses a public fixed synthetic recipe URL and one portion; no private payload',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../a07-bring/index.html'),'utf8');
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema['@type'],'Recipe');assert.equal(schema.recipeIngredient.length,3);
 const url=new URL(html.match(/href="(https:\/\/api\.getbring\.com[^"]+)"/)[1].replace(/&amp;/g,'&'));
 assert.equal(url.pathname,'/rest/bringrecipes/deeplink');
 assert.equal(url.searchParams.get('url'),'https://breilein.github.io/essen/a07-bring/');
 assert.equal(url.searchParams.get('source'),'web');
 assert.equal(url.searchParams.get('baseQuantity'),url.searchParams.get('requestedQuantity'));
 assert.doesNotMatch(html,/localStorage|googleapis|fetch\(/);
});
