'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../js/core.js');
const {fixture}=require('../benchmarks/fixture.cjs');
function sample(){
 const r=(id,name,ingredients=[],tags=[],notes='')=>({...C.recipeDefaults(),id,name,category:'Sonstiges',minutes:null,source:'',ingredients:ingredients.map(name=>({name,amount:null,unit:''})),tags,notes});
 const recipes=[
  r('prefix','Schupfnudeln mit Spitzkohl'),
  r('middle','Kasslerpfanne mit Schupfnudeln'),
  r('ingredient','Bratpfanne',['Schupfnudeln','Sahne']),
  r('tag','Abendessen',[],['Schupfnudeln']),
  r('note','Cremige Sauce',[],[],'Schupfnudeln reichen'),
  r('accent','Hähnchen mit Paprika',['Sahne']),
  r('sharp','Süße Senfsoße'),
  r('duplicate-b','Kasslerpfanne mit Schupfnudeln'),
  r('ae','Haehnchen mit Gemüse'),
 ];
 return C.recipeIndex({...C.initial(),recipes});
}
const ids=results=>results.map(x=>x.recipe.id);
test('prefix before title substring before ingredient and tag matches; no hidden notes matches',()=>{
 const index=sample();
 assert.deepEqual(ids(index.pick('schupf')),['prefix','duplicate-b','middle','tag','ingredient']);
 assert.match(index.pick('schupf').at(-1).detail,/Zutat: Schupfnudeln/);
 assert.equal(index.pick('schupf').find(x=>x.recipe.id==='tag').detail,'Stichwort: Schupfnudeln');
 assert.deepEqual(ids(index.pick('S')),['prefix','sharp']);
 assert.deepEqual(ids(index.pick('K')),['duplicate-b','middle']);
 assert.deepEqual(ids(index.pick('schupfnudeln kassler')),['duplicate-b','middle']);
 assert.deepEqual(ids(index.pick('Sahne schupf')),['ingredient']);
 assert.deepEqual(ids(index.pick('nicht vorhanden')),[]);
});
test('German umlauts, transliteration, sharp s, mixed case, multiple terms and punctuation',()=>{
 const index=sample();
 assert.deepEqual(ids(index.pick('paprika HAHNCHEN')),['accent']);
 assert.deepEqual(ids(index.pick('HaeHNchen')),['ae','accent'].sort((a,b)=>index.get(a).name.localeCompare(index.get(b).name,'de')));
 assert.deepEqual(ids(index.pick('Hähnchen Gemüse')),['ae']);
 assert.deepEqual(ids(index.pick('suess')),['sharp']);
 assert.deepEqual(ids(index.pick('  senf-soße  ')),['sharp']);
 assert.deepEqual(ids(index.pick('Paprika Sahne')),['accent']);
});
test('blank alphabetic, full 500-recipe collection, historical entry only for the correction picker',()=>{
 const {data}=fixture({days:0,recipes:500}),index=C.recipeIndex(data);
 assert.equal(index.pick('').length,500);
 assert.equal(index.pick('0499')[0].recipe.id,data.recipes.find(r=>r.name==='Testgericht 0499').id);
 const historical={id:'old-recipe',name:'Alte Kartoffelpfanne (historischer Eintrag)',ingredients:[],tags:[],category:''};
 assert.equal(index.pick('Alte Kartoffelpfanne').length,0);
 assert.deepEqual(ids(index.pick('Alte Kartoffelpfanne',historical)),['old-recipe']);
 assert.equal(index.pick('',historical).length,501);
 assert.equal(index.pick('').length,500);
});
