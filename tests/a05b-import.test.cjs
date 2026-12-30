const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),I=require('../js/import-core.js'),E=require('../js/sync-engine.js');
const recipe=(id='sample-test-01',extra={})=>({importId:id,name:'Testgericht',category:'Vegetarisch',minutes:30,activeMinutes:10,source:'Test',basePortions:2,ingredients:[{name:'Testzutat',amount:250,unit:'g'},{name:'Salz',amount:null,unit:''}],notes:'- Testschritt',sourceUrl:'https://example.org/test?utm_source=a',...extra});
const pkg=records=>JSON.stringify({format:I.FORMAT,records});
const row=p=>[p.importId,p.name,JSON.stringify(p),p.source,''];
const event=(p,next,id,device='A')=>S.createEvent(p,next,{id,device,time:'2026-12-28T15:00:00Z'});
async function entry(p=recipe()){return (await I.parse(pkg([p]))).records[0];}
const apply=async(s,x,choice='accepted',overrides={})=>(await I.apply(s,[{...x,basePortions:x.proposal.basePortions,...overrides}],choice)).at(-1);
test('v3 migration and old log replay preserve recipe fields; empty receipt map',()=>{
 const old=C.initial();delete old.imports;old.version=3;assert.deepEqual(C.validate(old).imports,{});
 const e=event(S.blank(),C.validate(old),'old-event');assert.ok(e.changes.every(c=>!c.key.startsWith('i:')));
 assert.deepEqual(S.replay([e]).projection.data.imports,{});
});
test('ChatGPT JSON code blocks and rich-text hard breaks are normalized without changing recipe content',async()=>{
 const p=recipe('rich-copy-01',{name:'Gefülltes Gemüse',notes:'1. Waschen.\n2. Mit "Salz" würzen. A & B; Literal &#x20; und \\n erhalten.',sourceUrl:'https://example.org/rezept?x=1&y=2'});
 const plain=JSON.stringify({format:I.FORMAT,records:[p]},null,2),expected=await I.parse(plain);
 const fenced='```json\n'+plain+'\n```';
 const code=await I.parse(fenced);assert.equal(code.copyFormat,'Codeblock');assert.deepEqual(code.records,expected.records);
 const rich=plain.replace('https://','https\\://').split('\n').map((line,i,all)=>(line.replace(/^ +/,m=>'\\&#x20; '+m.slice(1)))+(i===all.length-1?'':'\\')).join('\r\n');
 const got=await I.parse(rich);assert.equal(got.copyFormat,'ChatGPT-Kopierformat');assert.deepEqual(got.records,expected.records);assert.deepEqual(got.errors,[]);
 // Screenshot variant: unescaped HTML indentation marker and double backslashes.
 const rich2=rich.replaceAll('\\&#x20;','&#x20;').replaceAll('\\\r\n','\\\\\r\n').replace('https\\://','https\\\\://');
 assert.deepEqual((await I.parse(rich2)).records,expected.records);
 assert.deepEqual((await I.parse(plain)).records,expected.records);
 await assert.rejects(I.parse(rich.replace(/}\s*$/,'')),/vollständiges JSON/);
 await assert.rejects(I.parse('Hier ist das Rezept:\n'+fenced),/vollständiges JSON/);
 const bad=await I.parse(plain.replace('"amount": 250','"amount": -250'));assert.equal(bad.records.length,0);assert.ok(bad.errors.length);
});
test('batch, sheet, clipboard canonical digest and duplicate row equivalence',async()=>{
 const p=recipe(),q=recipe('sample-test-02',{name:'Anderes Gericht'});const a=await I.parse(pkg([p,q,p])),b=await I.fromRows([I.HEADER,row(p),row(q)]);
 assert.equal(a.errors.length,0);assert.equal(a.records.length,2);assert.deepEqual(a.records,b.records);
 const states=await I.apply(S.empty(),a.records.map(x=>({...x,basePortions:2,allowDuplicate:true})), 'accepted');
 assert.equal(states.length,2);assert.equal(states[0].recipes.length,1);assert.equal(states[1].recipes.length,2);assert.equal(states[1].recipes[0].ingredients[1].amount,null);
 assert.equal(states[1].recipes[0].favorite,false);assert.equal(states[1].recipes[0].ratingA,null);
});
test('malformed, reused conflicting ID and formula are quarantined; correct independent entries remain',async()=>{
 const p=recipe(),q=recipe('sample-test-02',{name:'Anderes Gericht'});
 let r=await I.fromRows([I.HEADER,row(p),row({...p,name:'Änderung'}),row(q),['sample-test-03','bad','=1+1']]);
 assert.equal(r.records.length,1);assert.equal(r.records[0].proposal.importId,q.importId);assert.ok(r.errors.length>=2);
 r=await I.parse(pkg([p,{...p,ingredients:[{name:'nicht ok',amount:0,unit:'g'}]},q]));assert.equal(r.records.length,1);
 await assert.rejects(I.fromRows([['A03'],row(p)]),/Kopfzeile/);
 await assert.rejects(I.parse(JSON.stringify({version:4,recipes:[]})),/Rezeptpaket/);
 await assert.rejects(I.parse(pkg(Array(101).fill(p))),/1–100/);
});
test('unknown portions require deliberate input; external ratings ignored',async()=>{
 const x=await entry(recipe('sample-test-01',{basePortions:null,ratingA:10,favorite:true}));
 await assert.rejects(apply(S.empty(),x),/Basisportionen/);
 const n=await apply(S.empty(),x,'accepted',{basePortions:4});assert.equal(n.recipes[0].basePortions,4);assert.equal(n.recipes[0].ratingA,null);assert.equal(n.recipes[0].favorite,false);
});
test('name or canonical source link duplicates need explicit confirmation, no overwrite',async()=>{
 const x=await entry(),y=await entry(recipe('sample-test-02',{name:'Andere Schreibweise',sourceUrl:'https://example.org/test?utm_medium=share#x'}));
 const n=await apply(S.empty(),x);assert.equal(I.inspect([y],n)[0].duplicates.length,1);await assert.rejects(apply(n,y),/Duplikat/);
 assert.equal((await apply(n,y,'accepted',{allowDuplicate:true})).recipes.length,2);
});
test('receipts remain even when recipe removed; changed content with reused ID is blocked',async()=>{
 const x=await entry(),n=await apply(S.empty(),x);n.recipes=[];assert.equal(I.inspect([x],C.validate(n))[0].processed,'accepted');
 const y=await entry(recipe('sample-test-01',{name:'Verändert'}));assert.equal(I.inspect([y],n)[0].processed,'changed');await assert.rejects(apply(n,y),/bereits bearbeitet/);
});
test('concurrent identical acceptance deduplicates across devices; deletion is not resurrected',async()=>{
 const x=await entry(),b=S.blank(),n=await apply(b.data,x),a=event(b,n,'import-a'),q=event(b,n,'import-b','B');
 const projection=S.replay([a,q]).projection;assert.equal(projection.data.recipes.length,1);assert.equal(projection.conflicts.length,0);
 const deleted=C.clone(projection.data);deleted.recipes=[];const d=event(projection,deleted,'delete-a');
 const r=S.replay([a,d,q]).projection;assert.equal(r.data.recipes.length,0);assert.equal(r.conflicts.length,0);assert.equal(r.data.imports[x.proposal.importId].status,'accepted');
});
test('concurrent accept versus discard, and different servings, conflict; dismissal syncs without recipe',async()=>{
 const x=await entry(),b=S.blank(),a=event(b,await apply(b.data,x),'import-a'),d=event(b,await apply(b.data,x,'dismissed'),'dismiss-b','B');
 assert.equal(S.replay([a,d]).projection.conflicts.length,1);assert.equal(S.replay([d]).projection.data.recipes.length,0);
 const q=event(b,await apply(b.data,x,'accepted',{basePortions:4}),'import-b','B');assert.equal(S.replay([a,q]).projection.conflicts.length,1);
 const d2=event(b,await apply(b.data,x,'dismissed'),'dismiss-a');assert.equal(S.replay([d,d2]).projection.conflicts.length,0);
});
test('receipts and independent recipe changes survive persisted pending queue, replay, and initial merge',async()=>{
 const x=await entry(),y=await entry(recipe('sample-test-02',{name:'Unabhängig',sourceUrl:''}));
 const online={fileId:'fake-import-test-1234',base:S.blank(),count:0,digest:await E.digest([])};
 let meta=E.begin(online,S.empty(),'online','A',{id:'join',device:'A',time:new Date().toISOString()});
 for(const step of await I.apply(S.empty(),[x,y].map(z=>({...z,basePortions:2})),'accepted'))meta=E.enqueue(meta,step,{id:'event-'+step.recipes.length,device:'A',time:new Date().toISOString()});
 assert.equal(meta.pending.length,2);
 const recovered=S.validateMeta(JSON.parse(JSON.stringify(meta)));
 assert.equal(S.project(recovered).data.recipes.length,2);
 const replay=S.replay(S.decode([S.HEADER,...recovered.pending.map(S.row)])).projection;
 assert.deepEqual(replay.data,S.project(recovered).data);
 assert.equal(Object.keys(S.mergeInitial(replay.data,S.empty(),'merge-local').imports).length,2);
});

test('editable proposals retain original digest and differentiate simultaneous corrections',async()=>{
 const x=await entry(recipe('sample-test-01',{warnings:['Menge prüfen']}));
 const b=S.blank(),edited={ingredients:[{name:'Öl',amount:4,unit:'EL'}],notes:'- korrigiert'};
 const n=await apply(b.data,x,'accepted',{edited}),other=await apply(b.data,x,'accepted',{edited:{...edited,ingredients:[{name:'Öl',amount:2,unit:'EL'}]}});
 assert.equal(n.recipes[0].ingredients[0].amount,4);assert.equal(n.recipes[0].notes,'- korrigiert');assert.equal(n.recipes[0].warnings,undefined);
 assert.equal(n.imports[x.proposal.importId].digest,x.digest);
 assert.equal(I.inspect([x],n)[0].processed,'accepted');
 const again=C.clone(n);again.imports[x.proposal.importId].acceptedAt='2026-12-29T12:00:00.000Z';
 const a=event(b,n,'edit-a'),same=event(b,again,'edit-same','B'),diff=event(b,other,'edit-different','B');
 assert.equal(S.replay([a,same]).projection.conflicts.length,0);
 assert.equal(S.replay([a,diff]).projection.conflicts.length,1);
 await assert.rejects(apply(b.data,x,'accepted',{edited:{ingredients:[{name:'Öl',amount:0,unit:'EL'}]}}),/Zutat/);
});
test('recent sort uses accepted time, falls back to original protocol event for old imports, and keeps favorite filter',async()=>{
 const x=await entry(),y=await entry(recipe('sample-test-02',{name:'Älteres Gericht',sourceUrl:''}));
 const n=await apply(S.empty(),y);delete n.imports[y.proposal.importId].acceptedAt;delete n.imports[y.proposal.importId].contentDigest;
 const p=S.replay([event(S.blank(),n,'legacy')]).projection;
 const newer=await apply(p.data,x);
 const result=S.replay([event(S.blank(),n,'legacy'),event(p,newer,'new')]).projection;
 assert.equal(result.importTimes[y.proposal.importId],'2026-12-28T15:00:00Z');
 assert.equal(C.sortRecipes(result.data.recipes,'recent',result.data.imports,result.importTimes)[0].id,'import-'+x.proposal.importId);
 const r=result.data.recipes.map(r=>({...r,favorite:r.id==='import-'+y.proposal.importId}));
 assert.equal(C.sortRecipes(r,'favorite-first')[0].favorite,true);
 assert.equal(C.sortRecipes(r,'alpha')[0].name,'Älteres Gericht');
});
test('baguette is independent and survives cloud event validation',()=>{
 const b=S.blank(),d='2026-12-29',next=C.saveDay(b.data,d,{type:'baguette',recipeId:null,sourceDate:null,portions:null,text:'',note:''},true);
 assert.equal(Object.keys(next.plan).length,1);assert.equal(S.replay([event(b,next,'baguette')]).projection.data.plan[d].type,'baguette');
 assert.throws(()=>C.saveDay(b.data,d,{...next.plan[d],portions:4},false),/Portionsangabe/);
});
