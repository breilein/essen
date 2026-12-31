const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../js/bring-core.js');
const marker='12345678-1234-1234-1234-123456789012',file='test-bring-generated-id',protectedId='private-shared-table-id';
const list={items:[{name:'Cremefine',amount:200,unit:'ml',excluded:false,sources:[{day:'2026-12-29',name:'Privatrezept'}]},{name:'Vorrat',amount:1,unit:'kg',excluded:true},{name:'Salz',amount:null,unit:'',unknown:1}],extras:[{name:'Brot',amount:1,unit:'Stück'}]};
function fixture(){
 const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
 let f=null,sequence=[],account='a@example.invalid',failShare=false,failDelete=false,now=100000;
 const api={connected:()=>true,currentAccount:()=>account,bringReserve:async()=>{sequence.push('reserve');return file;},bringUpload:async(r,html)=>{assert.ok(mem.has(B.PENDING));sequence.push('upload');f={r,html,shared:false};},bringShare:async r=>{assert.equal(JSON.parse(mem.get(B.PENDING)).stage,'sharing');assert.equal(r.id,f.r.id);f.shared=true;sequence.push('share');if(failShare)throw Error('Antwortverlust');return 'https://drive.google.com/uc?id='+file+'&export=download';},bringRemove:async r=>{sequence.push('delete');if(failDelete)throw Error('offline');if(!f)return 'not-found';assert.equal(r.marker,f.r.marker);f=null;return 'deleted';}};
 const bridge=B.create({storage,api,protectedId:()=>protectedId,uuid:()=>marker,now:()=>now});
 return {mem,storage,api,bridge,sequence,get f(){return f;},set account(v){account=v;},set failShare(v){failShare=v;},set failDelete(v){failDelete=v;},set now(v){now=v;}};
}
test('only active quantities and names; HTML safely encodes markup, no dates or recipe names',()=>{
 const lines=B.ingredientLines(list);assert.deepEqual(lines,['200 ml Cremefine','Salz','1 Stück Brot']);
 const html=B.recipeHtml([...lines,'</script><img src=x onerror=alert(1)>']);
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema.recipeIngredient[3],'</script><img src=x onerror=alert(1)>');
 assert.doesNotMatch(html,/<img|Privatrezept|2026-12-29|Vorrat/);
 assert.equal(schema.recipeYield,'1 Portion');
});
test('official endpoint uses safe exact Google file URL, one portion, no credentials',()=>{
 const u=new URL(B.linkForDownload('https://drive.google.com/uc?id='+file+'&resourcekey=0-abc',file));
 assert.equal(u.origin,'https://api.getbring.com');assert.equal(u.searchParams.get('source'),'web');
 assert.equal(u.searchParams.get('baseQuantity'),'1');assert.equal(u.searchParams.get('requestedQuantity'),'1');
 for(const url of ['https://evil.invalid/?id='+file,'https://drive.google.com/?id='+protectedId,'https://user:pass@drive.google.com/?id='+file])assert.throws(()=>B.linkForDownload(url,file));
});
test('real data works immediately on a new device; durable pending, clean and repeat',async()=>{
 const x=fixture();assert.equal(x.mem.size,0);
 const actual=await x.bridge.prepare(list);assert.equal(actual.count,3);assert.match(x.f.html,/Cremefine/);assert.doesNotMatch(x.f.html,/Äpfel|Banane|Naturjoghurt|Privatrezept|Vorrat/);
 assert.equal(x.bridge.pending().id,file);assert.equal(x.bridge.pending().test,false);
 assert.doesNotMatch(JSON.stringify([...x.mem]),/Cremefine|api.getbring.com/);
 await assert.rejects(x.bridge.prepare(list),/letzte/);
 await x.bridge.cleanup();assert.equal(x.f,null);
 await x.bridge.prepare(list);assert.match(x.f.html,/Cremefine/);
 await x.bridge.cleanup();assert.equal(x.f,null);assert.equal(x.bridge.pending(),null);
});
test('legacy pending example record blocks new transfers until verified deletion',async()=>{
 const x=fixture();await x.bridge.prepare(list);
 const old=JSON.parse(x.mem.get(B.PENDING));old.test=true;x.mem.set(B.PENDING,JSON.stringify(old));
 const reboot=B.create({storage:x.storage,api:x.api,protectedId:()=>protectedId,uuid:()=>marker});
 assert.equal(reboot.pending().test,true);await assert.rejects(reboot.prepare(list),/letzte/);
 await reboot.cleanup();assert.equal(x.f,null);assert.equal(reboot.pending(),null);
 await reboot.prepare(list);assert.equal(reboot.pending().test,false);await reboot.cleanup();
});
test('failed share is cleaned up; failed cleanup leaves durable marker across restart',async()=>{
 const x=fixture();x.failShare=true;await assert.rejects(x.bridge.prepare(list),/Antwortverlust/);
 assert.equal(x.f,null);assert.equal(x.bridge.pending(),null);
 x.failDelete=true;await assert.rejects(x.bridge.prepare(list),/Bereinigung noch offen/);
 assert.ok(x.f.shared);assert.ok(x.bridge.pending());x.now=100000+B.TTL;assert.ok(x.bridge.expired());
 const reboot=B.create({storage:x.storage,api:x.api,protectedId:()=>protectedId,uuid:()=>marker});
 x.failDelete=false;await reboot.cleanup();assert.equal(x.f,null);assert.equal(reboot.pending(),null);
});
test('wrong Google account and protected table ID never permit deletion or sharing',async()=>{
 const x=fixture();await x.bridge.prepare(list);x.account='b@example.invalid';await assert.rejects(x.bridge.cleanup(),/Konto/);assert.ok(x.f);
 x.account='a@example.invalid';await x.bridge.cleanup();x.api.bringReserve=async()=>protectedId;
 await assert.rejects(x.bridge.prepare(list),/reserviert/);assert.equal(x.f,null);
});
test('storage failure blocks file before upload; stale amount blocks real transfer',async()=>{
 const x=fixture();x.storage.setItem=()=>{throw Error('quota');};await assert.rejects(x.bridge.prepare(list),/quota/);
 assert.deepEqual(x.sequence,['reserve']);assert.equal(x.f,null);
 const y=fixture();
 await assert.rejects(y.bridge.prepare({...list,items:[{...list.items[0],quantityStale:true}]}),/mengen prüfen/);
 assert.equal(y.sequence.length,0);
});
test('confirmed extra receipt survives restart, retains edited/new/other-week extras and only removes exact imported rows',async()=>{
 const C=require('../js/core.js'),Q=require('../js/shopping-core.js'),S=require('../js/sync-core.js');
 const w='2026-12-28',other='2027-01-04',bread={name:'Brot',amount:1,unit:'Stück'},milk={name:'Milch',amount:2,unit:'l'};
 let state=Q.saveExtra(C.initial(),w,'bread',bread);
 state=Q.saveExtra(state,w,'milk',milk);state=Q.saveExtra(state,other,'bread',bread);
 const x=fixture(),exported=Q.calculate(state,w,w,[]);
 await x.bridge.prepare(exported);
 await assert.rejects(x.bridge.finish(file,()=>assert.fail('never consume before import')),/Keine passende/);
 await x.bridge.markOpened(file);
 const reboot=B.create({storage:x.storage,api:x.api,protectedId:()=>protectedId,uuid:()=>marker});
 state=Q.saveExtra(state,w,'milk',{...milk,amount:3});
 state=Q.saveExtra(state,w,'new',bread);
 const before=JSON.stringify(state);
 let result;
 await reboot.finish(file,receipt=>{
   result=B.removeTransferredExtras(state,receipt);
   assert.equal(JSON.stringify(state),before);return result;
 });
 assert.equal(result.removed,1);assert.equal(result.changed,1);
 assert.deepEqual(result.state.shopping[w].extras,{milk:{...milk,amount:3},new:bread});
 assert.deepEqual(result.state.shopping[other].extras,{bread});
 assert.deepEqual(S.diff(state,result.state).map(c=>c.key),['s:'+w+':bread']);
 assert.equal(reboot.pending(),null);assert.equal(x.f,null);
});
test('failed save and cancellation preserve receipt or extras; wrong table cannot consume; cleanup retry is idempotent',async()=>{
 const C=require('../js/core.js'),Q=require('../js/shopping-core.js');
 const w='2026-12-28',s=Q.saveExtra(C.initial(),w,'bread',{name:'Brot',amount:null,unit:''});
 const x=fixture();await x.bridge.prepare(Q.calculate(s,w,w,[]));await x.bridge.markOpened(file);
 const wrong=B.create({storage:x.storage,api:x.api,protectedId:()=> 'other-shared-table-id',uuid:()=>marker});
 await assert.rejects(wrong.finish(file,()=>assert.fail()),/Keine passende/);
 await assert.rejects(x.bridge.finish(file,()=>{throw Error('quota');}),/quota/);
 assert.ok(x.bridge.pending());assert.ok(x.f);
 let saved=s;x.failDelete=true;
 await assert.rejects(x.bridge.finish(file,r=>{saved=B.removeTransferredExtras(saved,r).state;}),/offline/);
 assert.equal(Object.keys(saved.shopping[w]?.extras??{}).length,0);assert.ok(x.bridge.pending());
 x.failDelete=false;await x.bridge.finish(file,r=>{assert.equal(B.removeTransferredExtras(saved,r).removed,0);});
 assert.equal(x.bridge.pending(),null);
 await x.bridge.prepare(Q.calculate(s,w,w,[]));await x.bridge.markOpened(file);await x.bridge.cleanup();
 assert.deepEqual(s.shopping[w].extras.bread,{name:'Brot',amount:null,unit:''});
});
