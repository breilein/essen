(function(){
'use strict';
const $=id=>document.getElementById(id);
const info=$('offlineInfo'), banner=$('updateBanner'), action=$('applyUpdate'), check=$('checkUpdate');
const secured=window.isSecureContext&&'serviceWorker' in navigator&&['https:','http:'].includes(location.protocol);
let registration,waiting,updating=false,hadController=false,activated=false,updateTimer;
function message(t){info.textContent=t}
function pending(worker){
  if(!worker||!navigator.serviceWorker.controller)return;
  waiting=worker;banner.hidden=false;action.hidden=false;action.disabled=false;
  $('updateText').textContent='Eine neue App-Version steht bereit. Deine lokal gespeicherten Daten bleiben erhalten.';
}
function activeStatus(){
  if(!navigator.serviceWorker.controller){
    message('Die Offline-Dateien werden vorbereitet. Bitte warte auf die Bestätigung.');
    return;
  }
  message('Offline-Cache bereit. Du kannst die App auch ohne Internet öffnen. Installiere sie über das Browsermenü, sofern noch nicht geschehen.');
}
if(!secured){
  message('Lokale Vorschau: Die PWA-Installation und der Offline-Cache stehen über HTTPS oder localhost zur Verfügung.');check.hidden=true;return;
}
hadController=!!navigator.serviceWorker.controller;
navigator.serviceWorker.addEventListener('controllerchange',()=>{
  clearTimeout(updateTimer);
  if(updating){location.reload();return;}
  if(hadController){
    activated=true;banner.hidden=false;action.hidden=false;action.disabled=false;action.textContent='App neu laden';
    $('updateText').textContent='Die neue App-Version wurde in einem anderen Fenster aktiviert. Lade diese Ansicht nach dem Speichern offener Eingaben neu.';
  }
  hadController=true;activeStatus();
});
action.addEventListener('click',()=>{
  if(activated){location.reload();return;}
  if(!waiting)return;
  updating=true;action.disabled=true;$('updateText').textContent='Die neue Version wird aktiviert …';
  waiting.postMessage({type:'ACTIVATE_UPDATE'});
  updateTimer=setTimeout(()=>{updating=false;action.disabled=false;$('updateText').textContent='Aktivierung nicht bestätigt. Bitte schließe die App und öffne sie erneut.';},12000);
});
check.addEventListener('click',async()=>{
  if(!registration){message('Der Offlinedienst ist noch nicht verfügbar.');return;}
  check.disabled=true;
  try{
    await registration.update();
    if(registration.waiting)pending(registration.waiting);
    else if(registration.installing)message('Aktualisierung wird geprüft. Bitte warte kurz.');
    else if(activated){message('Eine neue Version wurde aktiviert.');}
    else if(navigator.serviceWorker.controller)message('Keine weitere Aktualisierung gefunden. Offline-Cache bereit.');
    else message('Offline-Cache wird vorbereitet.');
  }catch(e){message('Die Aktualisierung konnte nicht geprüft werden. Der vorhandene Offline-Cache bleibt nutzbar, sofern er bereits bereit war.');}
  finally{check.disabled=false;}
});
navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  registration=reg;check.hidden=false;activeStatus();
  if(reg.waiting)pending(reg.waiting);
  function observe(worker){
    if(!worker)return;
    const examine=()=>{
      if(worker.state==='installed'&&navigator.serviceWorker.controller)pending(reg.waiting||worker);
      else if(worker.state==='activated')activeStatus();
      else if(worker.state==='redundant')message(navigator.serviceWorker.controller?'Die Aktualisierung konnte nicht vollständig geladen werden. Die bisherige Version bleibt aktiv.':'Die Offline-Dateien konnten nicht vollständig vorbereitet werden. Öffne die App bei bestehender Internetverbindung erneut.');
    };
    worker.addEventListener('statechange',examine);examine();
  }
  if(reg.installing)observe(reg.installing);
  reg.addEventListener('updatefound',()=>observe(reg.installing));
  navigator.serviceWorker.ready.then(activeStatus);
}).catch(()=>{
  message('Der Offline-Cache konnte nicht eingerichtet werden. Bitte prüfe die Website und die Verbindung.');check.hidden=true;
});
})();
