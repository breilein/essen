(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MealStorage=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const conflict='Der Datenstand wurde in einem anderen Fenster verändert. Bitte speichere offene Eingaben separat und lade die App neu, bevor Du weiterarbeitest.';
const unreadable='Der lokale Speicher ist nicht verfügbar. Änderungen können derzeit nicht dauerhaft gespeichert werden.';
const damaged='Ein vorhandener Datenstand konnte nicht gelesen werden. Exportiere zuerst die Rohdaten zur Rettung oder importiere eine gültige Sicherung.';
function create(access,key,core){
  let raw=null,canRead=false,problem='',data;
  try{raw=access().getItem(key);canRead=true;}catch(e){problem=unreadable;}
  if(canRead&&raw!==null){try{data=core.validate(JSON.parse(raw));}catch(e){problem=damaged;}}
  if(!data)data=core.initial();
  function save(next,replace=false){
    if(!canRead)throw new Error(unreadable);
    if(problem&&!replace)throw new Error(problem);
    const valid=core.validate(next),encoded=JSON.stringify(valid);
    let s,current;
    try{s=access();current=s.getItem(key);}catch(e){throw new Error(unreadable);}
    if(current!==raw)throw new Error(conflict);
    try{s.setItem(key,encoded);}catch(e){throw new Error('Speichern nicht möglich. Prüfe den freien Browserspeicher. Der bisherige Datenstand bleibt bestehen.');}
    raw=encoded;data=valid;problem='';return core.clone(data);
  }
  function backup(){
    if(!canRead)throw new Error(unreadable);
    if(hasChanged())throw new Error(conflict);
    if(problem&&raw!==null)return {raw:true,content:raw};
    return {raw:false,content:JSON.stringify(data,null,2)};
  }
  function hasChanged(){try{return canRead&&access().getItem(key)!==raw;}catch(e){return true;}}
  return {get data(){return core.clone(data)},get problem(){return problem},get rawAvailable(){return canRead&&raw!==null},save,backup,hasChanged,conflict};
}
return {create};
});
