(function(root){
'use strict';
const I=root.MealImportCore,$=id=>document.getElementById(id);
function create({getState,sync,save,showData,showRecipes,announce}){
 const dialog=$('recipeImportDialog');let busy=false,items=[],original=null,runId=0;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const message=(text,error=false)=>{const n=$(error?'importError':'importStatus');n.textContent=text;if(error)n.hidden=!text;};
 function controls(){
   const selected=items.filter(x=>x.checked.checked);
   $('importAccept').disabled=busy||!selected.length||selected.length>I.MAX_BATCH||selected.some(x=>x.entry.idCollision||!x.base.value||!x.base.checkValidity()||x.duplicate&&!x.duplicate.checked);
   $('importDismiss').disabled=busy||!selected.length||selected.length>I.MAX_BATCH;
   dialog.querySelector('.close').disabled=busy;
   $('importConnect').hidden=sync.inboxReady();
   for(const id of ['inboxRead','inboxCreate','importPreview','importPaste','importConnect'])$(id).disabled=busy;
   for(const x of items){x.checked.disabled=busy;x.base.disabled=busy;if(x.duplicate)x.duplicate.disabled=busy;}
 }
 function reset(){items=[];original=null;$('importList').replaceChildren();message('');message('',true);$('inboxCreate').hidden=true;controls();}
 function render(result){
   reset();original=getState();
   const entries=I.inspect(result.records,original),available=entries.filter(x=>!x.processed);
   const completed=entries.filter(x=>['accepted','dismissed'].includes(x.processed)).length,changed=entries.filter(x=>x.processed==='changed').length;
   message(available.length+' neue Vorschläge · '+completed+' bereits bearbeitet'+(changed?' · '+changed+' mit nachträglich geänderter Import-ID':'')+'.'+(available.length>I.MAX_BATCH?' Bitte höchstens '+I.MAX_BATCH+' auf einmal auswählen.':''));
   if(result.errors.length||changed)message([...result.errors,...entries.filter(x=>x.processed==='changed').map(x=>'Geänderte bereits bearbeitete Import-ID: '+x.proposal.name+' – neue ID erforderlich.')].join('\n'),true);
   for(const entry of available){
     const p=entry.proposal,card=el('article',undefined,'import-card'),title=el('label',undefined,'check'),checked=el('input');checked.type='checkbox';
     checked.checked=!entry.duplicates.length&&!p.warnings.length&&p.basePortions!==null&&!entry.idCollision&&items.length<I.MAX_BATCH;
     title.append(checked,el('span',p.name));card.append(title,el('p',[p.category,p.source,p.sourcePage,p.minutes!==null?p.minutes+' Min. gesamt':'',p.activeMinutes!==null?p.activeMinutes+' Min. aktiv':''].filter(Boolean).join(' · '),'hint'));
     if(p.sourceUrl){const a=el('a','Originalquelle öffnen','recipe-link');a.href=p.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
     const label=el('label','Basisportionen laut Vorlage');const base=el('input');base.type='number';base.min=1;base.max=24;base.step=1;base.required=true;base.value=p.basePortions??'';label.append(base);card.append(label);
     if(p.basePortions===null)card.append(el('p','Unbekannte Basisportionen: Bitte anhand der Vorlage ergänzen.','import-warning'));
     for(const w of p.warnings)card.append(el('p',w,'import-warning'));
     let duplicate=null;
     if(entry.duplicates.length){card.append(el('p','Mögliches Duplikat: '+entry.duplicates.join(', '),'import-warning'));const warning=el('label',undefined,'check');duplicate=el('input');duplicate.type='checkbox';warning.append(duplicate,el('span','Trotzdem als neues Gericht übernehmen'));card.append(warning);}
     if(entry.idCollision)card.append(el('p','Gerichts-ID bereits belegt. Übernahme gesperrt; eine neue Import-ID ist erforderlich.','import-warning'));
     const details=el('details');details.open=!!p.warnings.length;details.append(el('summary',p.ingredients.length+' Zutaten & Zubereitung'));
     const list=el('ul',undefined,'scale-list');
     for(const ingredient of p.ingredients)list.append(el('li',[ingredient.amount===null?'':ingredient.amount.toLocaleString('de-DE'),ingredient.unit,ingredient.name].filter(Boolean).join(' ')+(ingredient.amount===null?' (Menge offen)':'')));
     details.append(list);if(p.notes)details.append(el('p',p.notes));if(p.tags.length)details.append(el('p',p.tags.join(', '),'hint'));card.append(details);
     items.push({entry,checked,base,duplicate});card.addEventListener('input',controls);$('importList').append(card);
   }
   controls();
 }
 async function load(fn){
   if(busy)return;
   reset();busy=true;const attempt=++runId;controls();message('Vorschläge werden geprüft …');
   try{const result=await fn();if(attempt!==runId||!dialog.open)return;if(result)render(result);}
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
   if(choice==='dismissed'&&!confirm(selected.length+' Vorschläge dauerhaft verwerfen? Die Quittung gilt auch auf dem anderen Gerät.'))return;
   busy=true;controls();message('',true);
   try{
     if(original!==getState())throw Error('Der Datenstand hat sich geändert. Bitte Vorschau neu laden.');
     const steps=I.apply(original,selected.map(x=>({...x.entry,basePortions:x.base.value,allowDuplicate:!!x.duplicate?.checked})),choice);
     await save(steps,original);announce(selected.length+(choice==='accepted'?' Gericht(e) übernommen.':' Vorschläge verworfen.'));dialog.close();
   }catch(e){message(e.message,true);}
   finally{busy=false;controls();}
 }
 function open(){showRecipes();reset();dialog.showModal();if(sync.inboxReady())inbox();else message('Mit Google verbinden oder Rezeptpaket aus der Zwischenablage einfügen.');}
 $('openRecipeImport').addEventListener('click',open);$('inboxOpen').addEventListener('click',open);
 $('inboxRead').addEventListener('click',()=>inbox());
 $('inboxCreate').addEventListener('click',()=>inbox(true));
 $('importConnect').addEventListener('click',async()=>{
   if(!sync.canConnect()){dialog.close();showData();return;}
   busy=true;controls();message('Google-Anmeldung läuft …');
   try{if(await sync.connect()){busy=false;await inbox();}else message('Google-Anmeldung fehlgeschlagen. Unter Daten & App kannst Du ein anderes Konto auswählen.',true);}
   finally{busy=false;controls();}
 });
 $('importPreview').addEventListener('click',()=>load(()=>I.parse($('importText').value.trim())));
 $('importPaste').addEventListener('click',async()=>{try{$('importText').value=await navigator.clipboard.readText();}catch(e){message('Bitte halte das Textfeld gedrückt und wähle Einfügen.',true);$('importText').focus();}});
 $('importAccept').addEventListener('click',()=>decide('accepted'));
 $('importDismiss').addEventListener('click',()=>decide('dismissed'));
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{runId++;busy=false;reset();});
}
root.MealImportUI={create};
})(window);
