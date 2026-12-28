(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MealStorage=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const conflict='Der Datenstand wurde in einem anderen Fenster verändert. Bitte speichere offene Eingaben separat und lade die App neu, bevor Du weiterarbeitest.';
const unreadable='Der lokale Speicher ist nicht verfügbar. Änderungen können derzeit nicht dauerhaft gespeichert werden.';
const damaged='Ein vorhandener Datenstand konnte nicht gelesen werden. Exportiere zuerst die Rohdaten zur Rettung oder importiere eine gültige Sicherung.';
function create(access,key,core,syncCore){
  let raw=null,canRead=false,problem='',data,sync=null;
  try{raw=access().getItem(key);canRead=true;}catch(e){problem=unreadable;}
  if(canRead&&raw!==null){try{const parsed=JSON.parse(raw);data=core.validate(parsed);if(parsed.sync!==undefined){if(!syncCore)throw Error();sync=syncCore.validateMeta(parsed.sync);if(syncCore.diff(data,syncCore.project(sync).data).length)throw Error();}}catch(e){problem=damaged;data=undefined;sync=null;}}
  if(!data)data=core.initial();
  function save(next,replace=false,nextSync=sync){
    if(!canRead)throw new Error(unreadable);
    if(problem&&!replace)throw new Error(problem);
    const valid=core.validate(next);
    const validSync=nextSync===null?null:syncCore.validateMeta(nextSync);
    if(validSync&&syncCore.diff(valid,syncCore.project(validSync).data).length)throw Error('Lokale Daten und Vormerkungen stimmen nicht überein.');
    const encoded=JSON.stringify(validSync?{...valid,sync:validSync}:valid);
    let s,current;
    try{s=access();current=s.getItem(key);}catch(e){throw new Error(unreadable);}
    if(current!==raw)throw new Error(conflict);
    try{s.setItem(key,encoded);}catch(e){throw new Error('Speichern nicht möglich. Prüfe den freien Browserspeicher. Der bisherige Datenstand bleibt bestehen.');}
    raw=encoded;data=valid;sync=validSync;problem='';return core.clone(data);
  }
  function backup(){
    if(!canRead)throw new Error(unreadable);
    if(hasChanged())throw new Error(conflict);
    if(problem&&raw!==null)return {raw:true,content:raw};
    return {raw:false,content:JSON.stringify(sync?{...data,syncRecovery:{pending:sync.pending,conflicts:sync.base.conflicts}}:data,null,2)};
  }
  function hasChanged(){try{return canRead&&access().getItem(key)!==raw;}catch(e){return true;}}
  return {get sync(){return sync?core.clone(sync):null},get data(){return core.clone(data)},get problem(){return problem},get rawAvailable(){return canRead&&raw!==null},save,backup,hasChanged,conflict};
}
return {create};
});
