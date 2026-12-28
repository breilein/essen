/* Real Chromium, two isolated profiles, simulated OAuth/Sheets/Picker, no real Google data. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),I=require('../js/import-core.js');
const root=path.join(__dirname,'..'),file='a05-prod-test-1234567',wrong='a03-wrong-test-1234567',key='unser-wochenmenue-v1';
let rows=[],inboxRows=null,drop=false,denyB=true,requests=0;
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{
  try{const p=new URL(req.url,'http://localhost').pathname;if(!p.startsWith('/essen/'))throw Error();const name=decodeURIComponent(p.slice(7))||'index.html',f=path.resolve(root,name);if(!f.startsWith(root+path.sep))throw Error();
    res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await fs.readFile(f));}
  catch(e){res.writeHead(404).end();}
});
async function stub(context,actor){
 await context.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:`window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:()=>c.callback({access_token:'fake-token-${actor}',scope:'https://www.googleapis.com/auth/drive.file',expires_in:3600})})}}};`}));
 await context.route('https://apis.google.com/js/api.js',route=>{
   denyB=false;
   return route.fulfill({contentType:'application/javascript',body:`window.gapi={load:(n,c)=>c.callback()};google.picker={Response:{ACTION:'action',DOCUMENTS:'docs'},Action:{PICKED:'picked',CANCEL:'cancel'},Document:{ID:'id'},ViewId:{SPREADSHEETS:'sheet'},DocsView:class{setMimeTypes(){return this}setIncludeFolders(){return this}},PickerBuilder:class{addView(){return this}setAppId(){return this}setDeveloperKey(){return this}setOAuthToken(){return this}setOrigin(){return this}setTitle(){return this}setCallback(cb){this.cb=cb;return this}build(){return this}setVisible(){this.cb({action:'picked',docs:[{id:'${file}'}]})}}};`});
 });
 await context.route('https://sheets.googleapis.com/**',async route=>{
   const req=route.request(),u=new URL(req.url()),cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
   const reply=(status,json)=>route.fulfill({status,headers:cors,contentType:'application/json',body:JSON.stringify(json)});
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   assert.equal(req.headers().authorization,'Bearer fake-token-'+actor);requests++;
   if(req.method()==='POST'&&u.pathname==='/v4/spreadsheets'){
     assert.equal(actor,'A');assert.equal(rows.length,0);
     const sheet=req.postDataJSON().sheets[0];assert.equal(sheet.properties.title,S.TAB);
     rows=[sheet.data[0].rowData[0].values.map(x=>x.userEnteredValue.stringValue)];assert.deepEqual(rows[0],S.HEADER);return reply(200,{spreadsheetId:file});
   }
   if(u.pathname.includes(wrong))return reply(200,{values:[['A03']]});
   if(!u.pathname.includes(file))return reply(404,{});
   if(actor==='B'&&denyB)return reply(403,{});
   if(req.method()==='GET'&&u.searchParams.has('fields'))return reply(200,{sheets:[{properties:{title:S.TAB,sheetId:1}},...(inboxRows?[{properties:{title:I.TAB,sheetId:1400526001}}]:[])]});
   if(req.method()==='POST'&&u.pathname.endsWith(':batchUpdate')){
     const [add,update]=req.postDataJSON().requests;assert.equal(add.addSheet.properties.title,I.TAB);
     assert.equal(inboxRows,null);inboxRows=[update.updateCells.rows[0].values.map(v=>v.userEnteredValue.stringValue)];assert.deepEqual(inboxRows[0],I.HEADER);return reply(200,{});
   }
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
 if(field.startsWith('recipeRating'))await page.locator('#'+field).selectOption(value);else await page.locator('#'+field).fill(value);
 await page.locator('#recipeForm button[type=submit]').click();await page.locator('#recipeDialog').waitFor({state:'hidden'});
}
(async()=>{
 let browser;
 try{
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
   const url='http://127.0.0.1:'+server.address().port+'/essen/';
   browser=await chromium.launch();
   const a=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true}),b=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});
   await stub(a,'A');await stub(b,'B');const p=await a.newPage(),q=await b.newPage(),errors=[];
   [p,q].forEach(page=>page.on('pageerror',err=>errors.push(err.message)));
   await setup(p,url,'A');await clickConfirm(p,'#syncCreate');await join(p);
   await setup(q,url,'B');await q.locator('#syncFile').fill(wrong);await q.locator('#syncOpen').click();await waitText(q,'#syncError','produktive');assert.equal(rows.length,2);
   await q.locator('#syncFile').fill(file);await q.locator('#syncOpen').click();await waitText(q,'#syncError','403');
   await q.locator('#syncPicker').click();await join(q);await state(q,'recipe','Eigenes Gericht A');await sync(p);await state(p,'recipe','Eigenes Gericht B');
   for(const page of [p,q])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'mobile overflow');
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
   await b.setOffline(true);await q.reload();await nav(q,'recipe');await q.locator('#recipeSearch').fill('Hähnchen-Gemüse-Pfanne');assert.equal(await q.locator('.favorite-button').getAttribute('aria-pressed'),'true');
   await state(q,'ratings');await b.setOffline(false);await nav(q,'data');await waitText(q,'#syncStatus','Anmeldung erforderlich');
   await login(q);await state(q,'joined');
   // A05b: explicit inbox creation; Google and clipboard import the same ID while one device is offline.
   const proposal={importId:'fake-browser-import-1',name:'Import Browser Test',category:'Vegetarisch',minutes:20,source:'Nur Test',basePortions:2,ingredients:[{name:'Testzutat',amount:200,unit:'g'}],notes:'- Testschritt'};
   const other={...proposal,importId:'fake-browser-import-2',name:'Verwerf-Test',warnings:['Prüfen']};
   const row=x=>[x.importId,x.name,JSON.stringify(x),x.source,''];
   await nav(p,'recipe');await p.locator('#openRecipeImport').click();
   await p.locator('#inboxCreate').waitFor({state:'visible'});await p.locator('#inboxCreate').click();await waitText(p,'#importStatus','0 neue Vorschläge');
   inboxRows.push(row(proposal),row(other));
   await p.locator('#inboxRead').click();await waitText(p,'#importStatus','2 neue Vorschläge');
   assert.equal(await p.locator('.import-card').count(),2);
   assert.ok(await p.locator('#recipeImportDialog').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'recipe import mobile overflow');
   await b.setOffline(true);
   await nav(q,'recipe');await q.locator('#openRecipeImport').click();await q.locator('#clipboardImport summary').click();
   await q.locator('#importText').fill(JSON.stringify({format:I.FORMAT,records:[proposal]}));await q.locator('#importPreview').click();await waitText(q,'#importStatus','1 neue Vorschläge');
   await q.locator('#importAccept').click();await state(q,'pending',1);await state(q,'recipe',proposal.name);
   await p.locator('#importAccept').click();await state(p,'recipe',proposal.name);await state(p,'joined');
   await b.setOffline(false);await sync(q);await sync(p);await state(q,'conflict',0);
   assert.equal(await q.evaluate(({key,name})=>JSON.parse(localStorage.getItem(key)).recipes.filter(r=>r.name===name).length,{key,name:proposal.name}),1);
   await nav(q,'recipe');await q.locator('#openRecipeImport').click();await waitText(q,'#importStatus','1 bereits bearbeitet');
   await q.locator('.import-card input[type=checkbox]').first().check();await clickConfirm(q,'#importDismiss');await q.waitForFunction(({key,id})=>JSON.parse(localStorage.getItem(key)).imports[id]?.status==='dismissed',{key,id:other.importId});await state(q,'joined');await sync(p);
   await nav(p,'recipe');await p.locator('#openRecipeImport').click();await waitText(p,'#importStatus','2 bereits bearbeitet');
   assert.equal(await p.locator('.import-card').count(),0);
   await p.locator('[data-close="recipeImportDialog"]').click();
   assert.deepEqual(inboxRows,[I.HEADER,row(proposal),row(other)]);
   for(const page of [p,q])assert.ok(await page.evaluate(()=>!JSON.stringify(localStorage).includes('fake-token-')));
   assert.deepEqual(errors,[]);await a.close();await b.close();
   console.log('A05a/A05b browser: two devices, Picker, join, ratings, offline, conflict, ambiguous append, restart, inbox creation, offline clipboard, deduplication and dismissal passed.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
