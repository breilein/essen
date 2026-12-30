const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),rawQ=require('../js/shopping-core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),Storage=require('../js/storage.js');
const week='2026-12-28',nextWeek='2027-01-04';
// Pin the old A06 fixtures to their starting Monday; A07 tests exercise advancing dates separately.
const Q={...rawQ,calculate:(s,w)=>rawQ.calculate(s,w,week),setExcluded:(s,w,k,x,signature)=>rawQ.setExcluded(s,w,k,x,signature,week)};
const cook=(recipeId,portions)=>({type:'cook',recipeId,portions,text:'',note:'',sourceDate:null});
const noncook=type=>({type,recipeId:null,portions:null,text:'',note:'',sourceDate:null});
const item=(name,amount,unit)=>({name,amount,unit});
const event=(p,n,id,device='A')=>S.createEvent(p,n,{id,device,time:'2026-12-29T12:00:00Z'});
function fixture(){
 let s=C.initial();
 s.recipes[0]={...s.recipes[0],basePortions:2,ingredients:[item('Kartoffeln',0.5,'kg'),item('Öl',2,'EL'),item('Milch',250,'ml'),item('Salz',null,''),item('Pfeffer',null,'g'),item('Pfeffer',5,'g'),item('Zwiebeln',1,'Stück')]};
 s.recipes[1]={...s.recipes[1],basePortions:4,ingredients:[item(' kartoffeln ',250,'Gramm'),item('Öl',2,'TL'),item('milch',0.5,'Liter'),item('Salz',null,''),item('Zwiebeln',2,'stk.')]};
 s=C.saveDay(s,week,cook('demo-1',4),true);
 s=C.saveDay(s,C.add(week,2),cook('demo-2',4),true);
 s=C.saveDay(s,C.add(week,4),noncook('baguette'),false);
 s=C.saveDay(s,C.add(week,5),noncook('out'),false);
 return s;
}
const row=(list,name,unit)=>list.items.find(x=>x.name.toLowerCase()===name.toLowerCase()&&(!unit||x.unit===unit));
test('A06 portions, mass, volume, pieces and distinct spoon units; warm days not counted',()=>{
 const s=fixture(),before=JSON.stringify(s),list=Q.calculate(s,week);
 assert.equal(list.cooks,2);assert.equal(list.open.length,1);assert.equal(list.missing.length,0);
 assert.equal(row(list,'Kartoffeln').amount,1.25);assert.equal(row(list,'Kartoffeln').unit,'kg');
 assert.equal(row(list,'Milch').amount,1);assert.equal(row(list,'Milch').unit,'l');
 assert.equal(row(list,'Zwiebeln').amount,4);
 assert.equal(row(list,'Öl','EL').amount,4);assert.equal(row(list,'Öl','TL').amount,2);
 assert.equal(row(list,'Kartoffeln').sources.length,2);
 assert.equal(JSON.stringify(s),before);
});
test('unknown quantities not zero: known subtotal preserved, open part explicit',()=>{
 const l=Q.calculate(fixture(),week),salt=row(l,'Salz'),pepper=row(l,'Pfeffer');
 assert.equal(salt.amount,null);assert.equal(salt.unknown,2);assert.equal(pepper.amount,10);assert.equal(pepper.unknown,1);
 assert.match(Q.exportText(l),/Salz – Menge offen/);assert.match(Q.exportText(l),/Pfeffer – 10 g \+ Menge offen/);
 assert.doesNotMatch(Q.exportText(l),/Salz – 0/);
});
test('only exact names and compatible units; custom units stay separate, decimals stable',()=>{
 let s=C.initial();s.recipes[0].basePortions=4;s.recipes[0].ingredients=[item('Öl',0.1,'EL'),item('Öl',0.2,'el'),item('Öl',1,'ml'),item('Olivenöl',1,'EL'),item('Mehl',1,'Tasse'),item('Mehl',1,'g'),item('Mehl',1,'tasse')];
 s=C.saveDay(s,week,cook('demo-1',4),false);
 const l=Q.calculate(s,week);assert.equal(l.items.length,5);assert.equal(row(l,'Öl','EL').amount,0.3);assert.equal(row(l,'Mehl','Tasse').amount,2);
});
test('Sunday cooking only belongs to Sunday week even when Monday leftover crosses year/week',()=>{
 let s=fixture();s=C.saveDay(s,C.add(week,6),cook('demo-1',4),true);
 assert.equal(Q.calculate(s,week).cooks,3);assert.equal(Q.calculate(s,nextWeek).cooks,0);assert.equal(Q.calculate(s,nextWeek).items.length,0);
 s=C.saveDay(s,C.add(nextWeek,1),noncook('warm'),false);assert.equal(Q.calculate(s,nextWeek).items.length,0);
});
test('missing ingredients, empty week and manual extras without amount made visible',()=>{
 let s=C.saveDay(C.initial(),week,cook('demo-1',4),false);
 let l=Q.calculate(s,week);assert.equal(l.missing.length,1);assert.equal(l.open.length,6);assert.equal(Q.exportText(l),'');
 s=Q.saveExtra(s,week,'extra-1',item('Baguette',null,''));l=Q.calculate(s,week);assert.equal(Q.exportText(l),'Baguette');assert.equal(Q.calculate(s,nextWeek).extras.length,0);
});
test('stock exclusion isolated per week and invalidated by changed quantity; no stale export',()=>{
 let s=fixture(),l=Q.calculate(s,week),potato=row(l,'Kartoffeln');
 s=Q.setExcluded(s,week,potato.key,true,potato.signature);l=Q.calculate(s,week);assert.ok(row(l,'Kartoffeln').excluded);assert.doesNotMatch(Q.exportText(l),/Kartoffeln/);
 assert.equal(Q.calculate(s,nextWeek).items.length,0);
 s=C.saveDay(s,week,cook('demo-1',6),true);l=Q.calculate(s,week);assert.equal(row(l,'Kartoffeln').excluded,false);assert.ok(row(l,'Kartoffeln').changed);assert.match(Q.exportText(l),/Kartoffeln – 1,75 kg/);
 assert.throws(()=>Q.setExcluded(s,week,potato.key,true,potato.signature),/geändert/);
 s=Q.setExcluded(s,week,potato.key,true,row(l,'Kartoffeln').signature);assert.ok(row(Q.calculate(s,week),'Kartoffeln').excluded);
 s=Q.clearExcluded(s,week);assert.equal(row(Q.calculate(s,week),'Kartoffeln').excluded,false);
});
test('supplemental items stay separately editable/removable, grouped only for export',()=>{
 let s=fixture();s=Q.saveExtra(s,week,'extra-1',item('Kartoffeln',2,'kg'));
 s=Q.saveExtra(s,week,'extra-2',item('  Kaffee\nFilter  ',null,''));
 const grouped=Q.calculate(s,week);assert.equal(row(grouped,'Kartoffeln').amount,1.25);assert.equal(grouped.extras.find(x=>x.id==='extra-1').amount,2);
 assert.equal(Q.exportText(grouped).split('\n').filter(x=>x.startsWith('Kartoffeln')).length,1);assert.match(Q.exportText(grouped),/Kartoffeln – 3,25 kg/);
 assert.match(Q.exportText(Q.calculate(s,week)),/Kaffee Filter/);
 s=Q.saveExtra(s,week,'extra-1',item('Kartoffeln',3,'kg'));assert.equal(s.shopping[week].extras['extra-1'].amount,3);
 s=Q.saveExtra(s,week,'extra-1',null);s=Q.saveExtra(s,week,'extra-2',null);assert.deepEqual(s.shopping,{});
 assert.throws(()=>Q.saveExtra(s,week,'x',item(' ',null,'')),/Zusatzartikel/);
 assert.throws(()=>Q.saveExtra(s,week,'x',item('X',0,'g')),/Zusatzartikel/);
 assert.throws(()=>Q.saveExtra(s,'2026-12-29','x',item('X',1,'g')),/Zusatzartikel/);
});
test('v4 backup and pending sync metadata migrate without losing imports, plans or local recovery',async()=>{
 const state=fixture();state.imports['sample-id-1']={status:'dismissed',digest:'a'.repeat(64),recipeId:null,basePortions:null};
 const v4=C.clone(state);v4.version=4;delete v4.shopping;
 assert.deepEqual(C.validate(v4),state);
 const b=S.blank(),initial=event(b,state,'start');
 const oldBase=S.replay([initial]).projection;oldBase.data.version=4;delete oldBase.data.shopping;
 const meta={fileId:'fake-file-1234567',device:'A',base:oldBase,pending:[],count:1,digest:await E.digest([initial]),lastSync:null};
 const raw=JSON.stringify({...v4,sync:meta});let value=raw;const store=Storage.create(()=>({getItem:()=>value,setItem:(k,v)=>{value=v;}}),'test',C,S);
 assert.equal(store.problem,'');assert.equal(store.data.version,C.version);assert.equal(value,raw);
 assert.deepEqual(store.data.shopping,{});assert.deepEqual(store.data.imports,state.imports);
 let next=Q.saveExtra(store.data,week,'extra-1',item('Brot',1,'Stück'));
 const updated=E.enqueue(store.sync,next,{id:'extra-e',device:'A',time:new Date().toISOString()});
 store.save(S.project(updated).data,false,updated);assert.equal(JSON.parse(value).version,C.version);
 assert.equal(JSON.parse(store.backup().content).shopping[week].extras['extra-1'].name,'Brot');
});
test('independent extra and stock actions sync across devices; same stock exclusion is idempotent',()=>{
 const b=S.replay([event(S.blank(),fixture(),'start')]).projection,stock=row(Q.calculate(b.data,week),'Kartoffeln');
 const a=event(b,Q.setExcluded(b.data,week,stock.key,true,stock.signature),'a'),a2=event(b,Q.setExcluded(b.data,week,stock.key,true,stock.signature),'a2','B');
 const extra=event(b,Q.saveExtra(b.data,week,'extra-b',item('Brot',1,'Stück')),'b','B');
 const p=S.replay([a,a2,extra],b).projection;
 assert.equal(p.conflicts.length,0);assert.equal(p.data.shopping[week].extras['extra-b'].name,'Brot');assert.ok(row(Q.calculate(p.data,week),'Kartoffeln').excluded);
 assert.equal(S.decode([S.HEADER,S.row(a)])[0].changes[0].key,a.changes[0].key);
});
test('same extra edited concurrently conflicts and can be resolved explicitly; no lost independent additions',()=>{
 const n=Q.saveExtra(fixture(),week,'extra-1',item('Brot',1,'Stück')),b=S.replay([event(S.blank(),n,'start')]).projection;
 const a=event(b,Q.saveExtra(b.data,week,'extra-1',item('Brot',2,'Stück')),'a'),q=event(b,Q.saveExtra(b.data,week,'extra-1',item('Brot',3,'Stück')),'b','B');
 const p=S.replay([a,q],b).projection;assert.equal(p.conflicts.length,1);assert.equal(p.data.shopping[week].extras['extra-1'].amount,2);
 const r=S.resolution(p,'b','proposal',{id:'resolve',device:'A',time:'2026-12-29T12:00:00Z'}),final=S.replay([r],p).projection;
 assert.equal(final.conflicts.length,0);assert.equal(final.data.shopping[week].extras['extra-1'].amount,3);
});
test('concurrent recipe change makes old stock flag nonactive even if event ordering is reversed',()=>{
 const b=S.replay([event(S.blank(),fixture(),'start')]).projection,stock=row(Q.calculate(b.data,week),'Kartoffeln');
 const a=event(b,Q.setExcluded(b.data,week,stock.key,true,stock.signature),'a');
 const q=event(b,C.saveDay(b.data,week,cook('demo-1',6),true),'b','B');
 for(const events of [[a,q],[q,a]]){const p=S.replay(events,b).projection;assert.equal(p.conflicts.length,0);assert.ok(row(Q.calculate(p.data,week),'Kartoffeln').changed);assert.equal(row(Q.calculate(p.data,week),'Kartoffeln').excluded,false);}
});
test('malformed shopping data and events rejected; valid restored merge retained',()=>{
 const s=fixture();
 for(const bad of [{[week]:{excluded:{},extras:{constructor:item('Brot',1,'Stück')}}},{'2026-12-29':{excluded:{},extras:{}}},{[week]:{excluded:{bad:'[1,0]'},extras:{}}},{[week]:{excluded:{'["salz","custom:"]':'[null,0]'},extras:{}}}]){
   assert.throws(()=>C.validate({...s,shopping:bad}),/Ungültig/);
 }
 const n=Q.saveExtra(s,week,'extra-1',item('Brot',1,'Stück'));const e=event(S.blank(),n,'test');
 const ch=e.changes.find(x=>x.key.startsWith('s:'));ch.after.amount=-1;assert.throws(()=>S.validateEvent(e),/Zusatzartikel/);
 assert.deepEqual(S.mergeInitial(n,S.empty(),'merge-local').shopping,n.shopping);
});
