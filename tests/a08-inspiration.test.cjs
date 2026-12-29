const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),I=require('../js/inspiration-core.js');
test('50 public recipe references, seven groups, valid unique IDs and URLs',()=>{
 assert.equal(I.catalog.length,50);assert.equal(I.groups.length,7);
 assert.deepEqual(I.groups.map(g=>I.catalog.filter(x=>x.group===g).length),[8,7,7,8,7,5,8]);
 assert.equal(new Set(I.catalog.map(I.recipeId)).size,50);
 assert.equal(new Set(I.catalog.map(x=>I.canonicalUrl(x.url))).size,50);
 for(const x of I.catalog){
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
 assert.equal(I.filter({onlyNew:true},[r]).length,49);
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
 assert.equal(C.validate(copy).version,6);assert.equal(copy.recipes.length,state.recipes.length+1);
 assert.equal(I.filter({onlyNew:true},copy.recipes).length,49);
});
