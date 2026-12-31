const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),I=require('../js/inspiration-core.js');
test('50 public recipe references, 30 original recipes, seven groups, valid unique IDs and URLs',()=>{
 const refs=I.catalog.filter(x=>!x.complete);
 assert.equal(I.catalog.length,80);assert.equal(refs.length,50);assert.equal(I.groups.length,7);
 assert.deepEqual(I.groups.map(g=>refs.filter(x=>x.group===g).length),[8,7,7,8,7,5,8]);
 assert.equal(new Set(I.catalog.map(I.recipeId)).size,80);
 assert.equal(new Set(refs.map(x=>I.canonicalUrl(x.url))).size,50);
 for(const x of refs){
   assert.ok(x.source);assert.ok(x.url.startsWith('https://'));assert.ok(C.safeUrl(x.url));
   assert.ok(C.categories.includes(x.category));
   const r=I.seed(x);assert.equal(r.name,x.name);assert.equal(r.sourceUrl,x.url);assert.equal(r.source,x.source);
   assert.equal(r.minutes,null);assert.equal(r.activeMinutes,null);
   assert.equal(r.basePortions,4);assert.deepEqual(r.ingredients,[]);assert.equal(r.notes,'');assert.equal(r.favorite,false);
   assert.deepEqual(r.tags,x.group==='Cookit'?['Cookit']:[]);
 }
});
test('combined search, group and provider filters and accent-insensitive matching',()=>{
 assert.equal(I.filter({group:'Cookit'}).length,8);
 assert.equal(I.filter({group:'Cookit',source:'Cookit-Kitchen'}).length,6);
 assert.equal(I.filter({query:'kuerbis'}).length,0);
 assert.ok(I.filter({query:'kurbis'}).some(x=>x.id==='spaghetti-kuerbis'));
 assert.ok(I.filter({query:'HAHNCHEN PILZEN'}).some(x=>x.id==='haehnchen-pilze'));
 assert.deepEqual(I.filter({query:'xyz-nicht-vorhanden'}),[]);
});
test('recognizes saved references independent of tracking, fragments and Chefkoch title',()=>{
 const idea=I.catalog.find(x=>x.id==='gnocchi-lachs');
 const r={...I.seed(idea),id:'actual-import',sourceUrl:'https://chefkoch.de/rezepte/3654391550078887/anderer-titel.html?utm_source=app#zutaten'};
 assert.equal(I.findExisting(idea,[r]),r);
 assert.equal(I.filter({onlyNew:true},[r]).length,79);
 assert.equal(I.findExisting(idea,[{...r,sourceUrl:'https://chefkoch.de/rezepte/123/anderer-titel.html'}]),undefined);
 const other=I.catalog[0],stored={...I.seed(other),id:'edited',sourceUrl:other.url+'?utm_medium=sharing#rezept'};
 assert.equal(I.findExisting(other,[stored]),stored);
 assert.equal(I.findExisting(other,[{...stored,id:I.recipeId(other),sourceUrl:''}]).id,I.recipeId(other));
 assert.notEqual(I.canonicalUrl('https://example.test/recipe?id=1'),I.canonicalUrl('https://example.test/recipe?id=2'));
 assert.equal(I.canonicalUrl('javascript:alert(1)'),'');
});
test('catalog does not mutate personal data; seed is a normal schema-6 recipe',()=>{
 const state=C.initial(),before=JSON.stringify(state),idea=I.catalog[0];
 I.filter({onlyNew:true},state.recipes);I.seed(idea);
 assert.equal(JSON.stringify(state),before);
 const copy=C.clone(state);copy.recipes.push(I.seed(idea));
 assert.equal(C.validate(copy).version,C.version);assert.equal(copy.recipes.length,state.recipes.length+1);
 assert.equal(I.filter({onlyNew:true},copy.recipes).length,79);
});

test('30 complete original proposals have editable four-portion ingredients, instructions and estimated times',()=>{
 const quick=I.filter({onlyComplete:true});assert.equal(quick.length,30);
 assert.equal(I.filter({source:'GPT-Rezeptvorschlag'}).length,30);
 assert.equal(I.filter({onlyComplete:true,group:'Cookit'}).length,0);
 assert.ok(I.filter({onlyComplete:true,query:'Kochschinken'}).some(x=>x.id==='quick-schinken-erbsen-nudeln'));
 const Q=require('../js/shopping-core.js'),week='2026-12-28';
 for(const x of quick){
  const r=I.seed(x);
  assert.equal(r.sourceUrl,'');assert.equal(r.basePortions,4);assert.ok(r.minutes>=15&&r.minutes<=30);
  assert.ok(r.ingredients.length>=6&&r.ingredients.some(i=>i.amount>0));assert.ok(r.notes.startsWith('• '));
  assert.ok(C.categories.includes(r.category));assert.notEqual(r.ingredients,x.ingredients);
  assert.deepEqual(r.tags,['schnell']);assert.ok(!r.favorite);
  const state=C.initial();state.recipes.push(r);
  const next=C.saveDay(C.validate(state),week,{type:'cook',recipeId:r.id,text:'',portions:4,note:'',sourceDate:null},true);
  const list=Q.calculate(next,week,week);
  assert.equal(list.cooks,1);assert.equal(list.missing.length,0);assert.ok(list.items.length>=6);
 }
 assert.equal(I.findExisting(quick[0],[I.seed(quick[1])]),undefined);
 assert.equal(I.findExisting(quick[0],[I.seed(quick[0])]).id,I.recipeId(quick[0]));
 assert.equal(I.filter({onlyComplete:true,onlyNew:true},[I.seed(quick[0])]).length,29);
 const draft=I.seed(quick[0]),original=quick[0].ingredients[0].name;
 draft.ingredients[0].name='Angepasst';assert.equal(quick[0].ingredients[0].name,original);
});

test('online view excludes all original recipes and hides already usable canonical links, but retains empty references',()=>{
 const quick=I.catalog.filter(x=>x.complete).map(I.seed),idea=I.catalog[0],stored=I.seed(idea);
 const enriched={...stored,id:'import-test-online',sourceUrl:idea.url+'?utm_source=app#zutaten',ingredients:[{name:'Test',amount:1,unit:'g'}]};
 assert.equal(I.onlineCandidates([]).length,50);
 assert.equal(I.onlineCandidates(quick).length,50);
 assert.equal(I.onlineCandidates([stored]).find(x=>x.idea===idea).existing,stored);
 assert.equal(I.onlineCandidates([stored,enriched]).length,49);
 assert.equal(I.onlineCandidates([enriched,stored]).length,49);
 assert.equal(I.onlineCandidates([{...enriched,id:I.recipeId(idea),sourceUrl:''}]).length,49);
 assert.ok(!I.onlineSources.includes('GPT-Rezeptvorschlag'));
 assert.equal(I.filterOnline(I.onlineCandidates([]),{group:'Cookit',source:'Cookit-Kitchen'}).length,6);
 assert.equal(I.filterOnline(I.onlineCandidates([{...stored,name:'Eigener Suchname'}]),{query:'Eigener Suchname'}).length,1);
 assert.equal(I.onlineCandidates(I.catalog.filter(x=>!x.complete).map(x=>({...I.seed(x),ingredients:enriched.ingredients}))).length,0);
});
