const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),I=require('../js/import-core.js'),F=require('../js/food-core.js'),Ideas=require('../js/inspiration-core.js');
test('large alphabetic food catalog, cheese varieties, drinks, aliases and fallback',()=>{
 assert.equal(F.catalog.length,121);
 assert.equal(new Set(F.catalog.map(x=>x.name)).size,121);
 assert.deepEqual(F.catalog.map(x=>x.name),F.catalog.map(x=>x.name).sort((a,b)=>a.localeCompare(b,'de')));
 for(const name of ['Camembert','Käse','Frischkäse','Bier','Cola','Wein','Cremefine'])assert.ok(F.catalog.some(x=>x.name===name));
 assert.equal(F.search('Camenbert')[0].name,'Camembert');
 assert.ok(F.search('kase').some(x=>x.name==='Frischkäse'));
 assert.equal(F.classify('Cremefin').group,'dairy');
 assert.equal(F.classify('TK-Erbsen').group,'frozen');
 assert.equal(F.classify('Rotweinessig').group,'seasoning');
 assert.equal(F.classify('Bier').group,'drinks');
 assert.equal(F.classify('unbekanntes Testprodukt').group,'other');
 assert.deepEqual(F.search('Shampoo'),[]);
});
test('sort modes preserve quantities, new items and source; moving makes a new order',()=>{
 const rows=[{name:'Bier',id:'a',amount:3},{name:'Äpfel',id:'b',amount:2},{name:'Camembert',id:'c',amount:1}];
 const sort=(mode,order)=>F.sort(rows,mode,x=>x.id,order).map(x=>x.id);
 assert.deepEqual(sort('group'),['b','c','a']);
 assert.deepEqual(sort('alpha'),['b','a','c']);
 assert.deepEqual(sort('manual',['c','a']),['c','a','b']);
 assert.deepEqual(F.move(['a','b','c'],'a','b',true),['b','a','c']);
 assert.deepEqual(F.move(['a','b','c'],'c','a'),['c','a','b']);
 assert.deepEqual(rows.map(x=>x.amount),[3,2,1]);
});
test('inspiration distinguishes 30 usable ideas and 50 external ideas',()=>{
 assert.equal(Ideas.filter({onlyComplete:true}).length,30);
 assert.equal(Ideas.filter({onlyWeb:true}).length,50);
 assert.equal(Ideas.filter().length,80);
});
test('complete a bookmarked URL with explicitly accepted ingredients, keep personal fields and cooking plan',async()=>{
 const idea=Ideas.catalog.find(x=>!x.complete&&x.url.includes('chefkoch.de'));
 const old={...Ideas.seed(idea),name:'Mein Rezept',favorite:true,ratingA:9,ratingB:7,notes:'Eigene Notiz'};
 let state=S.empty();state.recipes=[old];state=C.saveDay(state,'2026-12-29',{type:'cook',recipeId:old.id,sourceDate:null,portions:4,text:'',note:''},true);
 state=C.setWish(state,old.id,'A',true);state=C.confirmCook(state,'2026-12-28',old.id,4,'Test','2026-12-29');
 const proposal={importId:'recipe-completion-test',name:'Importierter Titel',category:old.category,basePortions:2,source:'Testquelle',sourceUrl:idea.url+'?utm_source=sharing',minutes:20,ingredients:[{name:'Zwiebeln',amount:2,unit:'Stück'}],notes:'Zubereiten'};
 const {records}=await I.parse(JSON.stringify({format:I.FORMAT,records:[proposal]}));const entry={...records[0],basePortions:2,enrichId:old.id};
 assert.equal(I.enrichable(state,proposal)[0].id,old.id);
 const [next]=await I.apply(state,[entry],'accepted'),r=next.recipes[0];
 assert.equal(next.recipes.length,1);assert.equal(r.name,old.name);assert.equal(r.favorite,true);assert.equal(r.ratingA,9);assert.equal(r.ratingB,7);assert.equal(r.basePortions,2);assert.equal(r.ingredients[0].amount,2);
 assert.match(r.notes,/Eigene Notiz/);assert.equal(next.plan['2026-12-29'].recipeId,r.id);assert.equal(next.plan['2026-12-30'].recipeId,r.id);
 assert.equal(next.wishes[r.id].A,true);assert.equal(next.cooked['2026-12-28'].recipeId,old.id);assert.equal(C.cookStats(next,r.id).count,1);
 const base=S.replay([S.createEvent(S.blank(),state,{id:'bookmarked',device:'A',time:'2026-12-29T11:00:00Z'})]).projection;
 const event=S.createEvent(base,next,{id:'enriched',device:'A',time:'2026-12-29T11:01:00Z'});
 assert.deepEqual(S.replay([S.createEvent(S.blank(),state,{id:'bookmarked',device:'A',time:'2026-12-29T11:00:00Z'}),event]).projection.data,next);
 const already=C.clone(state);already.recipes[0].ingredients=r.ingredients;
 await assert.rejects(I.apply(already,[entry],'accepted'),/nicht mehr automatisch/);
});
