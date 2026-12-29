(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.MealCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealShoppingCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
const clean=C.cleanShoppingText;
const norm=s=>clean(s).toLocaleLowerCase('de-DE');
const aliases=new Map();
for(const [unit,factor,names] of [
 ['g',1,['g','gramm']],['g',1000,['kg','kilogramm']],
 ['ml',1,['ml','milliliter']],['ml',1000,['l','liter']],
 ['Stück',1,['stück','stk','stk.','stck','stck.']],
 ['EL',1,['el','esslöffel']],['TL',1,['tl','teelöffel']],
 ['Prise',1,['prise','prisen']],['Dose',1,['dose','dosen']],
 ['Packung',1,['packung','packungen','pkg.']],['Becher',1,['becher']],
 ['Bund',1,['bund']],['Zehe',1,['zehe','zehen']],['Scheibe',1,['scheibe','scheiben']]
])for(const name of names)aliases.set(name,{key:unit,unit,factor});
function unitInfo(raw){
 const n=norm(raw);return aliases.get(n)||{key:'custom:'+n,unit:clean(raw),factor:1};
}
const format=new Intl.NumberFormat('de-DE',{maximumFractionDigits:6,useGrouping:false});
const num=n=>n===null?'':n<0.000001?'< 0,000001':format.format(n);
const rounded=n=>Number(n.toPrecision(15));
const emptyWeek=()=>({excluded:{},extras:{}});
function quantity(amount,unit,unknown=0){
 if(amount===null)return 'Menge offen'+(unit?' · '+unit:'');
 return [num(amount),unit].filter(Boolean).join(' ')+(unknown?' + Menge offen':'');
}
function calculate(state,week){
 if(!C.validShoppingWeek(week))throw Error('Ungültige Einkaufswoche.');
 const saved=state.shopping?.[week]||emptyWeek(),groups=new Map(),recipes=new Map(state.recipes.map(r=>[r.id,r]));
 const missing=[],open=[];let cooks=0;
 for(let i=0;i<7;i++){
   const day=C.add(week,i),p=state.plan[day];
   if(!p){open.push(day);continue;}
   if(p.type!=='cook')continue;
   cooks++;
   const r=recipes.get(p.recipeId);
   if(!r?.ingredients.length){missing.push({day,name:r?.name||'Gericht fehlt',recipeId:p.recipeId});continue;}
   for(const item of C.scaleIngredients(r.ingredients,r.basePortions,p.portions)){
     const u=unitInfo(item.unit),name=clean(item.name),key=JSON.stringify([norm(name),u.key]);
     const row=groups.get(key)||{key,name,unit:u.unit,total:null,unknown:0,sources:[]};
     if(item.amount===null)row.unknown++;
     else row.total=(row.total??0)+item.amount*u.factor;
     if(!row.sources.some(s=>s.day===day))row.sources.push({day,name:r.name});
     groups.set(key,row);
   }
 }
 const items=[...groups.values()].map(row=>{
   const total=row.total===null?null:rounded(row.total),signature=JSON.stringify([total,row.unknown]);
   const large=row.unit==='g'&&total>=1000?'kg':row.unit==='ml'&&total>=1000?'l':null;
   const amount=large?rounded(total/1000):total,unit=large||row.unit;
   return {...row,total,amount,unit,signature,excluded:saved.excluded[row.key]===signature,
     changed:Object.hasOwn(saved.excluded,row.key)&&saved.excluded[row.key]!==signature};
 }).sort((a,b)=>a.name.localeCompare(b.name,'de')||a.unit.localeCompare(b.unit,'de')||a.key.localeCompare(b.key));
 const extras=Object.entries(saved.extras).map(([id,v])=>({id,...v})).sort((a,b)=>a.name.localeCompare(b.name,'de')||a.id.localeCompare(b.id));
 return {week,items,extras,missing,open,cooks};
}
function setExcluded(state,week,key,exclude,expected){
 const item=calculate(state,week).items.find(x=>x.key===key);
 if(!item||item.signature!==expected)throw Error('Die Zutatenmenge hat sich geändert. Bitte die Einkaufsliste erneut prüfen.');
 const next=C.clone(state),w=next.shopping[week]??=emptyWeek();
 if(exclude)w.excluded[key]=item.signature;else delete w.excluded[key];
 return C.validate(next);
}
function clearExcluded(state,week){
 if(!C.validShoppingWeek(week))throw Error('Ungültige Einkaufswoche.');
 const next=C.clone(state);if(next.shopping[week])next.shopping[week].excluded={};return C.validate(next);
}
function saveExtra(state,week,id,item){
 if(!C.validShoppingWeek(week)||!C.validExtraId(id))throw Error('Ungültiger Zusatzartikel.');
 const next=C.clone(state),w=next.shopping[week]??=emptyWeek();
 if(item===null)delete w.extras[id];else w.extras[id]=C.validateExtra(item);
 return C.validate(next);
}
// Plain text, one line per item. Unknown amounts are never expressed as zero.
function exportText(list){
 return [...list.items.filter(x=>!x.excluded).map(x=>x.name+' – '+quantity(x.amount,x.unit,x.unknown)),
   ...list.extras.map(x=>x.amount===null&&!x.unit?x.name:x.name+' – '+quantity(x.amount,x.unit))]
   .join('\n');
}
return {calculate,setExcluded,clearExcluded,saveExtra,quantity,exportText,unitInfo};
});
