/*
 * Real Chromium smoke test. Served below /essen/ like GitHub Pages.
 * Usage: npm install --no-save --ignore-scripts --package-lock=false playwright@1.62.1
 *        npx playwright install chromium
 *        node tests/browser.cjs
 */
const {chromium}=require('playwright');
const C=require('../js/core.js');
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
    if(relative==='sw.js'&&versionOverride)content=Buffer.from(content.toString().replace("VERSION='1.2.0'","VERSION='1.2.1-test'"));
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
async function chooseRecipe(page,field,id,query){
  await page.locator('#'+field).fill(query);
  const option=page.locator('#'+field+'Options [data-recipe-id="'+id+'"]');
  const name=await option.locator('strong').innerText();await option.click();
  assert.equal(await page.locator('#'+field).inputValue(),name);
  assert.match(await page.locator('#'+field+'Status').textContent(),/ausgewählt/);
}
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
    browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
    const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,timezoneId:'Europe/Berlin',acceptDownloads:true});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    const legacy={version:1,recipes:require('../js/core.js').initial().recipes.map(({id,name,category,minutes,source})=>({id,name,category,minutes,source})),plan:{}};
    legacy.recipes[0].source='Altes Kochbuch, S. 7';
    await context.addInitScript(({key,legacy})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(legacy));},{key:storageKey,legacy});
    await fixed(page);await page.goto(url);await controlled(page);
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).version,storageKey),1);
    await waitText(page,'#offlineInfo','Offline-Cache bereit');
    assert.equal(await page.locator('.day').count(),7);assert.equal(await page.locator('#weekLabel').innerText(),'KW 53 · 2026');await fits(page);

    assert.equal(await page.locator('.day.empty:not(.past)').count(),7);
    assert.equal(await page.locator('.bottom-nav button').count(),4);
    assert.equal(await page.locator('#dataShortcut').innerText(),'⚙️');
    // Weekly planning: Sunday and Monday after year change.
    await page.locator('.day-main').last().click();
    assert.equal(await page.locator('#portions').inputValue(),'4');
    assert.equal(await page.locator('#nextWarm').isChecked(),true);
    await chooseRecipe(page,'planRecipe','demo-1','Hahnchen');
    await page.locator('#planForm button[type=submit]').click();
    await waitText(page,'.day:last-child','Hähnchen');
    await page.locator('#next').click();
    assert.equal(await page.locator('#weekLabel').innerText(),'KW 1 · 2027');
    assert.match(await page.locator('.day').first().innerText(),/Aufwärmen/);
    await page.locator('#prev').click();

    await page.locator('.day-main').nth(4).click();await page.locator('#mealType').selectOption('baguette');
    assert.ok(!(await page.locator('#cookField').isVisible()));
    await page.locator('#planForm button[type=submit]').click();await page.locator('#planDialog').waitFor({state:'hidden'});
    assert.match(await page.locator('.day').nth(4).innerText(),/Baguette/);
    const baguette=page.locator('.day[data-date="2027-01-01"]');
    await baguette.getByRole('radio',{name:'noch kaufen'}).check();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('unser-wochenmenue-v1')).plan['2027-01-01'].baguetteStatus==='buy');
    assert.equal(await baguette.locator('.datebox').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(120, 69, 34)');
    await nav(page,'shopping');await waitText(page,'#shopItems','Baguette');
    assert.match(await page.locator('#shopDays').innerText(),/noch kaufen/);
    await page.locator('#shopHorizon').selectOption('3');assert.equal(await page.locator('#shopDays input').count(),3);
    await page.locator('#shopHorizon').selectOption('7');
    await nav(page,'week');await baguette.getByRole('radio',{name:'vorhanden'}).check();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('unser-wochenmenue-v1')).plan['2027-01-01'].baguetteStatus==='stock');
    await nav(page,'shopping');assert.doesNotMatch(await page.locator('#shopItems').innerText(),/Baguette/);
    await nav(page,'week');await page.locator('.day-main[data-date="2026-12-30"]').click();
    await page.locator('#mealType').selectOption('out');await page.locator('#planStatus').getByRole('combobox',{name:'Reservierung'}).selectOption('pending');
    await page.locator('#planForm button[type=submit]').click();await page.locator('#planDialog').waitFor({state:'hidden'});
    const out=page.locator('.day[data-date="2026-12-30"]');
    const reservation=out.getByRole('combobox',{name:'Reservierung'});
    assert.equal(await reservation.locator('option:not(:disabled)').count(),3);
    assert.equal(await reservation.inputValue(),'pending');
    assert.equal(await out.getByRole('radio').count(),0);
    await reservation.selectOption('booked');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('unser-wochenmenue-v1')).plan['2026-12-30'].reservationStatus==='booked');
    assert.equal(await reservation.inputValue(),'booked');
    await reservation.selectOption('none');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('unser-wochenmenue-v1')).plan['2026-12-30'].reservationStatus==='none');
    await out.locator('.day-main').click();page.once('dialog',d=>d.accept());await page.locator('#removePlan').click();await page.locator('#planDialog').waitFor({state:'hidden'});
    await page.locator('#today').click();
    await page.clock.setFixedTime(new Date('2027-01-02T12:00:00+01:00'));
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    assert.equal(await page.locator('.day.past').count(),0);assert.equal(await page.locator('.day').count(),2);
    await nav(page,'shopping');assert.equal(await page.locator('#shopDays input').count(),7);
    assert.equal(await page.locator('#shopDays input').first().getAttribute('data-day'),'2027-01-02');
    await page.clock.setFixedTime(new Date('2027-01-02T13:00:00+01:00'));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    assert.equal(await page.locator('#shopDays input').first().getAttribute('data-day'),'2027-01-03');
    assert.equal(await page.locator('#shopDays input').last().getAttribute('data-day'),'2027-01-09');await fits(page);
    await nav(page,'week');await page.locator('#prev').click();await page.locator('#next').click();
    assert.equal(await page.locator('.day.past').count(),5);
    assert.match(await page.locator('.day').nth(4).innerText(),/Vergangen · geplant/);
    assert.match(await page.locator('.day').first().innerText(),/Vergangen · offen/);
    await fixed(page);await page.locator('.day-main').nth(4).click();page.once('dialog',d=>d.accept());await page.locator('#removePlan').click();await page.locator('#planDialog').waitFor({state:'hidden'});
    await context.grantPermissions(['clipboard-read','clipboard-write']);
    await nav(page,'recipe');await page.locator('#newRecipe').click();await page.locator('#newRecipeManual').click();
    await page.locator('#recipeUrl').fill('https://example.org/rezept');
    await page.evaluate(()=>document.querySelector('#recipeGptOpen').addEventListener('click',e=>e.preventDefault()));await page.locator('#recipeGpt').click();await page.locator('#recipeGptDialog').waitFor({state:'visible'});
    const prompt=await page.locator('#recipeGptPrompt').inputValue();
    assert.match(prompt,/https:\/\/example\.org\/rezept/);assert.match(prompt,/wochenmenue-rezepte-v1/);assert.doesNotMatch(prompt,/sourceUrl": true/);
    assert.match(prompt,/Markdown-Codeblock/);await waitText(page,'#recipeGptStatus','Automatisch kopiert');
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),prompt);
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied');}}}));
    await page.locator('#recipeGptCopy').click();await waitText(page,'#recipeGptStatus','Kopieren nicht erlaubt');
    await page.evaluate(()=>delete navigator.clipboard);await page.locator('#recipeGptCopy').click();await waitText(page,'#recipeGptStatus','Kopiert.');
    await fits(page);
    page.once('dialog',d=>d.accept());await page.locator('#recipeGptImport').click();
    await page.locator('#recipeImportDialog').waitFor({state:'visible'});assert.ok(await page.locator('#clipboardImport').evaluate(n=>n.open));
    const example={format:'wochenmenue-rezepte-v1',records:[{importId:'clipboard-test-01',name:'Kopierformat Test',category:'Vegetarisch',basePortions:4,minutes:45,activeMinutes:null,source:'Test',sourceUrl:'https://example.org/rezept',ingredients:Array.from({length:17},(_,i)=>({name:'Testzutat '+(i+1),amount:i===16?null:i===0?2.5:i+1,unit:i===16?'':'g'})),notes:'1. Waschen.\n2. Schneiden.',warnings:['Aktivzeit unbekannt.','Eine Menge ist offen.','Gesamtzeit prüfen.','Beilage nicht enthalten.']}]};
    const rich=JSON.stringify(example,null,2).replace('https://','https\\://').split('\n').map((line,i,all)=>line.replace(/^ +/,m=>'&#x20; '+m.slice(1))+(i===all.length-1?'':'\\')).join('\n');
    await page.locator('#importText').fill(rich);await page.locator('#importPreview').click();await waitText(page,'#importStatus','ChatGPT-Kopierformat erkannt');
    assert.equal(await page.locator('.import-card').count(),1);assert.match(await page.locator('.import-card').innerText(),/Kopierformat Test/);
    const imported=page.locator('.import-card').first(),selected=imported.getByRole('checkbox',{name:'Kopierformat Test auswählen'}),accept=page.locator('#importAccept');
    assert.ok(await selected.isChecked());assert.ok(await accept.isEnabled());assert.match(await page.locator('#importSelectionStatus').innerText(),/4 Prüfhinweise/);
    assert.equal(await imported.locator('.import-edit').evaluate(n=>n.open),false);
    await selected.uncheck();assert.ok(await accept.isDisabled());assert.match(await page.locator('#importSelectionStatus').innerText(),/auswählen/);
    await selected.check();await imported.getByLabel('Basisportionen laut Vorlage').fill('');assert.ok(await accept.isDisabled());assert.match(await page.locator('#importSelectionStatus').innerText(),/Basisportionen/);
    await imported.getByLabel('Basisportionen laut Vorlage').fill('4');assert.ok(await accept.isEnabled());
    await imported.locator('.import-edit summary').click();await imported.getByLabel('Menge',{exact:true}).first().fill('-1');
    await accept.click();await waitText(page,'#importActionError','positive Menge');assert.ok(await page.locator('#recipeImportDialog').isVisible());
    await imported.getByLabel('Menge',{exact:true}).first().fill('2,5');
    await accept.click();await page.locator('#recipeImportDialog').waitFor({state:'hidden'});
    assert.ok(await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('unser-wochenmenue-v1')),r=d.recipes.find(x=>x.id==='import-clipboard-test-01');return r?.ingredients.length===17&&r.ingredients[0].amount===2.5&&r.ingredients[16].amount===null&&r.activeMinutes===null;}));
    // Same URL/name with a different ID still requires explicit duplicate approval.
    await page.locator('#newRecipe').click();await page.locator('#newRecipeDialog details summary').click();await page.locator('#openRecipeImport').click();
    await page.locator('#clipboardImport').evaluate(n=>n.open=true);
    example.records[0].importId='clipboard-test-02';
    await page.locator('#importText').fill(JSON.stringify(example));await page.locator('#importPreview').click();await waitText(page,'#importStatus','1 neue Vorschläge');
    assert.ok(await accept.isDisabled());assert.match(await page.locator('#importSelectionStatus').innerText(),/vorhandenen Verweis ergänzen oder neues Gericht ausdrücklich bestätigen/);
    await fits(page);await page.locator('[data-close=recipeImportDialog]').click();
    await page.locator('#recipeSearch').fill('Kopierformat Test');await page.locator('.recipe-card').click();
    page.once('dialog',d=>d.accept());await page.locator('#removeRecipe').click();await page.locator('#recipeDialog').waitFor({state:'hidden'});await page.locator('#recipeSearch').fill('');
    await nav(page,'week');
    // Add a new recipe directly from the plan and update its paired leftovers.
    await page.locator('.day-main').first().click();await page.locator('#addFromPlan').click();
    await page.locator('#recipeName').fill('Kartoffelgratin Test');
    await page.locator('#recipeCategory').selectOption('Auflauf');
    await page.locator('#recipeBase').fill('2');
    await page.locator('#recipeActiveTime').fill('15');
    await page.locator('#recipeTime').fill('45');
    await page.locator('#addIngredient').click();
    await page.locator('[data-field=name]').nth(0).fill('Kartoffeln');
    await page.locator('[data-field=amount]').nth(0).fill('400');
    await page.locator('[data-field=unit]').nth(0).fill('g');
    await page.locator('#addIngredient').click();
    await page.locator('[data-field=name]').nth(1).fill('Öl');
    await page.locator('[data-field=amount]').nth(1).fill('0,5');
    await page.locator('[data-field=unit]').nth(1).fill('EL');
    await page.locator('#addIngredient').click();
    await page.locator('[data-field=name]').nth(2).fill('Pfeffer');
    await page.locator('#recipePreview summary').click();await page.locator('#previewPortions').fill('6');
    assert.match(await page.locator('#recipePreviewList').innerText(),/1200 g Kartoffeln/);
    assert.match(await page.locator('#recipePreviewList').innerText(),/1,5 EL Öl/);
    assert.match(await page.locator('#recipePreviewList').innerText(),/Pfeffer/);
    await page.locator('#recipeTags').fill('schnell, Ofen');
    await page.locator('#recipeFavorite').check();
    await page.locator('#recipeRatingA').selectOption('9');await page.locator('#recipeRatingB').selectOption('8');
    await page.locator('#recipeSource').fill('Eigenes Buch');
    await page.locator('#recipePage').fill('34');
    await page.locator('#recipeUrl').fill('https://example.test/rezept');
    await page.locator('#recipeNotes').fill('Eigene Notiz');
    assert.equal(await page.locator('#openRecipeUrl').getAttribute('href'),'https://example.test/rezept');
    assert.ok(await page.locator('#recipeDialog').evaluate(el=>el.scrollWidth<=el.clientWidth),'recipe dialog overflow');
    await page.locator('#recipeForm button[type=submit]').click();
    await page.locator('#recipeDialog').waitFor({state:'hidden'});
    assert.equal(await page.locator('#planRecipe').inputValue(),'Kartoffelgratin Test');
    await page.locator('#planIngredients summary').click();
    assert.match(await page.locator('#planIngredientList').innerText(),/800 g Kartoffeln/);
    await page.locator('#portions').fill('6');assert.match(await page.locator('#planIngredientList').innerText(),/1200 g Kartoffeln/);
    await page.locator('#portions').fill('4');
    await page.locator('#planForm button[type=submit]').click();
    await page.locator('#planDialog').waitFor({state:'hidden'});
    assert.match(await page.locator('.day').nth(1).innerText(),/Aufwärmen/);
    // v0.9.1: distinct, read-only day accordions and direct editor navigation.
    const firstDay=page.locator('.day').first();
    assert.match(await firstDay.locator('.meal-detail').innerText(),/🍳 Kochen/);
    await firstDay.locator('details[data-detail$=":ingredients"] summary').click();
    assert.match(await firstDay.locator('.scale-list').innerText(),/800 g Kartoffeln/);
    await firstDay.locator('details[data-detail$=":recipe"] summary').click();
    assert.match(await firstDay.locator('.recipe-reading').innerText(),/Eigene Notiz/);await fits(page);
    const dateButton=firstDay.locator('button.datebox.day-recipe-link'),bounds=await dateButton.boundingBox();
    assert.ok(bounds.width>=44&&bounds.height>=44);
    assert.ok(await dateButton.locator('small').evaluate(n=>parseFloat(getComputedStyle(n).fontSize)>=16));
    await dateButton.click({position:{x:bounds.width/2,y:bounds.height-8}});
    assert.equal(await page.locator('#planDialog').isVisible(),false);
    assert.ok(await page.locator('#recipeView').isVisible());assert.equal(await page.locator('#recipeName').inputValue(),'Kartoffelgratin Test');
    assert.match(await page.locator('#recipeReadText').innerText(),/Eigene Notiz/);
    await page.locator('#recipeEditText').click();await page.locator('#recipeNotes').fill(Array.from({length:35},(_,i)=>(i+1)+'. Ein längerer Testschritt für den Rezepteditor.').join('\n'));
    assert.ok(await page.locator('#recipeNotes').evaluate(el=>el.scrollHeight<=el.clientHeight+3),'recipe textarea must not have a second scrollbar');
    page.once('dialog',d=>d.dismiss());await page.locator('[data-close=recipeDialog]').click();assert.ok(await page.locator('#recipeDialog').isVisible());
    page.once('dialog',d=>d.accept());await page.locator('[data-close=recipeDialog]').click();await page.locator('#recipeDialog').waitFor({state:'hidden'});await page.locator('#weekView').waitFor({state:'visible'});
    // A06: calculate, exclude stock, edit extras, copy, and invalidate stock after a portion change.
    await nav(page,'shopping');await fits(page);
    assert.match(await page.locator('#shopWeekLabel').innerText(),/KW 53/);
    assert.equal(await page.locator('#shopDays input').count(),7);
    assert.ok(await page.locator('#shopDays input[data-day="2026-12-29"]').isDisabled());
    await page.locator('#shopNoDays').click();assert.equal(await page.locator('.shop-row').count(),0);
    await page.locator('#shopDays input[data-day="2026-12-28"]').check();assert.match(await page.locator('#shopItems').innerText(),/800 g/);
    assert.doesNotMatch(await page.locator('#shopWarnings').innerText(),/fehlen Zutaten/);
    await page.locator('#shopAllDays').click();
    const potatoes=page.getByRole('checkbox',{name:/Einkaufen: Kartoffeln/});
    assert.match(await page.locator('.shop-row').filter({has:potatoes}).innerText(),/800 g/);
    assert.match(await page.locator('#shopWarnings').innerText(),/fehlen Zutaten/);
    await potatoes.uncheck();assert.equal(await potatoes.isChecked(),false);
    await page.locator('#shopExtraAdd').click();await page.locator('#shopExtraName').fill('Baguette Test');
    await page.locator('#shopExtraAmount').fill('2');await page.locator('#shopExtraUnit').fill('Stück');
    await page.locator('#shopExtraForm button[type=submit]').click();await page.locator('#shopExtraDialog').waitFor({state:'hidden'});
    await page.locator('.shop-extra-row').click();await page.locator('#shopExtraAmount').fill('3');
    await page.locator('#shopExtraForm button[type=submit]').click();await page.locator('#shopExtraDialog').waitFor({state:'hidden'});
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied=text;}}}));
    await page.locator('#shopCopy').click();await waitText(page,'#notice','Einkaufsliste kopiert');
    const copied=await page.evaluate(()=>window.__copied);assert.match(copied,/Baguette Test – 3 Stück/);assert.match(copied,/Pfeffer – Menge offen/);assert.doesNotMatch(copied,/Kartoffeln/);
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied');}}}));
    await page.locator('#shopCopy').click();await page.locator('#shopCopyDialog').waitFor({state:'visible'});
    assert.equal(await page.locator('#shopCopyText').inputValue(),copied);
    await page.locator('[data-close=shopCopyDialog]').click();
    await page.locator('#shopNext').click();assert.match(await page.locator('#shopWeekLabel').innerText(),/KW 1/);
    assert.equal(await page.locator('.shop-extra-row').count(),0);
    await page.locator('#shopPrev').click();assert.equal(await page.locator('.shop-extra-row').count(),1);
    await nav(page,'week');await page.locator('.day-main').first().click();await page.locator('#portions').fill('6');
    await page.locator('#planForm button[type=submit]').click();await page.locator('#planDialog').waitFor({state:'hidden'});
    await nav(page,'shopping');assert.ok(await potatoes.isChecked());
    assert.match(await page.locator('.shop-row').filter({has:potatoes}).innerText(),/Menge geändert/);
    assert.match(await page.locator('.shop-row').filter({has:potatoes}).innerText(),/1,2 kg/);
    // A07 correction: rename the computed ingredient without touching the original recipe.
    await page.getByRole('button',{name:'Einkaufsartikel bearbeiten: Kartoffeln'}).click();
    assert.ok(await page.locator('#shopEditAuto').isChecked());
    await page.locator('#shopEditName').fill('Kartoffeln Test-Ersatz');
    await page.locator('#shopEditForm button[type=submit]').click();await page.locator('#shopEditDialog').waitFor({state:'hidden'});
    assert.match(await page.locator('#shopItems').innerText(),/Kartoffeln Test-Ersatz/);
    const editedData=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey);
    assert.ok(editedData.recipes.some(r=>r.ingredients.some(x=>x.name==='Kartoffeln')));
    await page.getByRole('button',{name:'Einkaufsartikel bearbeiten: Kartoffeln Test-Ersatz'}).click();
    await page.locator('#shopEditAuto').uncheck();await page.locator('#shopEditAmount').fill('2');
    await page.locator('#shopEditUnit').fill('kg');await page.locator('#shopEditForm button[type=submit]').click();
    await page.locator('#shopEditDialog').waitFor({state:'hidden'});
    assert.match(await page.locator('.shop-row').filter({hasText:'Kartoffeln Test-Ersatz'}).innerText(),/2 kg/);
    await page.getByRole('button',{name:'Einkaufsartikel bearbeiten: Kartoffeln Test-Ersatz'}).click();
    await page.locator('#shopEditReset').click();await page.locator('#shopEditDialog').waitFor({state:'hidden'});
    assert.match(await page.locator('.shop-row').filter({has:potatoes}).innerText(),/1,2 kg/);
    // A07: day/source attribution, no unsupported native sharing, offline preview.
    const source=page.locator('.shop-row').filter({has:potatoes}).locator('.shop-source');
    assert.match(await source.innerText(),/Mo/);assert.match(await source.innerText(),/Kartoffelgratin Test/);
    await page.locator('#shopBring').click();await page.locator('#shopBringDialog').waitFor({state:'visible'});
    assert.ok(await page.locator('#shopBringDialog').evaluate(n=>n.scrollWidth<=n.clientWidth));
    assert.equal(await page.locator('#shopBringShare').count(),0);
    assert.ok(await page.locator('#shopBringPrepare').isDisabled());
    assert.ok(await page.locator('#shopBringConnect').isVisible());
    const prepared=await page.locator('#shopBringText').inputValue();
    assert.match(prepared,/1,2 kg Kartoffeln/);assert.match(prepared,/3 Stück Baguette Test/);
    // Keep the dialog open across midnight. No Monday ingredients remain; undated extras remain through Sunday.
    const beforeDayChange=await page.evaluate(key=>localStorage.getItem(key),storageKey);
    await page.clock.setFixedTime(new Date('2026-12-29T00:01:00+01:00'));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await waitText(page,'#shopBringMessage','Einkaufstage wurden aktualisiert');
    assert.doesNotMatch(await page.locator('#shopBringText').inputValue(),/Kartoffeln/);
    assert.match(await page.locator('#shopBringText').inputValue(),/Baguette Test/);
    await page.locator('[data-close=shopBringDialog]').click();
    assert.equal(await page.locator('.shop-row').count(),0);
    await page.clock.setFixedTime(new Date('2027-01-04T00:01:00+01:00'));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await waitText(page,'#shopWarnings','vergangen');
    assert.equal(await page.locator('.shop-extra-row').count(),0);assert.ok(await page.locator('#shopBring').isDisabled());
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),storageKey),beforeDayChange,'date filtering must not delete stored records');
    await fixed(page);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));assert.ok(await potatoes.isChecked());

    await nav(page,'week');
    await page.locator('.day-main').first().click();await chooseRecipe(page,'planRecipe','demo-2','Spaghetti');
    await page.locator('#planForm button[type=submit]').click();
    await page.locator('#planDialog').waitFor({state:'hidden'});
    assert.match(await page.locator('.day').nth(1).innerText(),/Spaghetti Bolognese/);
    await nav(page,'recipe');await page.locator('#recipeSearch').fill('Kartoffelgratin');assert.equal(await page.locator('.recipe-card').count(),1);
    await page.locator('#recipeSearch').fill('Kartoffeln schnell');
    assert.equal(await page.locator('.recipe-card').count(),1);
    await page.locator('#recipeUseFilter').selectOption('favorite');
    assert.equal(await page.locator('.recipe-card').count(),1);
    await page.locator('#recipeFilter').selectOption('Fisch');
    assert.equal(await page.locator('.recipe-card').count(),0);
    await page.locator('#recipeFilter').selectOption('Auflauf');
    await page.locator('.recipe-card').click();
    assert.equal(await page.locator('#recipeBase').inputValue(),'2');
    assert.equal(await page.locator('[data-field=amount]').nth(1).inputValue(),'0,5');
    assert.equal(await page.locator('#recipePage').inputValue(),'34');
    const recipeBefore=await page.evaluate(key=>localStorage.getItem(key),storageKey);
    await page.locator('[data-field=amount]').nth(0).fill('falsch');
    await page.locator('#recipeForm button[type=submit]').click();
    await waitText(page,'#recipeError','positive Menge');
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),storageKey),recipeBefore);
    await page.locator('[data-field=amount]').nth(0).fill('400');
    await page.locator('#recipeForm button[type=submit]').click();
    await page.locator('#recipeDialog').waitFor({state:'hidden'});
    await nav(page,'data');
    const backup=await download(page),data=JSON.parse(backup.content);
    assert.ok(backup.name.endsWith('.json'));assert.equal(data.recipes.length,5);assert.equal(Object.keys(data.plan).length,4);
    assert.equal(data.version,C.version);assert.equal(Object.values(data.shopping['2026-12-28'].extras)[0].amount,3);assert.equal(data.recipes[0].source,'Altes Kochbuch, S. 7');
    const gratin=data.recipes.find(r=>r.name==='Kartoffelgratin Test');
    assert.deepEqual(gratin.ingredients.map(i=>i.amount),[400,0.5,null]);assert.equal(gratin.basePortions,2);assert.ok(gratin.favorite);assert.equal(gratin.ratingA,9);assert.equal(gratin.ratingB,8);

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
    await nav(p2,'recipe');await p2.locator('#recipeSearch').fill('Kartoffelgratin');await p2.locator('.recipe-card').click();
    assert.equal(await p2.locator('#recipeNotes').inputValue(),'Eigene Notiz');assert.ok(await p2.locator('#recipeDialog').evaluate(el=>el.scrollWidth<=el.clientWidth),'320px dialog overflow');
    await p2.locator('[data-close=recipeDialog]').click();
    await nav(p2,'shopping');assert.match(await p2.locator('#shopExtras').innerText(),/3 Stück/);await fits(p2);
    await p2.locator('#shopBring').click();assert.ok(await p2.locator('#shopBringDialog').evaluate(el=>el.scrollWidth<=el.clientWidth),'320px Bring dialog overflow');
    assert.match(await p2.locator('#shopBringText').inputValue(),/3 Stück Baguette Test/);
    await p2.locator('[data-close=shopBringDialog]').click();await nav(p2,'week');assert.match(await p2.locator('.day').first().innerText(),/Spaghetti Bolognese/);await fits(p2);

    // Whole app can be closed and relaunched offline; edit is saved locally.
    await context.setOffline(true);await page.close();
    const offline=await context.newPage();offline.on('pageerror',err=>errors.push(err.message));await fixed(offline);
    await offline.goto(url);await controlled(offline);
    assert.match(await offline.locator('.day').first().innerText(),/Spaghetti Bolognese/);
    await offline.locator('.day-main').nth(3).click();await offline.locator('#mealType').selectOption('out');
    await offline.locator('#planText').fill('Restaurant Test');
    await offline.locator('#planForm button[type=submit]').click();
    await offline.locator('#planDialog').waitFor({state:'hidden'});
    assert.match(await offline.locator('.day').nth(3).innerText(),/Restaurant Test/);
    await offline.reload();assert.match(await offline.locator('.day').nth(3).innerText(),/Restaurant Test/);
    await nav(offline,'recipe');await offline.locator('#recipeSearch').fill('Kartoffelgratin');await offline.locator('.recipe-card').click();
    assert.equal(await offline.locator('#recipeBase').inputValue(),'2');await offline.locator('#recipeEditText').click();await offline.locator('#recipeNotes').fill('Offline bearbeitet');
    await offline.locator('#recipeForm button[type=submit]').click();await offline.locator('#recipeDialog').waitFor({state:'hidden'});
    await nav(offline,'shopping');assert.match(await offline.locator('#shopExtras').innerText(),/Baguette Test/);
    await offline.locator('#shopExtraAdd').click();await offline.locator('#shopExtraName').fill('Kaffee Offline');
    await offline.locator('#shopExtraForm button[type=submit]').click();await offline.locator('#shopExtraDialog').waitFor({state:'hidden'});
    await offline.reload();await nav(offline,'shopping');assert.match(await offline.locator('#shopExtras').innerText(),/Kaffee Offline/);
    await context.setOffline(false);

    // Explicit Service Worker update preserves existing data.
    await nav(offline,'data');await offline.locator('#checkUpdate').click();await waitText(offline,'#updateStatus','aktuell');
    assert.ok(await offline.locator('#offlinePanel #updateStatus').isVisible());
    assert.match(await offline.locator('#syncNowHelp').innerText(),/gemeinsame Google-Tabelle/);
    versionOverride=true;await offline.locator('#checkUpdate').click();
    await offline.locator('#updateBanner').waitFor({state:'visible'});
    assert.ok(await offline.locator('#offlinePanel #applyUpdate').isVisible());
    const reload=offline.waitForEvent('load');
    await offline.locator('#applyUpdate').click();await reload;
    await controlled(offline);
    assert.match(await offline.locator('.day').nth(3).innerText(),/Restaurant Test/);
    assert.ok(await offline.evaluate(async()=>{const keys=await caches.keys();return keys.some(k=>k.endsWith(':1.2.1-test'))&&!keys.some(k=>k.endsWith(':1.2.0'));}));
    assert.deepEqual(errors,[]);
    await nav(offline,'shopping');assert.match(await offline.locator('#shopExtras').innerText(),/Kaffee Offline/);
    await nav(offline,'recipe');await offline.locator('#recipeSearch').fill('Kartoffelgratin');await offline.locator('.recipe-card').click();
    assert.equal(await offline.locator('#recipeNotes').inputValue(),'Offline bearbeitet');await offline.locator('[data-close=recipeDialog]').click();
    // A08: offline catalog, group/search filters, copyable source, editable draft, explicit save.
    await second.setOffline(true);
    // Simulate a backup that already contains the former built-in recipe.
    const legacyIdea=require('../js/inspiration-core.js').catalog.find(x=>x.id==='quick-schinken-erbsen-nudeln');
    const withSavedIdea=JSON.parse(backup.content);withSavedIdea.recipes.push(require('../js/inspiration-core.js').seed(legacyIdea));
    await nav(p2,'data');await importFile(p2,'saved-idea.json',Buffer.from(JSON.stringify(withSavedIdea)));await waitText(p2,'#notice','Sicherung importiert');
    await nav(p2,'recipe');await p2.locator('#ideaTab').click();
    assert.equal(await p2.locator('.idea-card').count(),50);assert.match(await p2.locator('#ideaTab').innerText(),/50/);
    assert.equal(await p2.locator('#ideaComplete,#ideaAll,#ideaWeb,#ideaOnlyNew').count(),0);
    assert.equal(await p2.locator('[data-idea^=quick-]').count(),0);await fits(p2);
    // Select five links; sixth is disabled, clear and filter prune the selection.
    await p2.evaluate(()=>document.querySelector('#recipeGptOpen').addEventListener('click',e=>e.preventDefault()));
    const checks=p2.locator('[data-idea-select]');
    for(let i=0;i<5;i++)await checks.nth(i).check();
    assert.ok(await checks.nth(5).isDisabled());assert.match(await p2.locator('#ideaSelected').innerText(),/5 von 5/);
    await p2.locator('#ideaBatch').click();
    const batchPrompt=await p2.locator('#recipeGptPrompt').inputValue(),batch=JSON.parse(batchPrompt.slice(batchPrompt.indexOf('{')));
    assert.equal(batch.records.length,5);assert.equal(new Set(batch.records.map(x=>x.importId)).size,5);assert.equal(new Set(batch.records.map(x=>x.sourceUrl)).size,5);
    assert.match(batchPrompt,/Überspringe nicht zugängliche Links/);await fits(p2);
    await p2.locator('[data-close=recipeGptDialog]').click();await p2.locator('#ideaClear').click();assert.ok(await p2.locator('#ideaBatch').isDisabled());
    await checks.first().check();
    await p2.locator('#ideaGroup').selectOption('Cookit');
    assert.equal(await p2.locator('.idea-card').count(),8);assert.ok(await p2.locator('#ideaBatch').isDisabled());
    await p2.locator('#ideaSource').selectOption('Cookit-Kitchen');
    assert.equal(await p2.locator('.idea-card').count(),6);
    await p2.locator('#ideaSearch').fill('Sesam');
    const card=p2.locator('[data-idea=cookit-sesam-haehnchen]');
    assert.equal(await p2.locator('.idea-card').count(),1);
    const original=await card.locator('a').getAttribute('href');
    assert.match(original,/https:\/\/www.cookit-kitchen.de\//);
    await p2.evaluate(()=>document.querySelector('#recipeGptOpen').addEventListener('click',e=>e.preventDefault()));
    await card.locator('[data-action=gpt]').click();
    assert.ok((await p2.locator('#recipeGptPrompt').inputValue()).includes(original));
    await p2.locator('[data-close=recipeGptDialog]').click();
    const previous=await p2.evaluate(key=>localStorage.getItem(key),storageKey);
    await card.locator('[data-action=take]').click();
    assert.equal(await p2.locator('#recipeName').inputValue(),'Sesam-Hähnchen mit Gemüse');
    assert.equal(await p2.locator('#recipeUrl').inputValue(),original);
    assert.equal(await p2.locator('#recipeTime').inputValue(),'');
    assert.equal(await p2.locator('#ingredientRows .ingredient-row').count(),0);
    await p2.locator('[data-close=recipeDialog]').click();
    assert.equal(await p2.evaluate(key=>localStorage.getItem(key),storageKey),previous);
    await card.locator('[data-action=take]').click();
    await p2.locator('#recipeName').fill('Sesam-Hähnchen Test');
    await p2.locator('#recipeForm button[type=submit]').click();
    await p2.locator('#recipeDialog').waitFor({state:'hidden'});
    await p2.locator('#recipeSearch').fill('Sesam-Hähnchen Test');
    assert.equal(await p2.locator('.recipe-card').count(),1);assert.match(await p2.locator('.recipe-card').innerText(),/Zutaten fehlen/);
    await p2.locator('#ideaTab').click();
    assert.match(await card.innerText(),/Bereits gemerkt/);
    await p2.reload();await nav(p2,'recipe');await p2.locator('#ideaTab').click();
    assert.equal(await p2.locator('.idea-card').count(),50);
    assert.match(await card.innerText(),/Bereits gemerkt/);await fits(p2);
    // One prepared packet completes a remembered reference and adds a new one.
    const other=p2.locator('.idea-card').filter({hasNot:p2.locator('[data-idea-select="cookit-sesam-haehnchen"]')}).first();
    const otherUrl=await other.locator('a').getAttribute('href'),otherName=await other.locator('h4').innerText();
    await p2.locator('#ideaImport').click();
    const fixture=(importId,name,sourceUrl)=>({importId,name,category:'Fleisch',basePortions:4,minutes:null,source:'Nur Test',sourceUrl,ingredients:[{name:'Testzutat',amount:200,unit:'g'}],notes:'1. Testschritt.'});
    await p2.locator('#importText').fill(JSON.stringify({format:'wochenmenue-rezepte-v1',records:[fixture('online-test-1','Sesam-Hähnchen mit Gemüse',original),fixture('online-test-2',otherName,otherUrl)]}));
    await p2.locator('#importPreview').click();await waitText(p2,'#importStatus','2 neue Vorschläge');
    const first=p2.locator('.import-card').first();
    await first.getByRole('checkbox',{name:'Sesam-Hähnchen mit Gemüse auswählen'}).check();
    await first.getByLabel('Vorhandenen Verweis ergänzen').selectOption('idea-cookit-sesam-haehnchen');
    assert.ok(await p2.locator('#importAccept').isEnabled());await p2.locator('#importAccept').click();await p2.locator('#recipeImportDialog').waitFor({state:'hidden'});
    await p2.locator('#ideaTab').click();assert.equal(await p2.locator('.idea-card').count(),48);assert.equal(await card.count(),0);await fits(p2);
    // Already saved original recipes are still editable and can be planned.
    await p2.locator('#ownTab').click();await p2.locator('#recipeSearch').fill('Schinken-Erbsen-Nudeln');
    await p2.locator('.recipe-card').click();
    assert.equal(await p2.locator('#recipeBase').inputValue(),'4');
    assert.equal(await p2.locator('#recipeTime').inputValue(),'20');
    assert.equal(await p2.locator('#recipeUrl').inputValue(),'');
    assert.match(await p2.locator('#recipeNotes').inputValue(),/Nudeln kochen/);
    assert.ok(await p2.locator('#ingredientRows .ingredient-row').count()>5);
    await p2.locator('[data-close=recipeDialog]').click();
    await nav(p2,'week');await p2.locator('.day-main').nth(4).click();
    await p2.locator('#mealType').selectOption('cook');
    await chooseRecipe(p2,'planRecipe','idea-quick-schinken-erbsen-nudeln','Schinken Erbsen');
    await p2.locator('#portions').fill('4');
    if(await p2.locator('#nextWarm').isEnabled())await p2.locator('#nextWarm').uncheck();
    await p2.locator('#planForm button[type=submit]').click();await p2.locator('#planDialog').waitFor({state:'hidden'});
    await nav(p2,'shopping');await waitText(p2,'#shopItems','Kochschinken');await fits(p2);
    // v0.8.2: suggestions, local group/alpha/manual ordering, mouse and long-touch movement.
    {
    for(const [query,name] of [['Camenbert','Camembert'],['Bier','Bier']]){
      await p2.locator('#shopExtraAddBottom').click();await p2.locator('#shopExtraName').fill(query);
      await p2.locator('[data-food="'+name+'"]').click();assert.equal(await p2.locator('#shopExtraName').inputValue(),name);
      await p2.locator('#shopExtraForm button[type=submit]').click();await p2.locator('#shopExtraDialog').waitFor({state:'hidden'});
    }
    await p2.locator('#shopSort').selectOption('group');assert.match(await p2.locator('#shopExtras').innerText(),/Milchprodukte.*Kühlregal/);
    const extras=()=>p2.locator('#shopExtras .shop-name').allTextContents();
    await p2.locator('#shopSort').selectOption('alpha');const alphabetical=await extras();assert.deepEqual(alphabetical,[...alphabetical].sort((a,b)=>a.localeCompare(b,'de')));
    await p2.locator('#shopSort').selectOption('manual');
    const before=await extras(),source=p2.locator('#shopExtras .shop-extra-shell').nth(0),target=p2.locator('#shopExtras .shop-extra-shell').nth(1);
    async function positions(){
      await source.evaluate(el=>el.scrollIntoView({block:'center'}));
      const a=await source.locator('.shop-grip').boundingBox(),b=await target.boundingBox();
      return {x:a.x+a.width/2,y:a.y+a.height/2,tx:b.x+b.width/2,ty:b.y+b.height*.8};
    }
    let pos=await positions();await p2.mouse.move(pos.x,pos.y);await p2.mouse.down();await p2.mouse.move(pos.tx,pos.ty,{steps:10});await p2.mouse.up();
    assert.deepEqual(await extras(),[before[1],before[0],...before.slice(2)]);
    pos=await positions();const cdp=await second.newCDPSession(p2);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pos.x,y:pos.y}]});
    await p2.waitForTimeout(380);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pos.tx,y:pos.ty}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.deepEqual(await extras(),before);await cdp.detach();
    await p2.locator('#shopExtras .shop-grip').first().press('ArrowDown');assert.deepEqual(await extras(),[before[1],before[0],...before.slice(2)]);
    const manual=await extras();await p2.reload();await nav(p2,'shopping');assert.equal(await p2.locator('#shopSort').inputValue(),'manual');assert.deepEqual(await extras(),manual);
    await p2.locator('#shopBringBottom').click();await p2.locator('#shopBringDialog').waitFor({state:'visible'});await p2.locator('[data-close=shopBringDialog]').click();
    await nav(p2,'recipe');await p2.locator('#recipeSearch').fill('Sesam-Hähnchen Test');assert.match(await p2.locator('.recipe-card').innerText(),/Zutaten vorhanden/);
    await p2.locator('#recipeSearch').fill('Schinken-Erbsen-Nudeln');assert.match(await p2.locator('.recipe-card').innerText(),/Zutaten vorhanden/);
    }
    // A09: planning never confirms cooking; independent dated confirmation, correction and offline reload.
    await fixed(p2);await nav(p2,'history');await fits(p2);
    assert.match(await p2.locator('#historySummary').innerText(),/0 erfasste/);
    await nav(p2,'week');await p2.locator('.day-main').first().click();
    assert.ok(await p2.locator('#planConfirmCook').isVisible());await p2.locator('#planConfirmCook').click();
    await p2.locator('#cookNote').fill('Testnotiz');await p2.locator('#saveCook').click();await p2.locator('#cookDialog').waitFor({state:'hidden'});
    assert.match(await p2.locator('.day').first().innerText(),/Gekocht:/);
    await nav(p2,'history');assert.equal(await p2.locator('.history-card').count(),1);
    await p2.locator('.history-card').click();await p2.locator('#cookPortions').fill('3');await p2.locator('#saveCook').click();await p2.locator('#cookDialog').waitFor({state:'hidden'});
    assert.match(await p2.locator('.history-card').innerText(),/3 Portionen/);
    await nav(p2,'recipe');await p2.locator('#recipeSearch').fill('Spaghetti Bolognese');await p2.locator('.recipe-card').click();
    await p2.locator('#recipeWishA').check();await p2.locator('#recipeForm button[type=submit]').click();await p2.locator('#recipeDialog').waitFor({state:'hidden'});
    await p2.locator('#recipeUseFilter').selectOption('wishA');assert.equal(await p2.locator('.recipe-card').count(),1);
    await second.setOffline(true);await p2.reload();await nav(p2,'history');assert.match(await p2.locator('.history-card').innerText(),/Testnotiz/);await fits(p2);
    await p2.locator('.history-card').click();p2.once('dialog',d=>d.accept());await p2.locator('#removeCook').click();await p2.locator('#cookDialog').waitFor({state:'hidden'});
    assert.equal(await p2.locator('.history-card').count(),0);await nav(p2,'week');assert.match(await p2.locator('.day').first().innerText(),/Spaghetti Bolognese/);
    await second.setOffline(false);
    // Desktop A09: keyboard operation, no overflow and verified backup/restore.
    const desk=await browser.newContext({viewport:{width:1280,height:800},timezoneId:'Europe/Berlin',acceptDownloads:true});
    const dp=await desk.newPage();dp.on('pageerror',err=>errors.push(err.message));await fixed(dp);await dp.goto(url);await controlled(dp);await fits(dp);
    await nav(dp,'history');await dp.locator('#newCook').focus();await dp.keyboard.press('Enter');
    await chooseRecipe(dp,'cookRecipe','demo-2','Bolognese');await dp.locator('#cookPortions').fill('2');await dp.locator('#cookNote').fill('Desktop Test');await fits(dp);
    await dp.locator('#saveCook').click();await dp.locator('#cookDialog').waitFor({state:'hidden'});
    await nav(dp,'recipe');await dp.locator('#recipeSearch').fill('Spaghetti Bolognese');await dp.locator('.recipe-card').click();await dp.locator('#recipeWishB').check();await dp.locator('#recipeForm button[type=submit]').click();await dp.locator('#recipeDialog').waitFor({state:'hidden'});
    await nav(dp,'data');const desktopBackup=await download(dp);const restored=JSON.parse(desktopBackup.content);
    assert.equal(restored.version,C.version);assert.equal(restored.cooked['2026-12-28'].note,'Desktop Test');assert.equal(restored.wishes['demo-2'].B,true);
    await nav(dp,'history');await dp.locator('.history-card').click();dp.once('dialog',d=>d.accept());await dp.locator('#removeCook').click();await dp.locator('#cookDialog').waitFor({state:'hidden'});
    await nav(dp,'data');await importFile(dp,'a09-copy.json',desktopBackup.content,true);await waitText(dp,'#notice','Sicherung importiert');
    await nav(dp,'history');assert.match(await dp.locator('.history-card').innerText(),/Desktop Test/);await fits(dp);
    await nav(dp,'recipe');await dp.locator('#recipeUseFilter').selectOption('wishB');assert.equal(await dp.locator('.recipe-card').count(),1);
    // v0.9.1: mixed units stay visible once per food, editable by contribution;
    // selected days survive reload without modifying productive data.
    const wk='2026-12-28',cook=id=>({type:'cook',recipeId:id,portions:4,text:'',note:'',sourceDate:null});
    let combined=C.initial();combined.recipes[0].ingredients=[{name:'Schlagsahne',amount:200,unit:'ml'},{name:'Salz',amount:1,unit:'TL'}];combined.recipes[1].ingredients=[{name:'Schlagsahne',amount:100,unit:'g'},{name:'Salz',amount:null,unit:''}];
    combined=C.saveDay(combined,wk,cook('demo-1'),true);combined=C.saveDay(combined,C.add(wk,2),cook('demo-2'),false);
    await nav(dp,'data');await importFile(dp,'a091-group.json',Buffer.from(JSON.stringify(combined)),true);await waitText(dp,'#notice','Sicherung importiert');
    await nav(dp,'shopping');const cream=dp.locator('.shop-food-group').filter({has:dp.locator('.shop-name',{hasText:'Schlagsahne'})});
    assert.equal(await cream.count(),1);assert.match(await cream.locator('.shop-quantity').innerText(),/100 g/);assert.match(await cream.locator('.shop-quantity').innerText(),/200 ml/);
    await cream.locator('summary').click();assert.equal(await cream.locator('.shop-component').count(),2);await cream.locator('.shop-component-check').first().uncheck();
    await cream.getByText('Teilmenge als Vorrat markiert',{exact:true}).waitFor({state:'visible'});
    assert.ok(await cream.locator('.shop-check').evaluate(x=>x.indeterminate));assert.match(await cream.innerText(),/Teilmenge als Vorrat markiert/);await fits(dp);
    await dp.locator('#shopNoDays').click();await dp.locator('#shopDays input[data-day="2026-12-28"]').check();
    await dp.reload();await nav(dp,'shopping');assert.ok(await dp.locator('#shopDays input[data-day="2026-12-28"]').isChecked());assert.equal(await dp.locator('#shopDays input[data-day="2026-12-30"]').isChecked(),false);await fits(dp);
    await desk.close();
    // A10: draft remains local and non-mutating; selectable pairs, offline save,
    // reviewed data, shopping portions and responsive layout on all target widths.
    for(const width of [320,393,1280]){
      const ctx=await browser.newContext({viewport:{width,height:width===1280?800:740},isMobile:width!==1280,hasTouch:width!==1280,timezoneId:'Europe/Berlin'});
      const initial=C.initial();for(const [i,r] of initial.recipes.entries()){r.ingredients=[{name:'Kartoffeln',amount:400+i*100,unit:'g'}];r.notes='1. Test.';r.minutes=30+i*10;}
      initial.wishes['demo-1']={A:true,B:true};initial.plan['2026-12-30']={type:'out',recipeId:null,portions:null,text:'',note:'',sourceDate:null,reservationStatus:'booked'};
      const fixture=C.validate(initial);
      await ctx.addInitScript(({key,fixture})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(fixture));},{key:storageKey,fixture});
      const p=await ctx.newPage();p.on('pageerror',err=>errors.push(err.message));await fixed(p);await p.goto(url);await controlled(p);await fits(p);
      const read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey);
      if(width===1280){await p.locator('#weekSuggestions').focus();await p.keyboard.press('Enter');}else await p.locator('#weekSuggestions').tap();
      await p.locator('#suggestDialog').waitFor({state:'visible'});
      assert.equal(await p.locator('#suggestDays input').count(),7);
      assert.ok(await p.locator('#suggestApply').isDisabled());
      await p.locator('#suggestDays input').nth(0).check();
      assert.ok(await p.locator('#suggestApply').isEnabled());assert.equal(await p.locator('.suggest-row').count(),1);
      await p.locator('#suggestDays input').nth(1).check();
      assert.ok(await p.locator('#suggestDays input').nth(2).isDisabled());
      // The second checkbox immediately recalculates both selected days, no extra button click.
      assert.ok(await p.locator('#suggestApply').isEnabled());
      assert.match(await p.locator('.suggest-row').first().innerText(),/Hähnchen-Gemüse-Pfanne/);
      assert.match(await p.locator('.suggest-row').first().innerText(),/Aufwärmen/);
      await p.locator('#suggestLeftovers').uncheck();
      assert.equal(await p.locator('.suggest-row').count(),2);assert.ok(await p.locator('#suggestApply').isEnabled());
      await p.locator('#suggestLeftovers').check();assert.equal(await p.locator('.suggest-row').count(),1);
      assert.ok(await p.locator('#suggestApply').isEnabled());
      assert.ok(await p.locator('#suggestDialog').evaluate(x=>x.scrollWidth<=x.clientWidth+1));await fits(p);
      assert.deepEqual(await read(),fixture);
      await p.locator('#suggestAlternative').click();assert.doesNotMatch(await p.locator('.suggest-row strong').first().innerText(),/Hähnchen-Gemüse-Pfanne/);
      await p.locator('#suggestMaxTime').selectOption('30');assert.equal(await p.locator('.suggest-row').count(),1);assert.ok(await p.locator('#suggestApply').isEnabled());
      await p.locator('#suggestLeftovers').uncheck();
      assert.ok(await p.locator('#suggestApply').isDisabled());assert.match(await p.locator('#suggestSelection').innerText(),/1 von 2 Tagen befüllbar/);
      await p.locator('#suggestMaxTime').selectOption('');assert.equal(await p.locator('.suggest-row').count(),2);assert.ok(await p.locator('#suggestApply').isEnabled());
      await p.locator('#suggestDays input').nth(1).uncheck();assert.match(await p.locator('.suggest-row').innerText(),/2 Portionen/);
      await p.locator('#suggestDays input').nth(2).check();assert.equal(await p.locator('.suggest-row').count(),2);assert.ok(await p.locator('#suggestApply').isEnabled());
      await p.locator('#suggestDays input').nth(2).uncheck();assert.ok(await p.locator('#suggestApply').isEnabled());
      await p.locator('#suggestDays input').nth(0).uncheck();assert.ok(await p.locator('#suggestApply').isDisabled());assert.equal(await p.locator('.suggest-row').count(),0);
      await p.locator('[data-close=suggestDialog]').click();assert.deepEqual(await read(),fixture);
      await ctx.setOffline(true);await p.reload();await p.locator('#weekSuggestions').click();
      await p.locator('#suggestDays input').nth(0).check();await p.locator('#suggestDays input').nth(1).check();
      assert.ok(await p.locator('#suggestApply').isEnabled());
      await p.locator('#suggestApply').click();await p.locator('#suggestDialog').waitFor({state:'hidden'});
      const saved=await read();assert.equal(saved.plan['2026-12-28'].recipeId,'demo-1');assert.equal(saved.plan['2026-12-28'].portions,4);assert.equal(saved.plan['2026-12-29'].sourceDate,'2026-12-28');
      assert.deepEqual(saved.plan['2026-12-30'],fixture.plan['2026-12-30']);assert.equal(Object.keys(saved.plan).length,3);assert.deepEqual(saved.cooked,fixture.cooked);
      await nav(p,'shopping');await waitText(p,'#shopItems','Kartoffeln');assert.match(await p.locator('#shopItems').innerText(),/400 g/);
      await p.reload();assert.match(await p.locator('.day').first().innerText(),/Hähnchen-Gemüse-Pfanne/);
      await p.locator('#weekSuggestions').click();
      assert.match(await p.locator('#suggestDays label').first().innerText(),/Aufwärmtag.*mit auswählen/);
      await p.locator('#suggestDays input').nth(0).check();
      assert.ok(await p.locator('#suggestApply').isDisabled());assert.match(await p.locator('#suggestError').innerText(),/Aufwärmtag am Dienstag/);
      await p.locator('#suggestDays input').nth(2).check();
      assert.ok(await p.locator('#suggestApply').isDisabled());assert.ok(await p.locator('#suggestError').isVisible());
      await p.locator('#suggestDays input').nth(2).uncheck();await p.locator('#suggestDays input').nth(1).check();
      assert.ok(await p.locator('#suggestApply').isEnabled());assert.ok(await p.locator('#suggestError').isHidden());
      await p.locator('#suggestLeftovers').uncheck();assert.equal(await p.locator('.suggest-row').count(),2);assert.ok(await p.locator('#suggestApply').isEnabled());
      p.once('dialog',d=>d.dismiss());await p.locator('#suggestApply').click();
      assert.deepEqual(await read(),saved);assert.ok(await p.locator('#suggestApply').isEnabled());
      await p.locator('[data-close=suggestDialog]').click();
      await p.locator('.purchase-badge').first().click();await p.locator('#purchaseValue').selectOption('purchased');await p.locator('#purchaseForm button[type=submit]').click();await p.locator('#purchaseDialog').waitFor({state:'hidden'});assert.equal(await p.locator('.purchase-purchased').count(),2);await p.locator('#weekSuggestions').click();assert.ok(await p.locator('#suggestDays input').first().isDisabled());await p.locator('[data-close=suggestDialog]').click();
      await nav(p,'shopping');
      const shoppingDay=p.locator('#shopDays input').first();
      assert.equal(await shoppingDay.isChecked(),false);
      await shoppingDay.check();await waitText(p,'#shopItems','Kartoffeln');
      await nav(p,'week');await p.locator('.day-recipe-link').first().click();
      await p.locator('#recipeBase').fill('2');
      p.once('dialog',dialog=>dialog.accept());
      await p.locator('#recipeForm button[type=submit]').click();
      await p.locator('#recipeDialog').waitFor({state:'hidden'});
      assert.equal((await read()).plan['2026-12-28'].purchaseStatus,'notSent');
      const advance=async date=>{
        await p.clock.setFixedTime(new Date(date+'T10:00:00+01:00'));
        await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
      };
      await p.locator('#weekSuggestions').click();
      await p.locator('#suggestDays input').nth(3).check();await p.locator('#suggestDays input').nth(4).check();
      assert.ok(await p.locator('#suggestApply').isEnabled());
      await advance('2027-01-04');
      assert.ok(await p.locator('#suggestApply').isDisabled());assert.equal(await p.locator('#suggestDays input:checked').count(),0);
      assert.match(await p.locator('#suggestError').innerText(),/Bitte wähle die Tage erneut/);
      await p.locator('#suggestDays input').nth(0).check();await p.locator('#suggestDays input').nth(1).check();
      assert.ok(await p.locator('#suggestApply').isEnabled());await p.locator('[data-close=suggestDialog]').click();
      assert.equal(await p.locator('#weekLabel').innerText(),'KW 1 · 2027');
      await p.locator('#prev').click();await advance('2027-02-01');
      assert.equal(await p.locator('#weekLabel').innerText(),'KW 53 · 2026');
      assert.ok(await p.locator('#backupReminder').isVisible());
      const download=p.waitForEvent('download');await p.locator('#backupNow').click();await download;
      assert.ok(await p.locator('#backupReminder').isHidden());
      await ctx.close();
    }
    // v1.1.8: large searchable dialog, mobile touch, keyboard, offline and historical correction.
    for(const width of [320,393]){
      const ctx=await browser.newContext({viewport:{width,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Berlin'});
      const p=await ctx.newPage();p.on('pageerror',err=>errors.push(err.message));await fixed(p);
      const data=C.initial(),r=(id,name,ingredients=[])=>({...C.recipeDefaults(),id,name,category:'Fleisch',minutes:30,source:'',ingredients:ingredients.map(name=>({name,amount:400,unit:'g'})),notes:'1. Zubereiten.'});
      for(let i=0;i<120;i++)data.recipes.push(r('picker-'+i,'A Testgericht '+String(i).padStart(3,'0')));
      data.recipes.push(r('kassler','Kasslerpfanne mit Schupfnudeln',['Schupfnudeln']),r('schupf','Schupfnudeln mit Spitzkohl',['Spitzkohl']),r('gemuese','Gemüsepfanne',['Schupfnudeln','Knoblauch']));
      data.cooked['2026-12-27']={recipeId:'deleted-historical',name:'Alte Kartoffelpfanne',portions:4,note:''};
      await ctx.addInitScript(({key,data})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(data));},{key:storageKey,data:C.validate(data)});
      await p.goto(url);await controlled(p);await waitText(p,'#offlineInfo','Offline-Cache bereit');
      await p.locator('.day-main').first().tap();
      const input=p.locator('#planRecipe'),options=p.locator('#planRecipeOptions [role=option]');
      await p.locator('#planRecipePicker [data-picker-toggle]').tap();
      assert.equal(await options.count(),8);assert.match(await p.locator('#planRecipePicker [data-picker-count]').textContent(),/127 Gerichte/);
      await p.locator('#planRecipePicker [data-picker-more]').tap();assert.equal(await options.count(),16);
      await input.fill('S');
      assert.deepEqual(await options.locator('strong').allTextContents(),['Schupfnudeln mit Spitzkohl','Spaghetti Bolognese']);
      await input.fill('schupf');assert.equal(await options.count(),3);
      assert.deepEqual(await options.locator('strong').allTextContents(),['Schupfnudeln mit Spitzkohl','Kasslerpfanne mit Schupfnudeln','Gemüsepfanne']);
      assert.match(await options.last().innerText(),/Zutat: Schupfnudeln/);
      assert.ok(await p.locator('#planDialog').evaluate(el=>el.scrollWidth<=el.clientWidth),'Picker dialog overflow');
      await input.press('Enter');assert.ok(await p.locator('#planDialog').isVisible());
      assert.equal(await input.evaluate(el=>el.validity.valid),false);
      await input.press('ArrowDown');await input.press('ArrowDown');await input.press('Enter');
      assert.equal(await input.inputValue(),'Kasslerpfanne mit Schupfnudeln');assert.equal(await input.evaluate(el=>el.validity.valid),true);
      assert.equal(await input.getAttribute('aria-expanded'),'false');
      await p.locator('#planIngredients summary').tap();assert.match(await p.locator('#planIngredientList').innerText(),/400 g Schupfnudeln/);
      await input.fill('nicht vorhanden');assert.equal(await options.count(),0);assert.equal(await input.evaluate(el=>el.validity.valid),false);
      await p.locator('#planForm button[type=submit]').tap();assert.ok(await p.locator('#planDialog').isVisible());
      await input.press('Escape');assert.equal(await input.inputValue(),'Kasslerpfanne mit Schupfnudeln');assert.ok(await p.locator('#planDialog').isVisible());
      await p.locator('#planForm button[type=submit]').tap();await p.locator('#planDialog').waitFor({state:'hidden'});
      const planned=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).plan,storageKey);
      assert.equal(planned['2026-12-28'].recipeId,'kassler');assert.equal(planned['2026-12-29'].recipeId,'kassler');assert.equal(planned['2026-12-29'].sourceDate,'2026-12-28');
      await p.locator('.day-main').nth(1).tap();assert.equal(await input.inputValue(),'Kasslerpfanne mit Schupfnudeln');
      await p.locator('[data-close=planDialog]').tap();
      await p.locator('.day-main').nth(2).tap();await p.locator('#mealType').selectOption('warm');await input.fill('Knoblauch');
      await options.filter({hasText:'Gemüsepfanne'}).tap();assert.equal(await input.inputValue(),'Gemüsepfanne');
      await p.locator('#planRecipePicker [data-picker-clear]').tap();assert.equal(await input.inputValue(),'');assert.equal(await input.evaluate(el=>el.validity.valid),true);
      await p.locator('#planText').fill('Reste');await p.locator('#planForm button[type=submit]').tap();await p.locator('#planDialog').waitFor({state:'hidden'});
      await nav(p,'history');await p.locator('.history-card').filter({hasText:'Alte Kartoffelpfanne'}).tap();
      assert.match(await p.locator('#cookRecipe').inputValue(),/historischer Eintrag/);
      await p.locator('#cookNote').fill('Historisches Gericht korrigiert');await p.locator('#saveCook').tap();await p.locator('#cookDialog').waitFor({state:'hidden'});
      const historical=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).cooked['2026-12-27'],storageKey);
      assert.equal(historical.recipeId,'deleted-historical');assert.equal(historical.note,'Historisches Gericht korrigiert');
      await ctx.setOffline(true);await p.reload();await controlled(p);
      await p.locator('.day-main').nth(3).tap();await input.fill('Hahnchen');
      await options.filter({hasText:'Hähnchen-Gemüse-Pfanne'}).tap();
      assert.equal(await input.inputValue(),'Hähnchen-Gemüse-Pfanne');
      await p.locator('#planForm button[type=submit]').tap();await p.locator('#planDialog').waitFor({state:'hidden'});await fits(p);
      assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).plan['2026-12-31'].recipeId,storageKey),'demo-1');
      await ctx.close();
    }
    // v1.2.0: midnight advances derived count while app stays open, recipe edits
    // preserve ID/statistics; manual exclusion survives restart and never counts a warm day.
    {
      const ctx=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true,timezoneId:'Europe/Berlin'});
      const initial=C.saveDay(C.initial(),'2026-12-31',{type:'cook',recipeId:'demo-1',portions:4,sourceDate:null,note:'',text:''},true);
      await ctx.addInitScript(({key,initial})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(initial));},{key:storageKey,initial});
      const p=await ctx.newPage();p.on('pageerror',err=>errors.push(err.message));
      await p.clock.setFixedTime(new Date('2026-12-31T23:59:00+01:00'));await p.goto(url);await controlled(p);
      await nav(p,'recipe');await p.locator('#recipeSearch').fill('Hähnchen-Gemüse');
      assert.match(await p.locator('.cook-count').innerText(),/0×/);
      await p.clock.setFixedTime(new Date('2027-01-02T00:01:00+01:00'));await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
      assert.match(await p.locator('.cook-count').innerText(),/1×/);await fits(p);
      await p.locator('.recipe-card').click();await p.locator('#recipeName').fill('Umbenanntes Testgericht');
      await p.locator('#addIngredient').click();await p.locator('[data-field=name]').first().fill('Salz');
      await p.locator('#recipeForm button[type=submit]').click();await p.locator('#recipeDialog').waitFor({state:'hidden'});
      await p.locator('#recipeSearch').fill('Umbenanntes');assert.match(await p.locator('.cook-count').innerText(),/1×/);
      await nav(p,'history');assert.equal(await p.locator('.history-card').count(),1);assert.match(await p.locator('.history-card').innerText(),/Automatisch erfasst/);
      await p.locator('.history-card').click();p.once('dialog',d=>d.accept());await p.locator('#removeCook').click();await p.locator('#cookDialog').waitFor({state:'hidden'});
      await ctx.setOffline(true);await p.reload();await nav(p,'recipe');await p.locator('#recipeSearch').fill('Umbenanntes');assert.match(await p.locator('.cook-count').innerText(),/0×/);
      await nav(p,'history');assert.equal(await p.locator('.history-card').count(),0);await ctx.close();
    }
    assert.deepEqual(errors,[]);
    await second.close();await context.close();
    console.log('Chromium: mobile layouts, calendar year transition, recipe editing, backup/import, offline restart, local editing and update passed.');
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
