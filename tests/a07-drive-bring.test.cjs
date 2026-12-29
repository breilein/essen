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
test('real data blocked until dummy test explicitly confirmed; durable pending, clean and repeat',async()=>{
 const x=fixture();await assert.rejects(x.bridge.prepare(list),/zuerst/);assert.equal(x.sequence.length,0);
 const testLink=await x.bridge.prepare(list,true);assert.ok(testLink.test);assert.match(x.f.html,/2 Äpfel/);assert.doesNotMatch(x.f.html,/Cremefine/);
 assert.equal(x.bridge.tested(),false);assert.equal(x.bridge.pending().id,file);
 assert.doesNotMatch(JSON.stringify([...x.mem]),/Cremefine|2 Äpfel|api.getbring.com/);
 await assert.rejects(x.bridge.prepare(list,true),/letzte/);
 await x.bridge.cleanup(true);assert.equal(x.bridge.tested(),true);assert.equal(x.f,null);
 await x.bridge.prepare(list);assert.match(x.f.html,/Cremefine/);assert.doesNotMatch(x.f.html,/Privatrezept|Vorrat/);
 await x.bridge.cleanup();assert.equal(x.f,null);assert.equal(x.bridge.pending(),null);
});
test('failed share is cleaned up; failed cleanup leaves durable marker across restart',async()=>{
 const x=fixture();x.failShare=true;await assert.rejects(x.bridge.prepare(list,true),/Antwortverlust/);
 assert.equal(x.f,null);assert.equal(x.bridge.pending(),null);
 x.failDelete=true;await assert.rejects(x.bridge.prepare(list,true),/Bereinigung noch offen/);
 assert.ok(x.f.shared);assert.ok(x.bridge.pending());x.now=100000+B.TTL;assert.ok(x.bridge.expired());
 const reboot=B.create({storage:x.storage,api:x.api,protectedId:()=>protectedId,uuid:()=>marker});
 x.failDelete=false;await reboot.cleanup();assert.equal(x.f,null);assert.equal(reboot.pending(),null);
});
test('wrong Google account and protected table ID never permit deletion or sharing',async()=>{
 const x=fixture();await x.bridge.prepare(list,true);x.account='b@example.invalid';await assert.rejects(x.bridge.cleanup(),/Konto/);assert.ok(x.f);
 x.account='a@example.invalid';await x.bridge.cleanup();x.api.bringReserve=async()=>protectedId;
 await assert.rejects(x.bridge.prepare(list,true),/reserviert/);assert.equal(x.f,null);
});
test('storage failure blocks file before upload; stale amount blocks real transfer',async()=>{
 const x=fixture();x.storage.setItem=()=>{throw Error('quota');};await assert.rejects(x.bridge.prepare(list,true),/quota/);
 assert.deepEqual(x.sequence,['reserve']);assert.equal(x.f,null);
 const y=fixture();await y.bridge.prepare(list,true);await y.bridge.cleanup(true);
 await assert.rejects(y.bridge.prepare({...list,items:[{...list.items[0],quantityStale:true}]}),/mengen prüfen/);
});
