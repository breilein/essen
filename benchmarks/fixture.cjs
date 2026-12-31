'use strict';
// Synthetic household, never reads real recipes or credentials.
const C=require('../js/core.js'),S=require('../js/sync-core.js');
const START='2027-01-01',FILE='perf-fixture-1234567';
const pad=n=>String(n).padStart(4,'0');
function fixture({recipes=500,days=365}={}){
 if(!Number.isInteger(recipes)||recipes<2||recipes>1000||!Number.isInteger(days)||days<0||days>3650)throw Error('Invalid fixture size');
 const m=new Map(),revisions={},events=[],catalog=[];
 function emit(date,device,changes){
  const id='perf-'+pad(events.length+1);
  const event=S.validateEvent({id,device,time:date+'T12:00:00.000Z',resolves:null,changes:changes.map(([key,after])=>({key,base:revisions[key]??null,before:m.get(key)??null,after}))});
  for(const ch of event.changes){if(ch.after===null)m.delete(ch.key);else m.set(ch.key,ch.after);revisions[ch.key]=id;}
  events.push(event);
 }
 for(let i=0;i<recipes;i++){
  const id='import-perf-recipe-'+pad(i);
  catalog.push(C.validateRecipe({...C.recipeDefaults(),id,name:'Testgericht '+pad(i),category:C.categories[1+i%9],minutes:25+i%36,activeMinutes:15,source:'Synthetische Testquelle',
   sourceUrl:'https://example.invalid/fixture/'+pad(i),tags:['Alltag','Test'],favorite:i%9===0,ratingA:i%10+1,ratingB:(i+2)%10+1,
   ingredients:['Kartoffeln','Zwiebeln','Paprika','Tomaten','Knoblauch','Öl','Reis','Sahne','Pfeffer','Salz'].map((name,j)=>({name,amount:j<5?100+j*10:j===8?null:j+1,unit:j===8?'':j<5?'g':'EL'})),
   notes:Array.from({length:7},(_,j)=>(j+1)+'. Synthetischer Zubereitungsschritt zum Messen der Datenmenge. Zutaten vorbereiten und zusammen verarbeiten.').join('\n')}));
 }
 for(let i=0;i<recipes;i+=50){
  const changes=[];
  for(const r of catalog.slice(i,i+50)){
   const {favorite,ratingA,ratingB,...content}=r;
   changes.push(['r:'+r.id,content],['f:'+r.id,favorite],['a:'+r.id,ratingA],['b:'+r.id,ratingB],
    ['i:'+r.id.slice(7),{status:'accepted',digest:'a'.repeat(64),recipeId:r.id,basePortions:4,acceptedAt:START+'T12:00:00.000Z',contentDigest:'b'.repeat(64)}]);
  }
  emit(START,'A',changes);
 }
 const meal=(r,type='cook',sourceDate=null)=>({type,recipeId:r.id,text:'',portions:type==='cook'?4:null,note:'',sourceDate});
 for(let i=0;i<days;i++){
  const d=C.add(START,i),r=catalog[Math.floor(i/2)%recipes],device=i%2?'B':'A';
  if(i%2===0){
   const plan=meal(r);
   emit(d,device,[['p:'+d,plan],['p:'+C.add(d,1),meal(r,'warm',d)]]);
   emit(d,'B',[['p:'+d,{...plan,purchaseStatus:'purchased'}]]);
   emit(d,device,[['h:'+d,{recipeId:r.id,name:r.name,portions:4,note:''}]]);
  }else{
   const key='s:'+C.monday(d)+':extra-'+pad(i);
   emit(d,device,[[key,{name:'Apfel',amount:2,unit:'Stück'}]]);
   // Retain one historical shopping entry every four weeks, mimicking older lists.
   if(i%28===1)emit(d,'A',[[key,{name:'Apfel',amount:3,unit:'Stück'}]]);
   else emit(d,'A',[[key,null]]);
   const k='b:'+r.id;
   emit(d,device,[[k,m.get(k)%10+1]]);
  }
 }
 const today=C.add(START,days+(days%2)),future=catalog[0];
 emit(today,'A',[['p:'+C.add(today,2),meal(future)]]);
 const data=S.fromSlots(m);
 return {data,events,revisions,today,recipes,days};
}
module.exports={fixture,FILE,START};
