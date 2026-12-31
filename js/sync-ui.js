(function(root){
'use strict';
const S=root.MealSyncCore,E=root.MealSyncEngine,C=root.MealCore,I=root.MealImportCore,R=root.MealRetention,$=id=>document.getElementById(id);
const PREF='wochenmenue-a05-config',PHOTO='wochenmenue-header-v1',NAMES='wochenmenue-profile-names-v1';
function create({store,save,canApply,showData,announce,onNamesChanged=()=>{}}){
 let busy=false,preview=null,previewLocal=null,error='',timer,backoff=0,lastCheck=null,previewValid=false,retentionPlan=null;
 let inboxCache=null,lastInboxCheck=0,lastPhotoCheck=0,photoCache=null;
 try{const p=JSON.parse(localStorage.getItem(PHOTO)||'null');if(p&&root.MealGoogleSync.validPhoto(p.src))photoCache=p;}catch(e){}
 function renderPhoto(){
   const img=$('headerPhoto'),src=photoCache?.fileId===store.syncSummary?.fileId&&photoCache?.src?photoCache.src:'icons/icon-192.png';
   if(img.getAttribute('src')!==src)img.src=src;
 }
 $('headerPhoto').addEventListener('error',()=>{photoCache=null;try{localStorage.removeItem(PHOTO);}catch(e){}renderPhoto();});
 async function checkPhoto(){
   const id=store.syncSummary?.fileId;
   if(!id||!api.connected()||!navigator.onLine||Date.now()-lastPhotoCheck<600000)return;
   lastPhotoCheck=Date.now();
   try{
     const src=await api.photo(id);
     if(store.syncSummary?.fileId!==id||!api.connected())return;
     photoCache=src?{fileId:id,src}:null;
     try{if(photoCache)localStorage.setItem(PHOTO,JSON.stringify(photoCache));else localStorage.removeItem(PHOTO);}catch(e){}
     renderPhoto();
   }catch(e){/* optional private image: never block synchronization */}
 }

 let namesCache=null,lastNamesCheck=0,namesDirty=false,namesEditBase=null;
 try{const p=JSON.parse(localStorage.getItem(NAMES)||'null');if(p&&root.MealGoogleSync.validNames(p.names))namesCache=p;}catch(e){}
 const names=()=>namesCache&&store.syncSummary&&namesCache.fileId===store.syncSummary.fileId?namesCache.names:null;
 const nameFor=device=>names()?.[device]||('Person '+(device==='A'?'1':'2'));
 function updateNameFields(){
   if(!namesDirty){$('profileNameA').value=names()?.A||'';$('profileNameB').value=names()?.B||'';}
 }
 function cacheNames(fileId,value,force=false){
   const previous=JSON.stringify(names());namesCache=value?{fileId,names:value}:null;
   try{if(namesCache)localStorage.setItem(NAMES,JSON.stringify(namesCache));else localStorage.removeItem(NAMES);}catch(e){}
   if(force){namesDirty=false;namesEditBase=null;}updateNameFields();if(previous!==JSON.stringify(names()))onNamesChanged();
 }
 function namesMessage(message){$('profileNamesStatus').textContent=message;}
 async function checkNames(force=false,quiet=true){
   const id=store.syncSummary?.fileId;
   if(!id||!api.connected()||!navigator.onLine||!force&&Date.now()-lastNamesCheck<120000)return;
   lastNamesCheck=Date.now();
   try{
     const result=await api.readNames(id);
     if(store.syncSummary?.fileId!==id||!api.connected())return;
     cacheNames(id,result.names,force&&!quiet);
     namesMessage(result.names?'Private Namen geladen.':'Noch keine privaten Namen eingerichtet.');
   }catch(e){if(!quiet)namesMessage(e.message);}
 }
 for(const field of ['profileNameA','profileNameB'])$(field).addEventListener('input',()=>{if(!namesDirty)namesEditBase=names();namesDirty=true;});
 $('profileReadNames').addEventListener('click',()=>{if(namesDirty&&!confirm('Ungespeicherte Namenseingaben verwerfen und das private Profil abrufen?'))return;run(()=>checkNames(true,false));});
 $('profileSaveNames').addEventListener('click',()=>run(async()=>{
   const id=store.syncSummary?.fileId;
   if(!id||!api.connected()||!navigator.onLine)throw Error('Bitte zuerst die private Google-Tabelle verbinden.');
   const value={A:$('profileNameA').value.trim(),B:$('profileNameB').value.trim()};
   if(!root.MealGoogleSync.validNames(value)){namesMessage('Bitte zwei unterschiedliche Vornamen eingeben.');return;}
   if(!confirm('Diese Namen in Eurer verbundenen privaten Google-Tabelle speichern?'))return;
   try{const saved=await api.writeNames(id,value,namesDirty?namesEditBase:names());if(store.syncSummary?.fileId!==id)return;cacheNames(id,saved,true);namesMessage('Namen gemeinsam gespeichert. Auf dem anderen Gerät beim nächsten Abgleich verfügbar.');}
   catch(e){namesMessage(e.message);}
 }));
 updateNameFields();
 const emailValid=s=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
 const api=root.MealGoogleSync.create(()=>render());
 const bring=root.MealBringCore.create({storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)},api,protectedId:()=>store.syncSummary?.fileId,uuid:()=>crypto.randomUUID(),lock:fn=>navigator.locks?navigator.locks.request('wochenmenue-bring-file',fn):fn()});
 function config(){
   try{
     const v=JSON.parse(localStorage.getItem(PREF)||'{}');
     // Reuse only the A03 client ID, never its test table or device state.
     const a03=JSON.parse(localStorage.getItem('wochenmenue-a03-test-config')||'{}');
     return {clientId:typeof v.clientId==='string'?v.clientId:typeof a03.clientId==='string'?a03.clientId:'',project:typeof v.project==='string'?v.project:'',key:typeof v.key==='string'?v.key:'',file:typeof v.file==='string'?v.file:'',device:v.device==='B'?'B':'A',accountHint:emailValid(v.accountHint)?v.accountHint:'',accountClient:typeof v.accountClient==='string'?v.accountClient:''};
   }catch(e){return {clientId:'',key:'',project:'',file:'',device:'A',accountHint:'',accountClient:''};}
 }
 const prefs=config();
 let rememberedAccount=prefs.accountHint,accountClient=prefs.accountClient;
 const hint=()=>accountClient===$('syncClient').value.trim()?rememberedAccount:'';
 $('syncClient').value=prefs.clientId;$('syncProject').value=prefs.project;$('syncKey').value=prefs.key;$('syncFile').value=store.syncSummary?'https://docs.google.com/spreadsheets/d/'+store.syncSummary.fileId+'/edit':prefs.file;$('syncDevice').value=store.syncSummary?.device||prefs.device;
 function remember(){
   localStorage.setItem(PREF,JSON.stringify({clientId:$('syncClient').value.trim(),project:$('syncProject').value.trim(),key:$('syncKey').value.trim(),file:store.syncSummary?'https://docs.google.com/spreadsheets/d/'+store.syncSummary.fileId+'/edit':$('syncFile').value.trim(),device:$('syncDevice').value,accountHint:hint(),accountClient:hint()?accountClient:''}));
 }
 function link(id){$('syncLink').hidden=!id;if(id)$('syncLink').href='https://docs.google.com/spreadsheets/d/'+id+'/edit';else $('syncLink').removeAttribute('href');}
 function eventMeta(device){return {id:crypto.randomUUID(),device,time:new Date().toISOString()};}
 function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
 function labelKey(k,local,online){
   const id=k.slice(2);
   if(k[0]==='p')return 'Plan '+id;
   if(k[0]==='h')return 'Kochbestätigung '+id;
   if(k[0]==='l')return 'Historische Rezeptverknüpfung '+id;
   if(k[0]==='i')return 'Rezeptimport '+id;
   if(k[0]==='x'||k[0]==='o'){const [name,unit]=JSON.parse(k.slice(13));return (k[0]==='o'?'Zutatenanpassung ':'Vorrat ')+k.slice(2,12)+' · '+name+(unit?' ('+unit.replace(/^custom:/,'')+')':'');}
   if(k[0]==='s')return 'Zusatzartikel · Woche ab '+k.slice(2,12);
   const name=local.recipes.find(r=>r.id===id)?.name||online.recipes.find(r=>r.id===id)?.name||id;
   return name+({r:' – Rezept',f:' – Favorit',a:' – Bewertung '+nameFor('A'),b:' – Bewertung '+nameFor('B'),u:' – Wunsch '+nameFor('A'),v:' – Wunsch '+nameFor('B')}[k[0]]||'');
 }
 function describe(k,v,source){
   if(v===null)return k[0]==='x'?'Keine Vorratsmarkierung':k[0]==='a'||k[0]==='b'?'Noch nicht bewertet':'Nicht vorhanden';
   if(k[0]==='x'){const [amount,unknown]=JSON.parse(v),unit=JSON.parse(k.slice(13))[1].replace(/^custom:/,'');return 'Vorrat vorhanden · '+root.MealShoppingCore.quantity(amount,unit,unknown);}
   if(k[0]==='o')return v.name+' · '+(v.basis===null?'automatische Menge':root.MealShoppingCore.quantity(v.amount,v.unit));
   if(k[0]==='s')return v.name+' · '+root.MealShoppingCore.quantity(v.amount,v.unit);
   if(k[0]==='i')return v.status==='accepted'?'Übernommen ('+v.basePortions+' Portionen)':'Verworfen';
   if(k[0]==='h')return [v.name,v.portions+' Portionen',v.note].filter(Boolean).join(' · ');
   if(k[0]==='l')return source.recipes.find(r=>r.id===v)?.name||v;
   if(k[0]==='u'||k[0]==='v')return 'Gewünscht';
   if(k[0]==='f')return v?'❤️ Favorit':'Kein Favorit';
   if(k[0]==='a'||k[0]==='b')return v+' / 10';
   if(k[0]==='p'){
     const type={cook:'Kochen',warm:'Aufwärmen',out:'Auswärts',free:'Kein Kochtag',baguette:'Baguette'}[v.type];
     const name=source.recipes.find(r=>r.id===v.recipeId)?.name||v.recipeId||v.text||'';
     return [type,name,v.portions?v.portions+' Portionen':'',v.sourceDate?'vom '+v.sourceDate:'',C.mealStatus[v.type]?.options[v[C.mealStatus[v.type]?.key]]||'',v.purchaseStatus?C.purchaseLabels[v.purchaseStatus]:'',v.note].filter(Boolean).join(' · ');
   }
   return [v.name,v.category,v.basePortions+' Basisportionen',v.minutes===null?'':v.minutes+' Min. gesamt',v.activeMinutes===null?'':v.activeMinutes+' Min. aktiv',...v.ingredients.map(i=>[i.amount??'',i.unit,i.name].filter(x=>x!=='').join(' ')),v.tags.join(', '),v.source,v.sourcePage,v.sourceUrl,v.notes].filter(Boolean).join('\n');
 }
 function detail(k,one,two,local,online,labels=['Gemeinsam','Vorschlag']){
   const box=el('div',undefined,'sync-change');box.append(el('strong',labelKey(k,local,online)),el('p',labels[0]+': '+describe(k,one,online)),el('p',labels[1]+': '+describe(k,two,local)));return box;
 }
 function renderPreview(){
   $('syncJoin').hidden=!preview;previewValid=false;
   if(!preview)return;
   const local=store.data,online=preview.base.data;previewLocal=local;
   $('syncJoinSummary').textContent='Dieses Gerät: '+local.recipes.length+' Gerichte, '+Object.keys(local.plan).length+' Tage, '+Object.keys(local.shopping).length+' Einkaufswochen. Gemeinsam: '+online.recipes.length+' Gerichte, '+Object.keys(online.plan).length+' Tage, '+Object.keys(online.shopping).length+' Einkaufswochen.';
   const box=$('syncJoinPreview');box.replaceChildren();$('syncJoinError').hidden=true;
   const overlap=S.compareInitial(local,online);
   if(overlap.length){
     box.append(el('p',overlap.length+' unterschiedliche Einträge/Felder mit gleicher ID oder gleichem Datum:'));
     for(const c of overlap)box.append(detail(c.key,c.online,c.local,local,online,['Gemeinsam','Dieses Gerät']));
   }else box.append(el('p','Keine unterschiedlichen Einträge mit gleicher ID oder gleichem Datum.'));
   const duplicates=local.recipes.filter(r=>online.recipes.some(x=>x.id!==r.id&&x.name.trim().toLocaleLowerCase('de-DE')===r.name.trim().toLocaleLowerCase('de-DE')));
   if(duplicates.length)box.append(el('p','Mögliche doppelte Gerichte (unterschiedliche IDs, keine automatische Löschung): '+duplicates.map(r=>r.name).join(', ')));
   try{
     const merged=S.mergeInitial(local,online,$('syncJoinChoice').value);
     previewValid=true;
     const changes=S.diff(online,merged),localChanges=S.diff(local,merged);
     box.append(el('p','Ergebnis: '+merged.recipes.length+' Gerichte, '+Object.keys(merged.plan).length+' Planungstage. '+changes.length+' Änderungen am gemeinsamen Stand, '+localChanges.length+' am lokalen Stand.'));
     for(const c of changes.filter(c=>!S.eq(c.before,c.after)))box.append(detail(c.key,c.before,c.after,merged,online,['Gemeinsam bisher','Nach Übernahme']));
     if(localChanges.length)box.append(el('p','Änderungen an diesem Gerät:'));
     for(const c of localChanges.filter(c=>!S.eq(c.before,c.after)))box.append(detail(c.key,c.before,c.after,merged,local,['Lokal bisher','Nach Übernahme']));
   }catch(e){$('syncJoinError').hidden=false;$('syncJoinError').textContent='Diese Zusammenführung wäre inkonsistent: '+e.message+' Wähle eine andere Variante oder passe zunächst die lokale Planung an.';}
   renderButtons();
 }
 function retentionReady(meta){
   return !!meta&&api.connected()&&navigator.onLine&&canApply()&&!(meta.pendingCount??meta.pending.length)&&!(meta.baseConflictCount??meta.base.conflicts.length);
 }
 function retentionMatches(meta){
   return !!retentionPlan&&retentionReady(meta)&&meta.fileId===retentionPlan.fileId&&meta.count===retentionPlan.count&&meta.digest===retentionPlan.digest&&C.key(new Date())===retentionPlan.today;
 }
 function clearRetention(){
   retentionPlan=null;$('retentionResult').hidden=true;$('retentionBackedUp').checked=false;
 }
 function retentionCount(c){return c.history+c.plan+c.shoppingItems;}
 function renderButtons(){
   const meta=store.syncSummary,auth=api.connected(),stale=store.hasChanged(),blocked=busy||stale||!!store.problem;
   $('syncConnect').disabled=busy||auth||stale||!!store.problem||!navigator.onLine;
   $('syncConnect').textContent=hint()?'Mit bisherigem Konto verbinden':'Mit Google verbinden';
   $('syncQuickConnect').textContent=hint()?'Mit bisherigem Konto verbinden':'Mit Google verbinden';
   $('syncQuickConnect').hidden=!meta||auth||!navigator.onLine;
   $('syncQuickConnect').disabled=$('syncConnect').disabled;
   $('syncChooseAccount').hidden=auth||!hint();$('syncChooseAccount').disabled=blocked||!navigator.onLine;
   $('syncAccount').hidden=!hint();$('syncAccount').textContent=hint()?'Gemerkter Google-Account: '+hint():'';
   $('syncSignOut').hidden=!auth;$('syncSignOut').disabled=busy;
   $('syncMaintenance').hidden=!meta;
   $('syncCheckpoint').disabled=blocked||!meta||!auth||!navigator.onLine||!meta.count||!!meta.baseConflictCount||!canApply();
   $('retentionPreview').disabled=blocked||!retentionReady(meta);
   if(retentionPlan&&!retentionMatches(meta)){clearRetention();$('retentionStatus').textContent='Der Datenstand hat sich geändert. Bitte neue Vorschau erstellen.';}
   $('retentionApply').disabled=blocked||!retentionMatches(meta)||!$('retentionBackedUp').checked||!(retentionPlan&&retentionCount(retentionPlan.counts));
   $('retentionBackedUp').disabled=busy;
   $('retentionBackup').disabled=busy||stale||!!store.problem;
   $('syncNow').hidden=!meta;$('syncNow').disabled=blocked||!auth||!navigator.onLine||Date.now()<backoff;
   $('syncDevice').disabled=busy||!!meta||!!preview;
   for(const id of ['profileSaveNames','profileReadNames'])$(id).disabled=blocked||!meta||!auth||!navigator.onLine;
   for(const id of ['syncClient','syncProject','syncKey'])$(id).disabled=busy||(id==='syncClient'&&auth);
   $('syncChooseFile').hidden=!!meta;
   $('syncFile').disabled=busy||!!preview;
   $('syncOpen').disabled=blocked||!auth||!!preview;
   $('syncCreate').disabled=blocked||!auth||!!preview||$('syncDevice').value!=='A'||!!$('syncFile').value.trim();
   $('syncPicker').disabled=blocked||!auth||!!preview;
   $('syncDetach').hidden=!meta;$('syncDetach').disabled=blocked||!!meta?.pendingCount||!!meta?.baseConflictCount;
   $('syncJoinChoice').disabled=busy;$('syncBackedUp').disabled=busy;
   $('syncJoinConfirm').disabled=blocked||!auth||!previewValid||!$('syncBackedUp').checked;
   $('syncJoinCancel').disabled=busy;
 }
 function render(){
   renderPhoto();
   if(preview&&!S.eq(previewLocal,store.data)){$('syncBackedUp').checked=false;renderPreview();}
   const meta=store.syncSummary,auth=api.connected(),pending=meta?.pendingCount||0;
   const conflicts=store.conflicts,n=conflicts.length;
   const offline=!navigator.onLine,stale=store.hasChanged();
   let short='Lokal',message='Lokal gespeichert. Noch keine gemeinsame Tabelle verbunden.';
   if(meta){
     short=n?'Konflikt':offline?'Offline':!auth?'Anmelden':pending?'Ausstehend':error?'Fehler':busy?'Abgleich…':'Gemeinsam';
     message=nameFor(meta.device)+' · '+(offline?'Offline – lokal gespeichert.':!auth?'Google-Anmeldung erforderlich. Lokale Nutzung bleibt möglich.':busy?'Abgleich läuft…':error?'Abgleich fehlgeschlagen.':pending?'Änderungen lokal vorgemerkt.':'Gemeinsamer Stand, '+(lastCheck||meta.lastSync?'zuletzt geprüft '+new Date(lastCheck||meta.lastSync).toLocaleString('de-DE')+'.':'Abgleich ausstehend.'));
     if(pending)message+=' '+pending+' ausstehende Änderung(en).';if(n)message+=' '+n+' Konflikt(e) prüfen.';
     if(!auth||error||n||pending)short=n?'Konflikt':offline?'Offline':!auth?'Anmelden':error?'Fehler':'Ausstehend';
   }else if(auth)message='Google verbunden. Neue gemeinsame Tabelle anlegen oder vorhandene Datei prüfen.';
   if(store.problem||stale)short='Speicher prüfen';
   $('dataShortcut').title='Daten & App – '+short;$('dataShortcut').setAttribute('aria-label',$('dataShortcut').title);$('dataShortcut').dataset.status=short;
   $('syncStatus').textContent=message;
   const capacity=$('syncCapacity'),archived=meta?.archiveCount??0,used=meta?meta.count-archived+pending:0,near=used>=S.WRITE_LIMIT*.8||!!meta&&meta.count+pending>=S.MAX_TOTAL_EVENTS*.8;
   capacity.hidden=!meta;capacity.classList.toggle('error',near);
   capacity.textContent=meta?'Aktives Änderungsprotokoll: '+used.toLocaleString('de-DE')+' / '+S.WRITE_LIMIT.toLocaleString('de-DE')+' Einträge (inkl. Vormerkungen).'+(archived?' '+archived.toLocaleString('de-DE')+' Einträge durch Checkpoint zusammengefasst.':'')+(near?' Bitte beide Geräte sichern und rechtzeitig Wartung abstimmen. Keine Tabellenzeilen selbst löschen.':''):'';

   $('syncError').hidden=!error;$('syncError').textContent=error;
   $('syncBanner').hidden=!(meta&&(n||error||pending||!auth&&!offline));
   $('syncBannerText').textContent=n?n+' Synchronisationskonflikt(e). Bitte prüfen.':!auth&&!offline?'Für den Abgleich erneut mit Google verbinden.':error?'Abgleich nicht möglich. Lokale Daten bleiben erhalten.':pending?pending+' Änderung(en) lokal gespeichert, noch nicht bestätigt.':'Für den Abgleich erneut mit Google verbinden.';
   const receipts=meta&&auth&&!offline&&inboxCache?.fileId===meta.fileId?store.receipts:{};
   const available=meta&&auth&&!offline&&inboxCache?.fileId===meta.fileId?inboxCache.records.filter(x=>!Object.hasOwn(receipts,x.proposal.importId)).length:0;
   $('inboxBanner').hidden=available===0;
   $('inboxBannerText').textContent=available===1?'1 neuer Rezeptvorschlag im Eingang':available+' neue Rezeptvorschläge im Eingang';
   $('openRecipeImport').textContent=available?'Google-Rezepteingang ('+available+')':'Google-Rezepteingang öffnen';
   const current=meta?.device||$('syncDevice').value;
   $('ratingLabelA').textContent=nameFor('A')+(current==='A'?' (Du)':'');
   $('ratingLabelB').textContent=nameFor('B')+(current==='B'?' (Du)':'');
   for(const option of $('syncDevice').options)option.textContent=nameFor(option.value)+' – '+(option.value==='A'?'erstes Gerät':'zweites Gerät');
   if(meta){link(meta.fileId);$('syncDevice').value=meta.device;}
   $('syncConflicts').hidden=!n;
   const list=$('syncConflictList');list.replaceChildren();
   if(meta&&n){
     // Only confirmed online conflicts are actionable; the pending ones may still change.
     const base=store.sync.base,slots=S.slots(base.data);
     for(const c of conflicts){
       const card=el('div',undefined,'sync-conflict-card');
       card.append(el('strong','Vorschlag von '+nameFor(c.event.device)+' · '+new Date(c.event.time).toLocaleString('de-DE')),el('p',c.reason));
       const details=el('details');details.append(el('summary','Beide Varianten ansehen'));
       let proposal=base.data;
       try{const map=S.slots(base.data);for(const ch of c.event.changes.filter(x=>!S.readGuard(x)))if(ch.after===null)map.delete(ch.key);else map.set(ch.key,ch.after);proposal=S.fromSlots(map);}catch(e){}
       for(const ch of c.event.changes.filter(x=>!S.readGuard(x)))details.append(detail(ch.key,slots.get(ch.key)??null,ch.after,proposal,base.data));
       const protectedPlan=S.blockedProposal(base.data,c.event);
       if(protectedPlan)card.append(el('p',S.isRetention(c.event)?'Eine Altdatenbereinigung ist inzwischen veraltet. Bitte den gemeinsamen Stand behalten und eine neue Vorschau prüfen.':'Ein Tag wurde inzwischen gekocht oder eingekauft. Bitte den gemeinsamen Stand behalten.'));
       card.append(details);
       const actions=el('div',undefined,'actions');
       for(const [choice,title] of [['online','Gemeinsamen Stand behalten'],['proposal','Vorschlag übernehmen']]){
         const b=el('button',title,choice==='online'?'secondary':'primary');b.type='button';
         b.disabled=choice==='proposal'&&protectedPlan||busy||stale||pending>0||!base.conflicts.some(x=>x.event.id===c.event.id)||!canApply();
         b.addEventListener('click',()=>run(async()=>{
           if(!confirm(title+'? Die Wahl wird mit beiden Geräten abgeglichen.'))return;
           const m=store.sync;if(!m||m.pending.length||!canApply())throw Error('Bitte zuerst die übrigen Änderungen abgleichen und offene Eingaben schließen.');
           const updated=E.enqueueResolution(m,c.event.id,choice,eventMeta(m.device));await save(S.project(updated).data,false,updated,true);schedule();
         }));actions.append(b);
       }
       card.append(actions);if(pending)card.append(el('p','Zuerst die ausstehenden Änderungen abgleichen.'));list.append(card);
     }
   }
   renderButtons();
 }
 async function run(work,quiet=false){
   if(busy)return false;busy=true;render();
   try{await work();error='';return true;}
   catch(e){error=e.message||'Gemeinsamer Abgleich fehlgeschlagen.';if(!quiet)announce(error,true);return false;}
   finally{busy=false;render();}
 }
 function schedule(delay=1500){
   clearTimeout(timer);
   if(!store.syncSummary||!api.connected()||!navigator.onLine||document.hidden||store.hasChanged()||store.problem)return;
   timer=setTimeout(()=>{if(!busy&&canApply())syncNow(true);else if(!document.hidden)schedule(5000);},Math.max(delay,backoff-Date.now()));
 }
 async function exchange(checkSnapshot=false){
   return E.exchange(api,{
     current:()=>store.sync,
     commit:async m=>{
       if(!canApply())return false;
       const previous=store.sync;
       // Do not write solely to update a poll timestamp; avoid needless cross-tab invalidation.
       if(!S.eq({...previous,lastSync:null},{...m,lastSync:null}))await save(S.project(m).data,false,m,true);
       return true;
     }
   },{checkSnapshot});
 }
 async function syncNow(auto=false){
   if(!store.syncSummary||!api.connected()||!navigator.onLine||busy||Date.now()<backoff||!canApply()){render();return;}
   await run(async()=>{
     try{
       const done=await exchange(!auto);
       if(done){lastCheck=new Date().toISOString();backoff=0;await checkPhoto();await checkNames(!auto);await checkInbox();}
     }catch(e){backoff=Date.now()+90000;throw e;}
   },auto);
   schedule(store.syncSummary?.pendingCount?5000:60000);
 }
 async function inspect(id){
   if(store.problem||store.hasChanged())throw Error('Bitte zuerst den lokalen Speicher prüfen.');
   const selected=S.fileId(id),meta=store.sync;
   if(meta&&meta.fileId!==selected)throw Error('Bitte die bereits verbundene gemeinsame Tabelle auswählen, nicht eine andere Datei.');
   const result=await E.inspect(api,selected,meta);
   if(meta){lastCheck=null;schedule(750);return;}
   preview=result;$('syncFile').value='https://docs.google.com/spreadsheets/d/'+selected+'/edit';remember();link(selected);$('syncBackedUp').checked=false;$('syncJoinChoice').value='merge-online';$('syncJoinDetails').open=true;renderPreview();
 }
 for(const field of ['syncClient','syncProject','syncKey','syncFile','syncDevice'])$(field).addEventListener('change',()=>{try{remember();}catch(e){error='Einstellungen konnten nicht gespeichert werden.';}if(field==='syncClient')preloadLogin();render();});
 $('syncSettings').addEventListener('toggle',()=>{if($('syncSettings').open&&navigator.onLine&&$('syncClient').value.trim())api.preload().catch(()=>{});});
 function preloadLogin(){
   if(navigator.onLine&&$('syncClient').value.trim()&&!api.connected())api.preload().catch(()=>{});
 }
 async function connect(choose=false){
   return run(async()=>{
     if(store.problem||store.hasChanged())throw Error('Bitte zuerst den lokalen Speicher prüfen.');
     if(!$('syncClient').value.trim()){
       showData();$('syncSettings').open=true;$('syncClient').focus();throw Error('Bitte einmal die bisherige OAuth-Client-ID eintragen.');
     }
     remember();
     const client=$('syncClient').value.trim();
     const email=await api.connect(client,{hint:hint(),choose});
     rememberedAccount=email;accountClient=email?client:'';
     // Storage trouble must not invalidate an otherwise successful sign-in.
     try{remember();}catch(e){announce('Google verbunden; Konto konnte nicht dauerhaft gemerkt werden.',true);}
     backoff=0;inboxCache=null;lastInboxCheck=0;lastPhotoCheck=0;lastNamesCheck=0;
     if(store.syncSummary)schedule(100);else $('syncSettings').open=true;
   });
 }
 $('syncConnect').addEventListener('click',()=>connect());
 $('syncQuickConnect').addEventListener('click',()=>connect());
 $('syncChooseAccount').addEventListener('click',()=>connect(true));
 $('syncSignOut').addEventListener('click',()=>{api.clear();inboxCache=null;lastInboxCheck=0;error='';render();});
 $('syncCheckpoint').addEventListener('click',()=>run(async()=>{
   const before=store.sync;
   if(!before||!canApply()||before.base.conflicts.length||!api.connected()||!navigator.onLine)throw Error('Bitte offene Eingaben und Konflikte zuerst klären.');
   if(!confirm('Habt Ihr beide Geräte aktualisiert und eine JSON-Sicherung erstellt? Der bestätigte Datenstand wird im Blatt „Wochenmenue_Checkpoint“ derselben privaten Google-Tabelle gespeichert. Kein Rezept und keine Protokollzeile wird gelöscht. Ausstehende lokale Änderungen bleiben erhalten. Fortfahren?'))return;
   $('syncCheckpointStatus').textContent='Bestätigten Datenstand prüfen und zusammenfassen …';
   try{
     const online=await E.createCheckpoint(api,before),current=store.sync;
     if(!current||current.fileId!==before.fileId||current.count!==before.count||current.digest!==before.digest||!canApply())throw Error('Der Checkpoint ist ggf. gespeichert. Bitte lokale Eingaben schließen und erneut abgleichen.');
     const next=E.reconcile(current,online,new Date().toISOString());
     await save(S.project(next).data,false,next,true);
     if(store.sync?.archiveCount!==next.archiveCount||store.sync?.digest!==next.digest)throw Error('Checkpoint ist online gespeichert, aber lokal noch nicht bestätigt. Bitte Speicher prüfen und erneut abgleichen.');
     $('syncCheckpointStatus').textContent='Checkpoint bestätigt. '+(next.archiveCount??0).toLocaleString('de-DE')+' bisherige Einträge zusammengefasst. Alle Originaleinträge bleiben erhalten.';
     schedule(100);
   }catch(e){$('syncCheckpointStatus').textContent=e.message;throw e;}
 }));
 $('retentionBackedUp').addEventListener('change',renderButtons);
 $('retentionBackup').addEventListener('click',()=>$('export').click());
 async function checkedRetention(meta,today){
   if(!retentionReady(meta))throw Error('Bitte beide Geräte abgleichen, offene Eingaben und Konflikte klären.');
   const online=await E.inspect(api,meta.fileId,meta,{checkSnapshot:true}),current=store.sync;
   if(!retentionReady(current)||current.fileId!==meta.fileId||current.count!==meta.count||current.digest!==meta.digest||online.count!==meta.count||online.digest!==meta.digest||C.key(new Date())!==today)throw Error('Der gemeinsame Stand hat sich geändert. Bitte jetzt abgleichen und eine neue Vorschau erstellen.');
   // Keep freshly verified metadata, not a local unconfirmed projection.
   return E.reconcile(current,online,new Date().toISOString());
 }
 $('retentionPreview').addEventListener('click',()=>run(async()=>{
   clearRetention();$('retentionStatus').textContent='Gemeinsame Altdaten prüfen …';
   try{
     const today=C.key(new Date()),meta=await checkedRetention(store.sync,today),p=R.preview(meta.base.data,today),c=p.counts;
     retentionPlan={fileId:meta.fileId,count:meta.count,digest:meta.digest,today,counts:c};
     const date=d=>C.date(d).toLocaleDateString('de-DE');
     $('retentionSummary').textContent='Kochhistorie zusammenfassen vor '+date(p.cutoffs.history)+': '+c.history+' · Planung vor '+date(p.cutoffs.plan)+': '+c.plan+' Tage · abgeschlossene Einkaufswochen (Ende vor '+date(p.cutoffs.shopping)+'): '+c.shopping+' ('+c.shoppingItems+' Artikelanpassungen/Vorratsmarkierungen). Geschützt bleiben '+c.protectedWeeks+' alte Einkaufswochen und '+c.protectedPlans+' alte Planungstage.';
     $('retentionResult').hidden=false;
     $('retentionStatus').textContent=retentionCount(c)?'Vorschau bereit. Es wurde noch nichts entfernt.':'Keine zu bereinigenden Einträge vorhanden.';
   }catch(e){$('retentionStatus').textContent=e.message;throw e;}
 }));
 $('retentionApply').addEventListener('click',()=>run(async()=>{
   const before=store.sync;
   if(!retentionMatches(before)||!$('retentionBackedUp').checked||!retentionCount(retentionPlan.counts))throw Error('Bitte zuerst die aktuelle Vorschau und Sicherung bestätigen.');
   const p=retentionPlan,c=p.counts;
   if(!confirm('Geprüfte Einträge aus dem aktiven gemeinsamen Bestand entfernen? Kochhistorie: '+c.history+', Planungstage: '+c.plan+', Einkaufswochen: '+c.shopping+'. Rezepte und offene Zusatzartikel bleiben erhalten. Kochhäufigkeit und letztes Kochdatum bleiben als dauerhafte Statistik erhalten. Archivierte Einzeltage sind nicht mehr korrigierbar.'))return;
   let staged=false,confirmed=false;
   $('retentionStatus').textContent='Vorschau erneut prüfen …';
   try{
     const fresh=await checkedRetention(before,p.today);
     if(!retentionMatches(store.sync))throw Error('Die Vorschau ist nicht mehr aktuell. Bitte erneut prüfen.');
     const next=R.enqueue(fresh,p.today,()=>eventMeta(fresh.device));
     if(!S.eq(next.preview.counts,p.counts)||!next.eventIds.length)throw Error('Die Vorschau hat sich geändert. Bitte erneut prüfen.');
     clearRetention();
     await save(S.project(next.meta).data,false,next.meta,true);staged=true;
     $('retentionStatus').textContent='Bereinigung lokal vorgemerkt; gemeinsamer Abgleich läuft …';
     const done=await exchange(true),current=store.sync;
     confirmed=!!done&&!current?.pending.length;
     if(confirmed)lastCheck=new Date().toISOString();
     if(!done||current?.pending.some(e=>next.eventIds.includes(e.id)))$('retentionStatus').textContent='Bereinigung vorgemerkt, noch nicht vollständig bestätigt. Bitte erneut abgleichen.';
     else if(current?.base.conflicts.some(x=>next.eventIds.includes(x.event.id)))$('retentionStatus').textContent='Bereinigung teilweise oder ganz durch neuere Änderungen gestoppt. Bitte gemeinsamen Stand behalten, Konflikte klären und neue Vorschau prüfen.';
     else $('retentionStatus').textContent='Bereinigung bestätigt. Bitte das zweite Gerät abgleichen und danach bei Bedarf das Protokoll erneut zusammenfassen.';
   }catch(e){$('retentionStatus').textContent=(staged?'Bereinigung vorgemerkt. ':'Keine neue Bereinigung bestätigt. ')+e.message;throw e;}
   finally{if(staged)schedule(confirmed?60000:100);}
 }));
 $('syncNow').addEventListener('click',()=>syncNow());
 $('syncCreate').addEventListener('click',()=>run(async()=>{
   if($('syncDevice').value!=='A'||store.sync||$('syncFile').value.trim())throw Error('Nur '+nameFor('A')+' legt bei der ersten Einrichtung und ohne vorhandenen Tabellenlink eine neue gemeinsame Tabelle an.');
   if(!confirm('Eine neue private produktive Google-Tabelle erstellen? Nur einmal für Euren Haushalt.'))return;
   const id=await api.newFile();$('syncFile').value='https://docs.google.com/spreadsheets/d/'+id+'/edit';link(id);remember();await inspect(id);
 }));
 $('syncOpen').addEventListener('click',()=>run(()=>inspect($('syncFile').value)));
 $('syncPicker').addEventListener('click',()=>run(async()=>{
   remember();const id=await api.pick($('syncProject').value.trim(),$('syncKey').value.trim());if(id)await inspect(id);
 }));
 $('syncJoinChoice').addEventListener('change',()=>{$('syncBackedUp').checked=false;renderPreview();});
 $('syncBackedUp').addEventListener('change',renderButtons);
 $('syncBackup').addEventListener('click',()=>$('export').click());
 $('syncJoinCancel').addEventListener('click',()=>{preview=null;renderPreview();render();});
 $('syncJoinConfirm').addEventListener('click',()=>run(async()=>{
   if(!preview||!previewValid||!$('syncBackedUp').checked||!canApply())throw Error('Bitte zuerst sichern, Vorschau prüfen und offene Eingaben schließen.');
   if(!confirm('Die angezeigte Auswahl wird verbindlich übernommen. Fortfahren?'))return;
   const local=store.data,initial=preview,choice=$('syncJoinChoice').value,device=$('syncDevice').value;
   const online=await E.inspect(api,initial.fileId);
   if(online.digest!==initial.digest||!S.eq(local,store.data)||!S.eq(local,previewLocal)||!canApply()){
     preview=online;$('syncBackedUp').checked=false;renderPreview();throw Error('Der Datenstand hat sich geändert. Bitte die neue Vorschau prüfen und erneut sichern.');
   }
   const meta=E.begin(online,local,choice,device,eventMeta(device));
   await save(S.project(meta).data,false,meta,true);
   preview=null;renderPreview();$('syncSettings').open=true;schedule(100);
   announce('Gemeinsame Datei verbunden. '+nameFor('A')+' gibt diese Tabelle nur für das zweite Google-Konto als Bearbeiter frei.');
 }));
 $('syncDetach').addEventListener('click',()=>run(async()=>{
   const m=store.sync;if(!m||m.pending.length||m.base.conflicts.length||!canApply())throw Error('Bitte zunächst alle Änderungen und Konflikte abgleichen.');
   if(!confirm('Nur lokal weiterarbeiten? Die gemeinsame Tabelle bleibt unverändert. Dieses Gerät wird nicht mehr automatisch synchronisiert. Vorher sichern.'))return;
   await save(store.data,false,null,true);cacheNames(m.fileId,null,true);lastNamesCheck=0;photoCache=null;lastPhotoCheck=0;try{localStorage.removeItem(PHOTO);}catch(e){}renderPhoto();preview=null;lastCheck=null;inboxCache=null;lastInboxCheck=0;api.clear();$('syncFile').value='https://docs.google.com/spreadsheets/d/'+m.fileId+'/edit';remember();link(m.fileId);renderPreview();
 }));
 $('syncDetails').addEventListener('click',showData);
 root.addEventListener('online',()=>{preloadLogin();render();schedule(1200);});
 root.addEventListener('offline',()=>{clearTimeout(timer);render();});
 root.addEventListener('focus',()=>{render();schedule(1500);});
 document.addEventListener('visibilitychange',()=>{render();if(!document.hidden)schedule(2000);});
 // Also refresh controls when the backoff expires, without requiring interaction.
 setInterval(()=>{if(!document.hidden){renderButtons();if(!busy&&store.syncSummary&&api.connected()&&navigator.onLine&&Date.now()>=backoff&&(!lastCheck||Date.now()-Date.parse(lastCheck)>=60000))schedule(1000);}},15000);
 if(store.syncSummary)link(store.syncSummary.fileId);else if(prefs.file){try{link(S.fileId(prefs.file));}catch(e){}}
 // Read only after a successful shared-data exchange; a read failure never marks the main sync failed.
 async function checkInbox(){
   const meta=store.syncSummary;
   if(!meta||!api.connected()||!navigator.onLine||!canApply()||Date.now()-lastInboxCheck<60000)return;
   lastInboxCheck=Date.now();
   try{
     const result=await api.inbox(meta.fileId);
     const parsed=result.exists?await I.fromRows(result.rows):{records:[],errors:[]};
     if(store.syncSummary?.fileId===meta.fileId&&api.connected()){
       inboxCache={fileId:meta.fileId,records:parsed.records};
     }
   }catch(e){inboxCache=null;} // manual inbox still displays the exact error
 }
 async function inbox(create=false){
   const meta=store.syncSummary;
   if(!meta)throw Error('Bitte zuerst die gemeinsame Tabelle unter Daten & App verbinden. Alternativ kannst Du Rezeptdaten einfügen.');
   if(!navigator.onLine||!api.connected())throw Error('Bitte online gehen und mit Google verbinden. Der Einfüge-Import ist auch offline möglich.');
   const result=await api.inbox(meta.fileId,create);
   if(result.exists){
     const parsed=await I.fromRows(result.rows);inboxCache={fileId:meta.fileId,records:parsed.records};lastInboxCheck=Date.now();render();
     return {...result,parsed};
   }
   inboxCache=null;render();return result;
 }
 preloadLogin();
 return {render,schedule,eventMeta,inbox,bring,nameFor,bringReady:()=>api.connected()&&!!api.currentAccount()&&navigator.onLine,inboxReady:()=>!!store.syncSummary&&api.connected()&&navigator.onLine,canConnect:()=>!!store.syncSummary&&!!$('syncClient').value.trim()&&navigator.onLine,connect};
}
root.MealSyncUI={create};
})(window);
