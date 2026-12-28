const test=require('node:test'),assert=require('node:assert/strict'),C=require('../a03-sync/core.js');
const t='2026-12-28T10:00:00.000Z';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const event=(n,device,slot,value,events=[])=>C.createEvent({id:id(n),device,time:t,slot,value,events});
test('only marked A03 test sheets are accepted',()=>{assert.deepEqual(C.decode([C.HEADER]),[]);assert.throws(()=>C.decode([['Unrelated']]),/Keine gültige/);assert.throws(()=>C.decode([C.HEADER,['invalid']]),/Ungültige Testzeile/);});
test('Google spreadsheet URL parser rejects unrelated hosts and invalid IDs',()=>{
  const sheet='abcdefghijklmnopqrstuvwxyz_123456789';
  assert.equal(C.fileId(sheet),sheet);assert.equal(C.fileId('https://docs.google.com/spreadsheets/d/'+sheet+'/edit#gid=0'),sheet);
  for(const bad of ['https://evil.example/spreadsheets/d/'+sheet,'https://docs.google.com.evil.example/spreadsheets/d/'+sheet,'https://docs.google.com/document/d/'+sheet,'http://docs.google.com/spreadsheets/d/'+sheet,'x'])assert.throws(()=>C.fileId(bad));
});
test('parallel independent slots stay intact',()=>{
  const a=event(1,'A','Montag','Testgericht 1'),b=event(2,'B','Donnerstag','Testgericht 2');
  const r=C.reduce([a,b]);assert.equal(r.current.Montag.value,'Testgericht 1');assert.equal(r.current.Donnerstag.value,'Testgericht 2');assert.equal(r.conflicts.length,0);
});
test('parallel changes to same slot are preserved and visibly conflict',()=>{
  const a=event(1,'A','Montag','Testgericht 1'),b=event(2,'B','Montag','Testgericht 2');
  const r=C.reduce([a,b]);assert.equal(r.conflicts.length,1);assert.equal(r.conflicts[0].event.value,'Testgericht 2');assert.equal(r.conflicts[0].kept.value,'Testgericht 1');assert.equal(r.seen.size,2);
});
test('sequential change based on received current revision replaces prior value',()=>{
  const a=event(1,'A','Montag','Testgericht 1'),b=event(2,'B','Montag','Testgericht 2',[a]);
  const r=C.reduce([a,b]);assert.equal(r.current.Montag.value,'Testgericht 2');assert.equal(r.conflicts.length,0);
});
test('retries with identical event ID are idempotent',()=>{const a=event(1,'A','Montag','Testgericht 1');const r=C.reduce([a,a]);assert.equal(r.seen.size,1);assert.equal(r.duplicates,1);assert.equal(r.conflicts.length,0);});
test('a divergent reused event ID blocks further writing',()=>{const a=event(1,'A','Montag','Testgericht 1');const bad={...a,value:'Testgericht 3'};assert.throws(()=>C.reduce([a,bad]),/verschiedenen Inhalten/);assert.throws(()=>C.reconcile([a],[bad]),/widersprechen/);});
test('local offline queue is removed only after exact online confirmation',()=>{
  const a=event(1,'A','Montag','Testgericht 1'),b=event(2,'B','Donnerstag','Testgericht 2');
  assert.deepEqual(C.reconcile([],[a,b]).remaining,[a,b]);assert.deepEqual(C.reconcile([a],[a,b]).remaining,[b]);assert.deepEqual(C.reconcile([a,b],[a,b]).remaining,[]);
});
test('non-test values and spreadsheet formulas are refused',()=>{const a=event(1,'A','Montag','Testgericht 1');assert.throws(()=>C.validateEvent(C.row({...a,value:'=IMPORTXML("bad","bad")'})));});
test('offline consecutive drafts retain their dependency',()=>{const a=event(1,'A','Montag','Testgericht 1'),b=event(2,'A','Montag','Testgericht 2',[a]);assert.equal(b.base,a.id);assert.equal(C.reduce([a,b]).current.Montag.value,'Testgericht 2');});
