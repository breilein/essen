(function(root){
'use strict';
const S=root.MealSyncCore,I=root.MealImportCore,B=root.MealBringCore;
const SCOPE='https://www.googleapis.com/auth/drive.file',BASE='https://sheets.googleapis.com/v4/spreadsheets';
const validPhoto=src=>typeof src==='string'&&src.length<=30000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(src);
const RANGE=encodeURIComponent(S.TAB+'!A1:AO');
const NAMES_MARKER='WOCHENMENUE-NAMEN-1',NAMES_RANGE='App_Profil!A3:C3';
function validNames(value){
 return !!value&&['A','B'].every(k=>typeof value[k]==='string'&&value[k].trim()===value[k]&&value[k].length>0&&value[k].length<=40&&!/[\u0000-\u001f\u007f]/.test(value[k])&&!value[k].startsWith('='))&&value.A.toLocaleLowerCase('de-DE')!==value.B.toLocaleLowerCase('de-DE');
}
function parseNames(rows){
 const row=rows?.[0]||[];
 if(!row.some(x=>x!==''&&x!==null&&x!==undefined))return null;
 const names={A:row[1],B:row[2]};
 if(row[0]!==NAMES_MARKER||!validNames(names))throw Error('Das private Namensprofil ist ungültig oder A3:C3 bereits belegt. Es wurde nichts überschrieben.');
 return names;
}

function create(onChange){
 let token='',verifiedAccount='',expires=0,timer,authBusy=false,gisLoading,pickerLoading;
 const connected=()=>!!token&&Date.now()<expires-15000;
 function clear(){token='';verifiedAccount='';expires=0;clearTimeout(timer);onChange();}
 function loadScript(src){
   return new Promise((resolve,reject)=>{
     const script=document.createElement('script');const timeout=setTimeout(()=>{script.remove();reject(Error('Google-Dienst reagiert nicht. Bitte später erneut versuchen.'));},15000);
     script.src=src;script.async=true;script.onload=()=>{clearTimeout(timeout);resolve();};script.onerror=()=>{clearTimeout(timeout);script.remove();reject(Error('Google-Dienst nicht erreichbar.'));};document.head.append(script);
   });
 }
 function preload(){
   if(root.google?.accounts?.oauth2)return Promise.resolve();
   if(!gisLoading)gisLoading=loadScript('https://accounts.google.com/gsi/client').finally(()=>{gisLoading=null;});
   return gisLoading;
 }
 // The token is only ever held in memory. A verified email is returned solely as a local login hint.
 async function accountEmail(accessToken){
   try{
     const response=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',{headers:{Authorization:'Bearer '+accessToken},cache:'no-store',signal:AbortSignal.timeout(8000)});
     if(!response.ok)return '';
     const email=(await response.json()).user?.emailAddress;
     return typeof email==='string'&&email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:'';
   }catch(e){return '';}
 }
 async function connect(client,{hint='',choose=false}={}){
   if(authBusy)throw Error('Google-Anmeldung läuft bereits.');
   if(!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(client))throw Error('Bitte die OAuth-Client-ID der Webanwendung eintragen, nicht das Client-Secret.');
   authBusy=true;
   try{
     if(!root.google?.accounts?.oauth2)await preload();
     return await new Promise((resolve,reject)=>{
       let done=false,checking=false,deadline;
       const fail=(message='Google-Anmeldung nicht abgeschlossen. Bitte erneut versuchen und Pop-up erlauben.')=>{if(!done){done=true;clearTimeout(deadline);reject(Error(message));}};
       deadline=setTimeout(()=>fail('Google-Anmeldung nicht innerhalb von zwei Minuten abgeschlossen. Bitte erneut versuchen.'),120000);
       const expected=choose?'':hint;
       let auth;try{auth=root.google.accounts.oauth2.initTokenClient({client_id:client,scope:SCOPE,include_granted_scopes:false,
         callback:async r=>{
           if(done||checking)return;
           if(r.error||!r.access_token||!String(r.scope||'').split(' ').includes(SCOPE)){fail();return;}
           checking=true;
           const until=Date.now()+Number(r.expires_in||0)*1000;
           if(!Number.isFinite(until)||until<=Date.now()+15000){fail();return;}
           const email=await accountEmail(r.access_token);
           if(done)return;
           // Do not silently use a different account for this device, even if it can access the file.
           if(expected&&(!email||email.toLowerCase()!==expected.toLowerCase())){
             fail('Das bisherige Google-Konto konnte nicht bestätigt werden. Bitte unter Daten & App „Konto auswählen“ nutzen.');return;
           }
           if(until<=Date.now()+15000){fail();return;}
           token=r.access_token;verifiedAccount=email;expires=until;clearTimeout(timer);timer=setTimeout(clear,Math.max(0,expires-Date.now()-15000));done=true;clearTimeout(deadline);onChange();resolve(email);
         },error_callback:()=>fail()});}catch(e){fail();return;}
       try{auth.requestAccessToken(expected?{prompt:'',login_hint:expected}:{prompt:'select_account'});}catch(e){fail();}
     });
   }finally{authBusy=false;}
 }
 async function request(url,method='GET',body){
   if(!connected()){clear();throw Error('Bitte erneut mit Google verbinden.');}
   let response;try{
     response=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(20000)});
   }catch(e){throw Error('Google antwortet nicht. Lokale Änderungen bleiben erhalten.');}
   if(response.status===401){clear();throw Error('Google-Anmeldung abgelaufen. Bitte erneut verbinden.');}
   if(response.status===403||response.status===404)throw Error('Kein Zugriff auf die Tabelle (HTTP '+response.status+'). Prüfe die Bearbeitungsfreigabe und wähle sie bei Bedarf über Google Picker.');
   if(response.status===429)throw Error('Google-Anfragelimit erreicht. Bitte mindestens eine Minute warten.');
   if(!response.ok){const error=Error('Google Sheets meldet HTTP '+response.status+'. Bitte später erneut versuchen.');error.httpStatus=response.status;throw error;}
   return response.json();
 }
 async function newFile(){
   // Create a separate marked file with its header in a single request; never write into A03.
   const result=await request(BASE,'POST',{properties:{title:S.TITLE},sheets:[{properties:{title:S.TAB,gridProperties:{rowCount:1000,columnCount:S.CHUNKS+1,frozenRowCount:1}},data:[{startRow:0,startColumn:0,rowData:[{values:S.HEADER.map(stringValue=>({userEnteredValue:{stringValue}}))}]}]}]});
   return S.fileId(result.spreadsheetId);
 }
 async function read(id){const r=await request(BASE+'/'+S.fileId(id)+'/values/'+RANGE+'?valueRenderOption=UNFORMATTED_VALUE');return r.values||[];}
 async function append(id,rows){return request(BASE+'/'+S.fileId(id)+'/values/'+RANGE+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{range:S.TAB+'!A1:AO',majorDimension:'ROWS',values:rows});}
 // The optional snapshot lives in the same private spreadsheet. Its single
 // marked tab is written atomically, never the main log or any other sheet.
 async function checkpointSheets(id){
   const base=BASE+'/'+S.fileId(id);
   const meta=await request(base+'?fields=sheets(properties(sheetId,title,gridProperties))');
   const sheets=meta.sheets?.map(x=>x.properties);
   if(!Array.isArray(sheets)||sheets.some(s=>!Number.isInteger(s?.sheetId)||s.sheetId<0||typeof s.title!=='string')||new Set(sheets.map(s=>s.sheetId)).size!==sheets.length)throw Error('Google-Tabellenblätter konnten nicht eindeutig erkannt werden.');
   return sheets;
 }
 function freeSheetId(sheets){
   // IDs are unique within the whole spreadsheet, not only within a feature.
   // App_Profil already uses 1400526002 in existing production files.
   const occupied=new Set(sheets.map(s=>s.sheetId));
   let id=1400526002;
   while(occupied.has(id))id++;
   if(id>2147483647)throw Error('Keine freie Tabellenblatt-ID gefunden.');
   return id;
 }
 async function checkpointValues(id){
   const r=await request(BASE+'/'+S.fileId(id)+'/values/'+encodeURIComponent(S.CHECKPOINT_TAB+'!A1:E'+S.CHECKPOINT_ROWS)+'?valueRenderOption=FORMULA');
   return r.values||[];
 }
 async function readCheckpoint(id){
   const sheet=(await checkpointSheets(id)).find(s=>s.title===S.CHECKPOINT_TAB);
   if(!sheet)return null;
   return checkpointValues(id);
 }
 async function writeCheckpoint(id,rows){
   if(!Array.isArray(rows)||rows[0]?.[0]!==S.CHECKPOINT_MARKER||rows.length>S.CHECKPOINT_ROWS)throw Error('Ungültiger Checkpoint.');
   const base=BASE+'/'+S.fileId(id);
   let sheets=await checkpointSheets(id);
   for(let attempt=0;attempt<2;attempt++){
     const sheet=sheets.find(s=>s.title===S.CHECKPOINT_TAB),sheetId=sheet?.sheetId??freeSheetId(sheets);
     if(sheet){
       const existing=await checkpointValues(id);
       if(existing[0]?.[0]!==S.CHECKPOINT_MARKER)throw Error('Das Checkpoint-Blatt ist nicht als Wochenmenü-Datenstand markiert. Es wird nichts überschrieben.');
       if(Number(existing[0][1])>Number(rows[0][1]))return; // newer snapshot already exists
     }
     const update={updateCells:{range:{sheetId,startRowIndex:0,endRowIndex:S.CHECKPOINT_ROWS,startColumnIndex:0,endColumnIndex:5},rows:rows.map(r=>({values:r.map(stringValue=>({userEnteredValue:{stringValue}}))})),fields:'userEnteredValue'}};
     const requests=sheet?[update]:[{addSheet:{properties:{sheetId,title:S.CHECKPOINT_TAB,gridProperties:{rowCount:S.CHECKPOINT_ROWS,columnCount:5,frozenRowCount:1}}}},update];
     // Atomic creation+write. Re-read only on a demonstrated concurrent ID/title
     // collision; never target another existing sheet or retry arbitrary bad data.
     try{await request(base+':batchUpdate','POST',{requests});return;}
     catch(e){
       if(e.httpStatus!==400)throw e;
       if(!sheet&&attempt===0){
         const fresh=await checkpointSheets(id);
         if(fresh.some(s=>s.sheetId===sheetId||s.title===S.CHECKPOINT_TAB)){sheets=fresh;continue;}
       }
       throw Error('Google Sheets hat das Checkpoint-Blatt abgelehnt (HTTP 400). Das Originalprotokoll bleibt erhalten. Bitte Wartung prüfen lassen.');
     }
   }
 }
 async function inbox(id,create=false){
   const base=BASE+'/'+S.fileId(id);
   const fields='?fields=sheets(properties(sheetId,title))';
   const existing=async()=>((await request(base+fields)).sheets||[]).some(s=>s.properties?.title===I.TAB);
   if(!await existing()){
     if(!create)return {exists:false,rows:[]};
     const sheetId=1400526001;
     try{await request(base+':batchUpdate','POST',{requests:[
       {addSheet:{properties:{sheetId,title:I.TAB,gridProperties:{rowCount:I.MAX_ROWS+2,columnCount:5,frozenRowCount:1}}}},
       {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[{values:I.HEADER.map(stringValue=>({userEnteredValue:{stringValue}}))}],fields:'userEnteredValue'}}
     ]});}catch(e){if(!await existing())throw e;}
   }
   const result=await request(base+'/values/'+encodeURIComponent(I.TAB+'!A1:E'+(I.MAX_ROWS+2))+'?valueRenderOption=FORMULA');
   return {exists:true,rows:result.values||[]};
 }
 async function photo(id){
   const base=BASE+'/'+S.fileId(id);
   const meta=await request(base+'?fields=sheets(properties(sheetId,title))');
   if(!(meta.sheets||[]).some(s=>s.properties?.title==='App_Profil'))return null;
   const result=await request(base+'/values/'+encodeURIComponent('App_Profil!A1:A2')+'?valueRenderOption=FORMULA');
   const [marker,data]=result.values||[];
   if(marker?.[0]!=='WOCHENMENUE-PRIVATFOTO-1'||!validPhoto(data?.[0]))return null;
   return data[0];
 }
 async function readNames(id){
   const base=BASE+'/'+S.fileId(id),meta=await request(base+'?fields=sheets(properties(sheetId,title))');
   if(!(meta.sheets||[]).some(s=>s.properties?.title==='App_Profil'))return {exists:false,names:null};
   const result=await request(base+'/values/'+encodeURIComponent(NAMES_RANGE)+'?valueRenderOption=FORMULA');
   return {exists:true,names:parseNames(result.values)};
 }
 async function writeNames(id,names,expected){
   if(!validNames(names))throw Error('Bitte zwei unterschiedliche Vornamen (maximal 40 Zeichen) eingeben.');
   const base=BASE+'/'+S.fileId(id),prior=await readNames(id);
   if(JSON.stringify(prior.names)!==JSON.stringify(expected))throw Error('Die Namen wurden inzwischen geändert. Bitte „Namen abrufen“ und erneut prüfen.');
   if(!prior.exists){
     try{await request(base+':batchUpdate','POST',{requests:[{addSheet:{properties:{title:'App_Profil',gridProperties:{rowCount:10,columnCount:3}}}}]});}
     catch(e){const changed=await readNames(id);if(!changed.exists||changed.names)throw e;}
   }
   await request(base+'/values/'+encodeURIComponent(NAMES_RANGE)+'?valueInputOption=RAW','PUT',{range:NAMES_RANGE,majorDimension:'ROWS',values:[[NAMES_MARKER,names.A,names.B]]});
   const verify=await readNames(id);if(JSON.stringify(verify.names)!==JSON.stringify(names))throw Error('Die Speicherung der Namen konnte nicht bestätigt werden.');
   return verify.names;
 }
 // The separate import document is the only file this path can create, share or delete.
 const DRIVE='https://www.googleapis.com/drive/v3/files';
 async function drive(url,method='GET',body,contentType='application/json',allow404=false){
   if(!connected()){clear();throw Error('Bitte erneut mit Google verbinden.');}
   let response;try{
     response=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':contentType})},...(body===undefined?{}:{body}),cache:'no-store',signal:AbortSignal.timeout(20000)});
   }catch(e){throw Error('Google Drive antwortet nicht. Bitte die Übergabedatei bereinigen.');}
   if(response.status===401){clear();throw Error('Google-Anmeldung abgelaufen. Bitte erneut verbinden.');}
   if(response.status===404&&allow404)return null;
   if(!response.ok)throw Error('Google Drive meldet HTTP '+response.status+'. Bitte prüfen und erneut versuchen.');
   return response.status===204?{}:response.json();
 }
 function checkRecord(r){
   if(!B.validId(r.id)||!B.validMarker(r.marker)||!verifiedAccount||r.account.toLowerCase()!==verifiedAccount.toLowerCase())throw Error('Ungültiger Übergabedateibezug oder falsches Google-Konto.');
 }
 async function bringReserve(){
   const data=await drive(DRIVE+'/generateIds?count=1&space=drive&type=files');
   if(!B.validId(data.ids?.[0]))throw Error('Google hat keine Übergabedatei-ID geliefert.');return data.ids[0];
 }
 async function bringUpload(r,html){
   checkRecord(r);
   const boundary='wm-'+r.marker,metadata={id:r.id,name:B.filename(r),mimeType:'text/html',appProperties:{wochenmenueBring:r.marker}};
   const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n'+html+'\r\n--'+boundary+'--\r\n';
   const created=await drive('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,appProperties','POST',body,'multipart/related; boundary='+boundary);
   if(created.id!==r.id||created.appProperties?.wochenmenueBring!==r.marker)throw Error('Google hat die separate Datei nicht bestätigt.');
 }
 async function bringMetadata(r){
   checkRecord(r);const data=await drive(DRIVE+'/'+encodeURIComponent(r.id)+'?fields=id,name,mimeType,ownedByMe,appProperties,trashed,webContentLink','GET',undefined,undefined,true);
   if(data===null)return null;
   if(data.id!==r.id||data.name!==B.filename(r)||data.mimeType!=='text/html'||data.ownedByMe!==true||data.appProperties?.wochenmenueBring!==r.marker)throw Error('Sicherheitsprüfung der Übergabedatei fehlgeschlagen. Keine andere Datei wird verändert.');
   return data;
 }
 async function bringShare(r){
   const data=await bringMetadata(r);if(!data||data.trashed)throw Error('Die geprüfte Übergabedatei fehlt.');
   // Never share the common Sheet or an arbitrary file. Only the newly marked HTML file.
   checkRecord(r);const permission=await drive(DRIVE+'/'+encodeURIComponent(r.id)+'/permissions?fields=id,type,role,allowFileDiscovery','POST',JSON.stringify({type:'anyone',role:'reader',allowFileDiscovery:false}));
   if(permission.type!=='anyone'||permission.role!=='reader'||permission.allowFileDiscovery!==false)throw Error('Die eingeschränkte Linkfreigabe wurde nicht bestätigt.');
   const shared=await bringMetadata(r);if(!shared?.webContentLink)throw Error('Google hat keinen Downloadlink geliefert.');
   return shared.webContentLink;
 }
 async function bringRemove(r){
   const data=await bringMetadata(r);if(!data)return 'not-found';
   // DELETE permanently, not moving it to trash. It is an app-created disposable file, never the Sheet.
   checkRecord(r);await drive(DRIVE+'/'+encodeURIComponent(r.id),'DELETE');return 'deleted';
 }
 async function loadPicker(){
   if(root.google?.picker)return;
   if(!pickerLoading)pickerLoading=(async()=>{
     if(!root.gapi)await loadScript('https://apis.google.com/js/api.js');
     await new Promise((resolve,reject)=>root.gapi.load('picker',{callback:resolve,onerror:()=>reject(Error('Google Picker konnte nicht geladen werden.')),timeout:10000,ontimeout:()=>reject(Error('Google Picker reagiert nicht.'))}));
   })().finally(()=>{pickerLoading=null;});
   return pickerLoading;
 }
 async function pick(project,key){
   if(!/^\d+$/.test(project)||!key)throw Error('Bitte Google-Projektnummer und eingeschränkten Browser-API-Key eintragen.');
   await loadPicker();if(!connected())throw Error('Google-Anmeldung erneuern.');
   return new Promise(resolve=>{
     const p=root.google.picker,view=new p.DocsView(p.ViewId.SPREADSHEETS).setMimeTypes('application/vnd.google-apps.spreadsheet').setIncludeFolders(false);
     new p.PickerBuilder().addView(view).setAppId(project).setDeveloperKey(key).setOAuthToken(token).setOrigin(location.origin).setTitle('Gemeinsame Wochenmenü-Tabelle auswählen').setCallback(result=>{
       if(result[p.Response.ACTION]===p.Action.PICKED)resolve(result[p.Response.DOCUMENTS]?.[0]?.[p.Document.ID]||null);
       else if(result[p.Response.ACTION]===p.Action.CANCEL)resolve(null);
     }).build().setVisible(true);
   });
 }
 return {connected,clear,preload,connect,newFile,read,append,readCheckpoint,writeCheckpoint,pick,inbox,photo,readNames,writeNames,currentAccount:()=>verifiedAccount,bringReserve,bringUpload,bringShare,bringRemove};
}
root.MealGoogleSync={create,validPhoto,validNames,parseNames};
})(window);
