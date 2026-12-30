const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../js/core.js'),S=require('../js/sync-core.js'),E=require('../js/sync-engine.js'),I=require('../js/import-core.js'),Ideas=require('../js/inspiration-core.js');
let serial=0;const meta=(device='A')=>({id:'a09-'+(++serial),device,time:'2026-12-29T12:00:00Z'});
const event=(p,d,device)=>S.createEvent(p,d,meta(device));
const base=d=>S.replay([event(S.blank(),d)]).projection;
const cook={type:'cook',recipeId:'demo-1',sourceDate:null,portions:4,text:'',note:''};
const confirm=(s,d='2026-12-29',id='demo-1',portions=4,note='')=>C.confirmCook(s,d,id,portions,note,'2026-12-29');
test('migration never infers cooking from past plan, including linked year crossover',()=>{
 let legacy=C.saveDay(C.initial(),'2025-12-31',cook,true);legacy.version=6;
 delete legacy.wishes;delete legacy.cooked;delete legacy.recipeLinks;
 const next=C.validate(legacy);assert.equal(next.version,C.version);assert.deepEqual(next.plan,legacy.plan);
 assert.deepEqual(next.cooked,{});assert.deepEqual(next.wishes,{});assert.deepEqual(next.recipeLinks,{});
});
test('confirmation and correction preserve plan, shopping and historical names; future rejected',()=>{
 const state=C.saveDay(C.initial(),'2026-12-28',cook,true);
 let next=confirm(state,'2026-12-28');assert.deepEqual(next.plan,state.plan);assert.deepEqual(next.shopping,state.shopping);
 assert.deepEqual(C.cookStats(next,'demo-1'),{count:1,last:'2026-12-28'});
 next.recipes[0].name='Umbenannt';next=confirm(next,'2026-12-28','demo-1',3,'Korrektur');
 assert.equal(next.cooked['2026-12-28'].name,state.recipes[0].name);assert.equal(next.cooked['2026-12-28'].portions,3);
 assert.throws(()=>confirm(next,'2026-12-30'),/heute/);assert.throws(()=>confirm(next,'2026-02-30'),/heute/);
 assert.throws(()=>confirm(next,'2026-12-29','fehlend'),/Gericht/);
 next=C.removeDay(next,'2026-12-28');assert.equal(Object.keys(next.cooked).length,1);next.recipes=next.recipes.filter(r=>r.id!=='demo-1');
 next=C.validate(next);assert.equal(next.cooked['2026-12-28'].name,state.recipes[0].name);
 assert.equal(confirm(next,'2026-12-28','demo-1',2).cooked['2026-12-28'].portions,2);
 assert.deepEqual(C.removeCook(next,'2026-12-28').cooked,{});
});
test('wishes are separate fields, independent from rating and favorite, merge across two devices',()=>{
 const p=base(C.initial()),a=event(p,C.setWish(p.data,'demo-1','A',true)),b=event(p,C.setWish(p.data,'demo-1','B',true),'B');
 const m=S.replay([a,b],p).projection;assert.equal(m.conflicts.length,0);assert.deepEqual(m.data.wishes['demo-1'],{A:true,B:true});
 assert.equal(m.data.recipes.find(r=>r.id==='demo-1').favorite,false);assert.equal(m.data.recipes.find(r=>r.id==='demo-1').ratingA,null);
 assert.deepEqual(C.setWish(m.data,'demo-1','A',false).wishes['demo-1'],{A:false,B:true});
 assert.throws(()=>C.setWish(m.data,'fehlend','A',true));
});
test('same-day duplicate is idempotent and a differing confirmation produces a resolvable conflict',()=>{
 const p=base(C.initial()),a=event(p,confirm(p.data)),b=event(p,confirm(p.data),'B'),c=event(p,confirm(p.data,'2026-12-29','demo-2',2),'B');
 let m=S.replay([a,b,c],p).projection;assert.equal(m.conflicts.length,1);assert.equal(Object.keys(m.data.cooked).length,1);
 const r=S.resolution(m,c.id,'proposal',meta('B'));m=S.replay([r],m).projection;assert.equal(m.conflicts.length,0);assert.equal(m.data.cooked['2026-12-29'].recipeId,'demo-2');
 const other=event(m,confirm(m.data,'2026-12-28'));assert.equal(Object.keys(S.replay([other],m).projection.data.cooked).length,2);
 assert.deepEqual(S.decode([S.HEADER,S.row(a)])[0],a);
});
test('deleting a recipe concurrently with a wish does not silently drop the wish',()=>{
 const p=base(C.initial()),next=C.clone(p.data);next.recipes=next.recipes.filter(r=>r.id!=='demo-1');
 const del=event(p,next),wish=event(p,C.setWish(p.data,'demo-1','A',true),'B');
 for(const order of [[del,wish],[wish,del]])assert.equal(S.replay(order,p).projection.conflicts.length,1);
});
test('an offline historical confirmation survives concurrent inspiration completion with snapshot and stable alias',async()=>{
 const idea=Ideas.catalog.find(x=>!x.complete&&x.url.includes('chefkoch.de')),old=Ideas.seed(idea);
 const state=S.empty();state.recipes=[old];const p=base(state);
 const proposal={importId:'recipe-completion-a09',name:old.name,category:old.category,basePortions:4,source:'Test',sourceUrl:idea.url,minutes:20,ingredients:[{name:'Zwiebeln',amount:2,unit:'Stück'}]};
 const {records}=await I.parse(JSON.stringify({format:I.FORMAT,records:[proposal]}));
 const [next]=await I.apply(p.data,[{...records[0],basePortions:4,enrichId:old.id}],'accepted');
 const enrichment=event(p,next),history=event(p,confirm(p.data,'2026-12-28',old.id),'B');
 for(const order of [[enrichment,history],[history,enrichment]]){const m=S.replay(order,p).projection;assert.equal(m.conflicts.length,0);assert.equal(C.cookStats(m.data,next.recipes[0].id).count,1);assert.equal(m.data.cooked['2026-12-28'].name,old.name);}
});
test('new schema fails closed on malformed wishes, date, snapshot or alias',()=>{
 const a=C.initial();a.wishes['missing']={A:true,B:false};assert.throws(()=>C.validate(a),/Wunsch/);
 const b=C.initial();b.cooked['2026-02-30']={recipeId:'demo-1',name:'Test',portions:4,note:''};assert.throws(()=>C.validate(b),/Kochdatum/);
 const c=C.initial();c.cooked['2026-12-29']={recipeId:'demo-1',name:'Test',portions:0,note:''};assert.throws(()=>C.validate(c),/Kochbestätigung/);
 const d=C.initial();d.recipeLinks['demo-1']='import-abcdefgh';assert.throws(()=>C.validate(d),/Rezeptverknüpfung/);
});
test('validated backup roundtrip retains A09 and old pending events remain replayable',()=>{
 const p=base(C.initial()),legacy=C.clone(p);legacy.data.version=6;delete legacy.data.cooked;delete legacy.data.wishes;delete legacy.data.recipeLinks;
 const pending=event(p,C.saveDay(p.data,'2026-12-28',cook,true));
 const m=S.validateMeta({fileId:'test-file-123',device:'A',base:legacy,pending:[pending],count:1,digest:'a'.repeat(64),lastSync:null});
 assert.equal(S.project(m).data.plan['2026-12-29'].type,'warm');assert.deepEqual(S.project(m).data.cooked,{});
 const updated=E.enqueue(m,confirm(S.project(m).data,'2026-12-28'),meta());
 const exported=C.validate(JSON.parse(JSON.stringify(S.project(updated).data)));assert.equal(exported.cooked['2026-12-28'].portions,4);
});
