(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.MealCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealImportCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
const TAB='Rezepteingang',FORMAT='wochenmenue-rezepte-v1',HEADER=['WOCHENMENUE-REZEPTEINGANG-1','Gericht','Rezeptdaten (JSON)','Quelle','Prüfhinweise'],MAX_ROWS=1000,MAX_BATCH=100,MAX_CELL=45000;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function normalize(p){
 if(!p||typeof p!=='object'||Array.isArray(p)||!C.validImportId(p.importId)||!(p.basePortions===null||Number.isInteger(p.basePortions)&&p.basePortions>=1&&p.basePortions<=24))throw Error('Ungültige Import-ID oder Basisportionen.');
 const warnings=p.warnings??[];
 if(!Array.isArray(warnings)||warnings.length>20||warnings.some(w=>typeof w!=='string'||!w.trim()||w.length>500))throw Error('Ungültige Prüfhinweise.');
 const {id,favorite,ratingA,ratingB,...r}=C.validateRecipe({...C.recipeDefaults(),...p,id:'import-'+p.importId,basePortions:p.basePortions??4,favorite:false,ratingA:null,ratingB:null});
 const result={importId:p.importId,...r,basePortions:p.basePortions,warnings:warnings.map(w=>w.trim())};
 if(JSON.stringify(result).length>MAX_CELL)throw Error('Ein Rezept überschreitet die maximale Größe.');
 return result;
}
async function digest(p){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(p)));
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
async function collect(items,errors=[]){
 const records=new Map(),bad=new Set();
 for(const item of items){
   try{
     const p=normalize(item.value);
     if(item.id!==undefined&&(item.id!==p.importId||item.name!==p.name))throw Error('ID oder Gerichtename stimmt nicht mit den Rezeptdaten überein.');
     if(bad.has(p.importId))continue;
     const prior=records.get(p.importId);
     if(prior){if(!eq(prior.proposal,p)){bad.add(p.importId);records.delete(p.importId);throw Error('Widersprüchliche Daten zur selben Import-ID: '+p.importId);}continue;}
     records.set(p.importId,{proposal:p,digest:await digest(p)});
   }catch(e){errors.push(item.label+': '+e.message);const id=item.id??item.value?.importId;if(C.validImportId(id)){bad.add(id);records.delete(id);}}
 }
 return {records:[...records.values()],errors};
}
async function parse(text){
 if(typeof text!=='string'||text.length>1000000)throw Error('Importtext zu groß.');
 // First preserve all valid JSON exactly. Only known clipboard wrappers may be
 // removed; never guess ingredient values, alter JSON escapes or extract arbitrary prose.
 let input=text.trim(),data,copyFormat='';
 const fence=input.match(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/i);
 if(fence){input=fence[1];copyFormat='Codeblock';}
 try{data=JSON.parse(input);}catch(e){
   // ChatGPT rich-text copies can contain HTML space entities at the start of
   // lines and Markdown hard-break backslashes at the end of each structural line.
   const lines=input.split(/\r?\n/),indent=/^[ \t]*(?:(?:\\*&#(?:x20|32);|&nbsp;)[ \t]*)+/i,hardBreak=/\\+[ \t]*$/;
   const entityLines=lines.filter(line=>indent.test(line)).length,breakLines=lines.filter(line=>hardBreak.test(line)).length;
   if(entityLines>=2||breakLines>=2){
     const repaired=lines.map(line=>line.replace(indent,' ').replace(hardBreak,'').replace(/^(\s*"sourceUrl"\s*:\s*")(https?)\\+:(\/\/)/i,'$1$2:$3')).join('\n');
     try{data=JSON.parse(repaired);copyFormat='ChatGPT-Kopierformat';}catch(err){}
   }
   if(data===undefined)throw Error('Das Rezeptpaket ist kein vollständiges JSON. Bitte in ChatGPT den gesamten JSON-Codeblock über „Kopieren“ kopieren und erneut einfügen.');
 }
 if(data?.format!==FORMAT||!Array.isArray(data.records)||!data.records.length||data.records.length>MAX_BATCH)throw Error('Erwartet wird ein Rezeptpaket im Format '+FORMAT+' mit 1–'+MAX_BATCH+' Rezepten.');
 const result=await collect(data.records.map((value,i)=>({value,id:undefined,label:'Rezept '+(i+1)})));
 return copyFormat?{...result,copyFormat}:result;
}
async function fromRows(rows){
 if(!Array.isArray(rows)||!eq(rows[0],HEADER))throw Error('Der Rezepteingang hat keine gültige Kopfzeile. Es wurde nichts übernommen.');
 if(rows.length>MAX_ROWS+1)throw Error('Der Rezepteingang ist größer als '+MAX_ROWS+' Zeilen. Bitte zunächst archivieren.');
 const items=[],errors=[];
 for(let i=1;i<rows.length;i++){
   const row=rows[i];if(!row?.length||row.every(v=>v===''))continue;
   try{
     if(!Array.isArray(row)||row.length<3||row.length>5||row.some(v=>typeof v!=='string'||v.startsWith('='))||row[2].length>MAX_CELL)throw Error('Ungültige Zellen oder Formel.');
     items.push({value:JSON.parse(row[2]),id:row[0],name:row[1],label:'Zeile '+(i+1)});
   }catch(e){errors.push('Zeile '+(i+1)+': '+e.message);items.push({value:null,id:row?.[0],label:'Zeile '+(i+1)});}
 }
 return collect(items,errors);
}
const nameKey=s=>s.normalize('NFKC').toLocaleLowerCase('de-DE').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function urlKey(s){
 if(!s)return '';
 try{const u=new URL(s);if(!C.safeUrl(s))return '';const host=u.hostname.toLowerCase().replace(/^www\./,'');const chef=host==='chefkoch.de'&&u.pathname.match(/^\/rezepte\/(\d+)(?:\/|$)/);if(chef)return host+'/rezepte/'+chef[1];for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||['fbclid','gclid','cmpscreen'].includes(k))u.searchParams.delete(k);u.searchParams.sort();return host+(u.port?':'+u.port:'')+u.pathname.replace(/\/+$/,'')+u.search;}catch(e){return '';}
}
function similar(a,b){return nameKey(a.name)===nameKey(b.name)||!!urlKey(a.sourceUrl)&&urlKey(a.sourceUrl)===urlKey(b.sourceUrl);}
function enrichable(state,candidate){
 const key=urlKey(candidate.sourceUrl);if(!key)return [];
 return state.recipes.filter(r=>r.id.startsWith('idea-')&&!r.ingredients.length&&urlKey(r.sourceUrl)===key&&!Object.values(state.imports).some(x=>x.recipeId===r.id));
}
function completeReference(old,draft){
 // Keep the existing personal name, known information and evaluations. Imported quantities
 // use their confirmed basis. Existing personal notes are retained, not silently replaced.
 const notes=[draft.notes,old.notes&&old.notes!==draft.notes?'Bisherige eigene Notizen:\n'+old.notes:''].filter(Boolean).join('\n\n');
 return C.validateRecipe({...draft,name:old.name,category:old.category,source:old.source||draft.source,sourcePage:old.sourcePage||draft.sourcePage,sourceUrl:old.sourceUrl,
   minutes:old.minutes!==null||old.activeMinutes!==null?old.minutes:draft.minutes,activeMinutes:old.minutes!==null||old.activeMinutes!==null?old.activeMinutes:draft.activeMinutes,
   notes,tags:[...new Set([...old.tags,...draft.tags])],favorite:old.favorite,ratingA:old.ratingA,ratingB:old.ratingB});
}
function inspect(records,state){
 return records.map(entry=>{
   const p=entry.proposal,receipt=Object.hasOwn(state.imports,p.importId)?state.imports[p.importId]:null;
   const existing=state.recipes.filter(r=>r.id==='import-'+p.importId||similar(r,p)).map(r=>r.name);
   const other=records.filter(x=>x!==entry&&similar(x.proposal,p)).map(x=>x.proposal.name);
   return {...entry,processed:receipt?receipt.digest===entry.digest?receipt.status:'changed':null,duplicates:[...new Set([...existing,...other])],idCollision:state.recipes.some(r=>r.id==='import-'+p.importId)};
 });
}
async function apply(state,entries,choice){
 if(!['accepted','dismissed'].includes(choice)||!entries.length||entries.length>MAX_BATCH)throw Error('Bitte 1–'+MAX_BATCH+' Vorschläge auswählen.');
 const steps=[];let next=C.validate(state);
 for(const entry of entries){
   const p=entry.proposal;
   const current=inspect([entry],next)[0];
   if(current.processed)throw Error('Dieser Vorschlag wurde bereits bearbeitet: '+p.name);
   const accept=choice==='accepted',base=Number(entry.basePortions);
   let accepted;
   if(accept){
     if(current.idCollision)throw Error('Gerichts-ID bereits vorhanden: '+p.name);
     if(!entry.enrichId&&(current.duplicates.length||entry.duplicates?.length)&&!entry.allowDuplicate)throw Error('Bitte mögliches Duplikat bewusst bestätigen: '+p.name);
     if(!Number.isInteger(base)||base<1||base>24)throw Error('Bitte Basisportionen prüfen: '+p.name);
     accepted=C.validateRecipe({...p,...entry.edited,id:'import-'+p.importId,basePortions:base,favorite:false,ratingA:null,ratingB:null});
     if(entry.enrichId){
       const old=enrichable(next,accepted).find(r=>r.id===entry.enrichId);
       if(!old||!accepted.ingredients.length)throw Error('Diesen Verweis kannst Du nicht mehr automatisch vervollständigen. Prüfe Quelle, Zutaten und aktuellen Stand.');
       accepted=completeReference(old,accepted);
       // The canonical import receipt requires import-<id>. Relink every planned use in
       // the same validated transaction; do not retain a second placeholder recipe.
       next.recipes=next.recipes.map(r=>r.id===old.id?accepted:r);
       for(const entry of Object.values(next.plan))if(entry.recipeId===old.id)entry.recipeId=accepted.id;
       // Preserve historical snapshots, including confirmations concurrently added offline.
       next.recipeLinks[old.id]=accepted.id;
       if(Object.hasOwn(next.wishes,old.id)){next.wishes[accepted.id]=next.wishes[old.id];delete next.wishes[old.id];}
     }else{
       if(!entry.allowDuplicate&&(next.recipes.some(r=>similar(r,accepted))||entries.some(other=>other!==entry&&similar({...other.proposal,...other.edited},accepted))))throw Error('Bitte mögliches Duplikat bewusst bestätigen: '+accepted.name);
       next.recipes.push(accepted);
     }
   }
   next.imports[p.importId]=C.validateReceipt(p.importId,{status:choice,digest:entry.digest,recipeId:accept?'import-'+p.importId:null,basePortions:accept?base:null,...(accept?{acceptedAt:new Date().toISOString(),contentDigest:await digest(accepted)}:{})});
   next=C.validate(next);steps.push(next);next=C.clone(next);
 }
 return steps;
}
return {TAB,FORMAT,HEADER,MAX_ROWS,MAX_BATCH,normalize,parse,fromRows,inspect,apply,urlKey,similar,enrichable};
});
