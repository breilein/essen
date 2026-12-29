const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../js/google-sync.js'),'utf8');
const S=require('../js/sync-core.js'),I=require('../js/import-core.js');
const client='test.apps.googleusercontent.com',scope='https://www.googleapis.com/auth/drive.file';
function setup({email='a@example.invalid',status=200,oauthError=false,close=false}={}){
 const calls=[],updates=[],window={MealSyncCore:S,MealImportCore:I,google:{accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:options=>{
   calls.push({type:'oauth',options,scope:c.scope,include:c.include_granted_scopes});
   if(close)c.error_callback({type:'popup_closed'});
   else c.callback(oauthError?{error:'access_denied'}:{access_token:'fake-token',scope,expires_in:3600});
 }})}}}};
 vm.runInNewContext(code,{window,Date,Number,String,Error,URL,AbortSignal,setTimeout,clearTimeout,fetch:async(url,options)=>{
   calls.push({type:'fetch',url,auth:options.headers.Authorization});
   return {ok:status===200,json:async()=>({user:{emailAddress:email}})};
 }});
 return {api:window.MealGoogleSync.create(()=>updates.push(true)),calls,updates};
}
test('first login selects account; reads only email with existing drive.file token',async()=>{
 const {api,calls}=setup();
 try{
   assert.equal(await api.connect(client),'a@example.invalid');
   assert.equal(api.connected(),true);
   assert.equal(calls[0].scope,scope);assert.equal(calls[0].include,false);
   assert.equal(calls[0].options.prompt,'select_account');
   assert.equal(calls[1].url,'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)');
   assert.equal(calls[1].auth,'Bearer fake-token');
 }finally{api.clear();}
 assert.equal(api.connected(),false);
});
test('remembered account uses blank prompt and verified hint, explicit chooser never sends hint',async()=>{
 const {api,calls}=setup();
 try{
   await api.connect(client,{hint:'A@example.invalid'});
   assert.equal(calls[0].options.prompt,'');assert.equal(calls[0].options.login_hint,'A@example.invalid');api.clear();
   await api.connect(client,{hint:'old@example.invalid',choose:true});
   assert.equal(calls[2].options.prompt,'select_account');assert.equal(calls[2].options.login_hint,undefined);
 }finally{api.clear();}
});
test('wrong or unverifiable hinted account does not activate token',async()=>{
 for(const fixture of [{email:'other@example.invalid'},{status:403}]){
   const {api}=setup(fixture);
   await assert.rejects(api.connect(client,{hint:'a@example.invalid'}),/nicht bestätigt/);
   assert.equal(api.connected(),false);
 }
});
test('first explicit selection works without email lookup; OAuth failure or closed popup does not connect',async()=>{
 const {api}=setup({status:403});
 try{assert.equal(await api.connect(client),'');assert.equal(api.connected(),true);}finally{api.clear();}
 for(const fixture of [{oauthError:true},{close:true}]){
   const {api,calls}=setup(fixture);await assert.rejects(api.connect(client),/nicht abgeschlossen/);
   assert.equal(api.connected(),false);assert.equal(calls.length,1);
 }
});
