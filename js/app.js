(function(){
'use strict';
const C=window.MealCore,$=id=>document.getElementById(id), storageKey='unser-wochenmenue-v1';
const store=window.MealStorage.create(()=>window.localStorage,storageKey,C);
let state=store.data,selectedDate=null,selectedRecipe=null,returnToPlan=false,noticeTimer;
function storageBanner(message=''){
  $('storageBanner').textContent=message;
  $('storageBanner').hidden=!message;
  $('storageStatus').textContent=message||'Lokaler Speicher verfügbar. Sichere Deine Daten regelmäßig.';
  $('dataShortcut').textContent=message?'Speicher prüfen':'Lokal';
  $('export').textContent=store.problem&&store.rawAvailable?'Rohdaten exportieren':'Sicherung exportieren';
}
window.addEventListener('storage',e=>{if((e.key===storageKey||e.key===null)&&store.hasChanged())storageBanner(store.conflict);});
let week=C.monday(C.key(new Date()));
function announce(message,isError=false){const el=$('notice');clearTimeout(noticeTimer);el.textContent=message;el.hidden=false;el.classList.toggle('error',isError);if(!isError)noticeTimer=setTimeout(()=>el.hidden=true,5000)}
function persist(next,replace=false){try{state=store.save(next,replace);storageBanner();renderAll()}catch(e){storageBanner(e.message);announce(e.message,true);throw e}}
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
const df=new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'short',year:'numeric'}), dayFull=new Intl.DateTimeFormat('de-DE',{weekday:'long',day:'numeric',month:'long'}), weekdays=['Mo','Di','Mi','Do','Fr','Sa','So'];
function recipe(id){return state.recipes.find(r=>r.id===id)}
function showView(view){for(const v of ['week','recipe','data']){$(v+'View').hidden=v!==view;const b=document.querySelector('[data-view="'+v+'"]');if(v===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}window.scrollTo(0,0)}
function renderWeek(){
 const w=C.isoWeek(week), end=C.add(week,6), dates=Array.from({length:7},(_,i)=>C.add(week,i)), count=dates.filter(d=>state.plan[d]).length, cooks=dates.filter(d=>state.plan[d]?.type==='cook').length;
 $('weekLabel').textContent='KW '+w.week+' · '+w.year;$('weekDates').textContent=df.format(C.date(week))+' – '+df.format(C.date(end));
 $('weekSummary').replaceChildren(node('strong','',count+' von 7 Tagen geplant'),node('span','',cooks+' '+(cooks===1?'Kochtag':'Kochtage')));
 $('days').replaceChildren();dates.forEach((d,i)=>{
   const p=state.plan[d], r=p&&recipe(p.recipeId), b=node('button','day'+(!p?' empty':p.type==='warm'?' warm':'')+(d===C.key(new Date())?' is-today':''));
   b.type='button';b.dataset.date=d;const box=node('span','datebox');box.append(node('small','',weekdays[i]),node('strong','',String(C.date(d).getDate())));
   const title=!p?'Gericht einplanen':r?r.name:p.text||({warm:'Reste aufwärmen',out:'Auswärts essen',free:'Keine eigene Zubereitung'}[p.type]||'Kochen');
   let detail=!p?'Noch offen':p.type==='cook'?'Kochen · '+p.portions+' Portionen'+(r?.minutes?' · '+r.minutes+' Min.':''):p.type==='warm'?'Aufwärmen'+(p.sourceDate?' · vom Vortag':''):p.type==='out'?'Auswärts':'Kein Kochtag';
   const info=node('span','meal-info');info.append(node('span','meal-title',title),node('span','meal-detail',detail));if(p?.note)info.append(node('span','note',p.note));
   const arrow=node('span','row-action',p?'›':'+');arrow.setAttribute('aria-hidden','true');b.append(box,info,arrow);b.setAttribute('aria-label',dayFull.format(C.date(d))+': '+title+', '+detail);b.addEventListener('click',()=>openPlan(d));$('days').append(b);
 });
}
function renderRecipes(){
 const q=$('recipeSearch').value.toLocaleLowerCase('de-DE').trim();const list=state.recipes.filter(r=>[r.name,r.category,r.source].some(t=>t.toLocaleLowerCase('de-DE').includes(q))).sort((a,b)=>a.name.localeCompare(b.name,'de'));
 $('recipes').replaceChildren();if(!list.length){$('recipes').append(node('p','empty-state',q?'Keine passenden Gerichte gefunden.':'Lege Dein erstes Gericht an.'));return}
 for(const r of list){const b=node('button','recipe-card');b.type='button';const info=node('div','');info.append(node('strong','',r.name),node('p','',r.category+(r.minutes?' · '+r.minutes+' Min.':'')));if(r.source)info.append(node('p','',r.source));b.append(info,node('span','row-action','›'));b.addEventListener('click',()=>openRecipe(r.id,false));$('recipes').append(b)}
}
function renderAll(){renderWeek();renderRecipes()}
function setError(id,msg=''){const e=$(id);e.textContent=msg;e.hidden=!msg}
function fillRecipeSelect(id){const select=$('planRecipe');select.replaceChildren();const blank=node('option','','Bitte wählen');blank.value='';select.append(blank);for(const r of [...state.recipes].sort((a,b)=>a.name.localeCompare(b.name,'de'))){const o=node('option','',r.name);o.value=r.id;select.append(o)}select.value=id||''}
function planFields(){const t=$('mealType').value;$('recipeField').hidden=t!=='cook'&&t!=='warm';$('customField').hidden=t==='cook';$('cookField').hidden=t!=='cook';$('planRecipe').required=t==='cook';$('planRecipe').disabled=t!=='cook'&&t!=='warm';$('planText').disabled=t==='cook';$('portions').required=t==='cook';$('portions').disabled=t!=='cook';const d=C.add(selectedDate,1),p=state.plan[d],blocked=!!p&&p.sourceDate!==selectedDate;$('nextWarm').disabled=blocked;if(blocked)$('nextWarm').checked=false;$('nextHint').textContent=blocked?'Der Folgetag ist bereits belegt und bleibt unverändert.':'Folgetag: '+dayFull.format(C.date(d))+' (auch über die Wochengrenze).'}
function openPlan(d){selectedDate=d;const p=state.plan[d];$('planTitle').textContent=dayFull.format(C.date(d));$('mealType').value=p?.type||'cook';fillRecipeSelect(p?.recipeId);$('planText').value=p?.text||'';$('portions').value=p?.portions||4;$('nextWarm').checked=p?C.linkedNext(state.plan,d):true;$('planNote').value=p?.note||'';$('removePlan').hidden=!p;setError('planError');planFields();$('planDialog').showModal()}
$('mealType').addEventListener('change',planFields);
$('planForm').addEventListener('submit',e=>{e.preventDefault();const type=$('mealType').value;let r=type==='cook'||type==='warm'?$('planRecipe').value||null:null;const previous=state.plan[selectedDate];let sourceDate=null;if(type==='warm'&&previous?.sourceDate&&previous.recipeId===r)sourceDate=previous.sourceDate;const entry={type,recipeId:r,text:type==='cook'?'':$('planText').value.trim(),portions:type==='cook'?Number($('portions').value):null,note:$('planNote').value.trim(),sourceDate};try{persist(C.saveDay(state,selectedDate,entry,type==='cook'&&$('nextWarm').checked));$('planDialog').close();announce('Wochenplan gespeichert.')}catch(err){setError('planError',err.message)}});
$('removePlan').addEventListener('click',()=>{if(!confirm(C.linkedNext(state.plan,selectedDate)?'Kochtag und verknüpften Aufwärmtag löschen?':'Diesen Eintrag löschen?'))return;try{persist(C.removeDay(state,selectedDate));$('planDialog').close();announce('Eintrag gelöscht.')}catch(e){setError('planError',e.message)}});
function openRecipe(id,fromPlan){selectedRecipe=id;returnToPlan=fromPlan;const r=recipe(id);$('recipeTitle').textContent=r?'Gericht bearbeiten':'Neues Gericht';$('recipeName').value=r?.name||'';$('recipeCategory').value=r?.category||'Sonstiges';$('recipeTime').value=r?.minutes??'';$('recipeSource').value=r?.source||'';$('removeRecipe').hidden=!r;setError('recipeError');$('recipeDialog').showModal()}
function id(){return typeof crypto?.randomUUID==='function'?crypto.randomUUID():'r-'+Date.now()+'-'+Math.random().toString(36).slice(2)}
$('recipeForm').addEventListener('submit',e=>{e.preventDefault();const name=$('recipeName').value.trim();if(!name){setError('recipeError','Bitte gib einen Namen ein.');return}const r={id:selectedRecipe||id(),name,category:$('recipeCategory').value,minutes:$('recipeTime').value?Number($('recipeTime').value):null,source:$('recipeSource').value.trim()};let next=C.clone(state);if(selectedRecipe)next.recipes=next.recipes.map(item=>item.id===selectedRecipe?r:item);else next.recipes.push(r);try{persist(C.validate(next));$('recipeDialog').close();if(returnToPlan)fillRecipeSelect(r.id);announce('Gericht gespeichert.')}catch(err){setError('recipeError',err.message)}});
$('removeRecipe').addEventListener('click',()=>{if(Object.values(state.plan).some(p=>p.recipeId===selectedRecipe)){setError('recipeError','Das Gericht wird noch im Wochenplan verwendet. Entferne zuerst die zugehörigen Einträge.');return}if(!confirm('Dieses Gericht löschen?'))return;try{let next=C.clone(state);next.recipes=next.recipes.filter(r=>r.id!==selectedRecipe);persist(C.validate(next));$('recipeDialog').close();announce('Gericht gelöscht.')}catch(e){setError('recipeError',e.message)}});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));$('dataShortcut').addEventListener('click',()=>showView('data'));$('newRecipe').addEventListener('click',()=>openRecipe(null,false));$('addFromPlan').addEventListener('click',()=>openRecipe(null,true));$('recipeSearch').addEventListener('input',renderRecipes);
$('prev').addEventListener('click',()=>{week=C.add(week,-7);renderWeek()});$('next').addEventListener('click',()=>{week=C.add(week,7);renderWeek()});$('today').addEventListener('click',()=>{week=C.monday(C.key(new Date()));renderWeek()});
$('export').addEventListener('click',()=>{try{const backup=store.backup();const blob=new Blob([backup.content],{type:backup.raw?'text/plain':'application/json'});const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='wochenmenue-'+(backup.raw?'rohdaten-':'')+C.key(new Date())+(backup.raw?'.txt':'.json');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);announce(backup.raw?'Rohdaten gerettet. Diese Datei ist keine geprüfte JSON-Sicherung.':'Sicherung erstellt.')}catch(e){announce(e.message,true)}});
$('import').addEventListener('click',()=>$('importFile').click());$('importFile').addEventListener('change',async()=>{const f=$('importFile').files[0];$('importFile').value='';if(!f)return;try{if(f.size>10000000)throw new Error('Die Datei ist größer als 10 MB.');const next=C.validate(JSON.parse(await f.text()));if(!confirm('Die Sicherung enthält '+next.recipes.length+' Gerichte und '+Object.keys(next.plan).length+' geplante Tage. Sie ersetzt die lokalen Daten vollständig. Fortfahren?'))return;persist(next,true);announce('Sicherung importiert.')}catch(e){announce('Import fehlgeschlagen: '+e.message,true)}});
renderAll();storageBanner(store.problem);
})();
