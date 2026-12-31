'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {run,createServer}=require('./browser.cjs'),{cleanup,bytes}=require('./final-data.cjs');
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
async function listen(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return 'http://127.0.0.1:'+server.address().port+'/essen/';}
async function compare(browser,urls,days,repeats=3){
 const samples={old:[],current:[]};
 for(let i=0;i<repeats;i++){
  for(const name of i%2?['current','old']:['old','current']){
   const x=await run(browser,urls[name],days,500,{legacy:name==='old'});
   assert.ok(!x.storageError,'500-recipe comparison must fit');
   samples[name].push(x);
  }
 }
 const metrics=['startupMs','recipeViewMs','searchMs','resetSearchMs','historyMs','shoppingMs','firstMs','secondMs'];
 const summary=Object.fromEntries(Object.entries(samples).map(([name,arr])=>[name,Object.fromEntries(metrics.map(key=>[key,median(arr.map(x=>x[key]))]))]));
 return {days,recipes:500,repeats,...summary,initialCards:{old:samples.old[0].initialCards,current:samples.current[0].initialCards},
  firstRecipeCards:{old:samples.old[0].initialRecipeCards,current:samples.current[0].initialRecipeCards}};
}
async function storageCapacity(browser,url,recipes){
 const x=await cleanup(3650,recipes),context=await browser.newContext({viewport:{width:393,height:852},serviceWorkers:'block'});
 try{
  // Exercise native per-origin localStorage with a small additional occupancy.
  // Empty probe page: don't accidentally conflate default app data with the fixture.
  await context.route(url+'probe',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Storage test</title>'}));
  const page=await context.newPage();await page.goto(url+'probe');
  const reserveCodeUnits=256*1024;
  await page.evaluate(n=>localStorage.setItem('test-other-app-settings','x'.repeat(n)),reserveCodeUnits);
  const states={};
  for(const [name,raw] of Object.entries(x.states)){
   const result=await page.evaluate(raw=>{
    const key='unser-wochenmenue-v1',before=localStorage.getItem(key);
    try{localStorage.setItem(key,raw);return {fits:localStorage.getItem(key)===raw};}
    catch(e){return {fits:false,error:e.name,priorPreserved:localStorage.getItem(key)===before};}
   },raw);
   if(!result.fits){assert.equal(result.error,'QuotaExceededError');assert.equal(result.priorPreserved,true);}
   states[name]={codeUnits:raw.length,utf8Bytes:bytes(raw),...result};
  }
  if(recipes===500)assert.ok(states.before.fits&&states.queued.fits&&states.after.fits,'standard 500-recipe scenario must fit including pending changes');
  return {recipes,days:3650,reserveCodeUnits,states,eventsBefore:x.eventsBefore,eventsAfter:x.eventsAfter,checkpointBytes:x.checkpointBytes,checkpointError:x.checkpointError,removed:x.counts};
 }finally{await context.close();}
}
(async()=>{
 if(!process.env.PERF_BASELINE_ROOT)throw Error('PERF_BASELINE_ROOT is required');
 const baseline=createServer(path.resolve(process.env.PERF_BASELINE_ROOT)),current=createServer();let browser;
 try{
  const urls={old:await listen(baseline),current:await listen(current)};
  browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});
  console.log('A115_CHROMIUM '+JSON.stringify({version:browser.version(),viewport:'393x852',cpuThrottle:false}));
  for(const days of [30,3650])console.log('A115_BROWSER '+JSON.stringify(await compare(browser,urls,days)));
  for(const recipes of [500,750,1000])console.log('A115_CAPACITY '+JSON.stringify(await storageCapacity(browser,urls.current,recipes)));
 }finally{await browser?.close();baseline.close();current.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
