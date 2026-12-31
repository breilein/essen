(function(){
'use strict';
const C=window.MealCore,$=id=>document.getElementById(id), storageKey='unser-wochenmenue-v1';
const S=window.MealSyncCore,E=window.MealSyncEngine,I=window.MealInspiration;
const store=window.MealStorage.create(()=>window.localStorage,storageKey,C,S);
let sync,shopping,recipeImporter;
let state=store.data,selectedDate=null,selectedRecipe=null,returnToPlan=false,returnToWeek=null,recipeSnapshot='',recipeSaving=false,noticeTimer,selectedIdea=null;
function storageBanner(message=''){
  $('storageBanner').textContent=message;
  $('storageBanner').hidden=!message;
  $('storageStatus').textContent=message||'Lokaler Speicher verfügbar. Sichere Deine Daten regelmäßig.';
  $('dataShortcut').title=message?'Daten & App – Speicher prüfen':'Daten & App – Lokal';$('dataShortcut').setAttribute('aria-label',$('dataShortcut').title);
  $('export').textContent=store.problem&&store.rawAvailable?'Rohdaten exportieren':'Sicherung exportieren';
}
window.addEventListener('storage',e=>{if((e.key===storageKey||e.key===null)&&store.hasChanged())storageBanner(store.conflict);});
let week=C.monday(C.key(new Date())),showPast=false,activeView='week';
function announce(message,isError=false){const el=$('notice');clearTimeout(noticeTimer);el.textContent=message;el.hidden=false;el.classList.toggle('error',isError);if(!isError)noticeTimer=setTimeout(()=>el.hidden=true,5000)}
let generation=0;
const backupKey='wochenmenue-backup-reminder-v1';
function updateReminder(action='read'){
 try{
   const now=Date.now();
   let mark=JSON.parse(localStorage.getItem(backupKey)||'null');
   if(!Number.isFinite(mark?.since)||mark.since>now)mark={since:now,dirty:false};
   if(action==='export')mark={since:now,dirty:false};
   if(action==='changed')mark.dirty=true;
   if(action!=='read')localStorage.setItem(backupKey,JSON.stringify(mark));
   $('backupReminder').hidden=!!store.problem||!mark.dirty||now-mark.since<30*86400000;
 }catch(e){$('backupReminder').hidden=true;}
}
$('backupNow').addEventListener('click',()=>$('export').click());
window.addEventListener('storage',e=>{if(e.key===backupKey)updateReminder();});
async function storeState(next,replace=false,meta=store.sync,idleOnly=false){
 const expected=generation;
 const write=()=>{
   if(expected!==generation||idleOnly&&document.querySelector('dialog[open]'))throw Error('Der Datenstand oder offene Eingaben haben sich verändert. Bitte erneut versuchen.');
   const previous=state,oldNames=[personName('A'),personName('B')];
   const saved=store.save(next,replace,meta),changed=!S.eq(previous,saved);
   if(changed){state=saved;updateReminder('changed');}
   generation++;storageBanner();renderNameLabels();
   if(changed||!S.eq(oldNames,[personName('A'),personName('B')]))renderActive();
   else if(activeView==='recipe'&&!$('recipeOwnPanel').hidden&&$('recipeUseFilter').value==='recent')renderRecipes();
   refreshOpenSuggestions();sync?.render();
 };
 // All writes from installed same-origin app tabs share the same lock in browsers that support Web Locks.
 if(navigator.locks)await navigator.locks.request(storageKey+'-write',write);else write();
}
async function persist(next,replace=false,protectedDays=[]){try{
 const meta=store.sync;
 if(meta){const updated=E.enqueue(meta,next,sync.eventMeta(meta.device),protectedDays);await storeState(S.project(updated).data,replace,updated);sync.schedule();}
 else await storeState(next,replace,null);
 }catch(e){storageBanner(e.message);announce(e.message,true);throw e}}
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
const df=new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'short',year:'numeric'}), dayFull=new Intl.DateTimeFormat('de-DE',{weekday:'long',day:'numeric',month:'long'}), weekdays=['Mo','Di','Mi','Do','Fr','Sa','So'];
const mealTypes={cook:'🍳 Kochen',warm:'♨️ Aufwärmen / Reste',out:'🍽️ Auswärts essen',baguette:'🥖 Baguette',free:'➖ Keine eigene Zubereitung'};
const categoryIcons={'Sonstiges':'🍴','Fleisch':'🍗','Fisch':'🐟','Vegetarisch':'🥦','Vegan':'🌱','Nudeln':'🍝','Reis & Getreide':'🍚','Kartoffeln':'🥔','Suppen & Eintöpfe':'🍲','Auflauf':'🧀','Salat':'🥗'};
let indexedState=null,index=null,indexedDay=null;
function getRecipeIndex(){const today=C.key(new Date());if(indexedState!==state||indexedDay!==today){indexedState=state;indexedDay=today;index=C.recipeIndex(state,today);}return index;}
function recipe(id){return getRecipeIndex().get(id)}
function recipeStatus(r){return node('span','recipe-ingredient-status'+(r.ingredients.length?'':' missing'),r.ingredients.length?'📋 Zutaten vorhanden':'⚠️ Zutaten fehlen');}
function preparationText(parent,text){
 parent.replaceChildren();
 const lines=String(text||'').trim().split(/\r?\n/);
 if(!String(text||'').trim()){parent.append(node('p','hint','Noch keine Zubereitung hinterlegt.'));return;}
 // Preserve original wording. Detect deliberately numbered steps only; never invent instructions.
 let list=null;
 for(const line of lines){
   if(!line.trim()){list=null;continue;}
   const step=line.match(/^\s*(\d+)[.)]\s+(.+)$/);
   if(step){if(!list){list=node('ol','recipe-steps');list.start=Number(step[1]);parent.append(list);}const li=node('li','',step[2]);li.value=Number(step[1]);list.append(li);}
   else{list=null;parent.append(node('p','recipe-paragraph',line));}
 }
}
function dayDetails(date,kind,title,content,opened){const details=node('details','day-details');details.dataset.detail=date+':'+kind;details.open=opened.has(details.dataset.detail);details.append(node('summary','',title),content);return details;}
const personName=key=>sync?.nameFor(key)||('Person '+(key==='A'?'1':'2'));
function showView(view){activeView=view;for(const v of ['week','recipe','shopping','history','data']){$(v+'View').hidden=v!==view;const b=document.querySelector('[data-view="'+v+'"]');if(v===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}if(view==='recipe')showRecipeTab(false);else renderActive();window.scrollTo(0,0)}
function renderWeek(){
 const today=C.key(new Date()),w=C.isoWeek(week), end=C.add(week,6), dates=Array.from({length:7},(_,i)=>C.add(week,i)).filter(d=>showPast||d>=today), count=dates.filter(d=>state.plan[d]).length, cooks=dates.filter(d=>state.plan[d]?.type==='cook').length;
 $('weekLabel').textContent='KW '+w.week+' · '+w.year;$('weekDates').textContent=df.format(C.date(week))+' – '+df.format(C.date(end));
 $('weekSummary').replaceChildren(node('strong','',count+' von '+dates.length+' angezeigten Tagen geplant'),node('span','',cooks+' '+(cooks===1?'geplanter Kochtag':'geplante Kochtage')));
 const opened=new Set([...$('days').querySelectorAll('details[open]')].map(x=>x.dataset.detail));
 $('days').replaceChildren();dates.forEach((d,i)=>{
   const today=C.key(new Date()),past=d<today,p=state.plan[d],r=p&&recipe(p.recipeId),card=node('article','day'+(!p?' empty':p.type==='warm'?' warm':'')+(d===today?' is-today':'')+(past?' past':'')),b=node('button','day-main');
   card.dataset.date=d;card.dataset.meal=p?.type||'open';b.type='button';b.dataset.date=d;
   const head=node('div','day-head'),hasRecipe=!!r&&['cook','warm'].includes(p.type),box=node('button','datebox'+(hasRecipe?' day-recipe-link':' day-date-plan'));
   box.type='button';
   if(hasRecipe){const icon=node('span','day-recipe-icon','📖✏️');icon.setAttribute('aria-hidden','true');box.append(icon);box.setAttribute('aria-label','Gericht bearbeiten: '+r.name+' · '+dayFull.format(C.date(d)));box.title='Gericht bearbeiten';box.addEventListener('click',()=>{showView('recipe');returnToWeek=d;openRecipe(r.id,false);});}
   else{box.setAttribute('aria-label',dayFull.format(C.date(d))+' planen');box.addEventListener('click',()=>openPlan(d));}
   box.append(node('small','',weekdays[(C.date(d).getDay()+6)%7]),node('strong','',C.date(d).getDate()+'.'+(C.date(d).getMonth()+1)+'.'));
   const title=!p?'Gericht einplanen':r?r.name:p.text||({warm:'Reste aufwärmen',out:'Auswärts essen',free:'Keine eigene Zubereitung',baguette:'Baguette'}[p.type]||'Kochen');
   let detail=!p?'Noch offen':mealTypes[p.type]+(p.type==='cook'?' · '+p.portions+' Portionen'+(r?.minutes?' · '+r.minutes+' Min.':''):p.type==='warm'&&p.sourceDate?' · vom Vortag':'');
   const info=node('span','meal-info');info.append(node('span','meal-title',title),node('span','meal-detail'+(p?' meal-'+p.type:''),detail));if(p&&['cook','warm'].includes(p.type)){if(!r?.ingredients.length)info.append(node('span','recipe-ingredient-status missing','⚠️ Zutaten fehlen'));if(r&&!r.notes.trim())info.append(node('span','recipe-ingredient-status missing','⚠️ Rezept fehlt'));}if(p?.note)info.append(node('span','note',p.note));const cooked=state.cooked[d]||C.automaticCook(state,d,today);if(cooked)info.append(node('span','day-badge cooked-badge',(cooked.source==='auto'?'Automatisch erfasst: ':'✓ Gekocht: ')+cooked.name));else if(state.cookSkipped[d])info.append(node('span','day-badge','Nicht gezählt'));else if(past)info.append(node('span','day-badge',p?'Vergangen · geplant':'Vergangen · offen'));
   const arrow=node('span','row-action',p?'›':'+');arrow.setAttribute('aria-hidden','true');b.append(info);if(!p)b.append(arrow);b.setAttribute('aria-label',dayFull.format(C.date(d))+': '+title+', '+detail+(r&&['cook','warm'].includes(p.type)?(r.ingredients.length?', Zutaten vorhanden':', Zutaten fehlen'):'')+(cooked?', Gekocht: '+cooked.name:past?(p?', Vergangen, geplant':', Vergangen und offen'):''));b.addEventListener('click',()=>openPlan(d));head.append(box,b);if(p){const badge=purchaseBadge(d);head.classList.add('has-purchase');head.append(badge);}card.append(head);
   if(r&&['cook','warm'].includes(p.type)){
     const actions=node('div','day-recipe-actions'),source=p.type==='warm'&&p.sourceDate?state.plan[p.sourceDate]:null;
     const linked=source?.type==='cook'&&source.recipeId===r.id,portions=p.type==='cook'?p.portions:linked?source.portions:r.basePortions;
     if(r.ingredients.length){const ul=node('ul','scale-list');showAmounts(ul,C.scaleIngredients(r.ingredients,r.basePortions,portions));actions.append(dayDetails(d,'ingredients','🥕 Zutaten für '+portions+' '+(p.type==='warm'?(linked?'Portionen (Kochtag)':'Basisportionen'):'Portionen'),ul,opened));}
     if(r.notes.trim()||r.sourceUrl){const content=node('div','recipe-reading');if(r.notes.trim())preparationText(content,r.notes);if(r.sourceUrl&&C.safeUrl(r.sourceUrl)){const link=node('a','recipe-link','Originalrezept öffnen');link.href=r.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';content.append(link);}actions.append(dayDetails(d,'recipe','📖 Rezept / Zubereitung',content,opened));}
     if(actions.childElementCount)card.append(actions);
   }
   if(p&&C.mealStatus[p.type]){
     const def=C.mealStatus[p.type],group=statusOptions(p.type,'day-status-'+d,p[def.key]);
     group.classList.add('day-status');
     group.addEventListener('change',async e=>{if(e.target.tagName==='SELECT'?!e.target.value:!e.target.checked)return;group.disabled=true;try{await persist(C.setMealStatus(state,d,e.target.value,p.type));announce('Status gespeichert.');}catch(err){announce(err.message,true);renderWeek();}});
     card.append(group);
   }
   $('days').append(card);
 });
}
// Status is shared by a linked cooking and reheating day.
const purchaseLines={notSent:['nicht bei','bring!'],sent:['bereits bei','bring!'],without:['ohne','bring!'],purchased:['eingekauft']};
let purchaseDate=null;
function purchaseBadge(d){
 const value=C.purchaseStatus(state,d),badge=node('button','purchase-badge purchase-'+value);badge.type='button';
 badge.setAttribute('aria-label','Einkaufsstatus: '+C.purchaseLabels[value]+' ändern');
 for(const line of purchaseLines[value])badge.append(node('span','',line));
 badge.addEventListener('click',()=>{purchaseDate=d;$('purchaseDay').textContent=dayFull.format(C.date(d))+(C.purchaseTarget(state,d)!==d?' · Status des Kochtags':'');$('purchaseValue').value=C.purchaseStatus(state,d);$('purchaseDialog').showModal();});return badge;
}
$('purchaseForm').addEventListener('submit',async e=>{e.preventDefault();try{await persist(C.setPurchaseStatus(state,purchaseDate,$('purchaseValue').value));$('purchaseDialog').close();announce('Einkaufsstatus gespeichert.');}catch(err){announce(err.message,true);}});
const suggestions=window.MealSuggestions;
let proposal=null,proposalGeneration=-1,proposalBusy=false,proposalVariant=0;
const selectedSuggestionDays=()=>[...$('suggestDays').querySelectorAll('input:checked')].map(e=>e.value);
function existingMeal(d){const p=state.plan[d];return p?(recipe(p.recipeId)?.name||p.text||mealTypes[p.type]):'Noch offen';}
function renderSuggestionDays(keep=[]){
 const today=C.key(new Date()),last=C.add(today,6);$('suggestWeek').textContent=df.format(C.date(today))+' – '+df.format(C.date(last));
 $('suggestDays').replaceChildren();
 for(const d of suggestions.rollingDays(today)){
  const label=node('label','suggest-day check'),check=node('input'),body=node('span'),lock=suggestions.lockReason(state,d,today);
  const dependency=!lock&&C.linkedNext(state.plan,d)?' · Aufwärmtag '+dayFull.format(C.date(C.add(d,1)))+' mit auswählen':'';
  check.type='checkbox';check.value=d;check.dataset.date=d;check.disabled=!!lock;check.checked=!lock&&keep.includes(d);
  body.append(node('strong','',dayFull.format(C.date(d))),node('span','',existingMeal(d)),node('span','hint',(lock||(state.plan[d]?C.purchaseLabels[C.purchaseStatus(state,d)]:'Frei'))+dependency));
  label.append(check,body);$('suggestDays').append(label);
 }
}
function suggestionSelection(){
 const chosen=selectedSuggestionDays(),today=C.key(new Date());
 // Checked days must remain deselectable, even if a change made them invalid.
 for(const e of $('suggestDays').querySelectorAll('input'))e.disabled=proposalBusy||(!e.checked&&(!!suggestions.lockReason(state,e.value,today)||chosen.length>=2));
 const current=!!proposal&&proposalGeneration===generation&&proposal.today===today&&JSON.stringify(proposal.selected)===JSON.stringify(chosen);
 let status=chosen.length+' von maximal 2 Tagen ausgewählt';
 if(current)status+=proposal.unfilled.length?' · '+(chosen.length-proposal.unfilled.length)+' von '+chosen.length+' Tagen befüllbar. Auswahl oder Zeitlimit ändern.':' · Vorschläge bereit.';
 $('suggestSelection').textContent=status;
 $('suggestMaxTime').disabled=proposalBusy;$('suggestLeftovers').disabled=proposalBusy;
 document.querySelector('[data-close="suggestDialog"]').disabled=proposalBusy;
 $('suggestGenerate').disabled=proposalBusy||!chosen.length;
 $('suggestApply').disabled=proposalBusy||!current||!!proposal.unfilled.length;
 $('suggestAlternative').disabled=proposalBusy||!current||proposal.alternativeCount<2;
}
function renderSuggestions(){
 if(proposalBusy)return;
 setError('suggestError');proposal=null;$('suggestRows').replaceChildren();
 const today=C.key(new Date()),chosen=selectedSuggestionDays();
 if(!chosen.length){$('suggestSummary').textContent='Wähle einen oder zwei Tage. Die Vorschläge erscheinen automatisch.';suggestionSelection();return;}
 try{
 const draft=suggestions.generateSelected(state,today,chosen,{maxMinutes:Number($('suggestMaxTime').value)||null,leftovers:$('suggestLeftovers').checked,variant:proposalVariant});
 $('suggestSummary').textContent=draft.unfilled.length
   ?(draft.eligibleCount?'Nicht für alle gewählten Tage ein anderes passendes Gericht gefunden. Ändere die Tage oder das Zeitlimit.':'Keine Gerichte mit Zutaten'+(draft.options.maxMinutes?' innerhalb des gewählten Zeitlimits':'')+' gefunden. '+(draft.options.maxMinutes?'Ändere das Zeitlimit.':'Ergänze Zutaten in der Sammlung.'))
   :'Prüfe die Vorschläge und bestätige die Änderungen.';
 for(const g of draft.groups){
  const r=recipe(g.recipeId),row=node('article','suggest-row');
  row.append(node('span','suggest-date',dayFull.format(C.date(g.date))),node('p','hint','Bisher: '+existingMeal(g.date)),node('strong','','Neu: '+r.name),node('span','hint',categoryIcons[r.category]+' '+r.category+' · '+g.portions+' Portionen'));
  if(g.warmDate)row.append(node('p','hint',dayFull.format(C.date(g.warmDate))+' · Bisher: '+existingMeal(g.warmDate)+' · Neu: ♨️ Aufwärmen / Reste'));
  const details=node('details'),reason=node('ul');details.append(node('summary','','Warum dieses Gericht?'));for(const t of g.reasons)reason.append(node('li','',t));details.append(reason);row.append(details);$('suggestRows').append(row);
 }
 proposal=draft;proposalGeneration=generation;
 }catch(e){$('suggestRows').replaceChildren();setError('suggestError',e.message);$('suggestSummary').textContent='Die Auswahl kann noch nicht vollständig geplant werden.';}
 suggestionSelection();
}
function resetSuggestionVariant(){proposalVariant=0;renderSuggestions();}
function refreshOpenSuggestions(){
 if(!$('suggestDialog').open||proposalBusy)return;
 const chosen=selectedSuggestionDays();
 renderSuggestionDays(chosen);
 if(selectedSuggestionDays().length!==chosen.length){
  // Never silently reduce a two-day draft to a one-day proposal after midnight
  // or after a newly protected day appears.
  renderSuggestionDays();resetSuggestionVariant();
  setError('suggestError','Datum oder Planung haben sich geändert. Bitte wähle die Tage erneut aus.');
 }else resetSuggestionVariant();
}
$('weekSuggestions').addEventListener('click',()=>{if(proposalBusy)return;renderSuggestionDays();resetSuggestionVariant();$('suggestDialog').showModal();$('suggestDialog').scrollTop=0;});
$('suggestGenerate').addEventListener('click',resetSuggestionVariant);
$('suggestAlternative').addEventListener('click',()=>{if(proposalBusy||!proposal||proposal.alternativeCount<2)return;proposalVariant=(proposalVariant+1)%proposal.alternativeCount;renderSuggestions();});
for(const key of ['suggestMaxTime','suggestLeftovers'])$(key).addEventListener('change',resetSuggestionVariant);
$('suggestDays').addEventListener('change',resetSuggestionVariant);
$('suggestApply').addEventListener('click',async()=>{
 if(proposalBusy||!proposal)return;setError('suggestError');
 try{
  if(proposalGeneration!==generation||proposal.today!==C.key(new Date())||store.hasChanged())throw Error('Der Datenstand oder Tag hat sich geändert. Bitte neu berechnen (bei anderem Fenster App neu laden).');
  const next=suggestions.applySelected(state,proposal.today,selectedSuggestionDays(),proposal.groups,proposal.options);
  if(proposal.selected.some(d=>state.plan[d])&&!confirm('Die bisherige Planung der ausgewählten Tage durch die Vorschläge ersetzen?'))return;
  proposalBusy=true;suggestionSelection();await persist(next,false,proposal.selected);$('suggestDialog').close();announce('Ausgewählte Wochenvorschläge wurden eingeplant.');
 }catch(e){setError('suggestError',e.message);}
 finally{proposalBusy=false;suggestionSelection();}
});
$('suggestDialog').addEventListener('cancel',e=>{if(proposalBusy)e.preventDefault();});
function statusOptions(type,name,value){
 const def=C.mealStatus[type],group=node('fieldset','meal-status'+(type==='out'?' reservation-status':'')),legend=node('legend','',type==='baguette'?'Baguette'+(value?'':' · Status offen'):'Reservierung');group.append(legend);
 if(type==='out'){
   const select=node('select');select.name=name;select.setAttribute('aria-label','Reservierung');
   const placeholder=node('option','','Bitte auswählen');placeholder.value='';placeholder.disabled=true;select.append(placeholder);
   for(const [key,label] of Object.entries(def.options)){const option=node('option','',label);option.value=key;select.append(option);}
   select.value=value||'';group.append(select);return group;
 }
 for(const [key,label] of Object.entries(def.options)){const l=node('label','meal-status-option'),input=node('input');input.type='radio';input.name=name;input.value=key;input.checked=value===key;l.append(input,node('span','',label));group.append(l);}
 return group;
}
function planStatus(type,value){
 const container=$('planStatus');container.replaceChildren();if(C.mealStatus[type])container.append(statusOptions(type,'plan-meal-status',value));
}
const RECIPE_PAGE=60;
let recipeLimit=RECIPE_PAGE,recipeRender=null;
function renderNameLabels(){
 $('wishFilterA').textContent='Wünsche '+personName('A');$('wishFilterB').textContent='Wünsche '+personName('B');$('wishLabelA').textContent='Wunsch '+personName('A');$('wishLabelB').textContent='Wunsch '+personName('B');
}
function renderRecipes(more=false){
 if(activeView!=='recipe'||$('recipeOwnPanel').hidden)return;
 const q=$('recipeSearch').value.trim(),category=$('recipeFilter').value,use=$('recipeUseFilter').value;
 const filters=JSON.stringify([q,category,use,C.key(new Date())]),names=JSON.stringify([personName('A'),personName('B')]);
 const times=use==='recent'?store.importTimes:{};
 const same=recipeRender?.state===state&&recipeRender.filters===filters&&recipeRender.names===names&&S.eq(recipeRender.times,times);
 if(recipeRender?.filters!==filters)recipeLimit=RECIPE_PAGE;
 if(same&&more!==true)return;
 if(more===true)recipeLimit+=RECIPE_PAGE;
 const list=same?recipeRender.list:getRecipeIndex().find(q,category,use,times);
 const offset=same&&more===true?recipeRender.visible:0,visible=Math.min(recipeLimit,list.length);
 recipeRender={state,filters,names,times,list,visible};
 const count=list.length===state.recipes.length?list.length+' Gerichte':list.length+' von '+state.recipes.length+' Gerichten';
 $('recipeCount').textContent=count+(visible<list.length?' · '+visible+' angezeigt':'');
 $('recipeMore').hidden=visible>=list.length;
 if(!offset)$('recipes').replaceChildren();
 if(!list.length){$('recipes').append(node('p','empty-state',state.recipes.length?'Keine passenden Gerichte gefunden.':'Lege Dein erstes Gericht an.'));return}
 const counts=getRecipeIndex().statistics(),fragment=document.createDocumentFragment();
 for(const r of list.slice(offset,visible)){
   const b=node('button','recipe-card');b.type='button';const info=node('div','');
   const meta=[categoryIcons[r.category]+' '+r.category,r.basePortions+' Basisportionen'];if(r.minutes)meta.push(r.minutes+' Min. gesamt');else if(r.activeMinutes)meta.push(r.activeMinutes+' Min. aktiv');
   if(r.ingredients.length)meta.push(r.ingredients.length+' '+(r.ingredients.length===1?'Zutat':'Zutaten'));
   info.append(node('strong','',r.name),node('p','',meta.join(' · ')),recipeStatus(r));
   if(r.source||r.sourcePage)info.append(node('p','',[r.source,r.sourcePage?'S. '+r.sourcePage:''].filter(Boolean).join(' · ')));
   const labels=r.tags;
   const w=state.wishes[r.id];if(w?.A||w?.B)info.append(node('p','recipe-rating','Wunsch: '+[w.A?personName('A'):null,w.B?personName('B'):null].filter(Boolean).join(' · ')));const stats=counts.get(r.id);const cookLine=node('p','recipe-cook-stats'),badge=node('span','cook-count'+(stats?.count?'':' cook-zero'),'🍳 '+(stats?.count||0)+'× gekocht');cookLine.append(badge,node('span','',stats?.last?'Zuletzt: '+C.date(stats.last).toLocaleDateString('de-DE'):'Noch nicht erfasst'));info.append(cookLine);
    const avg=C.averageRating(r);if(r.ratingA!==null||r.ratingB!==null)info.append(node('p','recipe-rating',personName('A')+': '+(r.ratingA??'–')+' · '+personName('B')+': '+(r.ratingB??'–')+(avg===null?'':' · Ø '+formatAmount.format(avg)+'/10')));
   if(labels.length){const tags=node('div','recipe-tags');for(const tag of labels.slice(0,6))tags.append(node('span','recipe-tag',tag));if(labels.length>6)tags.append(node('span','recipe-tag','+'+(labels.length-6)));info.append(tags)}
   b.append(info,node('span','row-action','›'));b.addEventListener('click',()=>openRecipe(r.id,false));
   const item=node('div','recipe-item'),heart=node('button','favorite-button',r.favorite?'❤️':'♡');heart.type='button';heart.setAttribute('aria-pressed',String(r.favorite));heart.setAttribute('aria-label',(r.favorite?'Favorit entfernen: ':'Als Favorit markieren: ')+r.name);
   heart.addEventListener('click',async()=>{try{const next=C.clone(state);next.recipes.find(x=>x.id===r.id).favorite=!r.favorite;await persist(next);}catch(e){/* persist shows error */}});
   item.append(b,heart);fragment.append(item);
 }
 $('recipes').append(fragment);
 if(more===true&&offset<visible)$('recipes').children[offset]?.querySelector('.recipe-card')?.focus();
}
$('recipeMore').addEventListener('click',()=>renderRecipes(true));
const ONLINE_BATCH_LIMIT=5,ideaSelection=new Set();
let onlineState=null,onlineEntries=[];
function currentOnline(){
 if(onlineState!==state){onlineState=state;onlineEntries=I.onlineCandidates(state.recipes);}
 $('ideaTab').textContent='Online-Rezepte ('+onlineEntries.length+')';
 return onlineEntries;
}
function showRecipeTab(ideas){
 $('recipeOwnPanel').hidden=ideas;$('recipeIdeasPanel').hidden=!ideas;
 $('ownTab').setAttribute('aria-pressed',String(!ideas));$('ideaTab').setAttribute('aria-pressed',String(ideas));
 currentOnline();
 if(ideas)renderIdeas();else renderRecipes();
}
function updateIdeaSelection(){
 const n=ideaSelection.size;
 $('ideaSelected').textContent=n+' von '+ONLINE_BATCH_LIMIT+' ausgewählt';
 $('ideaBatch').disabled=!n;$('ideaClear').disabled=!n;
 for(const check of $('ideas').querySelectorAll('[data-idea-select]')){
   check.checked=ideaSelection.has(check.dataset.ideaSelect);
   check.disabled=n>=ONLINE_BATCH_LIMIT&&!check.checked;
 }
}
function renderIdeas(){
 if(activeView!=='recipe'||$('recipeIdeasPanel').hidden)return;
 const available=currentOnline(),list=I.filterOnline(available,{query:$('ideaSearch').value,group:$('ideaGroup').value,source:$('ideaSource').value});
 const visible=new Set(list.map(x=>x.idea.id));
 for(const key of ideaSelection)if(!visible.has(key))ideaSelection.delete(key);
 $('ideaCount').textContent=list.length===available.length?list.length+' offene Online-Rezepte':list.length+' von '+available.length+' offenen Online-Rezepten';
 $('ideas').replaceChildren();
 if(!list.length){$('ideas').append(node('p','empty-state',available.length?'Keine passenden Online-Rezepte gefunden.':'Alle Online-Rezepte haben bereits Zutaten in Eurer Sammlung. Neue Links kannst Du über „+ Neues Gericht“ aufbereiten.'));updateIdeaSelection();return}
 for(const group of I.onlineGroups){
   const entries=list.filter(({idea})=>idea.group===group);if(!entries.length)continue;
   const section=node('section','idea-group'),heading=node('h3','',group),cards=node('div','idea-grid');section.append(heading,cards);
   for(const {idea,existing} of entries){
     const card=node('article','idea-card'),title=node('h4'),select=node('label','check online-check'),check=node('input');
     check.type='checkbox';check.dataset.ideaSelect=idea.id;check.setAttribute('aria-label',idea.name+' zur Sammelaufbereitung auswählen');
     select.append(check,node('span','',idea.name));title.append(select);check.addEventListener('change',()=>{if(check.checked&&ideaSelection.size<ONLINE_BATCH_LIMIT)ideaSelection.add(idea.id);else ideaSelection.delete(idea.id);updateIdeaSelection();});
     card.dataset.idea=idea.id;card.append(title,node('p','idea-source','🔗 '+idea.source));
     if(existing)card.append(node('p','idea-saved','Bereits gemerkt · Zutaten ergänzen'));
     const actions=node('div','idea-actions'),add=node('button','secondary',existing?'Gericht öffnen':'Nur Link merken');
     add.type='button';add.dataset.action='take';
     add.addEventListener('click',()=>{const found=I.findExisting(idea,state.recipes);openRecipe(found?.id||null,false,found?null:idea)});
     const open=node('a','secondary idea-original','Originalrezept');open.href=idea.url;open.target='_blank';open.rel='noopener noreferrer';
     const copy=node('button','primary idea-full-action','Mit ChatGPT aufbereiten');copy.type='button';copy.dataset.action='gpt';copy.addEventListener('click',()=>prepareRecipePrompt(idea.url));
     actions.append(copy,open,add);card.append(actions);cards.append(card);
   }
   $('ideas').append(section);
 }
 updateIdeaSelection();
}
$('ownTab').addEventListener('click',()=>showRecipeTab(false));$('ideaTab').addEventListener('click',()=>showRecipeTab(true));
function changeIdeaFilter(){ideaSelection.clear();renderIdeas();}
$('ideaSearch').addEventListener('input',changeIdeaFilter);
for(const field of ['ideaGroup','ideaSource'])$(field).addEventListener('change',changeIdeaFilter);
for(const [field,values] of [['ideaGroup',I.onlineGroups],['ideaSource',I.onlineSources]])for(const value of values){const o=node('option','',value);o.value=value;$(field).append(o)}
$('ideaClear').addEventListener('click',()=>{ideaSelection.clear();updateIdeaSelection();});
$('ideaBatch').addEventListener('click',()=>{
 const urls=currentOnline().filter(({idea})=>ideaSelection.has(idea.id)).map(({idea})=>idea.url);
 if(urls.length)prepareRecipePrompt(urls);
});
$('ideaImport').addEventListener('click',()=>recipeImporter.openClipboard());
function renderActive(){
 if(activeView==='week')renderWeek();
 else if(activeView==='recipe'){currentOnline();$('recipeOwnPanel').hidden?renderIdeas():renderRecipes();}
 else if(activeView==='history')renderHistory();
 else if(activeView==='shopping')shopping?.render();
}
let calendarDay=C.key(new Date());
function refreshCalendar(){
 const today=C.key(new Date());
 if(today!==calendarDay){
   calendarDay=today;
   // Manual navigation stays pinned until Heute is selected.
   if(!showPast)week=C.monday(today);
   renderActive();refreshOpenSuggestions();
 }
 updateReminder();
}
window.addEventListener('focus',refreshCalendar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCalendar();});
setInterval(()=>{if(!document.hidden)refreshCalendar();},30000);
function setError(id,msg=''){const e=$(id);e.textContent=msg;e.hidden=!msg}
const planPicker=window.MealRecipePicker.create({container:$('planRecipePicker'),getIndex:getRecipeIndex,onChange:updatePlanIngredients});
const cookPicker=window.MealRecipePicker.create({container:$('cookRecipePicker'),getIndex:getRecipeIndex});
function fillRecipeSelect(id){planPicker.reset(id);}
const formatAmount=new Intl.NumberFormat('de-DE',{maximumFractionDigits:6,useGrouping:false});
function ingredientText(item){
 const amount=item.amount===null?'':item.amount<0.000001?'< 0,000001':formatAmount.format(item.amount);
 return [amount,item.unit,item.name].filter(Boolean).join(' ');
}
function showAmounts(list,ingredients){list.replaceChildren(...ingredients.map(item=>node('li','',ingredientText(item))));}
function updatePlanIngredients(){
 const r=recipe(planPicker.value),visible=$('mealType').value==='cook'&&!!r?.ingredients.length;
 const showPreparation=['cook','warm'].includes($('mealType').value)&&!!r?.notes.trim();
 $('planPreparation').hidden=!showPreparation;if(showPreparation)preparationText($('planPreparationText'),r.notes);else{$('planPreparationText').replaceChildren();$('planPreparation').open=false;}
 $('planIngredients').hidden=!visible;
 if(!visible){$('planIngredientList').replaceChildren();$('planIngredients').open=false;return}
 try{showAmounts($('planIngredientList'),C.scaleIngredients(r.ingredients,r.basePortions,Number($('portions').value)));}
 catch(e){$('planIngredientList').replaceChildren(node('li','',e.message))}
}
function planFields(){const t=$('mealType').value;$('mealType').dataset.type=t;$('recipeField').hidden=t!=='cook'&&t!=='warm';$('customField').hidden=t==='cook';$('cookField').hidden=t!=='cook';planPicker.configure({enabled:t==='cook'||t==='warm',required:t==='cook'});$('planText').disabled=t==='cook';$('portions').required=t==='cook';$('portions').disabled=t!=='cook';const d=C.add(selectedDate,1),p=state.plan[d],blocked=!!p&&p.sourceDate!==selectedDate;$('nextWarm').disabled=blocked;if(blocked)$('nextWarm').checked=false;$('nextHint').textContent=blocked?'Der Folgetag ist bereits belegt und bleibt unverändert.':'Folgetag: '+dayFull.format(C.date(d))+' (auch über die Wochengrenze).';updatePlanIngredients()}
function openPlan(d){selectedDate=d;const p=state.plan[d];$('planTitle').textContent=dayFull.format(C.date(d));$('mealType').value=p?.type||'cook';planStatus($('mealType').value,p?.[C.mealStatus[p?.type]?.key]);fillRecipeSelect(p?.recipeId);$('planText').value=p?.text||'';$('portions').value=p?.portions||4;$('nextWarm').checked=p?C.linkedNext(state.plan,d):true;$('planNote').value=p?.note||'';$('removePlan').hidden=!p;setError('planError');$('planIngredients').open=false;$('planPreparation').open=false;planFields();$('planConfirmCook').hidden=d>C.key(new Date())||!!(state.archiveBefore&&d<state.archiveBefore)||(!state.cooked[d]&&p?.type!=='cook');$('planConfirmCook').textContent=state.cooked[d]||C.automaticCook(state,d)?'Kocherfassung ansehen / korrigieren':'Tatsächlich gekocht bestätigen';$('planDialog').showModal()}
$('mealType').addEventListener('change',()=>{planStatus($('mealType').value);planFields()});$('portions').addEventListener('input',updatePlanIngredients);
$('planForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const type=$('mealType').value,previous=state.plan[selectedDate];
 const recipeId=['cook','warm'].includes(type)?planPicker.value||null:null;
 const sourceDate=type==='warm'&&previous?.sourceDate&&previous.recipeId===recipeId?previous.sourceDate:null;
 const entry={
   type,recipeId,sourceDate,
   text:type==='cook'?'':$('planText').value.trim(),
   portions:type==='cook'?Number($('portions').value):null,
   note:$('planNote').value.trim()
 };
 const status=$('planStatus').querySelector('select,input:checked');
 if(status?.value&&C.mealStatus[type])entry[C.mealStatus[type].key]=status.value;
 try{
   const withNext=type==='cook'&&$('nextWarm').checked;
   const changed=previous&&(!C.sameMeal(previous,entry)||C.linkedNext(state.plan,selectedDate)!==withNext);
   if(changed&&['sent','purchased'].includes(C.purchaseStatus(state,selectedDate))&&
      !confirm('Der Einkauf ist bereits markiert. Planung trotzdem ändern?'))return;
   await persist(C.saveDay(state,selectedDate,entry,withNext));
   $('planDialog').close();announce('Wochenplan gespeichert.');
 }catch(err){setError('planError',err.message);}
});
$('removePlan').addEventListener('click',async()=>{if(!confirm(C.linkedNext(state.plan,selectedDate)?'Kochtag und verknüpften Aufwärmtag löschen?':'Diesen Eintrag löschen?'))return;try{await persist(C.removeDay(state,selectedDate));$('planDialog').close();announce('Eintrag gelöscht.')}catch(e){setError('planError',e.message)}});
let ingredientCounter=0;
let cookEditing=null,historyLimit=40;
function renderHistory(){
 const entries=Object.entries(C.cookingHistory(state)).sort(([a],[b])=>b.localeCompare(a));
 const today=C.key(new Date()),month=today.slice(0,7),counts=getRecipeIndex().statistics();
 $('historySummary').replaceChildren(node('strong','',entries.length+' erfasste Kochtage'),node('span','',entries.filter(([d])=>d.startsWith(month)).length+' diesen Monat'));
 const q=$('historySearch').value.trim().toLocaleLowerCase('de-DE'),matches=entries.filter(([d,v])=>[d,v.name,recipe(C.linkedRecipe(state,v.recipeId))?.name||'',v.note].join(' ').toLocaleLowerCase('de-DE').includes(q));
 const list=$('historyList');list.replaceChildren();
 if(!matches.length)list.append(node('p','empty-state',entries.length?'Keine passenden Einträge.':'Noch keine Kochtage erfasst. Vergangene geplante Kochtage werden automatisch erfasst; tatsächliches Kochen kannst Du hier auch bestätigen.'));
 for(const [d,v] of matches.slice(0,historyLimit)){
   const r=recipe(C.linkedRecipe(state,v.recipeId)),b=node('button','history-card');b.type='button';
   const info=node('span','meal-info');info.append(node('span','meal-title',v.name),node('span','meal-detail',df.format(C.date(d))+' · '+v.portions+' Portionen · '+(v.source==='auto'?'Automatisch erfasst':'Manuell bestätigt')));
   if(!r)info.append(node('span','hint','Gericht nicht mehr in der Sammlung'));
   else {const stats=counts.get(r.id);info.append(node('span','meal-detail',stats.count+'× insgesamt gekocht · '+personName('A')+': '+(r.ratingA??'–')+' · '+personName('B')+': '+(r.ratingB??'–')));}
   if(v.note)info.append(node('span','note',v.note));b.append(info,node('span','row-action','›'));b.addEventListener('click',()=>openCook(d));list.append(b);
 }
 $('historyMore').hidden=matches.length<=historyLimit;
}
function openCook(d=null){
 const today=C.key(new Date()),v=d?(state.cooked[d]||C.automaticCook(state,d,today)):null,p=d?state.plan[d]:null;
 cookEditing=v?d:null;
 $('cookDate').value=d||today;$('cookDate').max=today;$('cookDate').min=state.archiveBefore||'';$('cookDate').disabled=!!v;
 $('cookTitle').textContent=v?(v.source==='auto'?'Automatische Erfassung korrigieren':'Kochbestätigung korrigieren'):'Kochen bestätigen';$('saveCook').textContent=v?'Korrektur speichern':'Gekocht bestätigen';
 const historical=v&&!recipe(v.recipeId)?{id:v.recipeId,name:v.name+' (historischer Eintrag)',category:'',ingredients:[],tags:[]}:null;
 cookPicker.reset(v?.recipeId||(p?.type==='cook'?p.recipeId:''),historical);cookPicker.configure({required:true});
 $('cookPortions').value=v?.portions||(p?.type==='cook'?p.portions:4);$('cookNote').value=v?.note||'';
 $('removeCook').hidden=!v;setError('cookError');$('cookDialog').showModal();$('cookDialog').scrollTop=0;
}
$('planConfirmCook').addEventListener('click',()=>{const d=selectedDate;$('planDialog').close();openCook(d);});
$('newCook').addEventListener('click',()=>openCook());
$('historySearch').addEventListener('input',()=>{historyLimit=40;renderHistory();});
$('historyMore').addEventListener('click',()=>{historyLimit+=40;renderHistory();});
$('cookForm').addEventListener('submit',async e=>{e.preventDefault();try{
 const d=$('cookDate').value;if(!cookEditing&&(Object.hasOwn(state.cooked,d)||C.automaticCook(state,d)))throw Error('Für dieses Datum gibt es bereits eine Bestätigung. Öffne sie in der Historie zur Korrektur.');
 await persist(C.confirmCook(state,d,cookPicker.value,Number($('cookPortions').value),$('cookNote').value.trim()));$('cookDialog').close();announce(cookEditing?'Kochbestätigung korrigiert.':'Tatsächlich gekocht bestätigt.');
 }catch(err){setError('cookError',err.message);}});
$('removeCook').addEventListener('click',async()=>{if(!cookEditing||!confirm('Diesen Kochtag nicht zählen? Der Wochenplan bleibt unverändert; die automatische Erfassung für dieses Datum wird unterdrückt.'))return;try{await persist(C.removeCook(state,cookEditing));$('cookDialog').close();announce('Kochtag aus der Statistik entfernt.');}catch(e){setError('cookError',e.message);}});
function addIngredient(item={name:'',amount:null,unit:''},focus=false){
 if($('ingredientRows').children.length>=100){setError('recipeError','Maximal 100 Zutaten je Gericht sind möglich.');return}
 const i=++ingredientCounter,row=node('div','ingredient-row'),head=node('div','ingredient-head'),fields=node('div','field-grid');
 function field(key,label,value,options={}){
   const wrap=node('div'),input=node('input');input.type='text';input.id='ingredient-'+key+'-'+i;input.dataset.field=key;input.value=value;
   for(const [k,v] of Object.entries(options))input.setAttribute(k,v);
   const l=node('label','',label);l.htmlFor=input.id;wrap.append(l,input);return {wrap,input};
 }
 const name=field('name','Zutat',item.name,{maxlength:'120',placeholder:'z. B. Kartoffeln'});
 const amount=field('amount','Menge',item.amount===null?'':formatAmount.format(item.amount),{inputmode:'decimal',maxlength:'20',placeholder:'z. B. 500'});
 const unit=field('unit','Einheit',item.unit,{list:'ingredientUnits',maxlength:'40',placeholder:'z. B. g'});
 const remove=node('button','ingredient-remove','×');remove.type='button';remove.setAttribute('aria-label','Zutat entfernen');
 remove.addEventListener('click',()=>{row.remove();updateRecipePreview();$('addIngredient').focus()});
 head.append(name.wrap,remove);fields.append(amount.wrap,unit.wrap);row.append(head,fields);$('ingredientRows').append(row);
 updateRecipePreview();if(focus)name.input.focus();
}
function readIngredients(){
 const items=[];
 for(const row of $('ingredientRows').children){
   const value=field=>row.querySelector('[data-field="'+field+'"]').value.trim();
   const name=value('name'),amount=value('amount'),unit=value('unit');
   if(!name&&!amount&&!unit)continue;
   if(!name)throw Error('Bitte gib jeder Zutat einen Namen.');
   items.push({name,amount:C.parseAmount(amount),unit});
 }
 return items;
}
function updateRecipePreview(){
 $('recipePreview').hidden=!$('ingredientRows').children.length;
 if($('recipePreview').hidden){$('recipePreviewList').replaceChildren();return}
 try{
   const items=readIngredients(),scaled=C.scaleIngredients(items,Number($('recipeBase').value),Number($('previewPortions').value));
   if(!scaled.length)$('recipePreviewList').replaceChildren(node('li','','Noch keine Zutat eingegeben.'));
   else showAmounts($('recipePreviewList'),scaled);
 }catch(e){$('recipePreviewList').replaceChildren(node('li','',e.message))}
}
function updateRecipeLink(){
 const url=$('recipeUrl').value.trim(),link=$('openRecipeUrl');
 const valid=!!url&&C.safeUrl(url);link.hidden=!valid;if(valid)link.href=url;else link.removeAttribute('href');
}
function growRecipeText(){const t=$('recipeNotes');if($('recipeWriteText').hidden)return;t.style.height='auto';t.style.height=t.scrollHeight+2+'px';}
function recipeTextMode(edit){
 $('recipeReadText').hidden=edit;$('recipeEditText').hidden=edit;$('recipeEditText').setAttribute('aria-expanded',String(edit));$('recipeWriteText').hidden=!edit;
 if(edit)growRecipeText();else preparationText($('recipeReadText'),$('recipeNotes').value);
}
function recipeFormSnapshot(){return JSON.stringify([...$('recipeForm').querySelectorAll('input,textarea,select')].filter(el=>el.id!=='previewPortions').map(el=>[el.id||el.dataset.field,el.type==='checkbox'?el.checked:el.value]));}
function mayCloseRecipe(){return !recipeSaving&&(recipeFormSnapshot()===recipeSnapshot||confirm('Ungespeicherte Änderungen verwerfen?'));}
$('recipeNotes').addEventListener('input',growRecipeText);window.addEventListener('resize',()=>{if($('recipeDialog').open)growRecipeText();});
$('recipeEditText').addEventListener('click',()=>{recipeTextMode(true);$('recipeNotes').focus();});
$('recipeReadMode').addEventListener('click',()=>{recipeTextMode(false);$('recipeEditText').focus();});
function openRecipe(id,fromPlan,idea=null){
 selectedRecipe=id;returnToPlan=fromPlan;selectedIdea=idea;const r=recipe(id),d=r||(idea?I.seed(idea):C.recipeDefaults());
 $('recipeTitle').textContent=r?'Gericht bearbeiten':idea?(idea.complete?'Rezept übernehmen':'Rezeptverweis merken'):'Neues Gericht';$('recipeName').value=d.name||'';
 $('recipeIdeaHint').hidden=!idea;$('recipeGpt').hidden=!!id||fromPlan||!!idea;
 if(idea)$('recipeIdeaHint').textContent=idea.complete?'Eigener GPT-Rezeptvorschlag für vier Portionen. Zeit ist geschätzt, nicht in der Küche getestet. Prüfe Zutaten und Mengen und passe sie bei Bedarf an.':'Nur ein Verweis ohne Zutaten oder Zeiten. Für automatische Einkaufsmengen nutze stattdessen den Import über den Link oder ergänze Zutaten.';
 $('recipeCategory').value=d.category||'Sonstiges';$('recipeTime').value=d.minutes??'';$('recipeActiveTime').value=d.activeMinutes??'';
 $('recipeBase').value=d.basePortions;$('recipeSource').value=d.source||'';$('recipePage').value=d.sourcePage;$('recipeUrl').value=d.sourceUrl;
 $('recipeNotes').value=d.notes;$('recipeTags').value=d.tags.join(', ');$('recipeFavorite').checked=d.favorite;$('recipeWishA').checked=!!state.wishes[id]?.A;$('recipeWishB').checked=!!state.wishes[id]?.B;$('recipeRatingA').value=d.ratingA??'';$('recipeRatingB').value=d.ratingB??'';updateRating();
 $('ingredientRows').replaceChildren();$('previewPortions').value='4';$('recipePreview').open=false;for(const item of d.ingredients)addIngredient(item);
 updateRecipePreview();updateRecipeLink();$('removeRecipe').hidden=!r;setError('recipeError');recipeTextMode(!d.notes.trim());recipeSnapshot=recipeFormSnapshot();$('recipeDialog').showModal();$('recipeDialog').scrollTop=0;growRecipeText();
}
function updateRating(){const a=$('recipeRatingA').value,b=$('recipeRatingB').value;$('ratingAverage').textContent=a&&b?'Durchschnitt: '+formatAmount.format((Number(a)+Number(b))/2)+' / 10':'Durchschnitt erst nach beiden Bewertungen.';}
for(const field of ['recipeRatingA','recipeRatingB']){for(let i=1;i<=10;i++){const o=node('option','',i+' / 10');o.value=i;$(field).append(o);}$(field).addEventListener('change',updateRating);}
function id(){return typeof crypto?.randomUUID==='function'?crypto.randomUUID():'r-'+Date.now()+'-'+Math.random().toString(36).slice(2)}
function reviewShopping(next,updated){
 const days=C.changedShoppingDays(state,updated,C.key(new Date()));
 if(!days.length)return;
 const dates=days.map(d=>df.format(C.date(d))).join(', ');
 if(confirm(updated.name+' – Zutaten oder Basisportionen haben sich geändert. Für '+dates+' ist der Einkauf bereits markiert. Mit OK auf „nicht bei bring!“ zurücksetzen? Abbrechen behält den Status und speichert das Rezept.')){
   for(const d of days)next.plan[d].purchaseStatus='notSent';
 }
}
$('recipeForm').addEventListener('submit',async e=>{
 e.preventDefault();if(recipeSaving)return;recipeSaving=true;
 try{
  const time=field=>$(field).value?Number($(field).value):null;
  if(selectedIdea&&I.findExisting(selectedIdea,state.recipes))throw Error('Dieser Verweis ist inzwischen bereits in Eurer Sammlung. Bitte öffne das vorhandene Gericht.');
  const r=C.validateRecipe({id:selectedRecipe||(selectedIdea?(Object.hasOwn(state.recipeLinks,I.recipeId(selectedIdea))?'idea-'+id():I.recipeId(selectedIdea)):id()),name:$('recipeName').value.trim(),category:$('recipeCategory').value,minutes:time('recipeTime'),source:$('recipeSource').value.trim(),
    basePortions:Number($('recipeBase').value),activeMinutes:time('recipeActiveTime'),ingredients:readIngredients(),
    tags:$('recipeTags').value.split(/[,;]/).map(t=>t.trim()).filter(Boolean),sourceUrl:$('recipeUrl').value.trim(),sourcePage:$('recipePage').value.trim(),
    notes:$('recipeNotes').value.trim(),favorite:$('recipeFavorite').checked,ratingA:time('recipeRatingA'),ratingB:time('recipeRatingB')});
  let next=C.clone(state);if(selectedRecipe)next.recipes=next.recipes.map(item=>item.id===selectedRecipe?r:item);else next.recipes.push(r);
  next=C.setWish(next,r.id,'A',$('recipeWishA').checked);next=C.setWish(next,r.id,'B',$('recipeWishB').checked);
  if(selectedIdea&&next.recipes.some(item=>item.id!==r.id&&item.name.toLocaleLowerCase('de-DE')===r.name.toLocaleLowerCase('de-DE'))&&!confirm('Ein Gericht mit diesem Namen existiert bereits. Trotzdem als weiteren Verweis speichern?'))return;
  if(selectedRecipe)reviewShopping(next,r);
  await persist(C.validate(next));$('recipeDialog').close();
  if(selectedIdea){$('recipeSearch').value='';$('recipeFilter').value='';$('recipeUseFilter').value='alpha';showRecipeTab(false);renderRecipes();}
  if(returnToPlan){fillRecipeSelect(r.id);updatePlanIngredients()}announce('Gericht gespeichert.');
 }catch(err){setError('recipeError',err.message);$('recipeError').scrollIntoView({block:'center'})}finally{recipeSaving=false;}
});
$('addIngredient').addEventListener('click',()=>addIngredient(undefined,true));
$('ingredientRows').addEventListener('input',updateRecipePreview);
$('recipeBase').addEventListener('input',updateRecipePreview);$('previewPortions').addEventListener('input',updateRecipePreview);
$('recipeUrl').addEventListener('input',updateRecipeLink);
 $('recipeGpt').addEventListener('click',()=>{
 const url=$('recipeUrl').value.trim();if(!url||!C.safeUrl(url)){setError('recipeError','Bitte zuerst einen gültigen öffentlichen Rezeptlink eintragen.');$('recipeUrl').focus();return;}prepareRecipePrompt(url);});
 function prepareRecipePrompt(input){
 const urls=Array.isArray(input)?input:[input];
 const example={format:'wochenmenue-rezepte-v1',records:urls.map(url=>({importId:'recipe-'+id(),name:'',category:'Sonstiges',basePortions:null,minutes:null,activeMinutes:null,source:'',sourceUrl:url,sourcePage:'',ingredients:[{name:'',amount:null,unit:''}],tags:[],notes:'',warnings:[]}))};
 const multiple=urls.length>1;
 $('recipeGptTitle').textContent=multiple?'Rezepte mit ChatGPT aufbereiten':'Rezept mit ChatGPT aufbereiten';
 $('recipeGptPrompt').value=(multiple?'Bitte lies diese öffentlich zugänglichen Rezepte:\n'+urls.join('\n'):'Bitte lies dieses öffentlich zugängliche Rezept: '+urls[0])+'\nErstelle genau ein JSON-Rezeptpaket für Unser Wochenmenü, nach dem folgenden Schema. Nutze nur belegte Zutaten, Mengen und Basisportionen; unbekannte Zahlen null, unklare Angaben in warnings. Fasse die Zubereitung in eigenen Worten als kurze nummerierte Schritte zusammen, ohne den Originaltext zu kopieren. '+(multiple?'Erstelle je erreichbarem Link genau einen eigenen Datensatz mit der zugehörigen Import-ID und sourceUrl aus dem Schema. Überspringe nicht zugängliche Links ohne erfundene Angaben; wenn kein Link zugänglich ist, frage nach den Rezepttexten.':'Wenn der Link nicht zugänglich ist, frage nach dem Rezepttext und erfinde nichts.')+' Kategorien: '+C.categories.join(', ')+'. Gib ausschließlich einen einzigen Markdown-Codeblock mit Sprache json aus (drei Backticks und json, dann das gültige JSON-Objekt, am Ende drei Backticks). Keine zusätzlichen Sätze. Benutze keine HTML-Leerzeichen wie &#x20; und keine Markdown-Zeilenumbrüche mit Backslashes; JSON-Strings korrekt escapen, insbesondere keine Backslashes vor dem Doppelpunkt eines Links. Fülle alle Felder sinnvoll aus, ersetze Beispielwerte und behalte die Import-ID bei.\n'+JSON.stringify(example,null,2);
 $('recipeGptCopy').textContent='Auftrag kopieren';$('recipeGptStatus').textContent='Auftrag wird kopiert …';$('recipeGptDialog').showModal();
 // Invoke clipboard writing directly from the user gesture, without a second
 // click or background access. If the browser denies it, keep manual copying.
 copyRecipePrompt(true);const link=$('recipeGptOpen');link.href='https://chatgpt.com/?q='+encodeURIComponent($('recipeGptPrompt').value);link.click();}
 async function copyRecipePrompt(automatic=false){
   const field=$('recipeGptPrompt'),value=field.value,current=()=>$('recipeGptDialog').open&&field.value===value;
   try{
     await navigator.clipboard.writeText(value);
     if(current()){$('recipeGptCopy').textContent='Erneut kopieren';$('recipeGptStatus').textContent=(automatic?'Automatisch kopiert.':'Kopiert.')+' ChatGPT wurde angefordert. Falls der Auftrag dort fehlt, füge ihn ein.';}
   }catch(e){
     if(current()){field.focus();field.select();$('recipeGptCopy').textContent='Auftrag kopieren';$('recipeGptStatus').textContent='Kopieren nicht erlaubt. Versuche „Auftrag kopieren“ oder kopiere den markierten Text manuell.';}
   }
 }
 $('recipeGptCopy').addEventListener('click',()=>copyRecipePrompt());
 $('recipeGptImport').addEventListener('click',()=>{if($('recipeDialog').open&&!mayCloseRecipe())return;$('recipeGptDialog').close();if($('recipeDialog').open)$('recipeDialog').close();showView('recipe');recipeImporter.openClipboard();});
$('removeRecipe').addEventListener('click',async()=>{if(Object.values(state.plan).some(p=>p.recipeId===selectedRecipe)){setError('recipeError','Das Gericht wird noch im Wochenplan verwendet. Entferne zuerst die zugehörigen Einträge.');return}if(!confirm('Dieses Gericht löschen?'))return;try{let next=C.clone(state);next.recipes=next.recipes.filter(r=>r.id!==selectedRecipe);delete next.wishes[selectedRecipe];await persist(C.validate(next));$('recipeDialog').close();announce('Gericht gelöscht.')}catch(e){setError('recipeError',e.message)}});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.close==='suggestDialog'&&proposalBusy)return;if(b.dataset.close!=='recipeDialog'||mayCloseRecipe())$(b.dataset.close).close();}));document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));$('newRecipe').addEventListener('click',()=>{$('newRecipeUrl').value='';setError('newRecipeError');$('newRecipeDialog').showModal();});
$('newRecipeManual').addEventListener('click',()=>{$('newRecipeDialog').close();showRecipeTab(false);openRecipe(null,false);});
$('newRecipePaste').addEventListener('click',()=>{$('newRecipeDialog').close();recipeImporter.openClipboard();});
$('newRecipeGpt').addEventListener('click',()=>{const url=$('newRecipeUrl').value.trim();if(!url||!C.safeUrl(url)){setError('newRecipeError','Bitte einen gültigen öffentlichen Rezeptlink eingeben.');return;}$('newRecipeDialog').close();prepareRecipePrompt(url);});$('addFromPlan').addEventListener('click',()=>openRecipe(null,true));$('recipeSearch').addEventListener('input',renderRecipes);$('recipeFilter').addEventListener('change',renderRecipes);$('recipeUseFilter').addEventListener('change',renderRecipes);
$('recipeDialog').addEventListener('cancel',e=>{if(!mayCloseRecipe())e.preventDefault();});
$('recipeDialog').addEventListener('close',()=>{if(returnToWeek){const day=returnToWeek;returnToWeek=null;showView('week');const b=$('days').querySelector('.day[data-date="'+day+'"] .day-recipe-link')||$('days').querySelector('.day-main[data-date="'+day+'"]');b?.scrollIntoView({block:'center'});b?.focus({preventScroll:true});}});
function changeWeek(delta){showPast=delta!==0;week=delta===0?C.monday(C.key(new Date())):C.add(week,delta);renderActive()}
$('prev').addEventListener('click',()=>changeWeek(-7));$('next').addEventListener('click',()=>changeWeek(7));$('today').addEventListener('click',()=>changeWeek(0));
$('export').addEventListener('click',()=>{try{const backup=store.backup();const blob=new Blob([backup.content],{type:backup.raw?'text/plain':'application/json'});const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='wochenmenue-'+(backup.raw?'rohdaten-':'')+C.key(new Date())+(backup.raw?'.txt':'.json');document.body.append(a);a.click();a.remove();if(!backup.raw)updateReminder('export');setTimeout(()=>URL.revokeObjectURL(url),2000);announce(backup.raw?'Rohdaten gerettet. Diese Datei ist keine geprüfte JSON-Sicherung.':'Sicherungsdownload gestartet. Bitte Datei prüfen.')}catch(e){announce(e.message,true)}});
$('import').addEventListener('click',()=>$('importFile').click());$('importFile').addEventListener('change',async()=>{const f=$('importFile').files[0];$('importFile').value='';if(!f)return;try{if(f.size>10000000)throw new Error('Die Datei ist größer als 10 MB.');if(store.sync)throw Error('Bei gemeinsamer Nutzung zuerst vollständig abgleichen und unter Einrichtung nur lokal weiterarbeiten. Eine Sicherung darf den gemeinsamen Stand nicht ungefragt ersetzen.');const next=C.validate(JSON.parse(await f.text()));if(!confirm('Die Sicherung enthält '+next.recipes.length+' Gerichte und '+Object.keys(next.plan).length+' geplante Tage und '+Object.keys(next.shopping).length+' Einkaufswochen und '+Object.keys(next.cooked).length+' Kochbestätigungen. Sie ersetzt die lokalen Daten vollständig. Fortfahren?'))return;if(store.sync)throw Error('Die gemeinsame Datei wurde inzwischen verbunden. Import abgebrochen.');await persist(next,true);announce('Sicherung importiert.')}catch(e){announce('Import fehlgeschlagen: '+e.message,true)}});
for(const name of C.categories){const o=node('option','',categoryIcons[name]+' '+name);o.value=name;$('recipeCategory').append(o);$('recipeFilter').append(o.cloneNode(true))}
for(const unit of C.units){const o=node('option');o.value=unit;$('ingredientUnits').append(o)}
shopping=window.MealShoppingUI.create({getState:()=>state,getWeek:()=>week,changeWeek,save:persist,announce,id,getSync:()=>sync,isActive:()=>activeView==='shopping'});
renderActive();storageBanner(store.problem);updateReminder();
sync=window.MealSyncUI.create({store,save:storeState,canApply:()=>!document.querySelector('dialog[open]')&&!store.problem&&!store.hasChanged(),showData:()=>showView('data'),announce,onNamesChanged:()=>{renderNameLabels();if(activeView!=='shopping'&&activeView!=='data')renderActive();}});
sync.render();renderNameLabels();
recipeImporter=window.MealImportUI.create({getState:()=>state,sync,showData:()=>showView('data'),showRecipes:()=>showView('recipe'),announce,save:async(steps,original)=>{
 if(state!==original)throw Error('Der Datenstand hat sich geändert. Bitte Vorschau neu laden.');
 const final=steps.at(-1);
 for(const [oldId,id] of Object.entries(final.recipeLinks)){
   if(state.recipeLinks[oldId]===id)continue;
   const updated=final.recipes.find(r=>r.id===id);
   if(!updated)continue;
   const reviewed=C.clone(final);
   reviewShopping(reviewed,{...updated,id:oldId});
   for(const d of Object.keys(final.plan)){
     if(reviewed.plan[d].purchaseStatus!==final.plan[d].purchaseStatus){
       for(const step of steps)if(step.plan[d]?.recipeId===id)step.plan[d].purchaseStatus=reviewed.plan[d].purchaseStatus;
     }
   }
 }
 let meta=store.sync;
 if(meta){for(const next of steps)meta=E.enqueue(meta,next,sync.eventMeta(meta.device));await storeState(S.project(meta).data,false,meta);}
 else await storeState(steps.at(-1),false,null);
 sync.schedule();
}});
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('close',()=>sync.schedule());
window.addEventListener('storage',()=>sync.render());
})();
