(function(root){
'use strict';
const I=root.MealImportCore,C=root.MealCore,$=id=>document.getElementById(id);
function create({getState,sync,save,showData,showRecipes,announce}){
 const dialog=$('recipeImportDialog');let busy=false,items=[],original=null,runId=0;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const message=(text,error=false)=>{const n=$(error?'importError':'importStatus');n.textContent=text;if(error)n.hidden=!text;};
 const actionError=text=>{const n=$('importActionError');n.textContent=text;n.hidden=!text;};
 function blockers(selected){
   if(!selected.length)return [items.length?items.every(x=>x.entry.idCollision)?'Keine Übernahme möglich: Die Gerichts-IDs sind bereits belegt.':'Bitte oben mindestens ein Gericht auswählen.':'Noch keine neuen Rezeptvorschläge in der Vorschau.'];
   if(selected.length>I.MAX_BATCH)return ['Bitte höchstens '+I.MAX_BATCH+' Gerichte auswählen.'];
   const result=[];
   for(const x of selected){
     const name=x.identity().name||x.entry.proposal.name,base=Number(x.base.value);
     if(x.entry.idCollision)result.push(name+': Gerichts-ID bereits belegt.');
     if(!Number.isInteger(base)||base<1||base>24)result.push(name+': Basisportionen von 1 bis 24 angeben.');
     if(!x.duplicateLabel.hidden&&!x.duplicate.checked)result.push(name+': vorhandenen Verweis ergänzen oder neues Gericht ausdrücklich bestätigen.');
   }
   return result;
 }
 function controls(){
   for(const x of items){
     const candidate=x.identity();
     const possible=[...new Set([...x.entry.duplicates,...(original?.recipes||[]).filter(r=>I.similar(r,candidate)).map(r=>r.name),...items.filter(y=>y!==x&&I.similar(y.identity(),candidate)).map(y=>y.identity().name)])];
     const signature=JSON.stringify(possible);
     if(signature!==x.duplicateSignature){x.duplicate.checked=false;x.duplicateSignature=signature;}
     const options=I.enrichable(original||{recipes:[],imports:{}},candidate),os=JSON.stringify(options.map(r=>[r.id,r.name]));
     if(os!==x.enrichSignature){const previous=x.enrich.value;x.enrich.replaceChildren(el('option','Als neues Gericht / keine Ergänzung'));x.enrich.firstChild.value='';for(const r of options){const o=el('option',r.name+' vervollständigen');o.value=r.id;x.enrich.append(o);}x.enrich.value=options.some(r=>r.id===previous)?previous:'';x.enrichSignature=os;}
     x.enrichLabel.hidden=!options.length;
     x.duplicateLabel.hidden=!possible.length||!!x.enrich.value;x.duplicateMsg.hidden=!possible.length;
     x.duplicateMsg.textContent=x.enrich.value?'Der vorhandene Verweis wird ergänzt. Name, Bewertungen, Favorit und Planung bleiben erhalten.':'Mögliches Duplikat: '+possible.join(', ');
   }
   const selected=items.filter(x=>x.checked.checked);
   const reasons=blockers(selected),warningCount=selected.reduce((sum,x)=>sum+x.entry.proposal.warnings.length,0);
   $('importAccept').disabled=busy||reasons.length>0;
   $('importDismiss').disabled=busy||!selected.length||selected.length>I.MAX_BATCH;
   $('importAccept').textContent=selected.length===1?'Gericht übernehmen':selected.length>1?selected.length+' Gerichte übernehmen':'Übernehmen';
   $('importDismiss').textContent=selected.length>1?selected.length+' verwerfen':'Verwerfen';
   const status=$('importSelectionStatus'),summary=busy?'Bitte warten …':reasons.length?reasons.slice(0,2).join(' ')+(reasons.length>2?' Weitere '+(reasons.length-2)+' Prüfungen erforderlich.':''):selected.length+' von '+items.length+' ausgewählt. '+(warningCount?warningCount+' '+(warningCount===1?'Prüfhinweis':'Prüfhinweise')+' bitte vor der Übernahme beachten.':'Bereit zur Übernahme.');
   if(status.textContent!==summary)status.textContent=summary;
   status.classList.toggle('import-blocked',!busy&&!!items.length&&reasons.length>0);
   dialog.querySelector('.close').disabled=busy;
   $('importConnect').hidden=sync.inboxReady();
   for(const id of ['inboxRead','inboxCreate','importPreview','importPaste','importConnect'])$(id).disabled=busy;
   for(const x of items){x.checked.disabled=busy;x.base.disabled=busy;x.duplicate.disabled=busy;x.enrich.disabled=busy;x.details.querySelectorAll('input,select,textarea,button').forEach(n=>n.disabled=busy);}
 }
 function reset(){items=[];original=null;$('importList').replaceChildren();message('');message('',true);actionError('');$('inboxCreate').hidden=true;controls();}
 function render(result,clipboard=false){
   reset();original=getState();
   const entries=I.inspect(result.records,original),available=entries.filter(x=>!x.processed);
   const completed=entries.filter(x=>['accepted','dismissed'].includes(x.processed)).length,changed=entries.filter(x=>x.processed==='changed').length;
   message((result.copyFormat?result.copyFormat+' erkannt. Bitte Vorschau prüfen. ':'')+available.length+' neue Vorschläge · '+completed+' bereits bearbeitet'+(changed?' · '+changed+' mit nachträglich geänderter Import-ID':'')+'.'+(available.length>I.MAX_BATCH?' Bitte höchstens '+I.MAX_BATCH+' auf einmal auswählen.':''));
   if(result.errors.length||changed)message([...result.errors,...entries.filter(x=>x.processed==='changed').map(x=>'Geänderte bereits bearbeitete Import-ID: '+x.proposal.name+' – neue ID erforderlich.')].join('\n'),true);
   for(const entry of available){
     const p=entry.proposal,card=el('article',undefined,'import-card'),title=el('label',undefined,'check'),checked=el('input');checked.type='checkbox';
     // Clipboard proposals are intentionally supplied for import: preselect
     // complete, unambiguous recipes even with informational warnings. For an
     // inbox batch, retain the previous conservative default.
     checked.checked=!entry.idCollision&&(available.length===1||!entry.duplicates.length&&(clipboard||!p.warnings.length)&&p.basePortions!==null&&items.length<I.MAX_BATCH);
     checked.setAttribute('aria-label',p.name+' auswählen');
     title.append(checked,el('span',p.name));card.append(title,el('p',[p.category,p.source,p.sourcePage,p.minutes!==null?p.minutes+' Min. gesamt':'',p.activeMinutes!==null?p.activeMinutes+' Min. aktiv':''].filter(Boolean).join(' · '),'hint'));
     if(p.sourceUrl){const a=el('a','Originalquelle öffnen','recipe-link');a.href=p.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
     const label=el('label','Basisportionen laut Vorlage');const base=el('input');base.type='number';base.min=1;base.max=24;base.step=1;base.required=true;base.value=p.basePortions??'';label.append(base);card.append(label);
     if(p.basePortions===null)card.append(el('p','Unbekannte Basisportionen: Bitte anhand der Vorlage ergänzen.','import-warning'));
     if(p.warnings.length)card.append(el('h3',p.warnings.length+' '+(p.warnings.length===1?'Prüfhinweis':'Prüfhinweise'),'import-warning-title'));
     for(const w of p.warnings)card.append(el('p',w,'import-warning'));
     const duplicateMsg=el('p','','import-warning'),duplicateLabel=el('label',undefined,'check'),duplicate=el('input');duplicate.type='checkbox';duplicateLabel.append(duplicate,el('span','Trotzdem als neues Gericht übernehmen'));card.append(duplicateMsg,duplicateLabel);
     const enrichLabel=el('label','Vorhandenen Verweis ergänzen'),enrich=el('select');enrichLabel.append(enrich);card.append(enrichLabel);
     if(entry.idCollision)card.append(el('p','Gerichts-ID bereits belegt. Übernahme gesperrt; eine neue Import-ID ist erforderlich.','import-warning'));
     const details=el('details',undefined,'import-edit');details.append(el('summary','Zutaten und Rezept prüfen / bearbeiten · '+p.ingredients.length+' Zutaten'));
     if(p.warnings.length)details.append(el('p','Prüfhinweise dienen nur zur Kontrolle und werden nicht als Rezept gespeichert.','hint'));
     function field(parent,label,value,options={},tag='input'){
       const wrap=el('label',label),input=el(tag);for(const [k,v] of Object.entries(options))input.setAttribute(k,v);
       if(tag==='select')for(const c of C.categories){const o=el('option',c);o.value=c;input.append(o);}
       input.value=value??'';wrap.append(input);parent.append(wrap);return input;
     }
     const name=field(details,'Gerichtename',p.name,{maxlength:120,required:''}),category=field(details,'Kategorie',p.category,{},'select');
     const times=el('div',undefined,'field-grid');details.append(times);
     const minutes=field(times,'Gesamtzeit (Min.)',p.minutes,{type:'number',min:1,max:1440,step:1}),active=field(times,'Aktivzeit (Min.)',p.activeMinutes,{type:'number',min:1,max:1440,step:1});
     details.append(el('h3','Zutaten'));const rows=el('div');details.append(rows);
     const ingredients=[];
     function addIngredient(item={name:'',amount:null,unit:''}){
       if(ingredients.length>=100){message('Maximal 100 Zutaten je Gericht.',true);return;}
       const row=el('div',undefined,'ingredient-row'),n=field(row,'Zutat',item.name,{maxlength:120,required:''});
       const grid=el('div',undefined,'field-grid');row.append(grid);
       const amount=field(grid,'Menge',item.amount===null?'':String(item.amount),{inputmode:'decimal',placeholder:'offen'}),unit=field(grid,'Einheit',item.unit,{maxlength:40});
       const remove=el('button','Zutat entfernen','text-button');remove.type='button';row.append(remove);
       const record={n,amount,unit};ingredients.push(record);rows.append(row);
       remove.addEventListener('click',()=>{ingredients.splice(ingredients.indexOf(record),1);row.remove();controls();});
     }
     p.ingredients.forEach(addIngredient);
     const add=el('button','+ Zutat hinzufügen','secondary');add.type='button';add.addEventListener('click',()=>{addIngredient();controls();});details.append(add);
     const notes=field(details,'Zubereitung / Notizen',p.notes,{rows:5,maxlength:5000},'textarea'),tags=field(details,'Stichwörter (durch Komma trennen)',p.tags.join(', ')),source=field(details,'Quelle',p.source,{maxlength:500}),page=field(details,'Seite',p.sourcePage,{maxlength:80}),url=field(details,'Rezeptlink',p.sourceUrl,{maxlength:1000,type:'url'});
     card.append(details);
     const identity=()=>({name:name.value,sourceUrl:url.value});
     const read=()=>{for(const n of details.querySelectorAll('input,select,textarea'))if(!n.checkValidity())throw Error('Bitte die Eingaben für '+name.value+' prüfen: '+n.validationMessage);
       return {...identity(),category:category.value,minutes:minutes.value?Number(minutes.value):null,activeMinutes:active.value?Number(active.value):null,ingredients:ingredients.map(x=>({name:x.n.value,amount:C.parseAmount(x.amount.value),unit:x.unit.value})),notes:notes.value,tags:tags.value.split(/[,;]/).map(t=>t.trim()).filter(Boolean),source:source.value,sourcePage:page.value};};
     const update=()=>{actionError('');controls();};
     items.push({entry,checked,base,duplicate,duplicateMsg,duplicateLabel,enrich,enrichLabel,details,identity,read});card.addEventListener('input',update);enrich.addEventListener('change',update);$('importList').append(card);
   }
   controls();
 }
 async function load(fn,clipboard=false){
   if(busy)return;
   reset();busy=true;const attempt=++runId;controls();message('Vorschläge werden geprüft …');
   try{const result=await fn();if(attempt!==runId||!dialog.open)return;if(result)render(result,clipboard);}
   catch(e){if(attempt===runId&&dialog.open){message('');message(e.message,true);}}
   finally{if(attempt===runId){busy=false;controls();}}
 }
 function inbox(createTab=false){return load(async()=>{
   const r=await sync.inbox(createTab);
   if(!r.exists){if(dialog.open){message('In der verbundenen Tabelle gibt es noch keinen Rezepteingang.');$('inboxCreate').hidden=false;}return null;}
   return r.parsed||I.fromRows(r.rows);
 });}
 async function decide(choice){
   if(busy||!original)return;
   const selected=items.filter(x=>x.checked.checked);
   if(!selected.length)return;
   actionError('');
   if(choice==='accepted'&&blockers(selected).length){controls();return;}
   if(choice==='dismissed'&&!confirm(selected.length+' Vorschläge dauerhaft verwerfen? Die Quittung gilt auch auf dem anderen Gerät.'))return;
   try{
     const drafts=selected.map(x=>({...x.entry,basePortions:x.base.value,allowDuplicate:x.duplicate.checked,enrichId:x.enrich.value||null,edited:choice==='accepted'?x.read():undefined}));
     busy=true;controls();message('',true);
     if(original!==getState())throw Error('Der Datenstand hat sich geändert. Bitte Vorschau neu laden.');
     const steps=await I.apply(original,drafts,choice);
     await save(steps,original);announce(selected.length+(choice==='accepted'?' Gericht(e) übernommen.':' Vorschläge verworfen.'));dialog.close();
   }catch(e){actionError(e.message);}
   finally{busy=false;controls();}
 }
 function open(clipboardOnly=false){showRecipes();reset();$('googleImportActions').hidden=clipboardOnly;$('importIntro').textContent=clipboardOnly?'Füge das fertige JSON-Rezeptpaket ein. Prüfe die Vorschau und übernimm das Rezept.':'Hier werden Vorschläge aus dem privaten Google-Rezepteingang zur Übernahme angezeigt.';$('clipboardImport').open=clipboardOnly;dialog.showModal();if(clipboardOnly){$('clipboardImport').open=true;message('Füge das aus ChatGPT kopierte Rezeptpaket ein und öffne die Vorschau.');}else if(sync.inboxReady())inbox();else message('Mit Google verbinden oder Rezeptpaket aus der Zwischenablage einfügen.');}
 $('openRecipeImport').addEventListener('click',()=>{$('newRecipeDialog').close();open();});$('inboxOpen').addEventListener('click',()=>open());
 $('inboxRead').addEventListener('click',()=>inbox());
 $('inboxCreate').addEventListener('click',()=>inbox(true));
 $('importConnect').addEventListener('click',async()=>{
   if(!sync.canConnect()){dialog.close();showData();return;}
   busy=true;controls();message('Google-Anmeldung läuft …');
   try{if(await sync.connect()){busy=false;await inbox();}else message('Google-Anmeldung fehlgeschlagen. Unter Daten & App kannst Du ein anderes Konto auswählen.',true);}
   finally{busy=false;controls();}
 });
 $('importPreview').addEventListener('click',()=>load(()=>I.parse($('importText').value.trim()),true));
 $('importPaste').addEventListener('click',async()=>{try{$('importText').value=await navigator.clipboard.readText();$('importPreview').click();}catch(e){message('Bitte halte das Textfeld gedrückt und wähle Einfügen.',true);$('importText').focus();}});
 $('importAccept').addEventListener('click',()=>decide('accepted'));
 $('importDismiss').addEventListener('click',()=>decide('dismissed'));
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{runId++;busy=false;reset();});
 return {openClipboard:()=>open(true)};
}
root.MealImportUI={create};
})(window);
