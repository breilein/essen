(function(root,factory){const common=typeof module==='object'&&module.exports;const api=factory(common?require('./core.js'):root.MealCore,common?require('./sync-core.js'):root.MealSyncCore);if(common)module.exports=api;else root.MealRetention=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,S){
'use strict';
// Calendar-month cutoffs use the last valid day of the target month, not overflow
// (e.g. 31 May -> 28 February for three months). All comparisons are local dates.
function monthsBefore(today,months){
 if(!C.validDate(today))throw Error('Ungültiger Stichtag.');
 const d=C.date(today),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()-months);
 const last=new Date(d.getFullYear(),d.getMonth()+1,0,12).getDate();
 d.setDate(Math.min(day,last));return C.key(d);
}
function preview(raw,today){
 const data=C.validate(raw);let next=C.clone(data);
 const cutoffs={history:monthsBefore(today,12),plan:monthsBefore(today,3),shopping:C.add(today,-28)};
 const history=Object.keys(C.cookingHistory(data,today)).filter(d=>d<cutoffs.history);
 const archiveDates=[...new Set([...history,...Object.keys(data.cookSkipped).filter(d=>d<cutoffs.history)])].sort(),archiveStages=[];
 for(let i=0;i<archiveDates.length;i+=100){
   const before=i+100>=archiveDates.length?cutoffs.history:C.add(archiveDates[i+99],1);
   next=C.archiveUntil(next,before);archiveStages.push(before);
 }
 const planCandidates=new Set(Object.keys(data.plan).filter(d=>d<cutoffs.plan)),shopping=[];
 const protectedWeeks=[],protectPlan=new Set();
 const openWeeks=new Set();
 for(const [d,p] of Object.entries(data.plan)){
   if((C.shoppingMeal(p)||p.type==='baguette'&&p.baguetteStatus!=='stock')&&!['without','purchased'].includes(C.purchaseStatus(data,d)))openWeeks.add(C.monday(d));
 }
 for(const [w,list] of Object.entries(data.shopping)){
   if(C.add(w,6)>=cutoffs.shopping)continue; // the entire week must be older than four weeks
   if(Object.keys(list.extras).length||openWeeks.has(w)){protectedWeeks.push(w);continue;}
   shopping.push(w);
 }
 const protectedWeekSet=new Set(protectedWeeks);
 // Preserve original plan evidence for an unresolved old shopping week; otherwise
 // a later cleanup would incorrectly treat that week as completed.
 for(const d of planCandidates)if(protectedWeekSet.has(C.monday(d)))protectPlan.add(d);
 // Either both linked days are removed or both remain, including a week/month boundary.
 for(const [d,p] of Object.entries(data.plan))if(p.sourceDate){
   if(!planCandidates.has(d)||!planCandidates.has(p.sourceDate)||protectPlan.has(d)||protectPlan.has(p.sourceDate)){
     protectPlan.add(d);protectPlan.add(p.sourceDate);
   }
 }
 const plans=[...planCandidates].filter(d=>!protectPlan.has(d)).sort();
 const groups=[],removed=new Set(plans);
 for(const d of plans){
   const p=data.plan[d];
   if(p.sourceDate&&removed.has(p.sourceDate))continue;
   const group=['p:'+d],warm=C.add(d,1);
   if(removed.has(warm)&&data.plan[warm]?.sourceDate===d)group.push('p:'+warm);
   // Before a routine plan prune, preserve automatically derived cooking history.
   // Explicit user deletion of a plan does not use this path.
   const h=C.automaticCook(next,d,today);
   if(h){next.cooked[d]=h;group.push('h:'+d);}
   groups.push(group);
 }
 for(const d of plans)delete next.plan[d];
 let shoppingItems=0;
 for(const w of shopping){
   const list=data.shopping[w];
   for(const [prefix,key] of [['x','excluded'],['o','overrides']])for(const k of Object.keys(list[key])){
     groups.push([prefix+':'+w+':'+k]);shoppingItems++;
   }
   delete next.shopping[w];
 }
 return {today,cutoffs,next:C.validate(next),groups,archiveStages,counts:{history:archiveDates.length,plan:plans.length,shopping:shopping.length,shoppingItems,protectedWeeks:protectedWeeks.length,protectedPlans:[...planCandidates].filter(d=>protectPlan.has(d)).length}};
}
// Every group is independent. Linked plan pairs are atomic; unrelated groups can
// be combined into bounded protocol events. No recipes, preferences, imports or
// extras are ever touched. The outbox uses existing revision/acknowledgment logic.
function enqueue(meta,today,makeMeta){
 if(!meta||meta.pending.length||meta.base.conflicts.length)throw Error('Bitte zuerst alle Änderungen und Konflikte abgleichen.');
 const p=preview(meta.base.data,today);
 let archived=meta.base.data;
 const encoder=new TextEncoder(),events=[],slots=S.slots(meta.base.data),revisions={...meta.base.revisions};let batch=[],bytes=0;
 // Archive in bounded chronological transactions. Each stage depends on the
 // prior archive revision; no counter increment is re-applied after response loss.
 for(const before of p.archiveStages){
   const next=C.archiveUntil(archived,before),m=makeMeta(),id='retention-'+m.id;
   const e=S.validateEvent({...m,id,resolves:null,changes:S.diff(archived,next).map(ch=>({...ch,base:revisions[ch.key]??null}))});
   events.push(e);
   for(const ch of e.changes){revisions[ch.key]=id;if(ch.after===null)slots.delete(ch.key);else slots.set(ch.key,ch.after);}
   archived=next;
 }
 const changes=new Map(S.diff(archived,p.next).map(ch=>[ch.key,ch]));
 const flush=()=>{
   if(!batch.length)return;
   const m=makeMeta(),id='retention-'+m.id,keys=new Set(batch.map(ch=>ch.key));
   // Freeze only the same unaltered plan/history/exclusion snapshot.
   // A concurrent archive or manual correction invalidates the prune.
   for(const ch of [...batch])if(ch.key.startsWith('p:')&&ch.after===null&&ch.before?.type==='cook'){
     for(const key of ['h:'+ch.key.slice(2),'n:'+ch.key.slice(2),'z:archive']){
       if(!keys.has(key)){const value=slots.get(key)??null;batch.push({key,before:value,after:value});keys.add(key);}
     }
   }
   // Recheck the plan for each shopping week against the exact (possibly
   // already pruned) prefix. A concurrent change of purchase status causes
   // a conflict rather than silently deleting its old pantry/override data.
   for(const week of new Set(batch.filter(ch=>['x','o'].includes(ch.key[0])).map(ch=>ch.key.slice(2,12))))for(let i=0;i<7;i++){
     const key='p:'+C.add(week,i);
     if(!keys.has(key)){const value=slots.get(key)??null;batch.push({key,before:value,after:value});keys.add(key);}
   }
   const e=S.validateEvent({...m,id,resolves:null,changes:batch.map(ch=>({...ch,base:revisions[ch.key]??null}))});
   events.push(e);
   for(const ch of e.changes){revisions[ch.key]=id;if(ch.after===null)slots.delete(ch.key);else slots.set(ch.key,ch.after);}
   batch=[];bytes=0;
 };
 for(const group of p.groups){
   const part=group.map(k=>{const ch=changes.get(k);if(!ch||!['h','p','x','o'].includes(k[0])||ch.after!==null&&!(k[0]==='h'&&ch.before===null&&ch.after.source==='auto'))throw Error('Ungültige Bereinigung.');changes.delete(k);return ch;});
   const size=encoder.encode(JSON.stringify(part)).length;
   if(batch.length&&(bytes+size>180000||batch.length+part.length>240||(['x','o'].includes(part[0].key[0])&&new Set(batch.filter(ch=>['x','o'].includes(ch.key[0])).map(ch=>ch.key.slice(2,12))).size>=24)))flush();
   batch.push(...part);bytes+=size;
 }
 flush();if(changes.size)throw Error('Bereinigung enthält nicht ausdrücklich geprüfte Änderungen.');
 if(!events.length)return {meta,preview:p,eventIds:[]};
 if(events.length>1000||meta.count-(meta.archiveCount??0)+events.length>S.WRITE_LIMIT||meta.count+events.length>S.MAX_TOTAL_EVENTS-20)throw Error('Nicht genügend Protokollkapazität. Bitte zuerst die Sicherung und den Checkpoint prüfen.');
 const updated=S.validateMeta({...meta,pending:events});
 const projected=S.project(updated);
 if(projected.conflicts.length||!S.eq(S.diff(projected.data,p.next),[]))throw Error('Bereinigung ergibt nicht den geprüften Datenstand.');
 return {meta:updated,preview:p,eventIds:events.map(e=>e.id)};
}
return {monthsBefore,preview,enqueue};
});
