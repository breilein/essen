/* Real Chromium, two isolated profiles, simulated OAuth/Sheets/Picker, no real Google data. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),I=require('../js/import-core.js');
const root=path.join(__dirname,'..'),file='a05-prod-test-1234567',wrong='a03-wrong-test-1234567',key='unser-wochenmenue-v1';
const testPhoto='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAMAAwDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AIoAaD3/2Q==';
let profileNames=null;
let rows=[],inboxRows=null,checkpointRows=null,drop=false,denyB=true,requests=0,wrongAccount=false,createCount=0;
let bringFile=null,bringCount=0,bringDeleted=0,bringLastHtml='',bringFailShare=false;
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{
  try{const p=new URL(req.url,'http://localhost').pathname;if(!p.startsWith('/essen/'))throw Error();const name=decodeURIComponent(p.slice(7))||'index.html',f=path.resolve(root,name);if(!f.startsWith(root+path.sep))throw Error();
    res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await fs.readFile(f));}
  catch(e){res.writeHead(404).end();}
});
async function stub(context,actor){
 await context.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:`window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:options=>{window.__lastAuth=options;window.__scope=c.scope;c.callback({access_token:'fake-token-${actor}',scope:'https://www.googleapis.com/auth/drive.file',expires_in:3600})}})}}};`}));
 await context.route('https://www.googleapis.com/drive/v3/about**',async route=>{
   const req=route.request(),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   assert.equal(req.headers().authorization,'Bearer fake-token-'+actor);
   assert.equal(new URL(req.url()).searchParams.get('fields'),'user(emailAddress)');
   return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({user:{emailAddress:wrongAccount&&actor==='B'?'other@example.invalid':actor.toLowerCase()+'@example.invalid'}})});
 });
 // The official Drive requests are simulated; no real file or Google account is touched.
 const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS'};
 const reply=(route,status,json)=>route.fulfill({status,headers:cors,...(status===204?{}:{contentType:'application/json',body:JSON.stringify(json)})});
 await context.route('https://www.googleapis.com/upload/drive/v3/files**',async route=>{
   const req=route.request();if(req.method()==='OPTIONS')return reply(route,204);
   assert.equal(req.headers().authorization,'Bearer fake-token-'+actor);assert.equal(req.method(),'POST');
   const body=req.postData(),meta=JSON.parse(body.split('\r\n\r\n')[1].split('\r\n--')[0]);
   assert.equal(meta.mimeType,'text/html');assert.notEqual(meta.id,file);assert.ok(meta.appProperties.wochenmenueBring);
   assert.equal(bringFile,null);bringCount++;bringFile={...meta,ownedByMe:true,trashed:false,actor,shared:false};
   bringLastHtml=body.slice(body.indexOf('<!doctype html>'),body.indexOf('</html>')+7);
   assert.doesNotMatch(bringLastHtml,/fake-token-|Eigenes Gericht|Spaghetti Bolognese|e@example|Wochenmenue_Protokoll/);
   return reply(route,200,{id:meta.id,appProperties:meta.appProperties});
 });
 await context.route('https://www.googleapis.com/drive/v3/files**',async route=>{
   const req=route.request(),u=new URL(req.url());if(req.method()==='OPTIONS')return reply(route,204);
   assert.equal(req.headers().authorization,'Bearer fake-token-'+actor);
   if(u.pathname.endsWith('/generateIds'))return reply(route,200,{ids:['bring-test-file-'+(bringCount+1)]});
   assert.ok(bringFile&&u.pathname.includes(bringFile.id)&&bringFile.actor===actor);
   if(req.method()==='GET')return reply(route,200,{...bringFile,webContentLink:'https://drive.google.com/uc?export=download&id='+bringFile.id});
   if(req.method()==='DELETE'){assert.notEqual(bringFile.id,file);bringFile=null;bringDeleted++;return reply(route,204);}
   assert.ok(u.pathname.endsWith('/permissions'));assert.deepEqual(req.postDataJSON(),{type:'anyone',role:'reader',allowFileDiscovery:false});bringFile.shared=true;
   if(bringFailShare){bringFailShare=false;return route.abort('failed');}
   return reply(route,200,{id:'anyone',type:'anyone',role:'reader',allowFileDiscovery:false});
 });
 await context.route('https://api.getbring.com/rest/bringrecipes/deeplink**',async route=>{
   const u=new URL(route.request().url()),url=new URL(u.searchParams.get('url'));
   assert.equal(url.searchParams.get('id'),bringFile.id);assert.ok(bringFile.shared);assert.equal(u.searchParams.get('baseQuantity'),'1');
   return route.fulfill({status:200,contentType:'text/html',body:'<p>Simulierter Bring!-Import</p>'});
 });
 await context.route('https://apis.google.com/js/api.js',route=>{
   denyB=false;
   return route.fulfill({contentType:'application/javascript',body:`window.gapi={load:(n,c)=>c.callback()};google.picker={Response:{ACTION:'action',DOCUMENTS:'docs'},Action:{PICKED:'picked',CANCEL:'cancel'},Document:{ID:'id'},ViewId:{SPREADSHEETS:'sheet'},DocsView:class{setMimeTypes(){return this}setIncludeFolders(){return this}},PickerBuilder:class{addView(){return this}setAppId(){return this}setDeveloperKey(){return this}setOAuthToken(){return this}setOrigin(){return this}setTitle(){return this}setCallback(cb){this.cb=cb;return this}build(){return this}setVisible(){this.cb({action:'picked',docs:[{id:'${file}'}]})}}};`});
 });
 await context.route('https://sheets.googleapis.com/**',async route=>{
   const req=route.request(),u=new URL(req.url()),cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS'};
   const reply=(status,json)=>route.fulfill({status,headers:cors,contentType:'application/json',body:JSON.stringify(json)});
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   assert.equal(req.headers().authorization,'Bearer fake-token-'+actor);requests++;
   if(req.method()==='POST'&&u.pathname==='/v4/spreadsheets'){
     assert.equal(actor,'A');assert.equal(rows.length,0);createCount++;
     const sheet=req.postDataJSON().sheets[0];assert.equal(sheet.properties.title,S.TAB);
     rows=[sheet.data[0].rowData[0].values.map(x=>x.userEnteredValue.stringValue)];assert.deepEqual(rows[0],S.HEADER);return reply(200,{spreadsheetId:file});
   }
   if(u.pathname.includes(wrong))return reply(200,{values:[['A03']]});
   if(!u.pathname.includes(file))return reply(404,{});
   if(actor==='B'&&denyB)return reply(403,{});
   if(req.method()==='GET'&&u.searchParams.has('fields'))return reply(200,{sheets:[{properties:{title:S.TAB,sheetId:1}},{properties:{title:'App_Profil',sheetId:1400526002}},{properties:{title:'Anderes Blatt',sheetId:1400526003}},...(inboxRows?[{properties:{title:I.TAB,sheetId:1400526001}}]:[]),...(checkpointRows?[{properties:{title:S.CHECKPOINT_TAB,sheetId:1400526004}}]:[])]});
   if(req.method()==='POST'&&u.pathname.endsWith(':batchUpdate')){
     const reqs=req.postDataJSON().requests;
     const last=reqs.at(-1).updateCells;
     if(reqs[0]?.addSheet?.properties?.sheetId===1400526002||reqs[0]?.addSheet?.properties?.sheetId===1400526003)return reply(400,{error:{status:'INVALID_ARGUMENT',message:'Sheet ID already exists'}});
     if(last?.range?.sheetId===1400526004){
       if(checkpointRows===null){assert.equal(reqs[0].addSheet.properties.title,S.CHECKPOINT_TAB);assert.equal(reqs[0].addSheet.properties.sheetId,1400526004);}
       else assert.equal(reqs.length,1);
       assert.equal(last.range.endRowIndex,S.CHECKPOINT_ROWS);
       checkpointRows=last.rows.map(r=>r.values.map(v=>v.userEnteredValue.stringValue));
       assert.equal(checkpointRows[0][0],S.CHECKPOINT_MARKER);return reply(200,{});
     }
     const [add,update]=reqs;assert.equal(add.addSheet.properties.title,I.TAB);
     assert.equal(inboxRows,null);inboxRows=[update.updateCells.rows[0].values.map(v=>v.userEnteredValue.stringValue)];assert.deepEqual(inboxRows[0],I.HEADER);return reply(200,{});
   }
   if(decodeURIComponent(u.pathname).includes('App_Profil!A3:C3')){
     if(req.method()==='GET')return reply(200,{values:profileNames?[profileNames]:[]});
     assert.equal(req.method(),'PUT');assert.equal(u.searchParams.get('valueInputOption'),'RAW');
     profileNames=req.postDataJSON().values[0];assert.equal(profileNames[0],'WOCHENMENUE-NAMEN-1');return reply(200,{});
   }
   if(req.method()==='GET'&&decodeURIComponent(u.pathname).includes('App_Profil!'))return reply(200,{values:[['WOCHENMENUE-PRIVATFOTO-1'],[testPhoto]]});
   if(req.method()==='GET'&&decodeURIComponent(u.pathname).includes(S.CHECKPOINT_TAB+'!')){assert.equal(u.searchParams.get('valueRenderOption'),'FORMULA');return reply(200,{values:checkpointRows});}
   if(req.method()==='GET'&&decodeURIComponent(u.pathname).includes(I.TAB+'!')){assert.equal(u.searchParams.get('valueRenderOption'),'FORMULA');return reply(200,{values:inboxRows});}
   if(req.method()==='GET')return reply(200,{values:rows});
   assert.ok(u.pathname.endsWith(':append'));assert.equal(u.searchParams.get('valueInputOption'),'RAW');assert.equal(u.searchParams.get('insertDataOption'),'INSERT_ROWS');
   rows.push(...req.postDataJSON().values);if(drop){drop=false;return route.abort('failed');}return reply(200,{});
 });
 const data=C.initial();data.recipes.push({...data.recipes[0],id:'local-'+actor,name:'Eigenes Gericht '+actor});
 await context.addInitScript(({key,data})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(data));},{key,data});
}
async function waitText(page,sel,value){await page.waitForFunction(({sel,value})=>document.querySelector(sel)?.textContent.includes(value),{sel,value});}
async function nav(page,name){await page.locator('[data-view="'+name+'"]').click();}
async function chooseRecipe(page,field,id,query){
  await page.locator('#'+field).fill(query);
  const option=page.locator('#'+field+'Options [data-recipe-id="'+id+'"]');
  const name=await option.locator('strong').innerText();await option.click();
  assert.equal(await page.locator('#'+field).inputValue(),name);
  assert.match(await page.locator('#'+field+'Status').textContent(),/ausgewählt/);
}
async function state(page,check,arg){try{await page.waitForFunction(({key,check,arg})=>{const d=JSON.parse(localStorage.getItem(key)||'{}');return check==='joined'?d.sync&&d.sync.pending.length===0:check==='pending'?d.sync?.pending.length===arg:check==='recipe'?d.recipes?.some(r=>r.name===arg):check==='ratings'?d.recipes?.find(r=>r.id==='demo-1')?.ratingA===9&&d.recipes?.find(r=>r.id==='demo-1')?.ratingB===8:check==='conflict'?d.sync?.base.conflicts.length===arg:false;},{key,check,arg},{timeout:20000});}catch(e){console.error('State waiting:',check,arg,await page.evaluate(key=>{const d=JSON.parse(localStorage.getItem(key)||'{}');return {pending:d.sync?.pending.length,conflicts:d.sync?.base.conflicts.length,status:document.querySelector('#syncStatus')?.textContent,error:document.querySelector('#syncError')?.textContent};},key));throw e;}}
async function clickConfirm(page,selector){page.once('dialog',d=>d.accept());await page.locator(selector).click();}
async function login(page){
 await nav(page,'data');
 if(await page.locator('#syncSignOut').isVisible())return;
 await page.locator('#syncConnect').click();
 await page.locator('#syncSignOut').waitFor({state:'visible'});
}
async function setup(page,url,actor){
 await page.goto(url);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);await nav(page,'data');
 await page.locator('#syncSettings summary').click();await page.locator('#syncDevice').selectOption(actor);
 await page.locator('#syncClient').fill('12345-example.apps.googleusercontent.com');await page.locator('#syncProject').fill('12345');await page.locator('#syncKey').fill('fake-restricted-key');
 await login(page);
}
async function join(page){await page.locator('#syncJoin').waitFor({state:'visible'});await waitText(page,'#syncJoinSummary','Dieses Gerät:');await page.locator('#syncBackedUp').check();await clickConfirm(page,'#syncJoinConfirm');await state(page,'joined');}
async function sync(page){await nav(page,'data');if(await page.locator('#syncNow').isVisible())await page.locator('#syncNow').click();await state(page,'joined');}
async function edit(page,field,value){
 await nav(page,'recipe');await page.locator('#recipeSearch').fill('Hähnchen-Gemüse-Pfanne');await page.locator('.recipe-card').click();
 if(field==='recipeNotes'&&await page.locator('#recipeEditText').isVisible())await page.locator('#recipeEditText').click();
 if(field.startsWith('recipeRating'))await page.locator('#'+field).selectOption(value);else await page.locator('#'+field).fill(value);
 await page.locator('#recipeForm button[type=submit]').click();await page.locator('#recipeDialog').waitFor({state:'hidden'});
}
(async()=>{
 let browser;
 try{
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
   const url='http://127.0.0.1:'+server.address().port+'/essen/';
   browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
   const a=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true}),b=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});
   await stub(a,'A');await stub(b,'B');const p=await a.newPage(),q=await b.newPage(),errors=[];
   [p,q].forEach(page=>page.on('pageerror',err=>errors.push(err.message)));
   // The shopping day disappears at 13:00; use a fixed morning for repeatable CI.
   await Promise.all([p,q].map(page=>page.clock.setFixedTime(new Date('2026-12-28T10:00:00Z'))));
   await setup(p,url,'A');assert.deepEqual(await p.evaluate(()=>window.__lastAuth),{prompt:'select_account'});
   assert.equal(await p.evaluate(()=>window.__scope),'https://www.googleapis.com/auth/drive.file');
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('wochenmenue-a05-config')).accountHint),'a@example.invalid');
   await clickConfirm(p,'#syncCreate');await join(p);
   await setup(q,url,'B');await q.locator('#syncFile').fill(wrong);await q.locator('#syncOpen').click();await waitText(q,'#syncError','produktive');assert.equal(rows.length,2);
   await q.locator('#syncFile').fill(file);await q.locator('#syncOpen').click();await waitText(q,'#syncError','403');
   await q.locator('#syncPicker').click();await join(q);await state(q,'recipe','Eigenes Gericht A');await sync(p);await state(p,'recipe','Eigenes Gericht B');
   for(const page of [p,q])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'mobile overflow');
   for(const page of [p,q]){
     await page.waitForFunction(src=>document.getElementById('headerPhoto').getAttribute('src')===src&&document.getElementById('headerPhoto').naturalWidth===12,testPhoto);
     assert.equal(await page.evaluate(key=>localStorage.getItem(key).includes('data:image/jpeg'),key),false);
     assert.equal(await page.locator('#dataShortcut').innerText(),'⚙️');
     assert.equal(await page.locator('.bottom-nav button').count(),4);
   }
   // Both edit from the same base while offline; independent ratings must converge.
   await a.setOffline(true);await b.setOffline(true);
   const requestCount=requests;await edit(p,'recipeRatingA','9');await edit(q,'recipeRatingB','8');
   await state(p,'pending',1);await state(q,'pending',1);assert.equal(requests,requestCount);
   await a.setOffline(false);await b.setOffline(false);await Promise.all([sync(p),sync(q)]);
   await Promise.all([sync(p),sync(q)]);await state(p,'ratings');await state(q,'ratings');
   // Concurrent edit to same recipe field preserves a conflict on both.
   await a.setOffline(true);await b.setOffline(true);await edit(p,'recipeNotes','Vorschlag A');await edit(q,'recipeNotes','Vorschlag B');
   await a.setOffline(false);await b.setOffline(false);await Promise.all([sync(p),sync(q)]);await Promise.all([sync(p),sync(q)]);
   await state(p,'conflict',1);await state(q,'conflict',1);
   await nav(q,'data');await clickConfirm(q,'#syncConflictList button.primary');await state(q,'conflict',0);await state(q,'joined');await sync(p);await state(p,'conflict',0);
   // Lost HTTP reply: server wrote; after reauthentication, read exact ID and do not append again.
   await b.setOffline(true);await nav(q,'recipe');await q.locator('#recipeSearch').fill('Hähnchen-Gemüse-Pfanne');await q.locator('.favorite-button').click();await state(q,'pending',1);
   drop=true;await b.setOffline(false);await nav(q,'data');await waitText(q,'#syncError','antwortet nicht');await state(q,'pending',1);
   const rowCount=rows.length;await q.locator('#syncSignOut').click();await login(q);await state(q,'joined');assert.equal(rows.length,rowCount);
   // Token does not persist, while local favourite and both ratings remain available offline after restart.
   await b.setOffline(true);await q.reload();await q.waitForFunction(src=>document.getElementById('headerPhoto').getAttribute('src')===src,testPhoto);await nav(q,'recipe');await q.locator('#recipeSearch').fill('Hähnchen-Gemüse-Pfanne');assert.equal(await q.locator('.favorite-button').getAttribute('aria-pressed'),'true');
   await state(q,'ratings');await b.setOffline(false);await waitText(q,'#syncStatus','Anmeldung erforderlich');
   await q.locator('#syncQuickConnect').click();await q.locator('#syncQuickConnect').waitFor({state:'hidden'});
   assert.deepEqual(await q.evaluate(()=>window.__lastAuth),{prompt:'',login_hint:'b@example.invalid'});await state(q,'joined');
   // A selected account must match the remembered account before any shared data request.
   await nav(q,'data');await q.locator('#syncSignOut').click();wrongAccount=true;
   const beforeWrong=requests;await q.locator('#syncQuickConnect').click();await waitText(q,'#syncError','nicht bestätigt');
   assert.equal(requests,beforeWrong);assert.ok(await q.locator('#syncChooseAccount').isVisible());
   wrongAccount=false;await q.locator('#syncChooseAccount').click();await q.locator('#syncSignOut').waitFor({state:'visible'});
   assert.deepEqual(await q.evaluate(()=>window.__lastAuth),{prompt:'select_account'});await state(q,'joined');
   // A05b: explicit inbox creation; Google and clipboard import the same ID while one device is offline.
   const proposal={importId:'fake-browser-import-1',name:'Import Browser Test',category:'Vegetarisch',minutes:20,source:'Nur Test',basePortions:2,ingredients:[{name:'Testzutat',amount:200,unit:'g'}],notes:'- Testschritt'};
   const other={...proposal,importId:'fake-browser-import-2',name:'Verwerf-Test',warnings:['Prüfen']};
   const row=x=>[x.importId,x.name,JSON.stringify(x),x.source,''];
   await nav(p,'recipe');await p.locator('#newRecipe').click();if(!await p.locator('#newRecipeDialog details').evaluate(x=>x.open))await p.locator('#newRecipeDialog details summary').click();await p.locator('#openRecipeImport').click();
   await p.locator('#inboxCreate').waitFor({state:'visible'});await p.locator('#inboxCreate').click();await waitText(p,'#importStatus','0 neue Vorschläge');
   inboxRows.push(row(proposal),row(other));
   // After a fresh sign-in the inbox is automatically noticed without accepting any proposal.
   await nav(q,'data');await q.locator('#syncSignOut').click();await nav(q,'week');await q.locator('#syncQuickConnect').click();
   await waitText(q,'#inboxBannerText','2 neue Rezeptvorschläge');assert.ok(await q.locator('#inboxBanner').isVisible());
   assert.equal(await q.evaluate(({key,name})=>JSON.parse(localStorage.getItem(key)).recipes.some(r=>r.name===name),{key,name:proposal.name}),false);
   await q.locator('#inboxOpen').click();await waitText(q,'#importStatus','2 neue Vorschläge');await q.locator('[data-close="recipeImportDialog"]').click();
   await p.locator('#inboxRead').click();await waitText(p,'#importStatus','2 neue Vorschläge');
   assert.equal(await p.locator('.import-card').count(),2);
   assert.ok(await p.locator('#recipeImportDialog').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'recipe import mobile overflow');
   await b.setOffline(true);
   await nav(q,'recipe');await q.locator('#newRecipe').click();if(!await q.locator('#newRecipeDialog details').evaluate(x=>x.open))await q.locator('#newRecipeDialog details summary').click();await q.locator('#openRecipeImport').click();await q.locator('#clipboardImport summary').click();
   await q.locator('#importText').fill(JSON.stringify({format:I.FORMAT,records:[proposal]}));await q.locator('#importPreview').click();await waitText(q,'#importStatus','1 neue Vorschläge');
   for(const page of [p,q]){
     const card=page.locator('.import-card').first();
     await card.locator('summary').click();
     await card.getByLabel('Menge',{exact:true}).fill('225');
     await card.getByLabel('Zubereitung / Notizen').fill('- Korrigierter Testschritt');
   }
   await q.locator('#importAccept').click();await state(q,'pending',1);await state(q,'recipe',proposal.name);
   await p.locator('#importAccept').click();await state(p,'recipe',proposal.name);await state(p,'joined');
   await b.setOffline(false);await sync(q);await sync(p);await state(q,'conflict',0);
   assert.equal(await q.evaluate(({key,name})=>JSON.parse(localStorage.getItem(key)).recipes.filter(r=>r.name===name).length,{key,name:proposal.name}),1);
   await nav(q,'recipe');await q.locator('#recipeSearch').fill('');await q.locator('#recipeUseFilter').selectOption('recent');
   assert.match(await q.locator('.recipe-card').first().innerText(),/Import Browser Test/);
   assert.equal(await q.evaluate(({key,name})=>JSON.parse(localStorage.getItem(key)).recipes.find(r=>r.name===name).ingredients[0].amount,{key,name:proposal.name}),225);
   await q.locator('#newRecipe').click();if(!await q.locator('#newRecipeDialog details').evaluate(x=>x.open))await q.locator('#newRecipeDialog details summary').click();await q.locator('#openRecipeImport').click();await waitText(q,'#importStatus','1 bereits bearbeitet');
   await q.locator('.import-card input[type=checkbox]').first().check();await clickConfirm(q,'#importDismiss');await q.waitForFunction(({key,id})=>JSON.parse(localStorage.getItem(key)).imports[id]?.status==='dismissed',{key,id:other.importId});await state(q,'joined');await sync(p);
   await nav(p,'recipe');await p.locator('#newRecipe').click();if(!await p.locator('#newRecipeDialog details').evaluate(x=>x.open))await p.locator('#newRecipeDialog details summary').click();await p.locator('#openRecipeImport').click();await waitText(p,'#importStatus','2 bereits bearbeitet');
   assert.equal(await p.locator('.import-card').count(),0);
   await p.locator('[data-close="recipeImportDialog"]').click();
   assert.deepEqual(inboxRows,[I.HEADER,row(proposal),row(other)]);
   assert.equal(createCount,1,'no new spreadsheet on reconnect or import');
   assert.ok(!(await p.locator('#inboxBanner').isVisible()),'handled proposals do not remain in notification');
   // Direct reconnect in the recipe import dialog (no settings navigation).
   await nav(q,'data');await q.locator('#syncSignOut').click();await nav(q,'recipe');await q.locator('#newRecipe').click();if(!await q.locator('#newRecipeDialog details').evaluate(x=>x.open))await q.locator('#newRecipeDialog details summary').click();await q.locator('#openRecipeImport').click();
   await q.locator('#importConnect').click();await waitText(q,'#importStatus','2 bereits bearbeitet');
   assert.deepEqual(await q.evaluate(()=>window.__lastAuth),{prompt:'',login_hint:'b@example.invalid'});
   await q.locator('[data-close="recipeImportDialog"]').click();
   // A06: shared week calculation, independent offline pantry/extra changes, conflict resolution.
   await nav(p,'week');await p.locator('.day.is-today .day-main').click();await chooseRecipe(p,'planRecipe','import-'+proposal.importId,proposal.name);
   await p.locator('#planForm button[type=submit]').click();await p.locator('#planDialog').waitFor({state:'hidden'});
   await state(p,'joined');await sync(q);
   for(const page of [p,q]){
     await nav(page,'shopping');await waitText(page,'#shopItems','450 g');
     assert.equal(await page.locator('.shop-row').count(),1);assert.ok(await page.locator('.shop-check').isChecked());
   }
   await a.setOffline(true);await b.setOffline(true);
   // The shopping day filter is local to each device, not a shared sync event.
   await p.locator('#shopNoDays').click();assert.equal(await p.locator('.shop-row').count(),0);
   assert.equal(await q.locator('.shop-row').count(),1);
   await p.locator('#shopAllDays').click();assert.equal(await p.locator('.shop-row').count(),1);
   await p.locator('.shop-check').uncheck();
   await q.locator('#shopExtraAdd').click();await q.locator('#shopExtraName').fill('Testbrot');await q.locator('#shopExtraAmount').fill('2');await q.locator('#shopExtraUnit').fill('Stück');
   await q.locator('#shopExtraForm button[type=submit]').click();await q.locator('#shopExtraDialog').waitFor({state:'hidden'});
   await state(p,'pending',1);await state(q,'pending',1);
   await a.setOffline(false);await b.setOffline(false);await Promise.all([sync(p),sync(q)]);await Promise.all([sync(p),sync(q)]);
   for(const page of [p,q]){
     await nav(page,'shopping');await waitText(page,'#shopExtras','Testbrot');assert.equal(await page.locator('.shop-check').isChecked(),false);
   }
   await a.setOffline(true);await b.setOffline(true);
   for(const [page,value] of [[p,'3'],[q,'4']]){
     await page.locator('.shop-extra-row').click();await page.locator('#shopExtraAmount').fill(value);await page.locator('#shopExtraForm button[type=submit]').click();await page.locator('#shopExtraDialog').waitFor({state:'hidden'});
   }
   await a.setOffline(false);await b.setOffline(false);await Promise.all([sync(p),sync(q)]);await Promise.all([sync(p),sync(q)]);
   await state(p,'conflict',1);await state(q,'conflict',1);await nav(q,'data');await waitText(q,'#syncConflictList','Zusatzartikel');await waitText(q,'#syncConflictList','Testbrot');
   await clickConfirm(q,'#syncConflictList button.primary');await state(q,'conflict',0);await state(q,'joined');await sync(p);await state(p,'conflict',0);
   await nav(p,'shopping');await nav(q,'shopping');assert.equal(await p.locator('#shopExtras').innerText(),await q.locator('#shopExtras').innerText());
   // Two devices see the same ingredient adjustment; original recipe remains unchanged.
   await a.setOffline(true);
   const original=await p.locator('.shop-name').first().innerText();
   await p.getByRole('button',{name:'Einkaufsartikel bearbeiten: '+original}).click();
   await p.locator('#shopEditName').fill('Ersatzartikel Test');
   await p.locator('#shopEditForm button[type=submit]').click();await p.locator('#shopEditDialog').waitFor({state:'hidden'});
   await state(p,'pending',1);
   await a.setOffline(false);await sync(p);await sync(q);await nav(q,'shopping');
   await waitText(q,'#shopItems','Ersatzartikel Test');
   assert.ok(await q.locator('.shop-check').isChecked());assert.match(await q.locator('#shopItems').innerText(),/450 g/);
   assert.ok(await q.evaluate(key=>JSON.parse(localStorage.getItem(key)).recipes.some(r=>r.ingredients.some(i=>i.name!== 'Ersatzartikel Test')),key));
   // Drive-based Bring! import: actual list on a fresh device, explicit consent and targeted deletion.
   await nav(p,'shopping');await p.locator('#shopBring').click();
   assert.equal(await p.locator('#shopBringTest').count(),0);
   assert.equal(await p.evaluate(()=>localStorage.getItem('wochenmenue-bring-tested-v1')),null);
   p.once('dialog',d=>d.dismiss());await p.locator('#shopBringPrepare').click();assert.equal(bringCount,0);
   await clickConfirm(p,'#shopBringPrepare');await p.locator('#shopBringOpen').waitFor({state:'visible'});
   assert.ok(bringFile.shared);assert.match(bringLastHtml,/450 g Ersatzartikel Test/);assert.match(bringLastHtml,/Testbrot/);
   assert.doesNotMatch(bringLastHtml,/2 Äpfel|1 Banane|200 g Naturjoghurt|2026-|private|wochenmenue-a05-config/);
   const target=await p.locator('#shopBringOpen').getAttribute('href');assert.ok(target.startsWith('https://api.getbring.com/'));
   const popupPromise=p.waitForEvent('popup');await p.locator('#shopBringOpen').click();const popup=await popupPromise;await popup.waitForLoadState();await popup.close();
   await p.waitForFunction(key=>Object.values(JSON.parse(localStorage.getItem(key)).plan).some(x=>x.purchaseStatus==='sent'),key);
   // The popup opening alone is not proof of import; extras must still exist.
   await p.locator('#shopBringComplete').waitFor({state:'visible'});
   assert.match(await p.locator('#shopBringText').inputValue(),/Testbrot/);
   await p.locator('#shopBringComplete').click();await p.locator('#shopBringPrepare').waitFor({state:'visible'});
   assert.equal(bringFile,null);assert.equal(bringDeleted,1);
   await p.locator('[data-close=shopBringDialog]').click();
   assert.equal(await p.locator('.shop-row').count(),0);assert.equal(await p.locator('.shop-extra-row').count(),0);
   await sync(p);await sync(q);await nav(q,'shopping');await q.locator('.shop-extra-row').waitFor({state:'detached'});await nav(p,'shopping');
   // A new extra is not part of the previous transfer and survives cancellations.
   await p.locator('#shopExtraAdd').click();await p.locator('#shopExtraName').fill('Neuer Zusatz Test');
   await p.locator('#shopExtraForm button[type=submit]').click();await p.locator('#shopExtraDialog').waitFor({state:'hidden'});
   await p.locator('#shopAllDays').click();
   assert.equal(await p.locator('.shop-row').count(),1);
   await p.locator('#shopBring').click();
   // Cancellation before transfer must not create another file.
   p.once('dialog',d=>d.dismiss());await p.locator('#shopBringPrepare').click();assert.equal(bringCount,1);
   await clickConfirm(p,'#shopBringPrepare');await p.locator('#shopBringOpen').waitFor({state:'visible'});
   assert.ok(bringFile.shared);assert.match(bringLastHtml,/450 g Ersatzartikel Test/);assert.match(bringLastHtml,/Neuer Zusatz Test/);assert.doesNotMatch(bringLastHtml,/Testbrot/);
   assert.doesNotMatch(bringLastHtml,/2026-|private|wochenmenue-a05-config/);
   assert.ok(await p.locator('#shopBringComplete').isHidden());
   await p.locator('#shopBringCleanup').click();await p.locator('#shopBringPrepare').waitFor({state:'visible'});assert.equal(bringFile,null);assert.match(await p.locator('#shopBringText').inputValue(),/Neuer Zusatz Test/);
   // Sharing acknowledgement lost: the new file is removed rather than silently left public.
   bringFailShare=true;await clickConfirm(p,'#shopBringPrepare');await waitText(p,'#shopBringMessage','Google Drive antwortet nicht');
   assert.equal(bringFile,null);assert.equal(bringDeleted,3);assert.match(await p.locator('#shopBringText').inputValue(),/Neuer Zusatz Test/);
   await p.locator('[data-close=shopBringDialog]').click();await sync(p);await sync(q);await q.waitForFunction(key=>Object.values(JSON.parse(localStorage.getItem(key)).plan).some(x=>x.purchaseStatus==='sent'),key);
   // A08: only an explicitly accepted idea becomes a shared recipe in the same sheet.
   await a.setOffline(true);await nav(p,'recipe');await p.locator('#ideaTab').click();
   assert.equal(await p.locator('.idea-card').count(),50);
   await p.locator('[data-idea=paprika-haehnchen] [data-action=take]').click();
   await p.locator('#recipeForm button[type=submit]').click();await p.locator('#recipeDialog').waitFor({state:'hidden'});
   await state(p,'pending',1);
   await a.setOffline(false);await sync(p);await sync(q);
   await state(q,'recipe','Paprika-Sahne-Hähnchen');
   await nav(q,'recipe');await q.locator('#ideaTab').click();
   assert.match(await q.locator('[data-idea=paprika-haehnchen]').innerText(),/Bereits gemerkt/);
   assert.equal(await q.evaluate(key=>JSON.parse(localStorage.getItem(key)).recipes.filter(r=>r.id==='idea-paprika-haehnchen').length,key),1);
   await a.setOffline(true);await nav(p,'recipe');await p.locator('#ideaTab').click();
   // The prepared packet completes the same remembered recipe without duplication.
   const paprikaUrl=await p.locator('[data-idea=paprika-haehnchen] a').getAttribute('href');
   await p.locator('#ideaImport').click();
   await p.locator('#importText').fill(JSON.stringify({format:I.FORMAT,records:[{importId:'online-paprika-test',name:'Paprika-Sahne-Hähnchen',category:'Fleisch',basePortions:4,minutes:null,source:'Nur Test',sourceUrl:paprikaUrl,ingredients:[{name:'Testzutat',amount:200,unit:'g'}],notes:'1. Testschritt.'}]}));
   await p.locator('#importPreview').click();await waitText(p,'#importStatus','1 neue Vorschläge');
   await p.locator('.import-card').getByLabel('Vorhandenen Verweis ergänzen').selectOption('idea-paprika-haehnchen');
   await p.locator('#importAccept').click();await p.locator('#recipeImportDialog').waitFor({state:'hidden'});
   await state(p,'pending',1);
   await a.setOffline(false);await sync(p);await sync(q);
   await q.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).recipes.some(r=>r.id==='import-online-paprika-test'&&r.ingredients.length===1),key);
   await nav(q,'recipe');await q.locator('#ideaTab').click();
   assert.equal(await q.locator('[data-idea=paprika-haehnchen]').count(),0);assert.equal(await q.locator('.idea-card').count(),49);
   assert.equal(await q.evaluate(key=>JSON.parse(localStorage.getItem(key)).recipes.filter(r=>r.name==='Paprika-Sahne-Hähnchen').length,key),1);
   await nav(p,'data');await p.locator('#profileSettings summary').click();await p.locator('#profileNameA').fill('Alex Test');await p.locator('#profileNameB').fill('Robin Test');
   await clickConfirm(p,'#profileSaveNames');await waitText(p,'#profileNamesStatus','gemeinsam gespeichert');
   assert.deepEqual(profileNames,['WOCHENMENUE-NAMEN-1','Alex Test','Robin Test']);
   await nav(q,'data');await q.locator('#profileSettings summary').click();await q.locator('#profileReadNames').click();await waitText(q,'#profileNamesStatus','Private Namen geladen');
   assert.equal(await q.locator('#profileNameA').inputValue(),'Alex Test');assert.match(await q.locator('#ratingLabelB').textContent(),/Robin Test/);
   await b.setOffline(true);await q.reload();await nav(q,'data');assert.match(await q.locator('#syncStatus').textContent(),/Robin Test/);
   // A09: two offline wishes for the same recipe converge separately, and cooking is explicit.
   await a.setOffline(true);
   for(const [page,field] of [[p,'recipeWishA'],[q,'recipeWishB']]){
     await nav(page,'recipe');await page.locator('#recipeUseFilter').selectOption('alpha');await page.locator('#recipeSearch').fill('Hähnchen-Gemüse-Pfanne');await page.locator('.recipe-card').click();
     await page.locator('#'+field).check();await page.locator('#recipeForm button[type=submit]').click();await page.locator('#recipeDialog').waitFor({state:'hidden'});
   }
   await nav(p,'history');assert.match(await p.locator('#historySummary').innerText(),/0 erfasste/);await p.locator('#newCook').click();
   await chooseRecipe(p,'cookRecipe','demo-1','Hähnchen');await p.locator('#cookNote').fill('Gemeinsamer Kochtest');await p.locator('#saveCook').click();await p.locator('#cookDialog').waitFor({state:'hidden'});
   await a.setOffline(false);await sync(p);await b.setOffline(false);await nav(q,'week');await q.locator('#syncQuickConnect').click();await q.locator('#syncQuickConnect').waitFor({state:'hidden'});await sync(q);await sync(p);
   for(const page of [p,q]){
     await page.waitForFunction(key=>{const d=JSON.parse(localStorage.getItem(key));return d.wishes['demo-1']?.A&&d.wishes['demo-1']?.B&&Object.values(d.cooked).some(c=>c.note==='Gemeinsamer Kochtest');},key);
     await nav(page,'history');assert.equal(await page.locator('.history-card').count(),1);
   }
   await state(p,'conflict',0);await state(q,'conflict',0);
   // A11.2: explicitly create checkpoint while the other device has an offline edit.
   await b.setOffline(true);await nav(q,'recipe');await q.locator('#recipeUseFilter').selectOption('alpha');await q.locator('#recipeSearch').fill('Hähnchen-Gemüse-Pfanne');
   const favoriteBefore=await q.locator('.favorite-button').getAttribute('aria-pressed');
   await q.locator('.favorite-button').click();await state(q,'pending',1);
   await nav(p,'data');await p.locator('#syncMaintenance summary').click();
   const originalRows=JSON.stringify(rows);
   await clickConfirm(p,'#syncCheckpoint');await waitText(p,'#syncCheckpointStatus','Checkpoint bestätigt');
   assert.ok(checkpointRows);assert.equal(JSON.stringify(rows),originalRows);
   await b.setOffline(false);await sync(q);
   await q.waitForFunction(key=>{const x=JSON.parse(localStorage.getItem(key));return x.sync.archiveCount>0&&x.sync.pending.length===0;},key);
   await sync(p);await p.waitForFunction(({key,favoriteBefore})=>{const x=JSON.parse(localStorage.getItem(key));return x.sync.archiveCount>0&&x.recipes.find(r=>r.id==='demo-1').favorite===(favoriteBefore==='false');},{key,favoriteBefore});
   const beforeSecond=JSON.stringify(rows),profileBefore=JSON.stringify(profileNames);
   await clickConfirm(p,'#syncCheckpoint');await waitText(p,'#syncCheckpointStatus','Checkpoint bestätigt');
   assert.equal(JSON.stringify(rows),beforeSecond);assert.equal(JSON.stringify(profileNames),profileBefore);
   assert.equal(Number(checkpointRows[0][1]),rows.length-1);
   // A11.3: old cooking confirmation, preview, cancellation and confirmed shared pruning.
   const oldDay=C.add('2026-12-28',-400);
   await nav(p,'history');await p.locator('#newCook').click();await p.locator('#cookDate').fill(oldDay);
   await chooseRecipe(p,'cookRecipe','demo-1','Hähnchen');await p.locator('#cookNote').fill('Alte Kochbestätigung Test');await p.locator('#saveCook').click();await p.locator('#cookDialog').waitFor({state:'hidden'});
   await sync(p);await sync(q);await q.waitForFunction(({key,oldDay})=>!!JSON.parse(localStorage.getItem(key)).cooked[oldDay],{key,oldDay});
   await nav(p,'data');
   if(!await p.locator('#syncMaintenance').evaluate(n=>n.open))await p.locator('#syncMaintenance summary').click();
   const originalBeforeRetention=JSON.stringify(rows),originalSize=rows.length;
   await p.locator('#retentionPreview').click();await waitText(p,'#retentionStatus','Vorschau bereit');
   assert.match(await p.locator('#retentionSummary').textContent(),/Kochhistorie zusammenfassen vor .+: 1 ·/);
   assert.ok(await p.locator('#retentionApply').isDisabled());assert.equal(JSON.stringify(rows),originalBeforeRetention);
   await p.locator('#retentionBackedUp').check();
   p.once('dialog',d=>d.dismiss());await p.locator('#retentionApply').click();
   assert.equal(JSON.stringify(rows),originalBeforeRetention);
   await clickConfirm(p,'#retentionApply');await waitText(p,'#retentionStatus','Bereinigung bestätigt');
   assert.equal(JSON.stringify(rows.slice(0,originalSize)),originalBeforeRetention);
   assert.ok(rows.length>originalSize);
   await sync(q);await q.waitForFunction(({key,oldDay})=>{const x=JSON.parse(localStorage.getItem(key));return !x.cooked[oldDay]&&Object.values(x.cooked).some(c=>c.note==='Gemeinsamer Kochtest');},{key,oldDay});
   await p.locator('#retentionPreview').click();
   try{await waitText(p,'#retentionStatus','Keine zu bereinigenden Einträge vorhanden');}
   catch(e){console.error('Retention second preview:',await p.locator('#retentionStatus').textContent(),await p.locator('#syncStatus').textContent(),await p.locator('#syncError').textContent());throw e;}
   assert.ok(await p.locator('#retentionApply').isDisabled());

   assert.equal(createCount,1,'all features must use the existing private spreadsheet');
   for(const page of [p,q])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'mobile overflow after reconnect');
   for(const page of [p,q])assert.ok(await page.evaluate(()=>!JSON.stringify(localStorage).includes('fake-token-')));
   assert.deepEqual(errors,[]);await a.close();await b.close();
   console.log('A05a/A05b browser: two devices, Picker, join, ratings, offline, conflict, ambiguous append, restart, inbox creation, offline clipboard, deduplication, dismissal, remembered account, mismatch, explicit chooser and automatic inbox notification, shared shopping and pantry conflict checks passed.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
