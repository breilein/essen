const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'sw.js'),'utf8'),scope='https://example.test/essen/';
function worker({fail=false}={}){
  const events=new Map(),storage=new Map(),deleted=[],requests=[],fetches=[];
  let skipped=0,claimed=0;
  function cache(name){
    if(!storage.has(name))storage.set(name,new Map());
    const m=storage.get(name);
    return {
      async addAll(inputs){for(const i of inputs)requests.push(i);if(fail)throw Error('network error');for(const i of inputs)m.set(i.url,{url:i.url,kind:'cached'})},
      async match(input){return m.get(typeof input==='string'?input:input.url)},
      async keys(){return [...m.keys()].map(url=>({url}))}
    };
  }
  const self={registration:{scope},addEventListener:(type,fn)=>events.set(type,fn),skipWaiting:async()=>{skipped++},clients:{claim:async()=>{claimed++}}};
  vm.runInNewContext(source,{URL,Request,self,caches:{open:async n=>cache(n),keys:async()=>[...storage.keys()],delete:async n=>{deleted.push(n);return storage.delete(n)}},fetch:async r=>{fetches.push(r.url);return {url:r.url,kind:'network'}}});
  function lifecycle(type,data){let promise;events.get(type)({data,waitUntil:p=>{promise=p}});return promise}
  function request(url,mode='cors',method='GET'){let response;events.get('fetch')({request:{url,mode,method},respondWith:p=>{response=p}});return response}
  return {storage,deleted,requests,fetches,lifecycle,request,cache,get skipped(){return skipped},get claimed(){return claimed}};
}
test('precache includes complete app shell and all files exist',async()=>{
  const w=worker();await w.lifecycle('install');
  assert.equal(w.skipped,0);
  assert.equal(w.requests.length,24);
  for(const req of w.requests){assert.equal(req.cache,'reload');assert.ok(req.url.startsWith(scope));assert.ok(fs.existsSync(path.join(root,new URL(req.url).pathname.slice('/essen/'.length))))}
  const files=['js/suggestions-core.js','js/food-core.js','js/inspiration-core.js','js/shopping-core.js','js/bring-core.js','js/shopping-ui.js','js/sync-core.js','js/sync-engine.js','js/retention-core.js','js/google-sync.js','js/sync-ui.js','js/core.js','js/storage.js','js/recipe-picker.js','js/app.js','js/pwa.js','css/app.css','icons/icon-192.png','icons/icon-512.png','manifest.webmanifest','index.html'];
  for(const f of files)assert.ok(w.requests.some(r=>r.url===scope+f),f);
});
test('install failure rejects rather than activating broken update',async()=>{
  const w=worker({fail:true});await assert.rejects(w.lifecycle('install'),/network error/);assert.equal(w.skipped,0);assert.equal(w.claimed,0);
});
test('offline entry and assets use coherent cached version; unrelated routes are not intercepted',async()=>{
  const w=worker();await w.lifecycle('install');
  assert.equal((await w.request(scope,'navigate')).url,scope+'index.html');
  assert.equal((await w.request(scope+'index.html?from=screen','navigate')).kind,'cached');
  assert.equal((await w.request(scope+'js/app.js')).kind,'cached');
  assert.equal(w.request(scope+'missing.html','navigate'),undefined);
  assert.equal(w.request('https://example.test/another/index.html','navigate'),undefined);
  assert.equal(w.request(scope+'js/app.js','cors','POST'),undefined);
  assert.equal(w.fetches.length,0);
});
test('activation removes only obsolete caches of current project, plus matching legacy cache',async()=>{
  const w=worker();await w.lifecycle('install');
  const current=[...w.storage.keys()][0];
  const old='wochenmenue-shell:'+scope+':0.1.9',other='wochenmenue-shell:https://example.test/other/:0.1',foreign='other-app';
  w.cache(old);w.cache(other);w.cache(foreign);w.cache('unser-wochenmenue-v0.1.0');
  w.storage.get('unser-wochenmenue-v0.1.0').set(scope+'index.html',{});
  await w.lifecycle('activate');
  assert.deepEqual(w.deleted.sort(),[old,'unser-wochenmenue-v0.1.0'].sort());
  assert.ok(w.storage.has(current));assert.ok(w.storage.has(other));assert.ok(w.storage.has(foreign));assert.equal(w.claimed,1);
});
test('legacy cache shared with other project is not removed',async()=>{
  const w=worker();await w.lifecycle('install');const name='unser-wochenmenue-v0.1.0';
  w.cache(name);w.storage.get(name).set(scope+'index.html',{});w.storage.get(name).set('https://example.test/other/index.html',{});
  await w.lifecycle('activate');assert.ok(w.storage.has(name));
});
test('new worker activates when update is requested',async()=>{
  const w=worker();await w.lifecycle('install');w.lifecycle('message',{type:'UNKNOWN'});assert.equal(w.skipped,0);
  await w.lifecycle('message',{type:'ACTIVATE_UPDATE'});assert.equal(w.skipped,1);
});
test('manifest matches subpath, correctly-sized icon files and version shown',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
  assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.id,'./');assert.equal(manifest.display,'standalone');
  for(const icon of manifest.icons){const png=fs.readFileSync(path.join(root,icon.src));assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes)}
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.ok(html.includes('Entwicklungsstand · '+source.match(/VERSION='([^']+)'/)[1]));
  for(const m of html.matchAll(/(?:src|href)="([^"]+\.(?:png|css|js|webmanifest))"/g))assert.ok(fs.existsSync(path.join(root,m[1])),m[1]);
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
  for(const file of ['app.js','pwa.js','sync-ui.js','shopping-ui.js']){
    const js=fs.readFileSync(path.join(root,'js',file),'utf8');
    for(const m of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);
  }
});
