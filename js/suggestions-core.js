(function(root,factory){const C=typeof module==='object'&&module.exports?require('./core.js'):root.MealCore;const api=factory(C);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealSuggestions=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
// A10: purely local, reproducible suggestions, no changes until explicit acceptance.
const normalized=s=>s.normalize('NFC').trim().toLocaleLowerCase('de-DE').replace(/\s+/gu,' ');
const seasonTags={frühling:[3,4,5],frühjahr:[3,4,5],sommer:[6,7,8],herbst:[9,10,11],winter:[12,1,2]};
// Deliberately small, conservative German main-season hints; no current availability claims.
// Sources and the month simplification are recorded in A10-WOCHENVORSCHLAEGE.md.
const produce=[
 {name:'Spargel',pattern:/spargel/u,months:[4,5,6]},
 {name:'Kürbis',pattern:/kürbis|hokkaido|butternut/u,months:[8,9,10]},
 {name:'Grünkohl',pattern:/grünkohl/u,months:[10,11,12,1,2,3]},
 {name:'Rosenkohl',pattern:/rosenkohl/u,months:[10,11,12,1,2,3]},
 {name:'Zucchini',pattern:/zucchini/u,months:[6,7,8,9,10]},
 {name:'Rhabarber',pattern:/rhabarber/u,months:[4,5,6]}
];
function seasonal(r,d){
 const month=Number(d.slice(5,7)),tags=r.tags.map(normalized);
 if(tags.includes('ganzjährig'))return {score:0,label:'Ganzjährig'};
 const marked=tags.filter(t=>Object.hasOwn(seasonTags,t));
 if(marked.length){const match=marked.some(t=>seasonTags[t].includes(month));return {score:match?5:-4,label:match?'Saison-Stichwort passt':'Saison-Stichwort passt derzeit nicht'};}
 const names=r.ingredients.map(x=>normalized(x.name)).filter(x=>!/(tiefkühl|gefroren|\btk\b|konserve|dose|glas|getrocknet|pulver)/u.test(x));
 const found=produce.filter(p=>names.some(n=>p.pattern.test(n)));
 if(!found.length)return {score:0,label:'Keine Saisonangabe'};
 const matches=found.filter(p=>p.months.includes(month));
 if(matches.length===found.length)return {score:4,label:'Saison-Hinweis: '+matches.map(p=>p.name).join(', ')};
 if(matches.length)return {score:0,label:'Teilweise saisonal: '+matches.map(p=>p.name).join(', ')};
 return {score:-3,label:'Saison-Hinweis: '+found.map(p=>p.name).join(', ')+' außerhalb der Hauptsaison'};
}
function allowRemainder(r){return r.category!=='Salat'&&!r.tags.map(normalized).some(t=>['nicht aufwärmen','nur frisch','keine reste'].includes(t));}
function validateOptions(options){
 const {maxMinutes=null,leftovers=true,variant=0}=options||{};
 if(![null,30,45,60,90].includes(maxMinutes)||typeof leftovers!=='boolean'||!Number.isInteger(variant)||variant<0||variant>1000000)throw Error('Ungültige Vorschlagsoptionen.');
 return {maxMinutes,leftovers,variant};
}
function dayRange(week,today){
 if(!C.validDate(week)||C.monday(week)!==week||!C.validDate(today))throw Error('Ungültige Vorschlagswoche.');
 return Array.from({length:7},(_,i)=>C.add(week,i)).filter(d=>d>=today);
}
function available(state,d){return !state.plan[d]&&!state.cooked[d];}
function eligible(r,options){return r.ingredients.length>0&&(options.maxMinutes===null||(r.minutes!==null&&r.minutes<=options.maxMinutes));}
function distance(a,b){return Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000);}
function recipeKey(r){return normalized(r.name);}
function context(state,week,today,exclude=new Set()){
 const byId=new Map(state.recipes.map(r=>[r.id,r]));
 const history=new Map(),fixed=[],usedNames=new Set(),end=C.add(week,6);
 for(const [d,h] of Object.entries(state.cooked)){
  if(d>today)continue;
  const id=C.linkedRecipe(state,h.recipeId),old=history.get(id);
  if(!old||d>old)history.set(id,d);
  if(d>=week&&d<=end)usedNames.add(recipeKey(byId.get(id)||h));
 }
 for(const [d,p] of Object.entries(state.plan)){
  if(exclude.has(d))continue;
  const r=byId.get(p.recipeId);
  if(!r||!['cook','warm'].includes(p.type))continue;
  if(d>=today&&d>=week&&d<=end)usedNames.add(recipeKey(r));
  // Existing plan is not a cooking confirmation. Only use nearby planned meals for variety.
  if(d>=today&&d>=C.add(week,-7)&&d<=C.add(end,7))fixed.push({date:d,recipe:r});
 }
 return {history,fixed,usedNames};
}
function rate(r,d,state,ctx,proposed){
 let score=0;const why=[];
 const w=Object.hasOwn(state.wishes,r.id)?state.wishes[r.id]:null;
 if(w?.A||w?.B){score+=9*(Number(w.A)+Number(w.B));why.push(w.A&&w.B?'Von beiden gewünscht':'Persönlicher Wunsch');}
 if(r.favorite){score+=5;why.push('Gemeinsamer Favorit');}
 const ratings=[r.ratingA,r.ratingB].filter(x=>x!==null);
 score+=ratings.reduce((sum,x)=>sum+(x-5.5)*1.5-(x<=3?10:0),0);
 if(ratings.length)why.push('Bewertungen: '+ratings.map(x=>x+'/10').join(' · ')+(ratings.length===1?' (eine Person)':''));
 const last=ctx.history.get(r.id);
 if(!last){score+=4;why.push('Noch keine Kochbestätigung');}
 else{const days=distance(d,last);score+=days>=28?9:days>=14?5:days>=7?0:-14;why.push('Zuletzt bestätigt vor '+days+' '+(days===1?'Tag':'Tagen')+(days<7?' · erst kürzlich':''));}
 if(r.minutes!==null){score+=r.minutes<=30?3:r.minutes<=45?1:r.minutes>90?-3:0;why.push(r.minutes+' Min. gesamt');}
 else{score-=2;why.push('Gesamtzeit unbekannt');}
 if(r.activeMinutes!==null){score+=r.activeMinutes<=20?2:r.activeMinutes>45?-2:0;why.push(r.activeMinutes+' Min. aktiv');}
 const nearby=[...ctx.fixed,...proposed];
 const same=nearby.filter(x=>x.recipe.category===r.category&&distance(x.date,d)>=-7&&distance(x.date,d)<=7);
 score-=Math.min(14,same.length*5);
 if(nearby.length&&!same.length){score+=3;why.push('Andere Kategorie als die nahe Planung');}
 if(nearby.some(x=>x.recipe.id===r.id)){score-=16;why.push('Bereits in einer nahen Woche geplant');}
 const season=seasonal(r,d);score+=season.score;if(season.label!=='Keine Saisonangabe')why.push(season.label);
 if(r.ingredients.some(i=>i.amount===null)){score-=2;why.push('Offene Zutatenmengen');}
 if(!r.notes.trim())why.push('Zubereitung fehlt');
 return {score,why};
}
function generate(state,week,today,rawOptions={}){
 const options=validateOptions(rawOptions),dates=dayRange(week,today),end=C.add(week,6),ctx=context(state,week,today),proposed=[],groups=[],covered=new Set();
 const pool=state.recipes.filter(r=>eligible(r,options));
 const open=dates.filter(d=>available(state,d));
 for(const d of open){
  if(covered.has(d))continue;
  const next=C.add(d,1),pairPossible=options.leftovers&&next<=end&&available(state,next)&&!covered.has(next);
  const candidates=pool.filter(r=>!ctx.usedNames.has(recipeKey(r))).map(r=>{const rank=rate(r,d,state,ctx,proposed),warm=pairPossible&&allowRemainder(r);return {r,...rank,warm,score:rank.score+(warm?3:0)};})
   .sort((a,b)=>b.score-a.score||a.r.name.localeCompare(b.r.name,'de')||a.r.id.localeCompare(b.r.id));
  if(!candidates.length)continue;
  // Variant 0 is the highest-ranked candidate; alternatives stay near the top.
  const rank=candidates[options.variant%Math.min(3,candidates.length)],warmDate=rank.warm?next:null;
  groups.push({date:d,recipeId:rank.r.id,warmDate,portions:warmDate?4:2,reasons:rank.why});
  covered.add(d);if(warmDate)covered.add(warmDate);
  ctx.usedNames.add(recipeKey(rank.r));proposed.push({date:d,recipe:rank.r});
 }
 return {week,today,options,groups,openCount:open.length,unfilled:open.filter(d=>!covered.has(d)),eligibleCount:pool.length,missingIngredients:state.recipes.filter(r=>!r.ingredients.length).length};
}
function apply(state,week,today,groups,rawOptions={}){
 const options=validateOptions(rawOptions),allowed=new Set(dayRange(week,today)),ctx=context(state,week,today);
 if(!Array.isArray(groups)||!groups.length||groups.length>7)throw Error('Bitte mindestens einen Vorschlag auswählen.');
 const copy=C.clone(state),byId=new Map(copy.recipes.map(r=>[r.id,r]));
 for(const g of groups){
  const r=byId.get(g.recipeId);
  if(!r||!eligible(r,options)||ctx.usedNames.has(recipeKey(r))||!allowed.has(g.date)||!available(copy,g.date))throw Error('Die Planung oder das Gericht hat sich geändert. Bitte Vorschläge neu erstellen.');
  const warm=g.warmDate!==null;
  if(g.portions!==(warm?4:2)||warm&&(!options.leftovers||!allowRemainder(r)||g.warmDate!==C.add(g.date,1)||!allowed.has(g.warmDate)||!available(copy,g.warmDate)))throw Error('Der Aufwärmtag ist nicht mehr frei. Bitte Vorschläge neu erstellen.');
  copy.plan[g.date]={type:'cook',recipeId:r.id,text:'',note:'',portions:g.portions,sourceDate:null};
  if(warm)copy.plan[g.warmDate]={type:'warm',recipeId:r.id,text:'',note:'',portions:null,sourceDate:g.date};
  ctx.usedNames.add(recipeKey(r));
 }
 return C.validate(copy);
}
function rollingDays(today){if(!C.validDate(today))throw Error('Ungültiger Tag.');return Array.from({length:7},(_,i)=>C.add(today,i));}
function lockReason(state,d,today){
 if(state.cooked[d])return 'Bereits gekocht';
 if(C.purchaseStatus(state,d)==='purchased')return 'Eingekauft';
 if(C.linkedNext(state.plan,d)){const n=C.add(d,1);if(!rollingDays(today).includes(n)||state.cooked[n]||C.purchaseStatus(state,n)==='purchased')return 'Verknüpfter Aufwärmtag geschützt';}
 return '';
}
function validateSelection(state,today,days){
 if(!Array.isArray(days)||days.length<1||days.length>2||new Set(days).size!==days.length)throw Error('Bitte einen oder zwei Tage auswählen.');
 const allowed=rollingDays(today),chosen=new Set(days);
 for(const d of days){
  if(!allowed.includes(d)||lockReason(state,d,today))throw Error('Ein ausgewählter Tag ist geschützt oder liegt außerhalb der nächsten 7 Tage.');
  if(C.linkedNext(state.plan,d)&&!chosen.has(C.add(d,1)))throw Error('Bitte auch den verknüpften Aufwärmtag auswählen; sonst bleibt der Kochtag unverändert.');
 }
 return [...chosen].sort();
}
function generateSelected(state,today,days,rawOptions={}){
 const selected=validateSelection(state,today,days),options=validateOptions(rawOptions),ctx=context(state,today,today,new Set(selected)),pool=state.recipes.filter(r=>eligible(r,options)),groups=[],covered=new Set(),proposed=[];
 for(const d of selected){
  if(covered.has(d))continue;
  const next=C.add(d,1),pair=options.leftovers&&selected.includes(next)&&!covered.has(next);
  const old=state.plan[d]?.recipeId;
  const candidates=pool.filter(r=>r.id!==old&&!ctx.usedNames.has(recipeKey(r))).map(r=>{const rank=rate(r,d,state,ctx,proposed),warm=pair&&allowRemainder(r)&&state.plan[next]?.recipeId!==r.id;return {r,...rank,warm,score:rank.score+(warm?3:0)};}).sort((a,b)=>b.score-a.score||a.r.name.localeCompare(b.r.name,'de')||a.r.id.localeCompare(b.r.id));
  if(!candidates.length)continue;
  const rank=candidates[options.variant%Math.min(3,candidates.length)],warmDate=rank.warm?next:null;
  groups.push({date:d,recipeId:rank.r.id,warmDate,portions:warmDate?4:2,reasons:rank.why});covered.add(d);if(warmDate)covered.add(warmDate);
  ctx.usedNames.add(recipeKey(rank.r));proposed.push({date:d,recipe:rank.r});
 }
 return {today,selected,options,groups,unfilled:selected.filter(d=>!covered.has(d))};
}
function applySelected(state,today,days,groups,rawOptions={}){
 const fresh=generateSelected(state,today,days,rawOptions);
 if(fresh.unfilled.length||JSON.stringify(fresh.groups)!==JSON.stringify(groups))throw Error('Nicht alle Tage sind befüllbar oder die Daten haben sich geändert. Bitte neu berechnen.');
 const next=C.clone(state);
 for(const d of fresh.selected)delete next.plan[d];
 for(const g of groups){
  next.plan[g.date]={type:'cook',recipeId:g.recipeId,text:'',note:'',portions:g.portions,sourceDate:null};
  if(g.warmDate)next.plan[g.warmDate]={type:'warm',recipeId:g.recipeId,text:'',note:'',portions:null,sourceDate:g.date};
 }
 return C.validate(next);
}
return {generate,apply,seasonal,allowRemainder,rollingDays,lockReason,generateSelected,applySelected};
});
