(function(){
'use strict';
const C=window.SyncTest,$=id=>document.getElementById(id);
const SCOPE='https://www.googleapis.com/auth/drive.file';
const BASE='https://sheets.googleapis.com/v4/spreadsheets';
const PREF='wochenmenue-a03-test-config',OUT='wochenmenue-a03-outbox:';
const range=encodeURIComponent(C.TAB+'!A1:F'),headerRange=encodeURIComponent(C.TAB+'!A1:F1');
let token='',expires=0,sheetId='',remote=[],pending=[],busy=false,authorizing=false,expiryTimer;
function notify(msg,error=false){$('notice').hidden=false;$('notice').textContent=msg;$('notice').classList.toggle('error',error);}
function loadConfig(){try{return JSON.parse(localStorage.getItem(PREF)||'{}')||{};}catch(e){return {};}}
function preferences(){try{localStorage.setItem(PREF,JSON.stringify({clientId:$('clientId').value.trim(),file:$('file').value.trim(),device:$('device').value}));}catch(e){/* Test queue itself has explicit storage error handling. */}}
const prefs=loadConfig();
$('clientId').value=typeof prefs.clientId==='string'?prefs.clientId:'';
$('file').value=typeof prefs.file==='string'?prefs.file:'';
$('device').value=C.DEVICES.includes(prefs.device)?prefs.device:'A';
$('device').addEventListener('change',preferences);
$('clientId').addEventListener('change',preferences);
$('file').addEventListener('change',preferences);
function connected(){return !!token&&Date.now()<expires-15000;}
function renderButtons(){
  const auth=connected();
  $('connect').disabled=busy||authorizing||auth;$('clientId').disabled=busy||authorizing||auth;
  $('disconnect').hidden=!token;$('disconnect').disabled=busy;
  for(const id of ['create','open','picker'])$(id).disabled=busy||!auth;
  $('queue').disabled=busy||!sheetId;
  $('send').disabled=busy||!sheetId||!auth||!pending.length;
  $('refresh').disabled=busy||!sheetId||!auth;
}
function clearToken(message){
  token='';expires=0;clearTimeout(expiryTimer);
  $('authStatus').textContent=message||'Nicht verbunden. Die bereits gespeicherten Testvormerkungen bleiben erhalten.';
  renderButtons();
}
async function run(work){if(busy)return;busy=true;renderButtons();try{await work();}catch(e){notify(e.message||'Test fehlgeschlagen.',true);}finally{busy=false;renderButtons();}}
$('connect').addEventListener('click',()=>{
  const client=$('clientId').value.trim();
  if(!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(client)){notify('Bitte die OAuth-Client-ID der Webanwendung eintragen, nicht das Client-Secret.',true);return;}
  if(!window.google?.accounts?.oauth2){notify('Google-Anmeldedienst ist noch nicht verfügbar. Internetverbindung prüfen und Seite erneut öffnen.',true);return;}
  preferences();authorizing=true;renderButtons();
  try{
    const auth=google.accounts.oauth2.initTokenClient({
      client_id:client,scope:SCOPE,include_granted_scopes:false,
      callback:response=>{
        authorizing=false;
        if(response.error||!response.access_token||!String(response.scope||'').split(' ').includes(SCOPE)){clearToken('Google-Verbindung abgelehnt oder notwendiger Dateizugriff nicht erteilt.');notify('Anmeldung nicht abgeschlossen. Prüfe Testnutzer und Google-Konfiguration.',true);return;}
        token=response.access_token;expires=Date.now()+Number(response.expires_in||0)*1000;
        if(!connected()){clearToken('Google-Anmeldung abgelaufen.');notify('Bitte erneut anmelden.',true);return;}
        $('authStatus').textContent='Verbunden · Zugriff nur auf mit dieser App verwendete Dateien.';
        expiryTimer=setTimeout(()=>clearToken('Google-Verbindung abgelaufen. Erneut verbinden; Vormerkungen bleiben erhalten.'),Math.max(0,expires-Date.now()-15000));
        notify('Google-Verbindung hergestellt. Öffne oder erstelle nun die Testtabelle.');renderButtons();
      },
      error_callback:()=>{authorizing=false;clearToken('Anmeldung nicht abgeschlossen.');notify('Google-Anmeldung konnte nicht abgeschlossen werden. Erlaube ggf. das Anmeldefenster im Browser.',true);}
    });
    auth.requestAccessToken({prompt:'select_account'});
  }catch(e){authorizing=false;clearToken('Nicht verbunden.');notify('Google-Verbindung konnte nicht gestartet werden. Prüfe Client-ID und JavaScript-Ursprung.',true);}
});
$('disconnect').addEventListener('click',()=>{clearToken();notify('Google-Token wurde aus dem Arbeitsspeicher entfernt. Die Google-Dateifreigabe bleibt unverändert.');});
async function request(url,method='GET',body){
  if(!connected()){clearToken('Google-Verbindung abgelaufen. Bitte erneut verbinden.');throw Error('Bitte zuerst mit Google verbinden.');}
  let response;
  try{response=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(20000)});}
  catch(e){throw Error('Keine Antwort von Google. Testvormerkungen bleiben lokal gespeichert. Bitte später erneut versuchen.');}
  if(response.status===401){clearToken('Google-Verbindung abgelaufen. Bitte erneut verbinden.');throw Error('Google-Anmeldung erneuern.');}
  if(response.status===403||response.status===404)throw Error('Kein Zugriff auf die Datei oder die API. Prüfe Bearbeitungsfreigabe, Sheets API, Testnutzer und gegebenenfalls Google Picker (HTTP '+response.status+').');
  if(response.status===429)throw Error('Anfragelimit erreicht. Bitte mindestens eine Minute warten.');
  if(!response.ok)throw Error('Google Sheets meldet HTTP '+response.status+'. Prüfe die Testtabelle und die Cloud-Konfiguration.');
  return await response.json();
}
function render(){
  const state=C.reduce(remote);
  $('snapshot').replaceChildren();
  for(const slot of C.SLOTS){const tile=el('div','tile');tile.append(el('strong','',slot),el('span','',state.current[slot].value),el('small','',state.current[slot].device==='–'?'Keine Änderung':'Gerät '+state.current[slot].device));$('snapshot').append(tile);}
  $('queueStatus').textContent=pending.length+' lokal vorgemerkte Änderung(en) für diese Tabelle.';
  $('pending').replaceChildren();
  for(const entry of pending)$('pending').append(el('div','event','Gerät '+entry.device+' · '+entry.slot+' · '+entry.value));
  $('conflicts').replaceChildren();
  if(!state.conflicts.length)$('conflicts').append(el('p','hint','Keine Konflikte im aktuellen Online-Stand.'));
  for(const x of state.conflicts)$('conflicts').append(el('div','event conflict',x.event.slot+': '+x.kept.value+' (Gerät '+x.kept.device+') bleibt sichtbar; '+x.event.value+' (Gerät '+x.event.device+') wurde als Konflikt protokolliert.'));
  $('logInfo').textContent=state.seen.size+' eindeutige Online-Ereignisse · '+state.duplicates+' erkannte Wiederholungen.';
  renderButtons();
}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function readPending(id){
  try{const values=JSON.parse(localStorage.getItem(OUT+id)||'[]');if(!Array.isArray(values)||values.length>100)throw Error();return values.map(C.validateEvent);}
  catch(e){throw Error('Lokale Testvormerkungen konnten nicht gelesen werden. Sie wurden nicht überschrieben.');}
}
function savePending(id,list){
  try{localStorage.setItem(OUT+id,JSON.stringify(list.map(C.row)));}
  catch(e){throw Error('Testvormerkungen können nicht dauerhaft gespeichert werden. Es wurde nichts gesendet.');}
}
function link(id){$('sheetLink').href='https://docs.google.com/spreadsheets/d/'+id+'/edit';$('sheetLink').hidden=false;}
async function getLog(id){
  const result=await request(BASE+'/'+id+'/values/'+range+'?valueRenderOption=UNFORMATTED_VALUE');
  const events=C.decode(result.values||[]);
  C.reduce(events);
  return events;
}
async function openFile(input){
  const id=C.fileId(input);
  if(sheetId&&sheetId!==id){sheetId='';remote=[];pending=[];$('testArea').hidden=true;$('fileStatus').textContent='Neue Dateiauswahl wird geprüft. Frühere Vormerkungen bleiben gespeichert.';}
  const online=await getLog(id);
  const local=readPending(id);
  const {remaining}=C.reconcile(online,local);
  savePending(id,remaining);
  sheetId=id;remote=online;pending=remaining;
  $('file').value='https://docs.google.com/spreadsheets/d/'+id+'/edit';link(id);preferences();
  $('fileStatus').textContent='A03-Testtabelle erfolgreich geprüft und geöffnet.';
  $('testArea').hidden=false;render();
}
$('create').addEventListener('click',()=>run(async()=>{
  sheetId='';remote=[];pending=[];$('testArea').hidden=true;
  const newFile=await request(BASE,'POST',{properties:{title:C.TITLE},sheets:[{properties:{title:C.TAB,gridProperties:{rowCount:1000,columnCount:6,frozenRowCount:1}}}]});
  const id=C.fileId(newFile.spreadsheetId);link(id);$('file').value='https://docs.google.com/spreadsheets/d/'+id+'/edit';preferences();
  $('fileStatus').textContent='Neue Tabelle erstellt. Testkopf wird geschrieben …';
  // This is the only overwrite operation and only targets the newly-created file.
  await request(BASE+'/'+id+'/values/'+headerRange+'?valueInputOption=RAW','PUT',{range:C.TAB+'!A1:F1',majorDimension:'ROWS',values:[C.HEADER]});
  await openFile(id);
  notify('Separate A03-Testtabelle angelegt. Bitte über Google Tabellen nur für das zweite Testkonto als Bearbeiter freigeben.');
}));
$('open').addEventListener('click',()=>run(async()=>{await openFile($('file').value);notify('A03-Testtabelle geöffnet.');}));
function loadPicker(){
  if(window.google?.picker)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const start=()=>{try{gapi.load('picker',{callback:resolve,onerror:()=>reject(Error('Google Picker konnte nicht geladen werden.')),timeout:10000,ontimeout:()=>reject(Error('Google Picker reagiert nicht.'))});}catch(e){reject(Error('Google Picker konnte nicht geladen werden.'));}};
    if(window.gapi){start();return;}
    const script=document.createElement('script');script.src='https://apis.google.com/js/api.js';script.async=true;script.onload=start;script.onerror=()=>reject(Error('Google Picker konnte nicht geladen werden.'));document.head.append(script);
  });
}
$('picker').addEventListener('click',()=>run(async()=>{
  if(!connected())throw Error('Google-Verbindung erneuern.');
  const project=$('projectNumber').value.trim(),key=$('apiKey').value.trim();
  if(!/^\d+$/.test(project)||!key)throw Error('Bitte Projektnummer und eingeschränkten Picker API-Key eintragen.');
  await loadPicker();
  if(!connected())throw Error('Google-Verbindung erneuern.');
  const picker=google.picker;
  const view=new picker.DocsView(picker.ViewId.SPREADSHEETS).setMimeTypes('application/vnd.google-apps.spreadsheet').setIncludeFolders(false);
  new picker.PickerBuilder().addView(view).setAppId(project).setDeveloperKey(key).setOAuthToken(token).setOrigin(location.origin).setTitle('Nur die freigegebene A03-Testtabelle auswählen').setCallback(result=>{
    if(result[picker.Response.ACTION]===picker.Action.PICKED){
      const doc=result[picker.Response.DOCUMENTS]?.[0],id=doc?.[picker.Document.ID];
      if(id)run(async()=>{await openFile(id);notify('A03-Testtabelle über Google Picker geöffnet.');});
    }
  }).build().setVisible(true);
}));
$('queue').addEventListener('click',()=>run(async()=>{
  if(!sheetId)throw Error('Bitte zuerst die Testtabelle öffnen.');
  // Check that another same-origin test window has not modified this outbox.
  const stored=readPending(sheetId);
  if(JSON.stringify(stored.map(C.row))!==JSON.stringify(pending.map(C.row)))throw Error('Eine andere Testansicht hat die Vormerkungen verändert. Bitte Online-Stand abrufen.');
  if(pending.length>=100)throw Error('Maximal 100 Testvormerkungen. Bitte zuerst senden.');
  const event=C.createEvent({id:crypto.randomUUID(),device:$('device').value,time:new Date().toISOString(),slot:$('slot').value,value:$('value').value,events:[...remote,...pending]});
  const next=[...pending,event];savePending(sheetId,next);pending=next;render();notify('Änderung dauerhaft lokal vorgemerkt. Noch nicht in Google Tabellen übertragen.');
}));
async function refresh(){
  const online=await getLog(sheetId);
  const local=readPending(sheetId),next=C.reconcile(online,local).remaining;
  savePending(sheetId,next);remote=online;pending=next;render();
}
$('refresh').addEventListener('click',()=>run(async()=>{await refresh();notify('Online-Stand abgerufen.');}));
$('send').addEventListener('click',()=>run(async()=>{
  await refresh();
  while(pending.length){
    const event=pending[0];
    // Read before appending, and keep the original ID across retries.
    await request(BASE+'/'+sheetId+'/values/'+range+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{range:C.TAB+'!A1:F',majorDimension:'ROWS',values:[C.row(event)]});
    await refresh();
    if(pending.some(p=>p.id===event.id))throw Error('Übertragung noch nicht bestätigt. Vormerkung bleibt zur Sicherheit erhalten.');
  }
  notify('Alle Vormerkungen wurden online bestätigt. Gerätekonflikte bleiben sichtbar, auch wenn sie nicht als aktueller Wert übernommen wurden.');
}));
renderButtons();
})();
