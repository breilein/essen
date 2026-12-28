/* Provider simulation: never accesses real Google credentials or real spreadsheets. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const C=require('../a03-sync/core.js');
const root=path.join(__dirname,'..','a03-sync'),fileId='a03-test-spreadsheet_1234567890',wrongId='a03-other-spreadsheet_1234567890';
const rows=[],requests=[];
let dropNextAppend=false;
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css'};
const server=http.createServer(async(req,res)=>{
  try{const p=new URL(req.url,'http://localhost').pathname;const name=p==='/essen/a03-sync/'?'index.html':p.split('/').pop();if(!['index.html','core.js','test-app.js','style.css'].includes(name)){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':types[path.extname(name)]+'; charset=utf-8'});res.end(await fs.readFile(path.join(root,name)));
  }catch(e){res.writeHead(404).end();}
});
function script(actor){return `window.google={accounts:{oauth2:{initTokenClient:config=>({requestAccessToken:()=>config.callback({access_token:'fake-token-${actor}',scope:'https://www.googleapis.com/auth/drive.file',expires_in:3600})})}}};`;}
async function stub(context,actor){
  await context.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:script(actor)}));
  await context.route('https://sheets.googleapis.com/**',async route=>{
    const req=route.request(),url=new URL(req.url());const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS'};
    const reply=(status,json)=>route.fulfill({status,headers:cors,contentType:'application/json',body:JSON.stringify(json)});
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    assert.equal(req.headers().authorization,'Bearer fake-token-'+actor);
    requests.push({actor,method:req.method(),url:url.pathname});
    if(req.method()==='POST'&&url.pathname==='/v4/spreadsheets')return reply(200,{spreadsheetId:fileId});
    if(url.pathname.includes(wrongId))return reply(200,{values:[['Other document']]});
    if(!url.pathname.includes(fileId))return reply(404,{});
    if(req.method()==='PUT'){assert.equal(actor,'A');assert.equal(url.searchParams.get('valueInputOption'),'RAW');rows.splice(0,rows.length,...req.postDataJSON().values);return reply(200,{});}
    if(req.method()==='POST'&&url.pathname.endsWith(':append')){
      assert.equal(url.searchParams.get('valueInputOption'),'RAW');assert.equal(url.searchParams.get('insertDataOption'),'INSERT_ROWS');
      rows.push(...req.postDataJSON().values);
      if(dropNextAppend){dropNextAppend=false;await route.abort('failed');return;}
      return reply(200,{updates:{updatedRows:1}});
    }
    if(req.method()==='GET')return reply(200,{values:rows});
    return reply(400,{});
  });
}
async function waitContains(page,id,text){await page.waitForFunction(({id,text})=>document.querySelector(id)?.textContent.includes(text),{id,text});}
async function connect(page,url,actor){
  await page.goto(url);await page.waitForFunction(()=>!!window.google?.accounts?.oauth2);
  await page.locator('#clientId').fill('12345-example.apps.googleusercontent.com');
  await page.locator('#connect').click();await waitContains(page,'#authStatus','Verbunden');
}
async function queue(page,slot,value,actor){
  await page.locator('#device').selectOption(actor);
  await page.locator('#slot').selectOption(slot);await page.locator('#value').selectOption(value);
  await page.locator('#queue').click();await waitContains(page,'#queueStatus','1 lokal');
}
async function send(page){
  await page.locator('#send').click();
  await waitContains(page,'#queueStatus','0 lokal');
}
(async()=>{
  let browser;
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/essen/a03-sync/';
    browser=await chromium.launch();
    const a=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true}),b=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});
    await stub(a,'A');await stub(b,'B');
    const p=await a.newPage(),q=await b.newPage(),errors=[];
    [p,q].forEach(page=>page.on('pageerror',err=>errors.push(err.message)));
    await connect(p,url,'A');await connect(q,url,'B');
    await p.evaluate(()=>localStorage.setItem('unser-wochenmenue-v1','untouched-test'));
    await p.locator('#create').click();await waitContains(p,'#fileStatus','erfolgreich geprüft');
    await q.locator('#file').fill('https://docs.google.com/spreadsheets/d/'+fileId+'/edit');await q.locator('#open').click();await waitContains(q,'#fileStatus','erfolgreich geprüft');
    for(const page of [p,q])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'mobile overflow');
    // Both edit the same revision; first is applied, second is retained as a conflict.
    await queue(p,'Montag','Testgericht 1','A');await queue(q,'Montag','Testgericht 2','B');
    await send(p);await send(q);await waitContains(q,'#conflicts','als Konflikt protokolliert');
    assert.equal(C.reduce(C.decode(rows)).conflicts.length,1);
    // Queue while offline, then simulate an ambiguous append: server wrote but reply lost.
    await q.locator('#refresh').click();await waitContains(q,'#notice','Online-Stand abgerufen');
    await b.setOffline(true);const before=requests.length;
    await queue(q,'Donnerstag','Testgericht 3','B');
    assert.equal(requests.length,before);
    await b.setOffline(false);dropNextAppend=true;
    await q.locator('#send').click();await waitContains(q,'#notice','Keine Antwort');
    await waitContains(q,'#queueStatus','1 lokal');
    const after=rows.length;
    await send(q);assert.equal(rows.length,after);
    assert.equal(C.reduce(C.decode(rows)).current.Donnerstag.value,'Testgericht 3');
    // Reopen online in a fresh tab, reauthenticate, and read the same remote log.
    await q.reload();await q.waitForFunction(()=>!!window.google?.accounts?.oauth2);await q.locator('#connect').click();await waitContains(q,'#authStatus','Verbunden');
    await q.locator('#open').click();await waitContains(q,'#fileStatus','erfolgreich geprüft');
    await waitContains(q,'#snapshot','Testgericht 3');
    assert.equal(await p.evaluate(()=>localStorage.getItem('unser-wochenmenue-v1')),'untouched-test');
    for(const page of [p,q])assert.ok(await page.evaluate(()=>!JSON.stringify(localStorage).includes('fake-token-')));
    const rowCount=rows.length;
    await q.locator('#file').fill(wrongId);await q.locator('#open').click();await waitContains(q,'#notice','Keine gültige A03-Testtabelle');assert.equal(rows.length,rowCount);
    assert.deepEqual(errors,[]);
    console.log('A03 simulated provider: separate browser profiles, shared test log, conflict, offline queue, ambiguous append and safe retry, reauthentication, wrong-sheet protection passed.');
    await a.close();await b.close();
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
