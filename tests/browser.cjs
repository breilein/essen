/*
 * Real Chromium smoke test. Served below /essen/ like GitHub Pages.
 * Usage: npm install --no-save --ignore-scripts --package-lock=false playwright@1.62.1
 *        npx playwright install chromium
 *        node tests/browser.cjs
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.join(__dirname,'..');
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
let versionOverride=false;
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(!url.pathname.startsWith('/essen/')){res.writeHead(404).end();return;}
    const relative=decodeURIComponent(url.pathname.slice('/essen/'.length))||'index.html';
    const file=path.resolve(root,relative);
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    let content=await fs.readFile(file);
    if(relative==='sw.js'&&versionOverride)content=Buffer.from(content.toString().replace("VERSION='0.2.0'","VERSION='0.2.1-test'"));
    res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(content);
  }catch(e){res.writeHead(404).end();}
});
const storageKey='unser-wochenmenue-v1';
async function fixed(page){await page.clock.setFixedTime(new Date('2026-12-28T12:00:00+01:00'));}
async function fits(page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Horizontal overflow');}
async function controlled(page){await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);}
async function waitText(page,selector,substring){await page.waitForFunction(({selector,substring})=>document.querySelector(selector)?.textContent.includes(substring),{selector,substring});}
async function nav(page,name){await page.locator('[data-view="'+name+'"]').click();}
async function download(page){
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  return {name:file.suggestedFilename(),content:await fs.readFile(await file.path())};
}
async function importFile(page,name,content,accept=true){
  page.once('dialog',d=>accept?d.accept():d.dismiss());
  await page.locator('#importFile').setInputFiles({name,mimeType:'application/json',buffer:content});
}
(async()=>{
  let browser;
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port+'/essen/';
    browser=await chromium.launch();
    const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,timezoneId:'Europe/Berlin',acceptDownloads:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await fixed(page);await page.goto(url);await controlled(page);
    await waitText(page,'#offlineInfo','Offline-Cache bereit');
    assert.equal(await page.locator('.day').count(),7);assert.equal(await page.locator('#weekLabel').innerText(),'KW 53 · 2026');await fits(page);

    // Weekly planning: Sunday and Monday after year change.
    await page.locator('.day').last().click();
    assert.equal(await page.locator('#portions').inputValue(),'4');
    assert.equal(await page.locator('#nextWarm').isChecked(),true);
    await page.locator('#planRecipe').selectOption('demo-1');
    await page.locator('#planForm button[type=submit]').click();
    await waitText(page,'.day:last-child','Hähnchen');
    await page.locator('#next').click();
    assert.equal(await page.locator('#weekLabel').innerText(),'KW 1 · 2027');
    assert.match(await page.locator('.day').first().innerText(),/Aufwärmen/);
    await page.locator('#prev').click();

    // Add a new recipe directly from the plan and update its paired leftovers.
    await page.locator('.day').first().click();await page.locator('#addFromPlan').click();
    await page.locator('#recipeName').fill('Kartoffelgratin Test');
    await page.locator('#recipeCategory').selectOption('Auflauf');
    await page.locator('#recipeForm button[type=submit]').click();
    assert.equal(await page.locator('#planRecipe option:checked').innerText(),'Kartoffelgratin Test');
    await page.locator('#planForm button[type=submit]').click();
    assert.match(await page.locator('.day').nth(1).innerText(),/Aufwärmen/);
    await page.locator('.day').first().click();await page.locator('#planRecipe').selectOption('demo-2');
    await page.locator('#planForm button[type=submit]').click();
    assert.match(await page.locator('.day').nth(1).innerText(),/Spaghetti Bolognese/);
    await nav(page,'recipe');await page.locator('#recipeSearch').fill('Kartoffelgratin');assert.equal(await page.locator('.recipe-card').count(),1);
    await nav(page,'data');
    const backup=await download(page),data=JSON.parse(backup.content);
    assert.ok(backup.name.endsWith('.json'));assert.equal(data.recipes.length,5);assert.equal(Object.keys(data.plan).length,4);

    // Invalid backup and cancelled import leave the prior state unchanged.
    const before=await page.evaluate(key=>localStorage.getItem(key),storageKey);
    await page.locator('#importFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":3}')});
    await waitText(page,'#notice','Import fehlgeschlagen');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),storageKey),before);
    await importFile(page,'copy.json',backup.content,false);
    await page.waitForFunction(()=>document.querySelector('#importFile').value==='');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),storageKey),before);

    // Fresh browser storage: import and verify a valid backup.
    const second=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true,timezoneId:'Europe/Berlin'});
    const p2=await second.newPage();p2.on('pageerror',err=>errors.push(err.message));await fixed(p2);
    await p2.goto(url);await controlled(p2);await fits(p2);
    assert.match(await p2.locator('.day').first().innerText(),/Noch offen/);
    await nav(p2,'data');await importFile(p2,'copy.json',backup.content,true);await waitText(p2,'#notice','Sicherung importiert');
    await nav(p2,'week');assert.match(await p2.locator('.day').first().innerText(),/Spaghetti Bolognese/);await fits(p2);

    // Whole app can be closed and relaunched offline; edit is saved locally.
    await context.setOffline(true);await page.close();
    const offline=await context.newPage();offline.on('pageerror',err=>errors.push(err.message));await fixed(offline);
    await offline.goto(url);await controlled(offline);
    assert.match(await offline.locator('.day').first().innerText(),/Spaghetti Bolognese/);
    await offline.locator('.day').nth(3).click();await offline.locator('#mealType').selectOption('out');
    await offline.locator('#planText').fill('Restaurant Test');
    await offline.locator('#planForm button[type=submit]').click();
    assert.match(await offline.locator('.day').nth(3).innerText(),/Restaurant Test/);
    await offline.reload();assert.match(await offline.locator('.day').nth(3).innerText(),/Restaurant Test/);
    await context.setOffline(false);

    // Explicit Service Worker update preserves existing data.
    versionOverride=true;await nav(offline,'data');await offline.locator('#checkUpdate').click();
    await offline.locator('#updateBanner').waitFor({state:'visible'});
    const reload=offline.waitForEvent('load');
    await offline.locator('#applyUpdate').click();await reload;
    await controlled(offline);
    assert.match(await offline.locator('.day').nth(3).innerText(),/Restaurant Test/);
    assert.ok(await offline.evaluate(async()=>{const keys=await caches.keys();return keys.some(k=>k.endsWith(':0.2.1-test'))&&!keys.some(k=>k.endsWith(':0.2.0'));}));
    assert.deepEqual(errors,[]);
    await second.close();await context.close();
    console.log('Chromium: mobile layouts, calendar year transition, recipe editing, backup/import, offline restart, local editing and update passed.');
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
