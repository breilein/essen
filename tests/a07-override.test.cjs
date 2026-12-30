const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),Q=require('../js/shopping-core.js'),S=require('../js/sync-core.js');
const week='2026-12-28',wed='2026-12-30';
const cook=id=>({type:'cook',recipeId:id,portions:4,text:'',note:'',sourceDate:null});
function fixture(){
 let s=C.initial();s.recipes[0].ingredients=[{name:'Sahne',amount:200,unit:'ml'}];s.recipes[1].ingredients=[{name:'Sahne',amount:100,unit:'ml'}];
 s=C.saveDay(s,week,cook('demo-1'),true);return C.saveDay(s,wed,cook('demo-2'),true);
}
const row=(s,t=week)=>Q.calculate(s,week,t).items[0];
const change=(s,v,t=week)=>Q.setOverride(s,week,row(s,t).key,row(s,t).signature,v,t);
const nameOnly=name=>({name,amount:null,unit:'',basis:null});
const event=(p,d,id,device='A')=>S.createEvent(p,d,{id,device,time:'2026-12-29T12:00:00Z'});
test('replacement name keeps automatic totals and sources when a day expires, without changing recipes',()=>{
 const s=fixture(),n=change(s,nameOnly('Cremefine'));
 assert.equal(row(n).name,'Cremefine');assert.equal(row(n).amount,300);assert.equal(row(n,wed).amount,100);
 assert.equal(row(n,wed).sources.length,1);assert.deepEqual(n.recipes,s.recipes);
 assert.match(Q.exportText(Q.calculate(n,week,week)),/Cremefine – 300 ml/);
 assert.equal(Q.calculate(n,'2027-01-04',week).items.length,0);
 assert.equal(row(change(n,null)).name,'Sahne');
});
test('fixed quantity falls back to remaining automatic amount with review after day change; stale save rejected',()=>{
 const s=fixture(),r=row(s),n=change(s,{name:'Cremefine',amount:1,unit:'Becher',basis:r.basis});
 assert.equal(row(n).amount,1);assert.equal(row(n).unit,'Becher');
 assert.equal(row(n,wed).amount,100);assert.equal(row(n,wed).unit,'ml');assert.equal(row(n,wed).quantityStale,true);
 assert.throws(()=>Q.setOverride(n,week,r.key,row(n).signature,nameOnly('X'),wed),/geändert/);
 assert.throws(()=>Q.setExcluded(n,week,r.key,true,row(n,wed).signature,wed),/geändert/);
 const resolved=change(n,{name:'Cremefine',amount:0.5,unit:'Becher',basis:row(n,wed).basis},wed);
 assert.equal(row(resolved,wed).amount,0.5);assert.equal(row(resolved,wed).quantityStale,false);
});
test('old pantry flag cannot suppress another product; new signature survives validation and reset',()=>{
 let s=fixture();let r=row(s);s=Q.setExcluded(s,week,r.key,true,r.signature,week);
 assert.ok(row(s).excluded);s=change(s,nameOnly('Cremefine'));assert.equal(row(s).excluded,false);
 r=row(s);s=Q.setExcluded(s,week,r.key,true,r.signature,week);assert.ok(row(s).excluded);
 assert.deepEqual(C.validate(s),s);assert.equal(row(s,wed).excluded,false);
 s=change(s,null);assert.equal(row(s).excluded,false);
});
test('schema 5 migration retains prior excluded and extras and existing event history',()=>{
 let s=fixture();const r=row(s);s=Q.setExcluded(s,week,r.key,true,r.signature,week);
 s=Q.saveExtra(s,week,'brot',{name:'Brot',amount:1,unit:'Stück'});
 const legacy=C.clone(s);legacy.version=5;delete legacy.shopping[week].overrides;
 const migrated=C.validate(legacy);assert.equal(migrated.version,C.version);assert.deepEqual(migrated,s);assert.equal(legacy.version,5);
 const projection=S.replay([event(S.blank(),migrated,'initial')]).projection;
 assert.deepEqual(projection.data.shopping,s.shopping);
});
test('same-row concurrent edits conflict, other shopping slots and identical edits converge',()=>{
 const s=fixture(),base=S.replay([event(S.blank(),s,'initial')]).projection;
 const a=event(base,change(s,nameOnly('Cremefine')),'a','A'),b=event(base,change(s,nameOnly('Sojacreme')),'b','B');
 assert.ok(a.changes[0].key.startsWith('o:'));assert.deepEqual(S.decode([S.HEADER,S.row(a)])[0],a);
 let p=S.replay([a,b],base).projection;
 assert.equal(p.conflicts.length,1);assert.equal(row(p.data).name,'Cremefine');
 const r=S.resolution(p,'b','proposal',{id:'resolved',device:'B',time:'2026-12-29T12:00:00Z'});
 p=S.replay([r],p).projection;assert.equal(row(p.data).name,'Sojacreme');
 const extra=event(base,Q.saveExtra(s,week,'brot',{name:'Brot',amount:1,unit:'Stück'}),'extra','B');
 assert.equal(S.replay([a,extra],base).projection.conflicts.length,0);
 const same=event(base,change(s,nameOnly('Cremefine')),'same','B');assert.equal(S.replay([a,same],base).projection.conflicts.length,0);
});
test('invalid overrides are never silently accepted; original names and units escaped as text',()=>{
 const s=fixture();assert.throws(()=>change(s,{name:'',amount:null,unit:'',basis:null}));
 assert.throws(()=>change(s,{name:'Ersatz',amount:1,unit:'g',basis:null}));
 assert.throws(()=>change(s,{name:'Ersatz',amount:-1,unit:'g',basis:row(s).basis}));
});
