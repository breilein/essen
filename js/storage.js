(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MealStorage=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const conflict='Der Datenstand wurde in einem anderen Fenster verändert. Bitte speichere offene Eingaben separat und lade die App neu, bevor Du weiterarbeitest.';
const unreadable='Der lokale Speicher ist nicht verfügbar. Änderungen können derzeit nicht dauerhaft gespeichert werden.';
const damaged='Ein vorhandener Datenstand konnte nicht gelesen werden. Exportiere zuerst die Rohdaten zur Rettung oder importiere eine gültige Sicherung.';
function projectionInfo(p){return p?{conflicts:p.conflicts,importTimes:p.importTimes}:null;}
function create(access,key,core,syncCore){
  let raw=null,canRead=false,problem='',data,sync=null,projection=null;
  try{raw=access().getItem(key);canRead=true;}catch(e){problem=unreadable;}
  if(canRead&&raw!==null){try{const parsed=JSON.parse(raw);data=core.validate(parsed);if(parsed.sync!==undefined){if(!syncCore)throw Error();const verified=syncCore.validateMetaWithProjection(parsed.sync);sync=verified.meta;if(syncCore.diff(data,verified.projection.data).length)throw Error();projection=projectionInfo(verified.projection);}}catch(e){problem=damaged;data=undefined;sync=null;projection=null;}}
  if(!data)data=core.initial();
  function save(next,replace=false,nextSync=sync){
    if(!canRead)throw new Error(unreadable);
    if(problem&&!replace)throw new Error(problem);
    const valid=core.validate(next);
    const verified=nextSync===null?null:syncCore.validateMetaWithProjection(nextSync),validSync=verified?.meta??null;
    if(validSync&&syncCore.diff(valid,verified.projection.data).length)throw Error('Lokale Daten und Vormerkungen stimmen nicht überein.');
    const encoded=JSON.stringify(validSync?{...valid,sync:validSync}:valid);
    let s,current;
    try{s=access();current=s.getItem(key);}catch(e){throw new Error(unreadable);}
    if(current!==raw)throw new Error(conflict);
    try{s.setItem(key,encoded);}catch(e){throw new Error('Speichern nicht möglich. Prüfe den freien Browserspeicher. Der bisherige Datenstand bleibt bestehen.');}
    raw=encoded;data=valid;sync=validSync;projection=projectionInfo(verified?.projection);problem='';return core.clone(data);
  }
  function backup(){
    if(!canRead)throw new Error(unreadable);
    if(hasChanged())throw new Error(conflict);
    if(problem&&raw!==null)return {raw:true,content:raw};
    return {raw:false,content:JSON.stringify(sync?{...data,syncRecovery:{pending:sync.pending,conflicts:sync.base.conflicts}}:data,null,2)};
  }
  function hasChanged(){try{return canRead&&access().getItem(key)!==raw;}catch(e){return true;}}
  return {get sync(){return sync?core.clone(sync):null},get data(){return core.clone(data)},
    get syncSummary(){return sync?{fileId:sync.fileId,device:sync.device,count:sync.count,digest:sync.digest,archiveCount:sync.archiveCount??0,lastSync:sync.lastSync,pendingCount:sync.pending.length,baseConflictCount:sync.base.conflicts.length}:null},
    get conflicts(){return core.clone(projection?.conflicts??[])},
    get importTimes(){return {...projection?.importTimes}},
    get receipts(){return core.clone(data.imports)},get problem(){return problem},get rawAvailable(){return canRead&&raw!==null},save,backup,hasChanged,conflict};
}
return {create};
});
