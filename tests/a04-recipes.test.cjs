const test=require('node:test'),assert=require('node:assert/strict'), C=require('../js/core.js');
const dish=()=>({...C.initial().recipes[0],name:'Gemüsepfanne',category:'Vegetarisch',basePortions:2,activeMinutes:15,minutes:30,
  ingredients:[{name:'Kartoffeln',amount:400,unit:'g'},{name:'Öl',amount:0.5,unit:'EL'},{name:'Pfeffer',amount:null,unit:''}],
  tags:['schnell','mediterran'],source:'Eigenes Kochbuch',sourcePage:'34',sourceUrl:'https://example.test/recipe',notes:'Eigene Notiz',
  favorite:true,ratingA:9,ratingB:8});
test('complete recipe structure round-trips losslessly through JSON',()=>{
  const r=dish(),state=C.initial();state.recipes[0]=r;
  assert.deepEqual(C.validate(JSON.parse(JSON.stringify(state))),state);
});
test('new defaults require only a name and keep four standard portions',()=>{
  const r=C.validateRecipe({id:'new',name:'Schnelles Essen',category:'Sonstiges',minutes:null,source:'',...C.recipeDefaults()});
  assert.equal(r.basePortions,4);assert.deepEqual(r.ingredients,[]);assert.equal(r.activeMinutes,null);
});
test('legacy migration preserves all fields and linked plan entries',()=>{
  const initial=C.initial();const current=C.saveDay(initial,'2027-01-03',{type:'cook',recipeId:'demo-1',portions:6,text:'',note:'Notiz',sourceDate:null},true);
  const old={version:1,recipes:current.recipes.map(({id,name,category,minutes,source})=>({id,name,category,minutes,source})),plan:current.plan};
  old.recipes[1].source='Buch, Seite 42';const migrated=C.validate(old);
  assert.equal(migrated.version,C.version);assert.deepEqual(migrated.plan,old.plan);
  for(let i=0;i<old.recipes.length;i++)assert.deepEqual(migrated.recipes[i],{...old.recipes[i],...C.recipeDefaults()});
  assert.deepEqual(C.validate(migrated),migrated);
});
test('scaling retains original recipe, unnamed quantities stay unknown, units unchanged',()=>{
  const r=dish(),original=JSON.stringify(r),scaled=C.scaleIngredients(r.ingredients,r.basePortions,6);
  assert.deepEqual(scaled.map(x=>x.amount),[1200,1.5,null]);assert.deepEqual(scaled.map(x=>x.unit),['g','EL','']);
  assert.equal(JSON.stringify(r),original);assert.equal(C.scaleIngredients(r.ingredients,2,1)[0].amount,200);
  assert.throws(()=>C.scaleIngredients(r.ingredients,0,4));assert.throws(()=>C.scaleIngredients(r.ingredients,2,25));
});
test('decimal commas and dots supported; blank amount is not zero',()=>{
  assert.equal(C.parseAmount('0,5'),0.5);assert.equal(C.parseAmount('2.25'),2.25);assert.equal(C.parseAmount(' 3 '),3);
  assert.equal(C.parseAmount(''),null);assert.equal(C.parseAmount('0,000001'),0.000001);
  for(const invalid of ['0','-1','abc','1/2','1e3','1.2.3','1,0000001','1000001','Infinity'])assert.throws(()=>C.parseAmount(invalid),undefined,invalid);
});
test('recipe validation rejects invalid quantities, times, portions and missing ingredient names',()=>{
  assert.throws(()=>C.validateRecipe({...dish(),basePortions:0}),/Basisportionen/);
  assert.throws(()=>C.validateRecipe({...dish(),activeMinutes:31}),/aktive Zeit/);
  assert.throws(()=>C.validateRecipe({...dish(),minutes:0}),/Gerichtedaten/);
  for(const amount of [0,-5,Infinity,NaN,'4',0.0000001])assert.throws(()=>C.validateRecipe({...dish(),ingredients:[{name:'Test',amount,unit:'g'}]}),/Zutat/);
  assert.throws(()=>C.validateRecipe({...dish(),ingredients:[{name:' ',amount:4,unit:'g'}]}),/Zutat/);
  assert.throws(()=>C.validateRecipe({...dish(),ingredients:Array(101).fill({name:'Test',amount:null,unit:''})}),/100 Zutaten/);
});
test('URLs are restricted to ordinary web links; optional source remains free text',()=>{
  for(const sourceUrl of ['javascript:alert(1)','data:text/html,test','file:///test','https://user:pass@example.test','not-a-url'])assert.throws(()=>C.validateRecipe({...dish(),sourceUrl}),/Rezeptlink/);
  assert.equal(C.validateRecipe({...dish(),sourceUrl:''}).source,'Eigenes Kochbuch');
  assert.equal(C.safeUrl('http://example.test'),true);
});
test('case-insensitive tag deduplication; search matches ingredients, tags and source',()=>{
  const r=C.validateRecipe({...dish(),tags:[' schnell ','SCHNELL','mediterran']});
  assert.deepEqual(r.tags,['schnell','mediterran']);assert.ok(C.matchesRecipe(r,'kartoffeln Schnell'));
  assert.ok(C.matchesRecipe(r,'kochbuch 34'));assert.ok(!C.matchesRecipe(r,'Kuchen'));
  assert.ok(C.matchesRecipe(r,'','Vegetarisch','favorite'));assert.ok(!C.matchesRecipe(r,'','Fisch'));
  assert.ok(!C.matchesRecipe({...r,favorite:false},'','','favorite'));
  assert.throws(()=>C.validateRecipe({...r,tags:Array(21).fill('a')}),/20 Stichwörter/);
});
test('missing required fields or unexpected future versions cannot be silently downgraded',()=>{
  const state=C.initial();delete state.recipes[0].ingredients;
  assert.throws(()=>C.validate(state),/Zutaten/);
  assert.throws(()=>C.validate({version:C.version+1,recipes:[],plan:{}}),/Dateiformat/);
});
test('upgrading recipe fields keeps references and does not change planned quantities',()=>{
  const state=C.saveDay(C.initial(),'2027-01-03',{type:'cook',recipeId:'demo-1',portions:4,text:'',note:'',sourceDate:null},true);
  state.recipes[0]=dish();const next=C.validate(state);
  assert.equal(next.plan['2027-01-03'].portions,4);assert.equal(next.plan['2027-01-04'].recipeId,'demo-1');
  assert.equal(next.plan['2027-01-04'].portions,null);
});
