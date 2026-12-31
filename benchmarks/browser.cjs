'use strict';
// Run separately from functional UI tests. No network except the local test server.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),{fixture,FILE}=require('./fixture.cjs');
const appRoot=path.resolve(__dirname,'..'),key='unser-wochenmenue-v1';
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
function createServer(root=appRoot){return http.createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(!pathname.startsWith('/essen/'))return res.writeHead(404).end();
  const file=path.resolve(root,decodeURIComponent(pathname.slice(7))||'index.html');
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(await fs.readFile(file));
 }catch(e){res.writeHead(404).end();}
});}
async function run(browser,url,days,recipes,{legacy=false}={}){
 const f=fixture({days,recipes}),importTimes=Object.fromEntries(Object.entries(f.data.imports).map(([id,r])=>[id,r.acceptedAt]));
 // Seed the independently generated expected projection, including actual sync metadata.
 const sync=S.validateMeta({fileId:FILE,device:'A',base:{data:f.data,revisions:f.revisions,conflicts:[],importTimes},pending:[],count:f.events.length,digest:await E.digest(f.events),lastSync:f.today+'T12:00:00.000Z'});
 // Feed the baseline the equivalent schema-10 fixture, not an unknown schema.
 const {cookArchive,cookSkipped,archiveBefore,...oldData}=f.data;
 const legacyData={...oldData,version:10};
 const raw=JSON.stringify(legacy?{...legacyData,sync:{...sync,base:{...sync.base,data:legacyData}}}:{...f.data,sync});
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,timezoneId:'Europe/Berlin',serviceWorkers:'block'});
 try{
  await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  await context.addInitScript(({key,raw,fixed})=>{
   // Freeze only Date, not performance/timers: Playwright's clock polyfill
   // replaces performance and removes native navigation timing entries.
   const NativeDate=Date;
   function FixtureDate(...args){
    if(!new.target)return new NativeDate(fixed).toString();
    return Reflect.construct(NativeDate,args.length?args:[fixed],new.target);
   }
   Object.setPrototypeOf(FixtureDate,NativeDate);FixtureDate.prototype=NativeDate.prototype;
   FixtureDate.now=()=>fixed;window.Date=FixtureDate;
   if(localStorage.getItem(key)===null){try{localStorage.setItem(key,raw);}catch(e){window.__perfStorageError=e.name;}}
  },{key,raw,fixed:Date.parse(f.today+'T10:00:00+01:00')});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'load'});
  const quota=await page.evaluate(()=>window.__perfStorageError||null);
  if(quota)return {days,recipes,storageError:quota,localCodeUnits:raw.length};
  const initialCards=await page.locator('#recipes .recipe-item').count();
  assert.equal(initialCards,legacy?recipes:0);
  if(!legacy){
   assert.equal(await page.locator('#historyList .history-card').count(),0);
   assert.equal(await page.locator('#shopDays input').count(),0);
  }
  const startupMs=await page.evaluate(()=>Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
  // Synchronous dispatch and DOM update only, deliberately excluding automation/paint waits.
  const timings=await page.evaluate(()=>{
   const time=fn=>{const t=performance.now();fn();return Math.round((performance.now()-t)*10)/10;};
   const click=sel=>document.querySelector(sel).click();
   const search=document.querySelector('#recipeSearch');
   const recipeViewMs=time(()=>click('[data-view="recipe"]'));
   const cards=()=>document.querySelectorAll('#recipes .recipe-item').length;
   const initialRecipeCards=cards(),firstCard=document.querySelector('#recipes .recipe-item');
   const moreMs=time(()=>{if(document.querySelector('#recipeMore')&&!document.querySelector('#recipeMore').hidden)click('#recipeMore');});
   const moreCards=cards(),appendPreservesFirst=firstCard===document.querySelector('#recipes .recipe-item');
   const lastQuery='Testgericht '+String(document.querySelector('#recipeCount').textContent.match(/^[0-9]+/)[0]-1).padStart(4,'0');
   search.value=lastQuery;search.dispatchEvent(new Event('input',{bubbles:true}));
   const lastFound=cards()===1&&document.querySelector('#recipes .recipe-card').textContent.includes(lastQuery);
   const searchMs=time(()=>{search.value='Testgericht 000';search.dispatchEvent(new Event('input',{bubbles:true}));});
   const filtered=document.querySelectorAll('#recipes .recipe-item').length;
   const resetSearchMs=time(()=>{search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));});
   const resetCards=cards(),beforeSwitch=document.querySelector('#recipes .recipe-item');
   const historyMs=time(()=>click('[data-view="history"]'));
   const shoppingMs=time(()=>click('[data-view="shopping"]'));
   click('[data-view="recipe"]');const unchangedOnReturn=beforeSwitch===document.querySelector('#recipes .recipe-item');
   click('[data-view="week"]');click('#weekSuggestions');
   const inputs=document.querySelectorAll('#suggestDays input');
   const firstMs=time(()=>inputs[0].click()),secondMs=time(()=>inputs[3].click());
   const ready=!document.querySelector('#suggestApply').disabled;
   return {recipeViewMs,initialRecipeCards,moreMs,moreCards,appendPreservesFirst,lastFound,searchMs,resetSearchMs,resetCards,unchangedOnReturn,filtered,historyMs,shoppingMs,firstMs,secondMs,ready};
  });
  assert.equal(timings.initialRecipeCards,legacy?recipes:Math.min(recipes,60));
  assert.equal(timings.moreCards,legacy?recipes:Math.min(recipes,120));
  assert.equal(timings.appendPreservesFirst,true);
  assert.equal(timings.lastFound,true);
  assert.equal(timings.resetCards,legacy?recipes:Math.min(recipes,60));
  assert.equal(timings.unchangedOnReturn,true);
  assert.equal(timings.filtered,Math.min(recipes,10));
  assert.equal(timings.ready,true);
  assert.deepEqual(errors,[]);
  return {days,recipes,localCodeUnits:raw.length,startupMs,initialCards,...timings};
 }finally{await context.close();}
}
if(require.main===module)(async()=>{
 let browser;const server=createServer();
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/essen/';
  browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
  console.log(JSON.stringify({chromium:browser.version(),viewport:'393x852',cpuThrottle:false}));
  for(const days of (process.env.PERF_DAYS||'30,365,3650').split(',').map(Number))console.log(JSON.stringify(await run(browser,url,days,Number(process.env.PERF_RECIPES||500))));
 }finally{await browser?.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

module.exports={run,createServer};
