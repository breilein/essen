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
const emptyWeek=()=>({excluded:{},extras:{},overrides:{}});
function quantity(amount,unit,unknown=0){
 if(amount===null)return 'Menge offen'+(unit?' · '+unit:'');
 return [num(amount),unit].filter(Boolean).join(' ')+(unknown?' + Menge offen':'');
}
function eligibleDays(state,week,today=C.key(new Date())){
 return Array.from({length:7},(_,i)=>C.add(week,i)).filter(day=>day>=today&&(!state.plan[day]||state.plan[day].type==='cook'||state.plan[day].type==='baguette'&&state.plan[day].baguetteStatus!=='stock'));
}
function shoppingStart(now=new Date()){return C.add(C.key(now),now.getHours()>=13?1:0);}
function calculate(state,week,today=C.key(new Date()),selectedDays=null){
 if(!C.validShoppingWeek(week)||!/^\d{4}-\d{2}-\d{2}$/.test(today)||C.key(C.date(today))!==today)throw Error('Ungültige Einkaufswoche oder Tagesangabe.');
 const pastWeek=C.add(week,6)<today;
 const saved=state.shopping?.[week]||emptyWeek(),groups=new Map(),recipes=new Map(state.recipes.map(r=>[r.id,r]));
 const eligible=eligibleDays(state,week,today),selected=new Set(selectedDays===null?eligible:eligible.filter(day=>Array.isArray(selectedDays)&&selectedDays.includes(day)));
 const missing=[],open=[];let cooks=0,pastDays=0;
 for(let i=0;i<7;i++){
   const day=C.add(week,i);if(day<today){pastDays++;continue;}const p=state.plan[day];
   if(!selected.has(day))continue;
   if(!p){open.push(day);continue;}
   if(p.type==='baguette'){
     if(p.baguetteStatus!=='buy')continue;
     const key=JSON.stringify(['baguette',unitInfo('Stück').key]),row=groups.get(key)||{key,name:'Baguette',unit:'Stück',total:null,unknown:0,sources:[]};
     row.unknown++;row.sources.push({day,name:'Baguette (noch kaufen)'});groups.set(key,row);continue;
   }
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
   const total=row.total===null?null:rounded(row.total),basis=JSON.stringify([total,row.unknown]);
   const large=row.unit==='g'&&total>=1000?'kg':row.unit==='ml'&&total>=1000?'l':null;
   const amount=large?rounded(total/1000):total,unit=large||row.unit;
   const override=saved.overrides?.[row.key]||null,quantityStale=!!override&&override.basis!==null&&override.basis!==basis;
   const manual=!!override&&override.basis!==null&&!quantityStale;
   // Legacy exclusions lack provenance. Keep them readable but request a fresh check.
   const provenance=row.sources.map(({day})=>[day,state.plan[day].recipeId]);
   const signature=JSON.stringify([total,row.unknown,override,provenance]);
   return {...row,total,originalName:row.name,originalAmount:amount,originalUnit:unit,originalUnknown:row.unknown,
     name:override?.name||row.name,amount:manual?override.amount:amount,unit:manual?override.unit:unit,
     unknown:manual?(override.amount===null?1:0):row.unknown,basis,override,quantityStale,signature,
     excluded:saved.excluded[row.key]===signature&&!quantityStale,
     changed:Object.hasOwn(saved.excluded,row.key)&&saved.excluded[row.key]!==signature};
 }).sort((a,b)=>a.name.localeCompare(b.name,'de')||a.unit.localeCompare(b.unit,'de')||a.key.localeCompare(b.key));
 const extras=Object.entries(pastWeek?{}:saved.extras).map(([id,v])=>({id,...v})).sort((a,b)=>a.name.localeCompare(b.name,'de')||a.id.localeCompare(b.id));
 return {week,items,extras,missing,open,cooks,pastDays,pastWeek,eligible,selectedDays:[...selected]};
}
// A rolling period may span two calendar weeks. The source week owns each
// component and its overrides, so navigation never transfers saved adjustments.
function defaultDay(state,d){
 const p=state.plan[d];
 return !p||C.shoppingMeal(p)&&C.purchaseStatus(state,d)==='notSent';
}
function calculateRange(state,week,now=new Date(),selectedDays=null,horizon=7){
 if(!C.validShoppingWeek(week)||![3,5,7].includes(horizon))throw Error('Ungültiger Einkaufszeitraum.');
 const today=C.key(now),start=shoppingStart(now),pastWeek=C.add(week,6)<today;
 const first=week>start?week:start,dates=pastWeek?[]:Array.from({length:horizon},(_,i)=>C.add(first,i));
 const weeks=[...new Set(dates.map(C.monday))],eligible=dates.filter(d=>eligibleDays(state,C.monday(d),start).includes(d));
 const picked=selectedDays===null?eligible.filter(d=>defaultDay(state,d)):eligible.filter(d=>selectedDays.includes(d));
 const lists=weeks.map(w=>calculate(state,w,start,picked));
 const pendingBaguette=dates.filter(d=>state.plan[d]?.type==='baguette'&&!state.plan[d].baguetteStatus);
 return {week,weeks,dates,eligible,selectedDays:picked,pastWeek,pendingBaguette,
   items:lists.flatMap(l=>l.items.map(x=>({...x,sourceWeek:l.week,sourceKey:x.key,key:l.week===week?x.key:l.week+':'+x.key}))),
   missing:lists.flatMap(l=>l.missing),open:lists.flatMap(l=>l.open),cooks:lists.reduce((n,l)=>n+l.cooks,0),
   extras:calculate(state,week,today,[]).extras};
}
function setRangeExcluded(state,list,entries,exclude,now=new Date()){
 const fresh=calculateRange(state,list.week,now,list.selectedDays,list.dates.length||7);
 let next=state;
 for(const entry of entries){
   const row=fresh.items.find(x=>x.key===entry.key);
   if(!row||row.signature!==entry.signature||row.quantityStale)throw Error('Die Zutatenmenge hat sich geändert. Bitte die Einkaufsliste erneut prüfen.');
   next=setExcluded(next,row.sourceWeek,row.sourceKey,exclude,row.signature,shoppingStart(now),fresh.selectedDays);
 }
 return next;
}
function setExcluded(state,week,key,exclude,expected,today=C.key(new Date()),selectedDays=null){
 const item=calculate(state,week,today,selectedDays).items.find(x=>x.key===key);
 if(!item||item.signature!==expected||item.quantityStale)throw Error('Die Zutatenmenge hat sich geändert. Bitte die Einkaufsliste erneut prüfen.');
 const next=C.clone(state),w=next.shopping[week]??=emptyWeek();
 if(exclude)w.excluded[key]=item.signature;else delete w.excluded[key];
 return C.validate(next);
}
function setOverride(state,week,key,expected,value,today=C.key(new Date()),selectedDays=null){
 const item=calculate(state,week,today,selectedDays).items.find(x=>x.key===key);
 if(!item||item.signature!==expected)throw Error('Die Zutat wurde inzwischen geändert. Bitte erneut öffnen.');
 const next=C.clone(state),w=next.shopping[week]??=emptyWeek();
 if(value===null)delete w.overrides[key];
 else w.overrides[key]=C.validateOverride({...value,basis:value.basis===null?null:item.basis});
 // The pantry checkbox refers to the previous article/amount, not its replacement.
 delete w.excluded[key];return C.validate(next);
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
// Group only exact names and a short, explicit list of inflection/spelling variants.
// Never use the broad food-search aliases (Sahne/Schmand etc.) for aggregation.
const nameVariants=new Map([['knoblauchzehe','Knoblauchzehen'],['knoblauchzehen','Knoblauchzehen'],['zwiebel','Zwiebeln'],['zwiebeln','Zwiebeln'],['kartoffel','Kartoffeln'],['kartoffeln','Kartoffeln'],['ei','Eier'],['eier','Eier'],['sojasoße','Sojasauce'],['sojasauce','Sojasauce']]);
function groupItems(items){
 const groups=new Map();
 for(const item of items){
   const name=clean(item.name),variant=nameVariants.get(norm(name)),key=norm(variant||name);
   if(!groups.has(key))groups.set(key,{key,name:variant||name,items:[]});
   groups.get(key).items.push(item);
 }
 return [...groups.values()];
}
function setGroupExcluded(state,week,entries,exclude,today=C.key(new Date()),selectedDays=null){
 if(!Array.isArray(entries)||!entries.length)throw Error('Keine Zutaten ausgewählt.');
 const list=calculate(state,week,today,selectedDays),next=C.clone(state),w=next.shopping[week]??=emptyWeek();
 for(const entry of entries){
   const row=list.items.find(x=>x.key===entry.key);
   if(!row||row.signature!==entry.signature||row.quantityStale)throw Error('Die Zutatenmenge hat sich geändert. Bitte die Einkaufsliste erneut prüfen.');
   if(exclude)w.excluded[row.key]=row.signature;else delete w.excluded[row.key];
 }
 return C.validate(next);
}
function articleAmounts(items){
 const parts=new Map();
 for(const x of items){
   const u=unitInfo(x.unit),row=parts.get(u.key)||{unit:u.unit,total:null,unknown:0};
   if(x.amount!==null)row.total=(row.total??0)+x.amount*u.factor;
   row.unknown+=x.unknown||Number(x.amount===null);
   parts.set(u.key,row);
 }
 return [...parts.values()].map(({unit,total,unknown})=>{
   const large=unit==='g'&&total>=1000?'kg':unit==='ml'&&total>=1000?'l':null;
   return {amount:total===null?null:rounded(total/(large?1000:1)),unit:large||unit,unknown};
 });
}
function articleGroups(list){
 return groupItems([...list.items.filter(x=>!x.excluded),...list.extras.map(x=>({...x,extra:true}))]).map(g=>({...g,parts:articleAmounts(g.items)}));
}
function articleQuantity(parts){
 return parts.map(x=>quantity(x.amount,x.unit,x.unknown)).join(' + ');
}
function exportText(list){
 return articleGroups(list).map(g=>g.items.every(x=>x.extra&&x.amount===null&&!x.unit)?g.name:g.name+' – '+articleQuantity(g.parts)).join('\n');
}
// One line per food. Mixed units are retained, never converted across dimensions.
// Bring parses this text itself; the preview and live device test remain necessary.
function bringRows(list,drive=false){
 return articleGroups(list).map(g=>{
   const first=g.parts[0],known=g.parts.filter(x=>x.amount!==null),open=g.parts.some(x=>x.unknown);
   const amount=known.map(x=>[num(x.amount),x.unit].filter(Boolean).join(' ')).join(' + ');
   let value;
   if(g.parts.length>1)value=[amount,g.name].filter(Boolean).join(' ')+(open?' ('+g.parts.filter(x=>x.unknown).map(x=>'Menge offen'+(x.unit?' '+x.unit:'')).join(' + ')+')':'');
   else value=[amount,g.name].filter(Boolean).join(' ')+(open&&(!drive||first.amount!==null||first.unit)&&!g.items.every(x=>x.extra&&x.amount===null&&!x.unit)?(first.amount!==null?' (weitere Menge offen)':' (Menge offen'+(first.unit?' '+first.unit:'')+')'):'');
   return {key:g.key,text:value};
 });
}
 function bringText(list){return bringRows(list).map(x=>x.text).join('\n');}
 function shortRecipeName(value,max=44){
   const full=clean(value),chars=Array.from(full);if(chars.length<=max)return full;
   const prefix=chars.slice(0,max-1).join(''),last=prefix.lastIndexOf(' ');
   return (last>=Math.floor(max*0.6)?prefix.slice(0,last):prefix).trimEnd()+'…';
 }
 return {defaultDay,calculate,calculateRange,shoppingStart,setRangeExcluded,eligibleDays,setExcluded,setGroupExcluded,setOverride,clearExcluded,saveExtra,quantity,exportText,unitInfo,groupItems,articleAmounts,articleGroups,articleQuantity,bringRows,bringText,shortRecipeName};
});
