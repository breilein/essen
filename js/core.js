(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MealCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const categories=['Sonstiges','Fleisch','Fisch','Vegetarisch','Vegan','Nudeln','Reis & Getreide','Kartoffeln','Suppen & Eintöpfe','Auflauf','Salat'];
const units=['g','kg','ml','l','Stück','EL','TL','Prise','Bund','Dose','Packung','Becher','Zehe','Scheibe'];
const version=11;
// Release-day boundary: earlier plans remain unconfirmed unless manually recorded.
const AUTO_COOK_START="2026-12-31";
const types=['cook','warm','out','free','baguette'];
const clone=x=>JSON.parse(JSON.stringify(x));
function key(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function date(s){const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)}
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&key(date(s))===s}
function add(s,n){const d=date(s);d.setDate(d.getDate()+n);return key(d)}
function monday(s){return add(s,-((date(s).getDay()+6)%7))}
function isoWeek(s){const th=date(add(monday(s),3));const year=th.getFullYear();const origin=monday(key(new Date(year,0,4,12)));const days=(Date.UTC(th.getFullYear(),th.getMonth(),th.getDate())-Date.UTC(date(origin).getFullYear(),date(origin).getMonth(),date(origin).getDate()))/86400000;return {year,week:Math.floor(days/7)+1}}
function recipeDefaults(){return {basePortions:4,activeMinutes:null,ingredients:[],tags:[],sourceUrl:'',sourcePage:'',notes:'',favorite:false,ratingA:null,ratingB:null}}
function initial(){return {version,recipes:[
{id:'demo-1',name:'Hähnchen-Gemüse-Pfanne',category:'Fleisch',minutes:30,source:''},
{id:'demo-2',name:'Spaghetti Bolognese',category:'Nudeln',minutes:35,source:''},
{id:'demo-3',name:'Lachs mit Ofenkartoffeln',category:'Fisch',minutes:35,source:''},
{id:'demo-4',name:'Gemüse-Lasagne',category:'Vegetarisch',minutes:60,source:''}
].map(r=>({...r,...recipeDefaults()})),plan:{},imports:{},shopping:{},wishes:{},cooked:{},recipeLinks:{},cookSkipped:{},cookArchive:{},archiveBefore:null}}
const str=(v,max)=>typeof v==='string'&&v.length<=max;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const portionCount=v=>Number.isInteger(v)&&v>=1&&v<=24;
const timeValue=v=>v===null||Number.isInteger(v)&&v>=1&&v<=1440;
const amountValue=v=>v===null||typeof v==='number'&&Number.isFinite(v)&&v>=0.000001&&v<=1000000&&Math.round(v*1000000)/1000000===v;
function parseAmount(raw){
  const value=String(raw).trim();
  if(!value)return null;
  if(!/^\d+(?:[,.]\d{1,6})?$/.test(value))throw Error('Bitte gib eine positive Menge als Zahl ein (z. B. 0,5).');
  const n=Number(value.replace(',','.'));
  if(!amountValue(n))throw Error('Die Zutatenmenge muss größer als 0 und höchstens 1.000.000 sein.');
  return n;
}
function safeUrl(value){
  if(typeof value!=='string'||value.length>1000)return false;
  if(value==='')return true;
  try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&!!u.hostname;}catch(e){return false}
}
function normalizeTags(tags){
  if(!Array.isArray(tags)||tags.length>20)throw Error('Maximal 20 Stichwörter sind möglich.');
  const result=[],seen=new Set();
  for(const tag of tags){
    if(!str(tag,40)||!tag.trim()||/[,;]/.test(tag))throw Error('Ein Stichwort ist ungültig (maximal 40 Zeichen, ohne Komma oder Semikolon).');
    const t=tag.trim(),k=t.toLocaleLowerCase('de-DE');if(!seen.has(k)){seen.add(k);result.push(t)}
  }
  return result;
}
const ratingValue=v=>v===null||Number.isInteger(v)&&v>=1&&v<=10;
function averageRating(r){return r.ratingA===null||r.ratingB===null?null:(r.ratingA+r.ratingB)/2;}
function validateRecipe(r,schema=version){
  if(!plain(r)||!str(r.id,150)||!r.id||!str(r.name,120)||!r.name.trim()||!categories.includes(r.category)||!timeValue(r.minutes)||!str(r.source,500))throw Error('Die Gerichtedaten sind ungültig.');
  if(schema===2&&(typeof r.makeAhead!=='boolean'||typeof r.freezable!=='boolean'))throw Error('Ungültige bisherige Rezeptangaben.');
  const ext=schema===1?recipeDefaults():schema===2?{...r,favorite:false,ratingA:null,ratingB:null}:r;
  if(!portionCount(ext.basePortions))throw Error('Basisportionen müssen zwischen 1 und 24 liegen.');
  if(!timeValue(ext.activeMinutes))throw Error('Die aktive Zubereitungszeit ist ungültig.');
  if(r.minutes!==null&&ext.activeMinutes!==null&&ext.activeMinutes>r.minutes)throw Error('Die aktive Zeit darf nicht länger als die Gesamtzeit sein.');
  if(!Array.isArray(ext.ingredients)||ext.ingredients.length>100)throw Error('Maximal 100 Zutaten je Gericht sind möglich.');
  const ingredients=ext.ingredients.map(item=>{
    if(!plain(item)||!str(item.name,120)||!item.name.trim()||!amountValue(item.amount)||!str(item.unit,40))throw Error('Eine Zutat ist ungültig. Bitte Name, Menge und Einheit prüfen.');
    return {name:item.name.trim(),amount:item.amount,unit:item.unit.trim()};
  });
  const tags=normalizeTags(ext.tags);
  if(!safeUrl(ext.sourceUrl))throw Error('Bitte einen gültigen Rezeptlink mit http:// oder https:// eingeben.');
  if(!str(ext.sourcePage,80)||!str(ext.notes,5000)||typeof ext.favorite!=='boolean'||!ratingValue(ext.ratingA)||!ratingValue(ext.ratingB))throw Error('Weitere Rezeptangaben sind ungültig.');
  return {id:r.id,name:r.name.trim(),category:r.category,minutes:r.minutes,source:r.source,
    basePortions:ext.basePortions,activeMinutes:ext.activeMinutes,ingredients,tags,
    sourceUrl:ext.sourceUrl,sourcePage:ext.sourcePage,notes:ext.notes,favorite:ext.favorite,ratingA:ext.ratingA,ratingB:ext.ratingB};
}
function scaleIngredients(ingredients,base,target){
  if(!portionCount(base)||!portionCount(target))throw Error('Die Portionszahl muss zwischen 1 und 24 liegen.');
  return ingredients.map(item=>({...item,amount:item.amount===null?null:item.amount*target/base}));
}
function recipeSearchText(r){
  return [r.name,r.category,r.source,r.sourcePage,r.sourceUrl,r.notes,...r.tags,...r.ingredients.map(i=>i.name)].join(' ').toLocaleLowerCase('de-DE');
}
function recipeSearchWords(search){return search.toLocaleLowerCase('de-DE').trim().split(/\s+/);}
function matchesRecipe(r,search='',category='',use=''){
  if(category&&r.category!==category)return false;
  if(use==='favorite'&&!r.favorite)return false;
  const hay=recipeSearchText(r);
  return recipeSearchWords(search).every(word=>hay.includes(word));
}
// German search for the meal picker. Keep both simplified and transliterated
// umlauts (Hähnchen / Hahnchen / Haehnchen), without changing stored names.
function pickerForms(value){
  const text=String(value||'').normalize('NFC').toLocaleLowerCase('de-DE').replace(/ß/g,'ss');
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  return [...new Set([fold(text),fold(text.replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue'))])];
}
const pickerContains=(forms,terms)=>terms.some(term=>forms.some(form=>form.includes(term)));
function pickerEntry(r){
  return {r,name:pickerForms(r.name),ingredients:(r.ingredients||[]).map(i=>({label:i.name,forms:pickerForms(i.name)})),
    tags:(r.tags||[]).map(t=>({label:t,forms:pickerForms(t)}))};
}
function pickerResults(entries,search){
  const full=pickerForms(search).filter(Boolean);
  if(!full.length)return entries.map(({r})=>({recipe:r,detail:''}));
  const words=String(search).normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(pickerForms);
  const single=words.length===1&&Array.from(full[0]).length===1;
  const buckets=[[],[],[]];
  for(const entry of entries){
    const {r,name,ingredients,tags}=entry;
    const prefix=full.some(q=>name.some(n=>n.startsWith(q)));
    if(prefix){buckets[0].push({recipe:r,detail:''});continue;}
    if(single)continue;
    const missing=words.filter(terms=>!pickerContains(name,terms));
    if(!missing.length){buckets[1].push({recipe:r,detail:''});continue;}
    const match=(fields,terms)=>fields.some(field=>pickerContains(field.forms,terms));
    if(!missing.every(terms=>match(ingredients,terms)||match(tags,terms)))continue;
    const matching=fields=>[...new Set(fields.filter(f=>missing.some(terms=>pickerContains(f.forms,terms))).map(f=>f.label))];
    const parts=[],add=(label,items)=>{if(items.length){parts.push(label+': '+items.slice(0,2).join(', ')+(items.length>2?' +'+(items.length-2):''));}};
    add('Zutat',matching(ingredients));add('Stichwort',matching(tags));
    buckets[2].push({recipe:r,detail:parts.join(' · ')});
  }
  return buckets.flat();
}
// A transient index belongs to one immutable accepted data snapshot. No persisted cache.
function recipeIndex(data,today=key(new Date())){
  const byId=new Map(data.recipes.map(r=>[r.id,r]));
  let entries=null,statistics=null,pickerEntries=null;
  return {get:id=>byId.get(id),statistics:()=>statistics??=cookStatistics(data,today),
    pick(search='',historical=null){
      pickerEntries??=sortRecipes(data.recipes,'alpha').map(pickerEntry);
      const options=historical&&!byId.has(historical.id)?[...pickerEntries,pickerEntry(historical)].sort((a,b)=>a.r.name.localeCompare(b.r.name,'de')||a.r.id.localeCompare(b.r.id)):pickerEntries;
      return pickerResults(options,search);
    },
    find(search='',category='',use='',times={}){
      entries??=data.recipes.map(r=>({r,hay:recipeSearchText(r)}));
      const words=recipeSearchWords(search);
      return sortRecipes(entries.filter(({r,hay})=>(!category||r.category===category)&&
        (use!=='favorite'||r.favorite)&&words.every(word=>hay.includes(word))&&
        (!use.startsWith('wish')||(use==='wishA'?data.wishes[r.id]?.A:use==='wishB'?data.wishes[r.id]?.B:data.wishes[r.id]?.A||data.wishes[r.id]?.B))).map(x=>x.r),use,data.imports,times,["cooked-most","cooked-oldest"].includes(use)?(statistics??=cookStatistics(data,today)):null);
    }};
}
function sortRecipes(list,mode,imports={},times={},stats=null){
  const imported=mode==='recent'?new Map(Object.entries(imports).filter(([,r])=>r.status==='accepted').map(([id,r])=>[r.recipeId,r.acceptedAt||times[id]||''])):null;
  const alpha=(a,b)=>a.name.localeCompare(b.name,'de')||a.id.localeCompare(b.id);
  return [...list].sort((a,b)=>{
    if(mode==='cooked-most'&&stats){const n=(stats.get(b.id)?.count||0)-(stats.get(a.id)?.count||0);if(n)return n;}
    if(mode==='cooked-oldest'&&stats){const n=(stats.get(a.id)?.last||'').localeCompare(stats.get(b.id)?.last||'');if(n)return n;}
    if(mode==='recent'){
      const order=Number(imported.has(b.id))-Number(imported.has(a.id));
      if(order)return order;
      const ta=Date.parse(imported.get(a.id)),tb=Date.parse(imported.get(b.id));
      const byTime=(Number.isFinite(tb)?tb:0)-(Number.isFinite(ta)?ta:0);
      if(byTime)return byTime;
    }
    if(mode==='favorite-first'&&a.favorite!==b.favorite)return Number(b.favorite)-Number(a.favorite);
    return alpha(a,b);
  });
}
const validImportId=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{7,100}$/.test(id)&&!['constructor','prototype'].includes(id);
function validateReceipt(id,r){
  if(!validImportId(id)||!plain(r)||!['accepted','dismissed'].includes(r.status)||typeof r.digest!=='string'||!/^[a-f0-9]{64}$/.test(r.digest)||!(r.status==='accepted'?r.recipeId==='import-'+id&&portionCount(r.basePortions):r.recipeId===null&&r.basePortions===null))throw Error('Ungültige Importquittung.');
  const receipt={status:r.status,digest:r.digest,recipeId:r.recipeId,basePortions:r.basePortions};
  if(Object.hasOwn(r,'acceptedAt')||Object.hasOwn(r,'contentDigest')){
    if(r.status!=='accepted'||typeof r.acceptedAt!=='string'||!Number.isFinite(Date.parse(r.acceptedAt))||new Date(r.acceptedAt).toISOString()!==r.acceptedAt||typeof r.contentDigest!=='string'||!/^[a-f0-9]{64}$/.test(r.contentDigest))throw Error('Ungültige Übernahmezeit oder Rezeptprüfsumme.');
    Object.assign(receipt,{acceptedAt:r.acceptedAt,contentDigest:r.contentDigest});
  }
  return receipt;
}
const cleanShoppingText=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
const validShoppingWeek=w=>validDate(w)&&monday(w)===w;
const validExtraId=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(id)&&!['constructor','prototype'].includes(id);
function validShoppingKey(k){
  if(typeof k!=='string'||k.length>2200)return false;
  try{const a=JSON.parse(k);return Array.isArray(a)&&a.length===2&&str(a[0],480)&&!!a[0].trim()&&str(a[1],160)&&JSON.stringify(a)===k;}catch(e){return false;}
}
function validateExclusion(v){
  if(typeof v!=='string'||v.length>8500)throw Error('Ungültige Vorratsmarkierung.');
  let a;try{a=JSON.parse(v);}catch(e){throw Error('Ungültige Vorratsmarkierung.');}
  if(!Array.isArray(a)||![2,3,4].includes(a.length)||!(a[0]===null||typeof a[0]==='number'&&Number.isFinite(a[0])&&a[0]>0&&a[0]<=2e13)||!Number.isInteger(a[1])||a[1]<0||a[1]>700||a[0]===null&&a[1]===0||JSON.stringify(a)!==v)throw Error('Ungültige Vorratsmarkierung.');
  if(a.length===4){
    const sources=a[3];
    if(!Array.isArray(sources)||!sources.length||sources.length>7||sources.some(x=>!Array.isArray(x)||x.length!==2||!validDate(x[0])||!(x[1]===null||str(x[1],150))))throw Error('Ungültige Einkaufsquellen.');
  }
  if((a.length===3||a.length===4&&a[2]!==null)&&JSON.stringify(validateOverride(a[2]))!==JSON.stringify(a[2]))throw Error('Ungültiger Einkaufsartikelbezug.');
  return v;
}
function validateExtra(v){
  if(!plain(v)||!str(v.name,120)||!v.name.trim()||!amountValue(v.amount)||!str(v.unit,40))throw Error('Bitte Zusatzartikel, Menge und Einheit prüfen.');
  const name=cleanShoppingText(v.name),unit=cleanShoppingText(v.unit);
  if(!str(name,120)||!str(unit,40))throw Error('Bitte Zusatzartikel, Menge und Einheit prüfen.');
  return {name,amount:v.amount,unit};
}
// A replacement belongs to one week and one calculated ingredient. Null basis means
// the displayed quantity always follows the recipe calculation.
function validateOverride(v){
  if(!plain(v)||!(v.basis===null||typeof v.basis==='string'&&v.basis.length<=100))throw Error('Ungültige Zutatenanpassung.');
  const item=validateExtra(v);
  if(v.basis===null&&(item.amount!==null||item.unit!==''))throw Error('Ungültige automatische Menge.');
  if(v.basis!==null){const basis=JSON.parse(validateExclusion(v.basis));if(basis.length!==2)throw Error('Ungültiger Mengenbezug.');}
  return {...item,basis:v.basis};
}
function validateShopping(data,legacy=false){
  if(!plain(data)||Object.keys(data).length>5000)throw Error('Ungültige Einkaufsliste.');
  const result={};let count=0;
  for(const [w,raw] of Object.entries(data).sort(([a],[b])=>a.localeCompare(b))){
    if(!validShoppingWeek(w)||!plain(raw)||!plain(raw.excluded)||!plain(raw.extras)||(!legacy&&!plain(raw.overrides))||Object.keys(raw.overrides||{}).length>1000||Object.keys(raw.excluded).length>1000||Object.keys(raw.extras).length>100)throw Error('Ungültige Einkaufswoche (maximal 100 Zusatzartikel und 1000 Vorratsmarkierungen).');
    const excluded={},extras={},overrides={};
    for(const [k,v] of Object.entries(raw.excluded).sort(([a],[b])=>a<b?-1:a>b?1:0)){
      if(!validShoppingKey(k))throw Error('Ungültige Vorratsmarkierung.');
      excluded[k]=validateExclusion(v);count++;
    }
    for(const [id,v] of Object.entries(raw.extras).sort(([a],[b])=>a<b?-1:a>b?1:0)){
      if(!validExtraId(id))throw Error('Ungültige Zusatzartikel-ID.');
      extras[id]=validateExtra(v);count++;
    }
    if(!legacy)for(const [k,v] of Object.entries(raw.overrides).sort(([a],[b])=>a<b?-1:a>b?1:0)){
      if(!validShoppingKey(k))throw Error('Ungültige Zutatenanpassung.');overrides[k]=validateOverride(v);count++;
    }
    if(Object.keys(excluded).length||Object.keys(extras).length||Object.keys(overrides).length)result[w]={excluded,extras,overrides};
  }
  if(count>50000)throw Error('Die Einkaufsliste ist zu groß.');
  return result;
}
// A confirmed lunch is independent of planning. A date is its stable shared key.
function validateCooked(v){
  if(!plain(v)||!str(v.recipeId,150)||!v.recipeId||!str(v.name,120)||!v.name.trim()||!portionCount(v.portions)||!str(v.note,500))throw Error('Ungültige Kochbestätigung.');
  if(v.source!==undefined&&v.source!=='auto')throw Error('Ungültige Kochherkunft.');
  return {recipeId:v.recipeId,name:v.name.trim(),portions:v.portions,note:v.note,...(v.source==='auto'?{source:'auto'}:{})};
}
function validLink(id,v){return typeof id==='string'&&id.startsWith('idea-')&&id.length<=150&&typeof v==='string'&&v.startsWith('import-')&&validImportId(v.slice(7));}
function validateA09(data,ids,imports){
  const wishes={},cooked={},recipeLinks={};
  if(data.version<7)return {wishes,cooked,recipeLinks};
  if(!plain(data.wishes)||!plain(data.cooked)||!plain(data.recipeLinks)||Object.keys(data.wishes).length>10000||Object.keys(data.cooked).length>60000||Object.keys(data.recipeLinks).length>10000)throw Error('Ungültige Wünsche oder Kochhistorie.');
  for(const [id,v] of Object.entries(data.wishes).sort(([a],[b])=>a.localeCompare(b))){
    if(!ids.has(id)||!plain(v)||typeof v.A!=='boolean'||typeof v.B!=='boolean')throw Error('Ungültiger Wunschbezug.');
    if(v.A||v.B)Object.defineProperty(wishes,id,{value:{A:v.A,B:v.B},enumerable:true,writable:true,configurable:true});
  }
  for(const [d,v] of Object.entries(data.cooked).sort(([a],[b])=>a.localeCompare(b))){
    if(!validDate(d))throw Error('Ungültiges Kochdatum.');
    cooked[d]=validateCooked(v);
  }
  for(const [id,v] of Object.entries(data.recipeLinks).sort(([a],[b])=>a.localeCompare(b))){
    if(!validLink(id,v)||ids.has(id)||imports[v.slice(7)]?.status!=='accepted')throw Error('Ungültige historische Rezeptverknüpfung.');
    recipeLinks[id]=v;
  }
  return {wishes,cooked,recipeLinks};
}
function linkedRecipe(state,id){return Object.hasOwn(state.recipeLinks||{},id)?state.recipeLinks[id]:id;}
function automaticCook(state,d,today=key(new Date()),byId=null){
  if(d<AUTO_COOK_START||d>=today||state.archiveBefore&&d<state.archiveBefore||state.cookSkipped?.[d]||state.cooked[d])return null;
  const p=state.plan[d];if(p?.type!=='cook')return null;
  const r=byId?byId.get(p.recipeId):state.recipes.find(r=>r.id===p.recipeId);
  return r?{recipeId:r.id,name:r.name,portions:p.portions,note:'',source:'auto'}:null;
}
function cookingHistory(state,today=key(new Date())){
  const out={},byId=new Map(state.recipes.map(r=>[r.id,r]));
  for(const [d,h] of Object.entries(state.cooked||{}))if(d<=today)out[d]=h;
  for(const d of Object.keys(state.plan)){const h=automaticCook(state,d,today,byId);if(h)out[d]=h;}
  return out;
}
function validateArchiveEntry(v){
  if(!plain(v)||!Number.isSafeInteger(v.count)||v.count<1||!validDate(v.last))throw Error('Ungültige archivierte Kochstatistik.');
  return {count:v.count,last:v.last};
}
function validateCookArchive(data,cooked){
  const cookArchive={},cookSkipped={},archiveBefore=data.version<11?null:data.archiveBefore??null;
  if(archiveBefore!==null&&!validDate(archiveBefore))throw Error('Ungültiger Archivstichtag.');
  const rawArchive=data.version<11?{}:data.cookArchive??{},rawSkipped=data.version<11?{}:data.cookSkipped??{};
  if(!plain(rawArchive)||!plain(rawSkipped)||Object.keys(rawArchive).length>60000||Object.keys(rawSkipped).length>60000)throw Error('Ungültige Kochstatistik.');
  for(const [id,v] of Object.entries(rawArchive).sort(([a],[b])=>a.localeCompare(b))){
    const entry=validateArchiveEntry(v);if(!str(id,150)||!id||!archiveBefore||entry.last>=archiveBefore)throw Error('Ungültiger Archivbezug.');
    Object.defineProperty(cookArchive,id,{value:entry,enumerable:true,writable:true,configurable:true});
  }
  for(const [d,v] of Object.entries(rawSkipped).sort(([a],[b])=>a.localeCompare(b))){
    if(!validDate(d)||v!==true||(archiveBefore&&d<archiveBefore)||cooked[d])throw Error('Ungültiger ausgeschlossener Kochtag.');
    cookSkipped[d]=true;
  }
  if(archiveBefore&&Object.keys(cooked).some(d=>d<archiveBefore))throw Error('Dieser Kochtag ist bereits archiviert.');
  return {cookSkipped,cookArchive,archiveBefore};
}
function cookStatistics(state,today=key(new Date())){
  const stats=new Map();
  function record(id,count,last){id=linkedRecipe(state,id);const old=stats.get(id);stats.set(id,{count:(old?.count||0)+count,last:!old||last>old.last?last:old.last});}
  for(const [id,v] of Object.entries(state.cookArchive||{}))record(id,v.count,v.last);
  for(const [d,v] of Object.entries(cookingHistory(state,today)))record(v.recipeId,1,d);
  return stats;
}
function cookStats(state,id,today=key(new Date())){return cookStatistics(state,today).get(id)||{count:0,last:null};}
function archiveUntil(state,before){
  if(!validDate(before)||state.archiveBefore&&before<=state.archiveBefore)throw Error('Archivstichtag muss voranschreiten.');
  const next=clone(state),history=cookingHistory(state,before);
  for(const [d,h] of Object.entries(history))if(d<before){
    const id=h.recipeId,old=Object.hasOwn(next.cookArchive,id)?next.cookArchive[id]:null;
    Object.defineProperty(next.cookArchive,id,{value:{count:(old?.count||0)+1,last:!old||d>old.last?d:old.last},enumerable:true,writable:true,configurable:true});
  }
  for(const d of Object.keys(next.cooked))if(d<before)delete next.cooked[d];
  for(const d of Object.keys(next.cookSkipped))if(d<before)delete next.cookSkipped[d];
  next.archiveBefore=before;return validate(next);
}
function setWish(state,id,person,value){
  if(!state.recipes.some(r=>r.id===id)||!['A','B'].includes(person)||typeof value!=='boolean')throw Error('Ungültiger Wunsch.');
  const next=clone(state),w=Object.hasOwn(next.wishes,id)?next.wishes[id]:{A:false,B:false};
  Object.defineProperty(next.wishes,id,{value:{...w,[person]:value},enumerable:true,writable:true,configurable:true});
  return validate(next);
}
function confirmCook(state,d,recipeId,portions,note='',today=key(new Date())){
  if(state.archiveBefore&&d<state.archiveBefore)throw Error('Dieser Kochtag ist bereits archiviert.');
  if(!validDate(d)||d>today)throw Error('Kochen kann nur für heute oder vergangene Tage bestätigt werden.');
  const previous=state.cooked[d],r=previous?.recipeId===recipeId?previous:state.recipes.find(r=>r.id===recipeId);
  if(!r)throw Error('Bitte ein vorhandenes Gericht auswählen.');
  const next=clone(state);next.cooked[d]=validateCooked({recipeId,name:r.name,portions,note});delete next.cookSkipped[d];
  return validate(next);
}
function removeCook(state,d){if(!validDate(d)||state.archiveBefore&&d<state.archiveBefore)throw Error('Dieser Kochtag ist bereits archiviert.');const next=clone(state);delete next.cooked[d];if(d>=AUTO_COOK_START)next.cookSkipped[d]=true;return validate(next);}
const mealStatus={baguette:{key:'baguetteStatus',options:{buy:'noch kaufen',stock:'vorhanden'}},out:{key:'reservationStatus',options:{booked:'reserviert',pending:'noch nicht reserviert',none:'keine Reservierung erforderlich'}}};
const purchaseLabels={notSent:'nicht bei bring!',sent:'bereits bei bring!',without:'ohne bring!',purchased:'eingekauft'};
function purchaseTarget(state,d){const p=state.plan[d];return p?.type==='warm'&&p.sourceDate?p.sourceDate:d;}
function purchaseStatus(state,d){
 const p=state.plan[purchaseTarget(state,d)];if(!p)return null;
 return p.purchaseStatus||(p.type==='cook'||p.type==='baguette'&&p.baguetteStatus!=='stock'?'notSent':'without');
}
function setPurchaseStatus(state,d,value){
 if(typeof value!=='string'||!Object.hasOwn(purchaseLabels,value)||!state.plan[d])throw Error('Ungültiger Einkaufsstatus.');
 const next=clone(state);next.plan[purchaseTarget(state,d)].purchaseStatus=value;return validate(next);
}
function shoppingMeal(p){return p?.type==='cook'||p?.type==='baguette'&&p.baguetteStatus==='buy';}
function changedShoppingDays(state,updated,today){
  const old=state.recipes.find(r=>r.id===updated.id);
  if(!old||old.basePortions===updated.basePortions&&JSON.stringify(old.ingredients)===JSON.stringify(updated.ingredients))return [];
  return Object.keys(state.plan).filter(d=>{
    const p=state.plan[d];
    return d>=today&&p.type==='cook'&&p.recipeId===updated.id&&['sent','purchased'].includes(purchaseStatus(state,d));
  }).sort();
}
function markBringDays(state,days){
 const next=clone(state);
 for(const d of days){const p=next.plan[d];if(shoppingMeal(p)&&purchaseStatus(next,d)!=='purchased')p.purchaseStatus='sent';}
 return validate(next);
}
function statusFields(p){
  const result={};
  for(const [type,def] of Object.entries(mealStatus)){
    if(!Object.hasOwn(p,def.key))continue;
    if(p.type!==type||typeof p[def.key]!=='string'||!Object.hasOwn(def.options,p[def.key]))throw Error('Ungültiger Mahlzeitenstatus.');
    result[def.key]=p[def.key];
  }
  if(Object.hasOwn(p,'purchaseStatus')){
    if(typeof p.purchaseStatus!=='string'||!Object.hasOwn(purchaseLabels,p.purchaseStatus)||p.type==='warm'&&p.sourceDate)throw Error('Ungültiger Einkaufsstatus.');
    result.purchaseStatus=p.purchaseStatus;
  }
  return result;
}
function setMealStatus(state,d,value,expectedType){
  const p=state.plan[d],def=mealStatus[p?.type];
  if(!def||p.type!==expectedType||typeof value!=='string'||!Object.hasOwn(def.options,value))throw Error('Der Mahlzeitentyp hat sich geändert. Bitte erneut prüfen.');
  const next=clone(state);next.plan[d][def.key]=value;if(p.type==='baguette'&&p[def.key]!==value)delete next.plan[d].purchaseStatus;return validate(next);
}
function validate(data){
  if(!plain(data)||![1,2,3,4,5,6,7,8,9,10,version].includes(data.version)||!Array.isArray(data.recipes)||!plain(data.plan))throw new Error('Das Dateiformat wird nicht unterstützt.');
  if(data.recipes.length>10000||Object.keys(data.plan).length>60000)throw new Error('Die Sicherung ist zu groß.');
  const ids=new Set();
  const recipes=data.recipes.map(r=>{
    const result=validateRecipe(r,data.version);
    if(ids.has(result.id))throw Error('Eine Gerichts-ID ist mehrfach vorhanden.');
    ids.add(result.id);return result;
  });
  const plan={};
  for(const [d,p] of Object.entries(data.plan)){
    if(!validDate(d)||!plain(p)||!types.includes(p.type)||!str(p.note,500)||!str(p.text,160)||!(p.recipeId===null||ids.has(p.recipeId))||!(p.sourceDate===null||validDate(p.sourceDate)))throw new Error('Ein Wochenplaneintrag ist ungültig.');
    if(p.type==='cook'&&(!p.recipeId||!Number.isInteger(p.portions)||p.portions<1||p.portions>24||p.sourceDate!==null))throw new Error('Ein Kocheintrag ist ungültig.');
    if(p.type!=='cook'&&p.portions!==null)throw new Error('Ungültige Portionsangabe.');
    if((['out','free','baguette'].includes(p.type))&&(p.recipeId!==null||p.sourceDate!==null))throw new Error('Ungültiger Mahlzeitentyp.');
    if(p.sourceDate!==null&&(p.type!=='warm'||!p.recipeId))throw new Error('Ungültige Resteverknüpfung.');
    plan[d]={type:p.type,recipeId:p.recipeId,text:p.text,portions:p.portions,note:p.note,sourceDate:p.sourceDate,...statusFields(p)};
  }
  for(const [d,p] of Object.entries(plan)){
    if(p.sourceDate!==null){
      const cook=plan[p.sourceDate];if(!cook||cook.type!=='cook'||cook.recipeId!==p.recipeId||add(p.sourceDate,1)!==d)throw new Error('Eine Verknüpfung zum Kochtag fehlt.');
    }
  }
  const imports={};
  if(data.version>=4){
    if(!plain(data.imports)||Object.keys(data.imports).length>20000)throw Error('Ungültige Importquittungen.');
    for(const [id,r] of Object.entries(data.imports))imports[id]=validateReceipt(id,r);
  }
  const a09=validateA09(data,ids,imports);
  return {version,recipes,plan,imports,shopping:data.version>=5?validateShopping(data.shopping,data.version===5):{},...a09,...validateCookArchive(data,a09.cooked)};
}
function linkedNext(plan,d){const next=plan[add(d,1)];return !!next&&next.sourceDate===d;}
function removeDay(state,d){const copy=clone(state);if(linkedNext(copy.plan,d))delete copy.plan[add(d,1)];delete copy.plan[d];return copy;}
function sameMeal(previous,entry){
  return !!previous&&['type','recipeId','text','portions','sourceDate','baguetteStatus'].every(k=>previous[k]===entry[k]);
}
function saveDay(state,d,entry,withNext){
  const copy=removeDay(state,d);
  if(!validDate(d))throw new Error('Ungültiger Tag.');
  const next=add(d,1);
  if(entry.type==='cook'&&withNext&&copy.plan[next])throw new Error('Der Folgetag ist bereits belegt. Bitte ändere die Planung dort oder deaktiviere das Aufwärmen.');
  const previous=state.plan[d];
  const same=sameMeal(previous,entry);
  copy.plan[d]={...entry};
  if(same&&previous.purchaseStatus)copy.plan[d].purchaseStatus=previous.purchaseStatus;
  if(entry.type==='cook'&&withNext){
    const warm=linkedNext(state.plan,d)?state.plan[next]:null;
    copy.plan[next]={type:'warm',recipeId:entry.recipeId,portions:null,text:warm?.text||'',note:warm?.note||'',sourceDate:d};
  }
  return validate(copy);
}
return {key,date,add,monday,isoWeek,initial,validate,clone,sameMeal,saveDay,removeDay,linkedNext,categories,units,version,recipeDefaults,validateRecipe,parseAmount,safeUrl,scaleIngredients,matchesRecipe,recipeIndex,averageRating,ratingValue,validImportId,validateReceipt,sortRecipes,cleanShoppingText,validShoppingWeek,validExtraId,validShoppingKey,validateExclusion,validateExtra,validateOverride,validateShopping,validDate,validateCooked,validLink,linkedRecipe,cookStats,cookStatistics,cookingHistory,automaticCook,archiveUntil,validateArchiveEntry,AUTO_COOK_START,setWish,confirmCook,removeCook,mealStatus,statusFields,setMealStatus,purchaseLabels,purchaseTarget,purchaseStatus,setPurchaseStatus,shoppingMeal,changedShoppingDays,markBringDays};
});
