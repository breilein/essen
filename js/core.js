(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MealCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const categories=['Sonstiges','Fleisch','Fisch','Vegetarisch','Nudeln','Suppen & Eintöpfe','Auflauf'];
const types=['cook','warm','out','free'];
const clone=x=>JSON.parse(JSON.stringify(x));
function key(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function date(s){const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)}
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&key(date(s))===s}
function add(s,n){const d=date(s);d.setDate(d.getDate()+n);return key(d)}
function monday(s){return add(s,-((date(s).getDay()+6)%7))}
function isoWeek(s){const th=date(add(monday(s),3));const year=th.getFullYear();const origin=monday(key(new Date(year,0,4,12)));const days=(Date.UTC(th.getFullYear(),th.getMonth(),th.getDate())-Date.UTC(date(origin).getFullYear(),date(origin).getMonth(),date(origin).getDate()))/86400000;return {year,week:Math.floor(days/7)+1}}
function initial(){return {version:1,recipes:[
{id:'demo-1',name:'Hähnchen-Gemüse-Pfanne',category:'Fleisch',minutes:30,source:''},
{id:'demo-2',name:'Spaghetti Bolognese',category:'Nudeln',minutes:35,source:''},
{id:'demo-3',name:'Lachs mit Ofenkartoffeln',category:'Fisch',minutes:35,source:''},
{id:'demo-4',name:'Gemüse-Lasagne',category:'Vegetarisch',minutes:60,source:''}
],plan:{}}}
const str=(v,max)=>typeof v==='string'&&v.length<=max;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
function validate(data){
  if(!plain(data)||data.version!==1||!Array.isArray(data.recipes)||!plain(data.plan))throw new Error('Das Dateiformat wird nicht unterstützt.');
  if(data.recipes.length>10000||Object.keys(data.plan).length>60000)throw new Error('Die Sicherung ist zu groß.');
  const ids=new Set();
  const recipes=data.recipes.map(r=>{
    if(!plain(r)||!str(r.id,150)||!r.id||ids.has(r.id)||!str(r.name,120)||!r.name.trim()||!categories.includes(r.category)||!(r.minutes===null||Number.isInteger(r.minutes)&&r.minutes>=1&&r.minutes<=1440)||!str(r.source,500))throw new Error('Die Gerichtedaten sind ungültig.');
    ids.add(r.id);return {id:r.id,name:r.name.trim(),category:r.category,minutes:r.minutes,source:r.source};
  });
  const plan={};
  for(const [d,p] of Object.entries(data.plan)){
    if(!validDate(d)||!plain(p)||!types.includes(p.type)||!str(p.note,500)||!str(p.text,160)||!(p.recipeId===null||ids.has(p.recipeId))||!(p.sourceDate===null||validDate(p.sourceDate)))throw new Error('Ein Wochenplaneintrag ist ungültig.');
    if(p.type==='cook'&&(!p.recipeId||!Number.isInteger(p.portions)||p.portions<1||p.portions>24||p.sourceDate!==null))throw new Error('Ein Kocheintrag ist ungültig.');
    if(p.type!=='cook'&&p.portions!==null)throw new Error('Ungültige Portionsangabe.');
    if((p.type==='out'||p.type==='free')&&(p.recipeId!==null||p.sourceDate!==null))throw new Error('Ungültiger Mahlzeitentyp.');
    if(p.sourceDate!==null&&(p.type!=='warm'||!p.recipeId))throw new Error('Ungültige Resteverknüpfung.');
    plan[d]={type:p.type,recipeId:p.recipeId,text:p.text,portions:p.portions,note:p.note,sourceDate:p.sourceDate};
  }
  for(const [d,p] of Object.entries(plan)){
    if(p.sourceDate!==null){
      const cook=plan[p.sourceDate];if(!cook||cook.type!=='cook'||cook.recipeId!==p.recipeId||add(p.sourceDate,1)!==d)throw new Error('Eine Verknüpfung zum Kochtag fehlt.');
    }
  }
  return {version:1,recipes,plan};
}
function linkedNext(plan,d){const next=plan[add(d,1)];return !!next&&next.sourceDate===d;}
function removeDay(state,d){const copy=clone(state);if(linkedNext(copy.plan,d))delete copy.plan[add(d,1)];delete copy.plan[d];return copy;}
function saveDay(state,d,entry,withNext){
  const copy=removeDay(state,d);
  if(!validDate(d))throw new Error('Ungültiger Tag.');
  const next=add(d,1);
  if(entry.type==='cook'&&withNext&&copy.plan[next])throw new Error('Der Folgetag ist bereits belegt. Bitte ändere die Planung dort oder deaktiviere das Aufwärmen.');
  copy.plan[d]=entry;
  if(entry.type==='cook'&&withNext)copy.plan[next]={type:'warm',recipeId:entry.recipeId,portions:null,text:'',note:'',sourceDate:d};
  return validate(copy);
}
return {key,date,add,monday,isoWeek,initial,validate,clone,saveDay,removeDay,linkedNext,categories};
});
