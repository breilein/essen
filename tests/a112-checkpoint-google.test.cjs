'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const S=require('../js/sync-core.js'),I=require('../js/import-core.js'),code=fs.readFileSync(path.join(__dirname,'../js/google-sync.js'),'utf8');
const FILE='test-file-1234567',profileId=1400526002,scope='https://www.googleapis.com/auth/drive.file';
const snapshot=(count=10)=>[[S.CHECKPOINT_MARKER,String(count),'a'.repeat(64),'b'.repeat(64),'7'],['payload']];
function setup({race,fail=false,existing=null,foreign=false}={}){
 const tabs=[{sheetId:1,title:S.TAB},{sheetId:1400526001,title:I.TAB},{sheetId:profileId,title:'App_Profil'},{sheetId:profileId+1,title:'Anderes Blatt'}];
 const records=new Map([[profileId,[['private-profile-placeholder']]],[profileId+1,[['unrelated-placeholder']]]]);
 if(existing){tabs.push({sheetId:17,title:S.CHECKPOINT_TAB});records.set(17,foreign?[['unmarked']]:existing);}
 const calls=[],writes=[];
 const window={MealSyncCore:S,MealImportCore:I,google:{accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:()=>c.callback({access_token:'fake-token',scope,expires_in:3600})})}}}};
 const response=(status,body)=>({ok:status===200,status,json:async()=>body});
 vm.runInNewContext(code,{window,Date,Number,String,Error,URL,AbortSignal,setTimeout,clearTimeout,fetch:async(url,opt)=>{
   const u=new URL(url);
   if(u.hostname==='www.googleapis.com')return response(200,{user:{emailAddress:'test@example.invalid'}});
   calls.push(u.pathname);
   if(u.searchParams.has('fields'))return response(200,{sheets:tabs.map(properties=>({properties:{...properties}}))});
   if(opt.method==='GET'){
     const tab=tabs.find(x=>x.title===S.CHECKPOINT_TAB);
     assert.ok(tab);return response(200,{values:records.get(tab.sheetId)});
   }
   assert.ok(u.pathname.endsWith(':batchUpdate'));
   const requests=JSON.parse(opt.body).requests,add=requests[0].addSheet?.properties,update=requests.at(-1).updateCells;
   writes.push(requests);
   if(fail)return response(400,{error:{message:'unrelated bad request'}});
   if(race&&writes.length===1){
     assert.ok(add);tabs.push({sheetId:add.sheetId,title:race==='title'?S.CHECKPOINT_TAB:'Concurrent other tab'});
     records.set(add.sheetId,race==='title'?snapshot(11):[['unrelated concurrent']]);
     return response(400,{error:{message:'Sheet ID already exists'}});
   }
   if(add){
     if(tabs.some(t=>t.sheetId===add.sheetId||t.title===add.title))return response(400,{error:{message:'Sheet ID already exists'}});
     assert.equal(add.title,S.CHECKPOINT_TAB);tabs.push(add);
   }
   const tab=tabs.find(t=>t.sheetId===update.range.sheetId);
   assert.equal(tab.title,S.CHECKPOINT_TAB);assert.equal(update.range.endRowIndex,S.CHECKPOINT_ROWS);
   records.set(tab.sheetId,update.rows.map(r=>r.values.map(v=>v.userEnteredValue.stringValue)));
   return response(200,{});
 }});
 const api=window.MealGoogleSync.create(()=>{});
 return {api,tabs,records,calls,writes};
}
async function withGoogle(options,fn){
 const x=setup(options);
 try{await x.api.connect('test.apps.googleusercontent.com');await fn(x);}
 finally{x.api.clear();}
}
test('realistic occupied profile ID and second occupied ID: allocate only an unused ID, preserve both sheets',async()=>withGoogle({},async({api,tabs,records,writes})=>{
 await api.writeCheckpoint(FILE,snapshot());
 const tab=tabs.find(t=>t.title===S.CHECKPOINT_TAB);assert.equal(tab.sheetId,profileId+2);
 assert.deepEqual(records.get(profileId),[['private-profile-placeholder']]);assert.deepEqual(records.get(profileId+1),[['unrelated-placeholder']]);
 assert.deepEqual(await api.readCheckpoint(FILE),snapshot());
 await api.writeCheckpoint(FILE,snapshot(12));assert.equal(writes.length,2);assert.equal(writes[1].length,1);assert.equal(writes[1][0].updateCells.range.sheetId,tab.sheetId);
 assert.deepEqual(await api.readCheckpoint(FILE),snapshot(12));
}));
test('concurrent occupied ID is detected and retried with another free ID',async()=>withGoogle({race:'id'},async({api,tabs,records,writes})=>{
 await api.writeCheckpoint(FILE,snapshot());
 assert.equal(writes.length,2);assert.equal(tabs.find(t=>t.title===S.CHECKPOINT_TAB).sheetId,profileId+3);assert.deepEqual(records.get(profileId+2),[['unrelated concurrent']]);
}));
test('concurrent newer marked checkpoint is retained; unmarked same-title sheet is never overwritten',async()=>{
 await withGoogle({race:'title'},async({api,writes})=>{await api.writeCheckpoint(FILE,snapshot());assert.equal(writes.length,1);assert.deepEqual(await api.readCheckpoint(FILE),snapshot(11));});
 await withGoogle({existing:snapshot(),foreign:true},async({api,writes})=>{await assert.rejects(api.writeCheckpoint(FILE,snapshot(12)),/nicht als Wochenmenü-Datenstand markiert/);assert.equal(writes.length,0);});
});
test('unrelated HTTP 400 is not retried blindly and gives a useful checkpoint-specific error',async()=>withGoogle({fail:true},async({api,writes,tabs})=>{
 await assert.rejects(api.writeCheckpoint(FILE,snapshot()),/Checkpoint-Blatt abgelehnt \(HTTP 400\).*Originalprotokoll bleibt erhalten/);
 assert.equal(writes.length,1);assert.equal(tabs.some(t=>t.title===S.CHECKPOINT_TAB),false);
}));
