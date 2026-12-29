(function(root){
'use strict';
const S=root.MealSyncCore,I=root.MealImportCore;
const SCOPE='https://www.googleapis.com/auth/drive.file',BASE='https://sheets.googleapis.com/v4/spreadsheets';
const validPhoto=src=>typeof src==='string'&&src.length<=30000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(src);
const RANGE=encodeURIComponent(S.TAB+'!A1:AO');
function create(onChange){
 let token='',expires=0,timer,authBusy=false,gisLoading,pickerLoading;
 const connected=()=>!!token&&Date.now()<expires-15000;
 function clear(){token='';expires=0;clearTimeout(timer);onChange();}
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
           token=r.access_token;expires=until;clearTimeout(timer);timer=setTimeout(clear,Math.max(0,expires-Date.now()-15000));done=true;clearTimeout(deadline);onChange();resolve(email);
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
   if(!response.ok)throw Error('Google Sheets meldet HTTP '+response.status+'. Bitte später erneut versuchen.');
   return response.json();
 }
 async function newFile(){
   // Create a separate marked file with its header in a single request; never write into A03.
   const result=await request(BASE,'POST',{properties:{title:S.TITLE},sheets:[{properties:{title:S.TAB,gridProperties:{rowCount:1000,columnCount:S.CHUNKS+1,frozenRowCount:1}},data:[{startRow:0,startColumn:0,rowData:[{values:S.HEADER.map(stringValue=>({userEnteredValue:{stringValue}}))}]}]}]});
   return S.fileId(result.spreadsheetId);
 }
 async function read(id){const r=await request(BASE+'/'+S.fileId(id)+'/values/'+RANGE+'?valueRenderOption=UNFORMATTED_VALUE');return r.values||[];}
 async function append(id,rows){return request(BASE+'/'+S.fileId(id)+'/values/'+RANGE+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{range:S.TAB+'!A1:AO',majorDimension:'ROWS',values:rows});}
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
 return {connected,clear,preload,connect,newFile,read,append,pick,inbox,photo};
}
root.MealGoogleSync={create,validPhoto};
})(window);
