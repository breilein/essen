const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),Storage=require('../js/storage.js');
const file='test-file-1234567',key='unser-wochenmenue-v1';
let counter=0;
const info=(device='A')=>({id:'ev-'+(++counter),device,time:'2026-12-28T12:00:00.000Z'});
const event=(p,next,device='A')=>S.createEvent(p,next,info(device));
const init=()=>event(S.blank(),C.initial());
const project=events=>S.replay(events).projection;
const edit=(data,id,patch)=>{data=C.clone(data);Object.assign(data.recipes.find(r=>r.id===id),patch);return C.validate(data)};
const meal=id=>({type:'cook',recipeId:id,portions:4,text:'',note:'',sourceDate:null});
const free={type:'free',recipeId:null,portions:null,text:'',note:'',sourceDate:null};
function fake(events=[]){
 let rows=[S.HEADER,...events.map(S.row)],lost=false,fail=false;
 return {async read(id){assert.equal(id,file);if(fail)throw Error('no access');return C.clone(rows)},async append(id,added){assert.equal(id,file);rows.push(...C.clone(added));if(lost){lost=false;throw Error('response lost');}},get rows(){return rows},lose(){lost=true},deny(){fail=true}};
}
async function metadata(api,data=C.initial(),device='A',choice='merge-online'){const online=await E.inspect(api,file);return E.begin(online,data,choice,device,info(device));}
function memory(value=null){let raw=value,fail=false;return {getItem(){return raw},setItem(k,v){if(fail)throw Error('quota');raw=v},raw(){return raw},fail(){fail=true}}}
function session(storage){return Storage.create(()=>storage,key,C,S)}
function device(meta){
 const storage=memory(),store=session(storage);store.save(S.project(meta).data,false,meta);
 return {storage,store,hooks:{current:()=>store.sync,commit:async m=>{store.save(S.project(m).data,false,m);return true;}},edit(next){const m=E.enqueue(store.sync,next,info(store.sync.device));store.save(S.project(m).data,false,m);}};
}
test('v2 migration drops obsolete flags, preserves ingredients, plan and makes ratings unknown',()=>{
 const old=C.saveDay(C.initial(),'2026-12-31',meal('demo-1'),true);
 old.version=2;old.recipes=old.recipes.map(({favorite,ratingA,ratingB,...r})=>({...r,makeAhead:true,freezable:false}));
 old.recipes[0].ingredients=[{name:'Öl',amount:0.5,unit:'EL'}];
 const m=C.validate(old);assert.equal(m.version,C.version);assert.deepEqual(m.plan,old.plan);
 assert.deepEqual(m.recipes[0].ingredients,old.recipes[0].ingredients);assert.equal(m.recipes[0].favorite,false);assert.equal(m.recipes[0].ratingA,null);assert.ok(!('makeAhead'in m.recipes[0]));
 assert.equal(C.averageRating({...m.recipes[0],ratingA:9,ratingB:8}),8.5);assert.equal(C.averageRating(m.recipes[0]),null);
 for(const ratingA of [0,11,2.5,'5',undefined])assert.throws(()=>C.validateRecipe({...m.recipes[0],ratingA}));
});
test('marked production sheet only; A03, missing header, malformed row, wrong ID refused',()=>{
 assert.deepEqual(S.decode([S.HEADER]),[]);
 assert.throws(()=>S.decode([['A03']]),/produktive/);assert.throws(()=>S.decode([S.HEADER,['bad','{}']]),/Beschädigt/);
 const e=init(),r=S.row(e);assert.deepEqual(S.decode([S.HEADER,r]),[e]);
 assert.throws(()=>S.decode([S.HEADER,['wrong',...r.slice(1)]]),/ID/);
 assert.equal(S.fileId('https://docs.google.com/spreadsheets/d/'+file+'/edit'),file);
 assert.throws(()=>S.fileId('https://evil.test/spreadsheets/d/'+file+'/edit'));
});
test('different recipes plus separate ratings and favourite on same recipe converge',()=>{
 const e=init(),p=project([e]);
 const a=event(p,edit(p.data,'demo-1',{ratingA:9,favorite:true}));
 const b=event(p,edit(p.data,'demo-1',{ratingB:7}),'B');
 const c=event(p,edit(p.data,'demo-2',{name:'Andere Nudeln'}),'B');
 const d=event(p,edit(p.data,'demo-1',{notes:'Notiz'}),'B');
 const result=project([e,a,b,c,d]);assert.equal(result.conflicts.length,0);
 const r=result.data.recipes[0];assert.equal(r.ratingA,9);assert.equal(r.ratingB,7);assert.equal(r.favorite,true);assert.equal(r.notes,'Notiz');
 assert.equal(result.data.recipes[1].name,'Andere Nudeln');
});
test('same-field conflict preserved and consciously resolved in both directions',()=>{
 const e=init(),p=project([e]);
 const a=event(p,edit(p.data,'demo-1',{name:'A'})),b=event(p,edit(p.data,'demo-1',{name:'B'}),'B');
 const conflict=project([e,a,b]);assert.equal(conflict.data.recipes[0].name,'A');assert.equal(conflict.conflicts[0].event.id,b.id);
 const keep=S.resolution(conflict,b.id,'online',info());assert.equal(project([e,a,b,keep]).conflicts.length,0);assert.equal(project([e,a,b,keep]).data.recipes[0].name,'A');
 const use=S.resolution(conflict,b.id,'proposal',info('B'));const res=project([e,a,b,use]);assert.equal(res.data.recipes[0].name,'B');assert.equal(res.conflicts.length,0);
});
test('stale resolution cannot overwrite a third intervening edit',()=>{
 const e=init(),p=project([e]),a=event(p,edit(p.data,'demo-1',{name:'A'})),b=event(p,edit(p.data,'demo-1',{name:'B'}),'B');
 const conflict=project([e,a,b]),choice=S.resolution(conflict,b.id,'proposal',info());
 const later=event(conflict,edit(conflict.data,'demo-1',{name:'C'}));
 const result=project([e,a,b,later,choice]);assert.equal(result.data.recipes[0].name,'C');assert.equal(result.conflicts.length,1);
});
test('independent planning, atomic linked cooking and warm days across year, no overwrite',()=>{
 const e=init(),p=project([e]);
 const a=event(p,C.saveDay(p.data,'2026-12-31',meal('demo-1'),true));
 const b=event(p,C.saveDay(p.data,'2027-01-01',free,false),'B');
 const c=event(p,C.saveDay(p.data,'2027-01-03',meal('demo-2'),true),'B');
 const res=project([e,b,a,c]);assert.equal(res.conflicts.length,1);assert.equal(res.data.plan['2026-12-31'],undefined);assert.equal(res.data.plan['2027-01-01'].type,'free');assert.equal(res.data.plan['2027-01-04'].sourceDate,'2027-01-03');
 const other=project([e,a,b,c]);assert.equal(other.data.plan['2027-01-01'].sourceDate,'2026-12-31');
});
test('recipe deletion cannot invalidate a concurrent planning reference or lose a concurrent rating',()=>{
 const e=init(),p=project([e]),del=C.clone(p.data);del.recipes=del.recipes.filter(r=>r.id!=='demo-1');
 const d=event(p,del),plan=event(p,C.saveDay(p.data,'2027-01-01',meal('demo-1'),true),'B');
 const r=event(p,edit(p.data,'demo-1',{ratingA:6}),'B');
 for(const first of [plan,r]){const result=project([e,first,d]);assert.equal(result.conflicts.length,1);assert.ok(result.data.recipes.some(x=>x.id==='demo-1'));}
 for(const later of [plan,r]){const result=project([e,d,later]);assert.equal(result.conflicts.length,1);assert.ok(!result.data.recipes.some(x=>x.id==='demo-1'));}
});
test('initial merge preserves independent records and never silently replaces overlaps',()=>{
 const a=edit(C.initial(),'demo-1',{name:'Lokal'}),b=edit(C.initial(),'demo-1',{name:'Gemeinsam'});
 a.recipes.push({...a.recipes[1],id:'local-only',name:'Nur lokal'});b.recipes.push({...b.recipes[1],id:'remote-only',name:'Nur gemeinsam'});
 const online=S.mergeInitial(a,b,'merge-online'),local=S.mergeInitial(a,b,'merge-local');
 for(const m of [online,local])assert.equal(m.recipes.length,6);
 assert.equal(online.recipes.find(x=>x.id==='demo-1').name,'Gemeinsam');assert.equal(local.recipes.find(x=>x.id==='demo-1').name,'Lokal');
 assert.equal(S.compareInitial(a,b).length,1);assert.equal(S.mergeInitial(a,b,'online').recipes.length,5);
 const cook=C.saveDay(a,'2027-01-01',meal('demo-1'),true),blocked=C.saveDay(b,'2027-01-01',free,false);
 assert.throws(()=>S.mergeInitial(cook,blocked,'merge-online'),/Verknüpfung/);
});
test('an exact duplicate is harmless, conflicting reused ID blocks; Unicode chunks round-trip',()=>{
 const e=init(),p=project([e]);assert.deepEqual(project([e,e]),p);
 assert.throws(()=>project([e,{...e,device:'B'}]),/doppelte/);
 let d=C.clone(p.data);for(const r of d.recipes)r.notes='🍝'.repeat(2400);
 const x=event(p,d),row=S.row(x);assert.ok(row.length>2);assert.deepEqual(S.decode([S.HEADER,row]),[x]);
});
test('local edits and pending queue survive reload atomically; quota failure changes neither',async()=>{
 const api=fake([init()]),meta=await metadata(api),a=device(meta);
 a.edit(edit(a.store.data,'demo-1',{ratingA:10}));assert.equal(a.store.sync.pending.length,1);
 const restored=session(a.storage);assert.equal(restored.data.recipes[0].ratingA,10);assert.equal(restored.sync.pending.length,1);
 const raw=a.storage.raw();a.storage.fail();assert.throws(()=>a.edit(edit(a.store.data,'demo-2',{ratingB:9})),/Speichern nicht möglich/);assert.equal(a.storage.raw(),raw);
 assert.equal(JSON.parse(a.store.backup().content).syncRecovery.pending.length,1);
});
test('lost append response after server write is retried by reading, never duplicate logical change',async()=>{
 const api=fake([init()]),a=device(await metadata(api));
 a.edit(edit(a.store.data,'demo-1',{ratingA:8}));api.lose();
 await assert.rejects(E.exchange(api,a.hooks),/response lost/);assert.equal(a.store.sync.pending.length,1);
 await E.exchange(api,a.hooks);assert.equal(a.store.sync.pending.length,0);assert.equal(api.rows.length,3);assert.equal(a.store.data.recipes[0].ratingA,8);
});
test('two actual store sessions, independent changes, concurrent collision, resolution',async()=>{
 const api=fake(),a=device(await metadata(api));await E.exchange(api,a.hooks);
 const b=device(await metadata(api,C.initial(),'B'));assert.equal(b.store.sync.pending.length,0);
 a.edit(edit(a.store.data,'demo-1',{ratingA:9}));b.edit(edit(b.store.data,'demo-1',{ratingB:8}));
 await Promise.all([E.exchange(api,a.hooks),E.exchange(api,b.hooks)]);await E.exchange(api,a.hooks);await E.exchange(api,b.hooks);
 assert.equal(C.averageRating(a.store.data.recipes[0]),8.5);assert.deepEqual(a.store.data,b.store.data);
 a.edit(edit(a.store.data,'demo-1',{notes:'A'}));b.edit(edit(b.store.data,'demo-1',{notes:'B'}));
 await Promise.all([E.exchange(api,a.hooks),E.exchange(api,b.hooks)]);await E.exchange(api,a.hooks);await E.exchange(api,b.hooks);
 assert.equal(a.store.sync.base.conflicts.length,1);assert.deepEqual(a.store.data,b.store.data);
 const conflict=b.store.sync.base.conflicts[0].event.id,m=E.enqueueResolution(b.store.sync,conflict,'proposal',info('B'));
 b.store.save(S.project(m).data,false,m);await E.exchange(api,b.hooks);await E.exchange(api,a.hooks);assert.equal(a.store.sync.base.conflicts.length,0);assert.deepEqual(a.store.data,b.store.data);
});
test('file modification, access denied and mismatched previous history stop without local loss',async()=>{
 const api=fake([init()]),a=device(await metadata(api));
 a.edit(edit(a.store.data,'demo-1',{favorite:true}));const raw=a.storage.raw();
 api.rows.pop();await assert.rejects(E.exchange(api,a.hooks),/außerhalb/);assert.equal(a.storage.raw(),raw);
 api.deny();await assert.rejects(E.exchange(api,a.hooks),/access/);assert.equal(a.storage.raw(),raw);
});
test('edits made during remote read are not lost',async()=>{
 const api=fake([init()]),a=device(await metadata(api)),read=api.read.bind(api);let once=true;
 api.read=async id=>{if(once){once=false;a.edit(edit(a.store.data,'demo-1',{ratingA:7}));}return read(id);};
 await E.exchange(api,a.hooks);assert.equal(a.store.sync.pending.length,0);assert.equal(a.store.data.recipes[0].ratingA,7);
});
test('do not append when UI cannot safely commit remote data',async()=>{
 const api=fake([init()]),a=device(await metadata(api));a.edit(edit(a.store.data,'demo-1',{favorite:true}));
 assert.equal(await E.exchange(api,{...a.hooks,commit:()=>false}),false);assert.equal(api.rows.length,2);assert.equal(a.store.sync.pending.length,1);
});
