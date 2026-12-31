(function(root){
'use strict';
const C=root.MealCore,Q=root.MealShoppingCore,F=root.MealFood,$=id=>document.getElementById(id);
function create({getState,getWeek,changeWeek,save,announce,id,getSync,isActive=()=>true}){
 const dateFmt=new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'short',year:'numeric'});
 const shortDate=new Intl.DateTimeFormat('de-DE',{weekday:'short',day:'numeric',month:'numeric'});
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 let busy=false,editId=null,editWeek=null,lastToday=Q.shoppingStart(),ingredientEdit=null,bringBusy=false,bringReady=null;
 const PREF='wochenmenue-shopping-layout-v1';
 let layout={mode:'group',weeks:{}},drag=null,moveChoice=null,suppressGripClick=false;
 const DAYS_PREF='wochenmenue-shopping-days-v1';
 let selection={};const expandedGroups=new Set();
 try{const raw=JSON.parse(localStorage.getItem(DAYS_PREF)||'null');if(raw&&typeof raw==='object'&&!Array.isArray(raw))selection=Object.fromEntries(Object.entries(raw).filter(([w,v])=>C.validShoppingWeek(w)&&Array.isArray(v)).slice(-20).map(([w,v])=>[w,[...new Set(v.filter(x=>typeof x==='string'&&Array.from({length:13},(_,i)=>C.add(w,i)).includes(x)))]]));}catch(e){}
 let horizon=7;try{const n=Number(localStorage.getItem('wochenmenue-shopping-horizon-v1'));if([3,5,7].includes(n))horizon=n;}catch(e){}
 $('shopHorizon').value=String(horizon);$('shopHorizon').addEventListener('change',()=>{horizon=Number($('shopHorizon').value);try{localStorage.setItem('wochenmenue-shopping-horizon-v1',String(horizon));}catch(e){}render();});
 const selectedDays=week=>Object.hasOwn(selection,week)?selection[week]:null;
 function chooseDays(week,days){
   if(days===null)delete selection[week];else selection[week]=days;
   const keys=Object.keys(selection).sort();for(const key of keys.slice(0,Math.max(0,keys.length-20)))delete selection[key];
   try{localStorage.setItem(DAYS_PREF,JSON.stringify(selection));}catch(e){announce('Tagesauswahl konnte nur für diese Sitzung gemerkt werden.',true);}
   render();
 }
 try{const saved=JSON.parse(localStorage.getItem(PREF)||'null');if(saved&&['group','alpha','manual'].includes(saved.mode)&&saved.weeks&&typeof saved.weeks==='object'&&!Array.isArray(saved.weeks))layout={mode:saved.mode,weeks:Object.fromEntries(Object.entries(saved.weeks).filter(([w,v])=>/^\d{4}-\d{2}-\d{2}$/.test(w)&&v&&typeof v==='object'&&!Array.isArray(v)).slice(-20).map(([w,v])=>[w,{items:Array.isArray(v.items)?v.items.filter(k=>typeof k==='string').slice(0,2000):[],extras:Array.isArray(v.extras)?v.extras.filter(k=>typeof k==='string').slice(0,100):[]}]))};}catch(e){}
 $('shopSort').value=layout.mode;
 const order=(week,kind)=>Array.isArray(layout.weeks[week]?.[kind])?layout.weeks[week][kind].filter(k=>typeof k==='string'):[];
 function rememberLayout(){
   const weeks=Object.keys(layout.weeks).sort();for(const w of weeks.slice(0,Math.max(0,weeks.length-20)))delete layout.weeks[w];
   try{localStorage.setItem(PREF,JSON.stringify(layout));}catch(e){announce('Reihenfolge konnte nur für diese Sitzung gemerkt werden.',true);}
 }
 // A deliberate repeat purchase is valid only for this meal and this session.
 const repeated=new Map();
 function currentList(){
   const state=getState(),week=getWeek(),days=selectedDays(week);
   for(const [d,record] of repeated)if(record!==JSON.stringify(state.plan[d]))repeated.delete(d);
   const selected=days?.filter(d=>Q.defaultDay(state,d)||repeated.has(d))??null;
   const list=Q.calculateRange(state,week,new Date(),selected,horizon);
   return {...list,items:F.sort(list.items,layout.mode,x=>x.key,order(list.week,'items')),extras:F.sort(list.extras,layout.mode,x=>x.id,order(list.week,'extras'))};
 }
 function foodIcon(name){const icon=el('span','shop-food-icon',F.classify(name).emoji);icon.setAttribute('aria-hidden','true');return icon;}
 function groupHeading(parent,name,prior){
   const g=F.classify(name).group;
   if(g!==prior){const group=F.groups.find(x=>x.id===g);if(group)parent.append(el('h4','shop-group-title',group.emoji+' '+group.name));}
   return g;
 }
 function rows(kind){return [...$('shoppingView').querySelectorAll('[data-order-kind]')].filter(n=>n.dataset.orderKind===kind);}
 function moveWithin(kind,from,to,after=false){
   if(layout.mode!=='manual'||busy)return;
   const displayed=rows(kind),keys=displayed.map(n=>n.dataset.orderKey);
   if(!keys.includes(from)||!keys.includes(to)||from===to)return;
   const reordered=F.move(keys,from,to,after),list=currentList(),bucket=kind==='extras'?'extras':'items';
   const groups=Q.groupItems(list.items);
   const all=bucket==='extras'?list.extras.map(x=>x.id):groups.map(g=>g.items[0].key);
   const set=new Set(keys);let i=0;
   const week=layout.weeks[list.week]??={},next=all.map(k=>set.has(k)?reordered[i++]:k);week[bucket]=bucket==='extras'?next:next.flatMap(k=>groups.find(g=>g.items[0].key===k).items.map(x=>x.key));
   rememberLayout();render();rows(kind).find(n=>n.dataset.orderKey===from)?.querySelector('.shop-grip')?.focus({preventScroll:true});
 }
 function shift(kind,key,delta){
   const keys=rows(kind).map(n=>n.dataset.orderKey),i=keys.indexOf(key),to=keys[i+delta];if(i>=0&&to)moveWithin(kind,key,to,delta>0);
 }
 function clearDrag(){
   if(!drag)return;
   clearTimeout(drag.timer);cancelAnimationFrame(drag.raf);drag.row.classList.remove('shop-dragging');drag.target?.classList.remove('shop-drop-before','shop-drop-after');drag=null;
 }
 function pointTarget(d){
   const target=document.elementFromPoint(d.x,d.y)?.closest('[data-order-kind]');
   d.target?.classList.remove('shop-drop-before','shop-drop-after');
   d.target=target?.dataset.orderKind===d.kind&&target!==d.row?target:null;
   if(d.target){const b=d.target.getBoundingClientRect();d.after=d.y>b.top+b.height/2;d.target.classList.add(d.after?'shop-drop-after':'shop-drop-before');}
 }
 function dragFrame(){
   if(!drag?.active)return;
   const y=drag.y,edge=85;
   if(y<edge)window.scrollBy(0,-Math.min(18,edge-y));
   else if(y>window.innerHeight-110)window.scrollBy(0,Math.min(18,y-(window.innerHeight-110)));
   pointTarget(drag);drag.raf=requestAnimationFrame(dragFrame);
 }
 function startDrag(){
   if(!drag||drag.active)return;drag.active=true;drag.row.classList.add('shop-dragging');drag.raf=requestAnimationFrame(dragFrame);
 }
 function grip(row,kind,key,name){
   row.dataset.orderKind=kind;row.dataset.orderKey=key;
   const b=el('button','shop-grip','☰');b.type='button';b.disabled=busy;b.setAttribute('aria-label',name+' verschieben');b.title='Ziehen oder antippen für Auf/Ab';
   b.addEventListener('contextmenu',e=>e.preventDefault());
   b.addEventListener('pointerdown',e=>{
     if(busy||e.button!==0||!e.isPrimary)return;
     clearDrag();suppressGripClick=false;
     drag={row,kind,key,id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,touch:e.pointerType!=='mouse',active:false,target:null};
     try{b.setPointerCapture(e.pointerId);}catch(err){}
     if(drag.touch)drag.timer=setTimeout(startDrag,320);
   });
   b.addEventListener('pointermove',e=>{
     if(drag?.id!==e.pointerId)return;drag.x=e.clientX;drag.y=e.clientY;
     if(!drag.active&&Math.hypot(drag.x-drag.sx,drag.y-drag.sy)>7){
       if(drag.touch){suppressGripClick=true;clearDrag();return;}startDrag();
     }
     if(drag?.active){e.preventDefault();pointTarget(drag);}
   });
   b.addEventListener('pointerup',e=>{
     if(drag?.id!==e.pointerId)return;
     const d=drag;if(d.active){suppressGripClick=true;pointTarget(d);}const target=d.target?.dataset.orderKey;clearDrag();if(d.active&&target)moveWithin(kind,key,target,d.after);
   });
   for(const event of ['pointercancel','lostpointercapture'])b.addEventListener(event,()=>{if(drag?.row===row)clearDrag();});
   b.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();shift(kind,key,e.key==='ArrowUp'?-1:1);}});
   b.addEventListener('click',e=>{if(suppressGripClick&&e.detail!==0){suppressGripClick=false;return;}suppressGripClick=false;moveChoice={kind,key};$('shopMoveName').textContent=name;const keys=rows(kind).map(n=>n.dataset.orderKey),i=keys.indexOf(key);$('shopMoveUp').disabled=i<=0;$('shopMoveDown').disabled=i<0||i>=keys.length-1;$('shopMoveDialog').showModal();});
   return b;
 }
 for(const [button,delta] of [['shopMoveUp',-1],['shopMoveDown',1]])$(button).addEventListener('click',()=>{const choice=moveChoice;$('shopMoveDialog').close();if(choice)shift(choice.kind,choice.key,delta);});
 $('shopSort').addEventListener('change',()=>{layout.mode=$('shopSort').value;rememberLayout();render();});

 const error=message=>{$('shopExtraError').textContent=message;$('shopExtraError').hidden=!message;};
 function renderDaySelection(list){
   const container=$('shopDays');container.replaceChildren();
   const names={cook:'🍳',warm:'♨️ Aufwärmen',out:'🍽️ Auswärts',baguette:'🥖 Baguette',free:'➖ Kein Kochtag'};
   const state=getState();
   for(const day of list.dates){
     const p=state.plan[day],r=p?.recipeId&&state.recipes.find(x=>x.id===p.recipeId);
     const selectable=list.eligible.includes(day),label=el('label','shop-day'+(!selectable?' unavailable':''));
     const check=el('input');check.type='checkbox';check.checked=list.selectedDays.includes(day);check.disabled=busy||!selectable;check.dataset.shopFocus='day:'+day;check.dataset.day=day;
     const text=el('span','shop-day-label'),dayText=shortDate.format(C.date(day));
     text.append(el('strong','',dayText),el('span','',!p?'⚠️ Noch offen':p.type==='cook'?'🍳 '+(r?.name||'Gericht fehlt')+(!r?.ingredients.length?' · ⚠️ Zutaten fehlen':''):p.type==='baguette'?names.baguette+(p.text&&p.text!=='Baguette'?' · '+p.text:'')+' · '+(C.mealStatus.baguette.options[p.baguetteStatus]||'Kaufstatus offen'):p.type==='warm'?names.warm+(r?' · '+r.name:''):p.type==='out'?names.out+(p.text?' · '+p.text:'')+(p.reservationStatus?' · '+C.mealStatus.out.options[p.reservationStatus]:''):(names[p.type]||'Kein Kochtag')+(p.text?' · '+p.text:'')));
     if(C.shoppingMeal(p))text.lastChild.textContent+=' · '+C.purchaseLabels[C.purchaseStatus(state,day)];
     check.setAttribute('aria-label',dayText+' '+text.lastChild.textContent);
     check.addEventListener('change',()=>{
       const set=new Set(selectedDays(list.week)??list.selectedDays);
       if(check.checked){
         set.add(day);
         if(!Q.defaultDay(state,day))repeated.set(day,JSON.stringify(p));
       }else{set.delete(day);repeated.delete(day);}
       chooseDays(list.week,[...set]);
     });
     label.append(check,text);container.append(label);
   }
   $('shopAllDays').disabled=busy||!list.eligible.length||list.eligible.length===list.selectedDays.length;
   $('shopNoDays').disabled=busy||!list.selectedDays.length;
 }
 $('shopAllDays').addEventListener('click',()=>{
   const list=currentList(),state=getState();
   const extra=list.eligible.filter(d=>!Q.defaultDay(state,d));
   if(!extra.length){chooseDays(getWeek(),null);return;}
   for(const d of extra)repeated.set(d,JSON.stringify(state.plan[d]));
   chooseDays(list.week,list.eligible);
 });
 $('shopNoDays').addEventListener('click',()=>chooseDays(getWeek(),[]));
 function render(){
   if(drag?.active)suppressGripClick=true;clearDrag();
   $('shopManualHint').hidden=layout.mode!=='manual';
   const start=Q.shoppingStart();
   if(start!==lastToday&&$('shopBringDialog').open&&!bringReady)bringMessage('Einkaufstage wurden aktualisiert.');
   lastToday=start;
   const list=currentList(),active=list.items.filter(x=>!x.excluded),excluded=list.items.length-active.length,unknown=active.filter(x=>x.unknown).length;
   const week=C.isoWeek(list.week),focus=document.activeElement?.dataset.shopFocus;
   $('shopWeekLabel').textContent='KW '+week.week+' · '+week.year;
   $('shopWeekDates').textContent=list.dates.length?dateFmt.format(C.date(list.dates[0]))+' – '+dateFmt.format(C.date(list.dates.at(-1))):'Vergangene Woche';
   renderDaySelection(list);
   $('shopSummary').replaceChildren(el('strong','',Q.articleGroups(list).length+' Artikel zum Einkauf'),el('span','',list.cooks+' '+(list.cooks===1?'Kochtag':'Kochtage')+' ausgewählt'));
   const warnings=$('shopWarnings');warnings.replaceChildren();
   if(list.pastWeek)warnings.append(el('p','','Diese Woche ist vergangen. Ihre Einkäufe werden nicht mehr angezeigt. Der Wochenplan bleibt erhalten.'));
   if(list.pendingBaguette.length)warnings.append(el('p','','Baguette-Kaufstatus offen: '+list.pendingBaguette.map(d=>shortDate.format(C.date(d))).join(', ')+'. Bitte im Wochenplan auswählen.'));
   if(list.open.length)warnings.append(el('p','','Ausgewählte Tage noch offen: '+list.open.map(day=>shortDate.format(C.date(day))).join(', ')+'. Die Liste kann unvollständig sein.'));
   if(list.missing.length){
     warnings.append(el('p','','Für diese Kochtage fehlen Zutaten:'));
     const ul=el('ul');for(const m of list.missing)ul.append(el('li','',shortDate.format(C.date(m.day))+': '+m.name));warnings.append(ul);
   }
   if(active.some(x=>x.quantityStale))warnings.append(el('p','','Berechnete Mengen haben sich geändert. Bitte angepasste Artikel mit Prüfhinweis kontrollieren.'));
   if(unknown)warnings.append(el('p','',unknown+' '+(unknown===1?'Zutat hat':'Zutaten haben')+' offene Mengen – bitte prüfen.'));
   warnings.hidden=warnings.childElementCount===0;
   $('shopCopy').disabled=busy||!active.length&&!list.extras.length;
   let pending=false;try{pending=!!getSync()?.bring.pending();}catch(e){pending=true;}
   $('bringPendingBanner').hidden=!pending;$('shopBring').disabled=busy||list.pastWeek&&!pending;
   $('shopExtraAdd').disabled=busy||list.pastWeek||list.extras.length>=100;
   $('shopExtraAddBottom').disabled=$('shopExtraAdd').disabled;$('shopBringBottom').disabled=$('shopBring').disabled;$('shopSort').disabled=busy;$('shopHorizon').disabled=busy;
   for(const name of ['shopPrev','shopNext','shopToday'])$(name).disabled=busy;
   $('shopReset').hidden=list.pastWeek||!list.weeks.some(w=>Object.keys(getState().shopping[w]?.excluded||{}).length);
   $('shopReset').disabled=busy;
   const items=$('shopItems');items.replaceChildren();
   if(!list.items.length)items.append(el('p','empty-state',list.cooks?'Noch keine berechenbaren Zutaten. Ergänze sie in den Gerichten.':'Keine Einkaufszutaten für die ausgewählten Tage.'));
   // Active rows first; hidden-by-stock rows remain visible and can be restored.
   let priorGroup=null,stockHeader=false;
   function renderItem(item,parent,component=false){
     const label=el('div',(component?'shop-component':'shop-row')+(item.excluded?' stocked':'')),check=el('input',component?'shop-component-check':'shop-check');
     check.type='checkbox';check.checked=!item.excluded;check.disabled=busy;check.dataset.shopFocus=item.key;
     check.setAttribute('aria-label','Einkaufen: '+item.name+' · '+Q.quantity(item.amount,item.unit,item.unknown));
     const info=el('span','shop-info');
     info.append(el('strong',component?'shop-component-name':'shop-name',component?item.name+' · '+Q.quantity(item.amount,item.unit,item.unknown):item.name));
     if(!component)info.append(el('span','shop-quantity',Q.quantity(item.amount,item.unit,item.unknown)));
     if(item.override)info.append(el('span','shop-tag','Angepasst · Original: '+item.originalName));
     if(item.quantityStale)info.append(el('span','shop-tag shop-review','Manuelle Menge prüfen – neu berechnet'));
     if(item.excluded)info.append(el('span','shop-tag','Vorrat reicht'));
     if(item.changed)info.append(el('span','shop-tag shop-review','Auswahl oder Menge geändert – erneut prüfen'));
     const sources=el('span','shop-sources');
     for(const source of item.sources){
       const day=shortDate.format(C.date(source.day)),detail=el('span','shop-source');
       const full=day+' · '+source.name;detail.title=full;detail.setAttribute('aria-label',full);
       detail.append(el('strong','shop-source-day',day),el('span','shop-source-name',Q.shortRecipeName(source.name)));
       sources.append(detail);
     }
     info.append(sources);
     const edit=el('button','shop-edit','✎');edit.type='button';edit.disabled=busy;edit.dataset.shopFocus='edit:'+item.key;edit.setAttribute('aria-label','Einkaufsartikel bearbeiten: '+item.name);
     edit.addEventListener('click',()=>openIngredient(item.key));
     info.addEventListener('click',()=>{if(!busy)check.click();});
     label.append(check);if(!component)label.append(foodIcon(item.name));label.append(info,edit);if(!component&&layout.mode==='manual')label.append(grip(label,item.excluded?'stock':'active',item.key,item.name));parent.append(label);
     check.addEventListener('change',()=>mutate(()=>Q.setRangeExcluded(getState(),list,[item],!check.checked)));
   }
   const groups=Q.groupItems(list.items).map(g=>({...g,stock:g.items.every(x=>x.excluded)}));
   for(const group of [...groups.filter(g=>!g.stock),...groups.filter(g=>g.stock)]){
     if(group.stock&&!stockHeader){items.append(el('h4','shop-group-title','Vorräte'));stockHeader=true;}
     if(!group.stock&&layout.mode==='group')priorGroup=groupHeading(items,group.name,priorGroup);
     if(group.items.length===1){renderItem(group.items[0],items);continue;}
     const box=el('div','shop-food-group'+(group.stock?' stocked':'')),top=el('div','shop-row shop-group-row'),check=el('input','shop-check'),info=el('div','shop-info');
     const activeParts=group.items.filter(x=>!x.excluded),parts=Q.articleAmounts(activeParts.length?activeParts:group.items);
     check.type='checkbox';check.checked=activeParts.length>0;check.indeterminate=activeParts.length>0&&activeParts.length<group.items.length;check.disabled=busy||group.items.some(x=>x.quantityStale);check.dataset.shopFocus='group:'+group.key;check.setAttribute('aria-label','Einkaufen: '+group.name+' – alle Teilmengen');
     info.append(el('strong','shop-name',group.name),el('span','shop-quantity',Q.articleQuantity(parts)));
     if(group.items.some(x=>x.quantityStale||x.changed))info.append(el('span','shop-tag shop-review','Mengen prüfen'));
     if(group.stock)info.append(el('span','shop-tag','Vorrat reicht'));
     else if(activeParts.length<group.items.length)info.append(el('span','shop-tag','Teilmenge als Vorrat markiert'));
     top.append(check,foodIcon(group.name),info);
     if(layout.mode==='manual')top.append(grip(box,group.stock?'stock':'active',group.items[0].key,group.name));
     const details=el('details','shop-group-details'),summary=el('summary','','Teilbeträge, Quellen & bearbeiten'),expandKey=list.week+':'+group.key;
     details.open=expandedGroups.has(expandKey);details.addEventListener('toggle',()=>{if(!details.isConnected)return;if(details.open)expandedGroups.add(expandKey);else expandedGroups.delete(expandKey);});
     details.append(summary);for(const item of group.items)renderItem(item,details,true);
     box.append(top,details);items.append(box);
     check.addEventListener('change',()=>mutate(()=>Q.setRangeExcluded(getState(),list,group.items,!check.checked)));
   }
   if(excluded)items.append(el('p','hint',excluded+' '+(excluded===1?'Zutat als Vorrat markiert':'Zutaten als Vorrat markiert')+'.'));
   const extras=$('shopExtras');extras.replaceChildren();
   if(!list.extras.length)extras.append(el('p','empty-state',list.pastWeek?'Woche abgeschlossen.':'Noch keine Zusatzartikel.'));
   priorGroup=null;
   for(const item of list.extras){
     if(layout.mode==='group')priorGroup=groupHeading(extras,item.name,priorGroup);
     const btn=el('button','shop-extra-row');btn.type='button';btn.disabled=busy;btn.dataset.shopFocus='extra:'+item.id;btn.setAttribute('aria-label','Zusatzartikel bearbeiten: '+item.name);
     const info=el('span','shop-info');info.append(el('strong','shop-name',item.name));
     if(item.amount!==null||item.unit)info.append(el('span','shop-quantity',Q.quantity(item.amount,item.unit)));
     btn.append(foodIcon(item.name),info,el('span','row-action','›'));btn.addEventListener('click',()=>openExtra(item.id));
     if(layout.mode==='manual'){const shell=el('div','shop-extra-shell');shell.append(btn,grip(shell,'extras',item.id,item.name));extras.append(shell);}else extras.append(btn);
   }
   if($('shopBringDialog').open)renderBring();
   if($('shopCopyDialog').open)$('shopCopyText').value=Q.exportText(list);
   if(focus&&!busy&&!$('shoppingView').hidden){const match=[...$('shoppingView').querySelectorAll('[data-shop-focus]')].find(x=>x.dataset.shopFocus===focus);match?.focus({preventScroll:true});}
 }
 async function mutate(fn){
   if(busy)return false;
   busy=true;
   // Disable current controls without replacing the focused checkbox before saving.
   $('shoppingView').querySelectorAll('button,input').forEach(n=>{n.disabled=true;});
   const modalControls=[...document.querySelectorAll('#shopExtraDialog button,#shopExtraDialog input,#shopEditDialog button,#shopEditDialog input')];modalControls.forEach(n=>{n.disabled=true;});
   try{await save(fn());return true;}catch(e){announce(e.message,true);return false;}finally{busy=false;modalControls.forEach(n=>{n.disabled=false;});editFields();render();}
 }
 function editError(msg){$('shopEditError').textContent=msg;$('shopEditError').hidden=!msg;}
 function editFields(){const auto=$('shopEditAuto').checked;$('shopEditAmount').disabled=auto||busy;$('shopEditUnit').disabled=auto||busy;}
 function editAmount(v){return v===null?'':new Intl.NumberFormat('de-DE',{maximumFractionDigits:6,useGrouping:false}).format(v);}
 function openIngredient(key){
   const list=currentList(),item=list.items.find(x=>x.key===key);if(!item)return;
   ingredientEdit={week:item.sourceWeek,key:item.sourceKey,signature:item.signature,basis:item.basis,days:list.selectedDays};
   $('shopEditOriginal').textContent='Aus dem Wochenplan: '+item.originalName+' · '+Q.quantity(item.originalAmount,item.originalUnit,item.originalUnknown);
   $('shopEditName').value=item.name;
   $('shopEditAuto').checked=!item.override||item.override.basis===null||item.quantityStale;
   $('shopEditAmount').value=editAmount(item.amount);$('shopEditUnit').value=item.unit;
   $('shopEditReset').hidden=!item.override;editFields();editError('');$('shopEditDialog').showModal();$('shopEditName').focus();
 }
 $('shopEditAuto').addEventListener('change',editFields);
 $('shopEditForm').addEventListener('submit',async e=>{
   e.preventDefault();if(!ingredientEdit||busy)return;editError('');
   try{
     const {week,key,signature,basis,days}=ingredientEdit,auto=$('shopEditAuto').checked;
     const item=C.validateOverride({name:$('shopEditName').value,amount:auto?null:C.parseAmount($('shopEditAmount').value),unit:auto?'':$('shopEditUnit').value,basis:auto?null:basis});
     if(await mutate(()=>Q.setOverride(getState(),week,key,signature,item,Q.shoppingStart(),days))){$('shopEditDialog').close();announce('Einkaufsartikel angepasst.');}else editError('Änderung nicht gespeichert. Bitte erneut öffnen und prüfen.');
   }catch(e){editError(e.message);}
 });
 $('shopEditReset').addEventListener('click',async()=>{
   if(!ingredientEdit||busy)return;
   const {week,key,signature,days}=ingredientEdit;
   if(await mutate(()=>Q.setOverride(getState(),week,key,signature,null,Q.shoppingStart(),days))){$('shopEditDialog').close();announce('Original wiederhergestellt.');}else editError('Änderung nicht gespeichert. Bitte erneut öffnen.');
 });
 $('shopEditDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 function openExtra(itemId){
   if(currentList().pastWeek)return;
   editWeek=getWeek();editId=itemId;
   const existing=itemId?getState().shopping[editWeek]?.extras[itemId]:null;
   if(itemId&&!existing){announce('Der Zusatzartikel ist nicht mehr vorhanden.',true);return;}
   $('shopExtraTitle').textContent=existing?'Zusatzartikel bearbeiten':'Zusatzartikel hinzufügen';
   $('shopExtraName').value=existing?.name||'';$('shopExtraAmount').value=existing?.amount??'';$('shopExtraUnit').value=existing?.unit||'';
   $('shopExtraDelete').hidden=!existing;error('');$('shopExtraDialog').showModal();renderFood();$('shopExtraName').focus();
 }
 function renderFood(){
   const matches=F.search($('shopExtraName').value),container=$('shopFoodSuggestions');container.replaceChildren();container.hidden=!matches.length;
   $('shopFoodCount').textContent=matches.length?matches.length+' Vorschläge · freie Eingabe möglich':'Kein passender Vorschlag – freie Eingabe möglich.';
   for(const item of matches){const button=el('button','',item.emoji+' '+item.name);button.type='button';button.dataset.food=item.name;button.addEventListener('click',()=>{$('shopExtraName').value=item.name;container.hidden=true;$('shopFoodCount').textContent='Artikel ausgewählt. Menge optional.';$('shopExtraAmount').focus();});container.append(button);}
   container.scrollTop=0;
 }
 $('shopExtraName').addEventListener('input',renderFood);
 for(const id of ['shopExtraAdd','shopExtraAddBottom'])$(id).addEventListener('click',()=>openExtra(null));
 $('shopExtraForm').addEventListener('submit',async e=>{
   e.preventDefault();if(busy)return;error('');
   if(C.add(editWeek,6)<C.key(new Date())){error('Diese Einkaufswoche ist inzwischen vergangen.');return;}
   let item;try{item=C.validateExtra({name:$('shopExtraName').value,amount:C.parseAmount($('shopExtraAmount').value),unit:$('shopExtraUnit').value});}catch(e){error(e.message);return;}
   if(await mutate(()=>Q.saveExtra(getState(),editWeek,editId||id(),item))){$('shopExtraDialog').close();announce('Zusatzartikel gespeichert.');}
   else error('Speichern fehlgeschlagen. Prüfe den Datenstatus; Deine Eingabe bleibt erhalten.');
 });
 $('shopExtraDelete').addEventListener('click',async()=>{
   if(!editId||busy||!confirm('Diesen Zusatzartikel löschen?'))return;
   if(await mutate(()=>Q.saveExtra(getState(),editWeek,editId,null))){$('shopExtraDialog').close();announce('Zusatzartikel gelöscht.');}
 });
 $('shopExtraDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 $('shopReset').addEventListener('click',async()=>{
   if(!confirm('Alle Vorratsmarkierungen der angezeigten Einkaufswochen zurücksetzen? Die Zutaten stehen anschließend wieder auf der Einkaufsliste.'))return;
   await mutate(()=>currentList().weeks.reduce((state,w)=>Q.clearExcluded(state,w),getState()));
 });
 $('shopPrev').addEventListener('click',()=>changeWeek(-7));
 $('shopNext').addEventListener('click',()=>changeWeek(7));
 $('shopToday').addEventListener('click',()=>changeWeek(0));
 function selectText(){$('shopCopyText').focus();$('shopCopyText').select();$('shopCopyText').setSelectionRange(0,$('shopCopyText').value.length);}
 $('shopSelectText').addEventListener('click',selectText);
 $('shopCopy').addEventListener('click',async()=>{
   const value=Q.exportText(currentList());
   if(!value)return;
   try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(value);announce('Einkaufsliste kopiert.');}
   catch(e){$('shopCopyText').value=value;$('shopCopyDialog').showModal();selectText();}
 });
 function bringMessage(message){$('shopBringMessage').textContent=message;}
 const bridge=()=>getSync()?.bring;
 function bringDays(list){return list.selectedDays.filter(d=>C.shoppingMeal(getState().plan[d]));}
 function bringSnapshot(list){return JSON.stringify([list.week,list.extras,root.MealBringCore.ingredientLines(list),list.selectedDays,bringDays(list).map(d=>{const {purchaseStatus,...p}=getState().plan[d];return [d,p];})]);}
 async function markTransferred(list){
   const dates=bringDays(list);
   await save(C.markBringDays(getState(),dates));
   for(const d of dates)repeated.delete(d);
   render();
 }
 function renderBring(){
   const list=currentList(),lines=root.MealBringCore.ingredientLines(list),kw=C.isoWeek(list.week),api=bridge();
   let pending=null,broken=false;
   try{pending=api?.pending();}catch(e){bringMessage(e.message);broken=true;}
   const connected=!!getSync()?.bringReady(),stale=list.items.some(x=>x.quantityStale);
   $('shopBringText').value=lines.join('\n');
   $('shopBringInfo').textContent=lines.length+' benötigte Artikel · KW '+kw.week+' · '+kw.year+(list.items.some(x=>!x.excluded&&x.unknown)||list.extras.some(x=>x.amount===null)?' · Offene Mengen bitte in Bring! prüfen.':'')+(Q.articleGroups(list).some(g=>g.parts.length>1)?' · Zusammengesetzte Mengen und Einheiten in Bring! besonders prüfen.':'');
   $('shopBringConnect').hidden=connected;$('shopBringConnect').disabled=bringBusy;
   $('shopBringPrepare').hidden=!!pending;$('shopBringPrepare').disabled=bringBusy||!connected||!lines.length||stale||broken;
   $('shopBringMarkEmpty').hidden=!!pending||!!lines.length||!bringDays(list).some(d=>!['purchased','sent'].includes(C.purchaseStatus(getState(),d)));$('shopBringMarkEmpty').disabled=bringBusy;
   const finishable=!!pending?.extraTransfer?.opened&&!pending.test;
   $('shopBringComplete').hidden=!finishable;$('shopBringComplete').disabled=bringBusy||!connected;
   $('shopBringCleanup').hidden=!pending;$('shopBringCleanup').disabled=bringBusy||!connected;
   $('shopBringCleanup').textContent=finishable?'Import abbrechen / Datei löschen (Zusatzartikel behalten)':'Übergabedatei löschen';
   $('shopBringPending').hidden=!pending;
   $('shopBringRecovery').hidden=!pending;$('shopBringForgot').disabled=bringBusy||!connected;
   const validReady=!!pending&&!pending.test&&!!bringReady&&bringReady.fileId===pending.id&&bringReady.snapshot===bringSnapshot(list);
   $('shopBringOpen').hidden=!validReady||bringBusy;$('shopBringOpen').href=validReady?bringReady.url:'#';
   if(pending)$('shopBringPending').textContent='Separate Datei: '+root.MealBringCore.filename(pending)+'. Nach der Übernahme bitte löschen. Bei geschlossener App/fehlender Anmeldung ist keine automatische Bereinigung garantiert.';
   if(pending?.test&&!bringBusy&&!$('shopBringMessage').textContent)bringMessage('Eine alte Beispiel-Übergabedatei ist noch offen. Bitte zuerst löschen; danach kannst Du die echten Artikel übergeben.');
   if(!pending&&!connected&&!bringBusy&&!broken&&!$('shopBringMessage').textContent)bringMessage('Bitte zuerst mit Google verbinden, um die echten Artikel bereitzustellen.');
   if(!pending&&stale&&!bringBusy)bringMessage('Bitte zuerst die angepassten Mengen mit Prüfhinweis kontrollieren.');
   if(pending&&bringReady&&!validReady)bringMessage('Die Einkaufsliste hat sich seit der Bereitstellung geändert. Bitte alte Datei löschen und neu bereitstellen.');
   $('bringPendingBanner').hidden=!pending&&!broken;
 }
 async function runBring(fn){
   if(bringBusy)return;bringBusy=true;renderBring();
   try{await fn();}catch(e){bringMessage(e.message);}finally{bringBusy=false;renderBring();}
 }
 async function prepareBring(){
   const list=currentList(),lines=root.MealBringCore.ingredientLines(list),snapshot=bringSnapshot(list);
   if(!lines.length)return;
   if(!confirm(('Die '+lines.length+' ausgewählten Einkaufsartikel')+' als separate Drive-Datei mit Linkfreigabe bereitstellen? Personen mit dem Link können die Datei bis zum Löschen abrufen. Eure gemeinsame Tabelle bleibt privat.'))return;
   bringMessage('Übergabedatei wird vorbereitet …');bringReady=null;
   await runBring(async()=>{
     const result=await bridge().prepare(list);
     bringReady={...result,snapshot,fileId:bridge().pending()?.id};
     bringMessage('Datei vorbereitet. Öffne den Bring!-Rezeptimport und prüfe die Zutaten. Danach zurückkehren und Import abschließen.');
   });
 }
 for(const id of ['shopBring','shopBringBottom'])$(id).addEventListener('click',()=>{bringMessage('');renderBring();$('shopBringDialog').showModal();});
 $('shopBringConnect').addEventListener('click',()=>runBring(async()=>{await getSync().connect();bringMessage(getSync().bringReady()?'Google verbunden.':'Bitte Google-Anmeldung prüfen.');}));
 $('shopBringPrepare').addEventListener('click',()=>prepareBring());
 $('shopBringOpen').addEventListener('click',e=>{
   if(bringBusy||!bringReady||bringReady.fileId!==bridge().pending()?.id||!bringReady.fileId){e.preventDefault();return;}
   const list=currentList();if(bringReady.snapshot!==bringSnapshot(list)){e.preventDefault();renderBring();return;}
   bringMessage('Bring! öffnet sich, falls der Import akzeptiert wird. Dort Artikel prüfen und hinzufügen. Danach hier die Datei löschen.');
   // Do not immediately revoke the file: Bring!'s backend still needs to read it.
   const {url,fileId}=bringReady;e.preventDefault();const launch=el('a');launch.href=url;launch.target='_blank';launch.rel='noopener noreferrer';launch.click();bringReady=null;
   void runBring(async()=>{
     await bridge().markOpened(fileId);
     await markTransferred(list);
     bringMessage(list.extras.length?'Übergabe gestartet. Füge die Artikel in Bring! hinzu und bestätige anschließend hier den erfolgreichen Import.':'Übergabe gestartet. Bitte in Bring! prüfen und danach hier die Datei löschen.');
   });
 });
 $('shopBringMarkEmpty').addEventListener('click',()=>{const list=currentList();if(root.MealBringCore.ingredientLines(list).length||!bringDays(list).length)return;if(confirm('Es werden keine Artikel übertragen. Ausgewählte Tage trotzdem als bereits bei bring! markieren?'))void runBring(async()=>{await markTransferred(list);bringMessage('Einkaufsstatus gespeichert. Keine Artikel übertragen.');});});
 async function cleanupBring(automatic=false){
   await runBring(async()=>{
     bringMessage('Übergabedatei wird gelöscht …');
     await bridge().cleanup();
     bringReady=null;
     bringMessage(automatic?'Alte Übergabedatei wurde bereinigt. Nicht bestätigte Zusatzartikel bleiben erhalten.':'Übergabedatei wurde bereinigt. Zusatzartikel bleiben erhalten.');
   });
 }
 $('shopBringComplete').addEventListener('click',()=>runBring(async()=>{
   const pending=bridge().pending();
   if(!pending?.extraTransfer?.opened)return;
   bringMessage('Bestätigte Zusatzartikel werden entfernt und die Übergabedatei gelöscht …');
   const result=await bridge().finish(pending.id,async receipt=>{
     const {state,removed,changed}=root.MealBringCore.removeTransferredExtras(getState(),receipt);
     if(removed)await save(state);
     return {removed,changed};
   });
   bringReady=null;
   bringMessage('Import abgeschlossen. '+result.removed+' Zusatzartikel entfernt.'+(result.changed?' '+result.changed+' inzwischen geänderte Zusatzartikel bleiben erhalten.':''));
   render();
 }));
 $('shopBringCleanup').addEventListener('click',()=>cleanupBring());
 $('shopBringForgot').addEventListener('click',()=>{if(confirm('Hast Du diese separate Datei in Google Drive überprüft, die Linkfreigabe entfernt und sie endgültig gelöscht?'))runBring(async()=>{await bridge().forgetAfterManual();bringReady=null;bringMessage('Manuelle Bereinigung bestätigt.');});});
 $('shopBringDialog').addEventListener('cancel',e=>{if(bringBusy)e.preventDefault();});
 function checkCleanup(){
   if(bringBusy||!getSync()?.bringReady())return;
   try{if(bridge()?.expired())cleanupBring(true);}catch(e){if($('shopBringDialog').open)bringMessage(e.message);}
 }
 function refreshDate(){
   if(isActive()&&lastToday!==Q.shoppingStart())render();
 }
 root.addEventListener('focus',()=>{refreshDate();checkCleanup();if($('shopBringDialog').open)renderBring();});document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshDate();checkCleanup();if($('shopBringDialog').open)renderBring();}});
 setInterval(()=>{if(!document.hidden){refreshDate();checkCleanup();if($('shopBringDialog').open&&!bringBusy)renderBring();}},30000);
 return {render};
}
root.MealShoppingUI={create};
})(window);
