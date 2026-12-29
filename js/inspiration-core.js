(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.MealCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.MealInspiration=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
// Curated public references only; no copied recipe instructions, ingredient lists or images.
// IDs remain stable across releases. Do not reuse removed IDs for other recipes.
const rows=[
  ["paprika-haehnchen","Paprika-Sahne-Hähnchen","Fleisch & Geflügel","Fleisch","emmikochteinfach.de/paprika-sahne-haehnchen/"],
  ["haehnchen-curry","Hähnchen-Curry-Geschnetzeltes","Fleisch & Geflügel","Fleisch","emmikochteinfach.de/haehnchen-curry-geschnetzeltes/"],
  ["haehnchen-pilze","Hähnchengeschnetzeltes mit Pilzen","Fleisch & Geflügel","Fleisch","emmikochteinfach.de/haehnchengeschnetzeltes-mit-pilzen/"],
  ["puten-paprika","Putengeschnetzeltes mit Paprika-Rahmsoße","Fleisch & Geflügel","Fleisch","emmikochteinfach.de/putengeschnetzeltes-mit-paprika-rahmsosse/"],
  ["butter-chicken","Butter Chicken","Fleisch & Geflügel","Fleisch","emmikochteinfach.de/butter-chicken/"],
  ["frikadellen-gemuese","Frikadellen mit Erbsen und Möhren","Fleisch & Geflügel","Fleisch","www.gaumenfreundin.de/saftige-frikadellen-mit-gemuese/"],
  ["spitzkohl-hack","Spitzkohl-Hackfleisch-Pfanne","Fleisch & Geflügel","Fleisch","www.gaumenfreundin.de/spitzkohl-hackfleisch-pfanne/"],
  ["gefuellte-paprika","Gefüllte Paprika mit Hackfleisch","Fleisch & Geflügel","Fleisch","emmikochteinfach.de/gefuellte-paprika-mit-hackfleisch/"],
  ["kabeljau-ofen","Kabeljau aus dem Ofen","Fisch & Meeresfrüchte","Fisch","www.einfachkochen.de/rezepte/kabeljau-im-ofen-so-einfach-und-lecker"],
  ["pannfisch","Hamburger Pannfisch","Fisch & Meeresfrüchte","Fisch","www.einfachkochen.de/rezepte/hamburger-pannfisch-original-rezept"],
  ["fish-pie","Fisch unter Kartoffelhaube (Fish Pie)","Fisch & Meeresfrüchte","Fisch","www.einfachkochen.de/rezepte/fish-pie-feiner-fisch-unter-cremiger-kartoffel-haube"],
  ["lachs-ofengemuese","Lachs mit Ofengemüse","Fisch & Meeresfrüchte","Fisch","www.einfachkochen.de/rezepte/lachs-mit-gemuese-ganz-einfach-im-ofen-gebacken"],
  ["kabeljau-senf","Kabeljau in Senfsoße","Fisch & Meeresfrüchte","Fisch","www.einfachkochen.de/rezepte/kabeljau-senfsosse-leicht-und-lecker"],
  ["gnocchi-lachs","Gnocchi mit Lachs, Spinat und Zitronensoße","Fisch & Meeresfrüchte","Fisch","www.chefkoch.de/rezepte/3654391550078887/Gnocchi-Lachs-Pfanne-mit-Spinat-und-Zitronensosse.html"],
  ["thai-garnelen","Rotes Thai-Curry mit Garnelen","Fisch & Meeresfrüchte","Fisch","emmikochteinfach.de/rotes-thai-curry-rezept-ganz-einfach/"],
  ["gnocchi-gemuese","Gnocchi-Gemüse-Pfanne mit Frischkäse","Nudeln & Gnocchi","Nudeln","www.gaumenfreundin.de/gnocchi-gemuese-pfanne-mit-tomaten-und-zucchini/"],
  ["tortellini","One-Pot-Tortellini","Nudeln & Gnocchi","Nudeln","www.gaumenfreundin.de/one-pot-tortellini/"],
  ["spaghetti-kuerbis","Spaghetti mit Kürbissauce","Nudeln & Gnocchi","Nudeln","www.gaumenfreundin.de/spaghetti-mit-kuerbissauce/"],
  ["gnocchi-auflauf","Gnocchi-Auflauf mit Tomaten und Mozzarella","Nudeln & Gnocchi","Auflauf","www.gaumenfreundin.de/gnocchi-auflauf/"],
  ["linsen-bolo","Linsen-Bolognese","Nudeln & Gnocchi","Vegan","www.einfachkochen.de/rezepte/linsen-bolognese-das-vegane-blitzrezept"],
  ["lachs-nudelauflauf","Lachs-Nudel-Auflauf","Nudeln & Gnocchi","Auflauf","www.einfachkochen.de/rezepte/lachs-nudel-auflauf-das-beste-rezept"],
  ["nudeln-spinat-haehnchen","Nudeln mit Spinat und Hähnchen","Nudeln & Gnocchi","Nudeln","www.gaumenfreundin.de/spaghetti-mit-spinat-sahne-sosse/"],
  ["reispfanne","Reispfanne mit Gemüse","Kartoffeln & Reis","Reis & Getreide","emmikochteinfach.de/reispfanne-mit-gemuese/"],
  ["pilzrisotto","Pilzrisotto","Kartoffeln & Reis","Reis & Getreide","emmikochteinfach.de/pilzrisotto/"],
  ["nasi-goreng","Nasi Goreng (vegetarisch)","Kartoffeln & Reis","Reis & Getreide","emmikochteinfach.de/nasi-goreng/"],
  ["kartoffel-hack","Kartoffelauflauf mit Hackfleisch","Kartoffeln & Reis","Auflauf","emmikochteinfach.de/einfacher-kartoffelauflauf-mit-hackfleisch/"],
  ["blumenkohl-kartoffel","Blumenkohl-Kartoffel-Auflauf","Kartoffeln & Reis","Auflauf","emmikochteinfach.de/blumenkohlauflauf-mit-kartoffeln/"],
  ["kartoffel-zucchini","Kartoffel-Zucchini-Auflauf","Kartoffeln & Reis","Auflauf","emmikochteinfach.de/kartoffel-zucchini-auflauf/"],
  ["kartoffel-lauch","Kartoffel-Lauch-Auflauf","Kartoffeln & Reis","Auflauf","www.einfachkochen.de/rezepte/kartoffel-lauch-auflauf-soo-genial-einfach-cremig-wuerzig"],
  ["spargelrisotto","Risotto mit grünem Spargel","Kartoffeln & Reis","Reis & Getreide","emmikochteinfach.de/spargelrisotto"],
  ["kichererbsen-curry","Kichererbsen-Curry","Vegetarisch & vegan","Vegan","www.gaumenfreundin.de/kichererbsen-curry/"],
  ["gemuese-curry","Gemüse-Curry mit Kokosmilch","Vegetarisch & vegan","Vegan","www.gaumenfreundin.de/gemuese-curry/"],
  ["kuerbis-curry","Kürbis-Curry mit Kokosmilch","Vegetarisch & vegan","Vegan","www.gaumenfreundin.de/kuerbis-curry/"],
  ["cremige-kichererbsen","Cremige Kichererbsen (Marry Me Chickpeas)","Vegetarisch & vegan","Vegetarisch","www.gaumenfreundin.de/marry-me-chickpeas/"],
  ["chili-sin-carne","Chili sin Carne","Vegetarisch & vegan","Vegetarisch","www.einfachkochen.de/rezepte/chili-sin-carne-vegetarisch-wuerzig"],
  ["gemuesepfanne","Gemüsepfanne","Vegetarisch & vegan","Vegetarisch","www.gaumenfreundin.de/gemuesepfanne/"],
  ["shakshuka","Shakshuka – Eier in Tomatensoße","Vegetarisch & vegan","Vegetarisch","emmikochteinfach.de/shakshuka/"],
  ["linseneintopf","Linseneintopf","Suppen & Eintöpfe","Suppen & Eintöpfe","www.einfachkochen.de/rezepte/linseneintopf-klassisch-herzhaft"],
  ["tuerkische-linsensuppe","Türkische Linsensuppe","Suppen & Eintöpfe","Suppen & Eintöpfe","www.einfachkochen.de/rezepte/tuerkische-linsensuppe-das-beste-originalrezept"],
  ["kuerbis-linsen","Kürbis-Linsen-Suppe","Suppen & Eintöpfe","Suppen & Eintöpfe","www.einfachkochen.de/rezepte/kuerbis-linsen-suppe-einfaches-rezept-mit-kokosmilch-und-paprika"],
  ["gemuese-rind","Gemüseeintopf mit Rindfleisch","Suppen & Eintöpfe","Suppen & Eintöpfe","www.einfachkochen.de/rezepte/gemueseeintopf-mit-rindfleisch-nach-omas-original-rezept"],
  ["pasta-fagioli","Pasta e fagioli – Bohneneintopf mit Nudeln","Suppen & Eintöpfe","Suppen & Eintöpfe","www.einfachkochen.de/rezepte/pasta-e-fagioli-italienischer-klassiker-mit-bohnen"],
  ["cookit-perlcouscous","Hähnchen-Perlcouscous-Topf","Cookit","Fleisch","www.cookit-kitchen.de/rezepte/one-pot-haehnchen-perlcouscous-topf/"],
  ["cookit-sesam-haehnchen","Sesam-Hähnchen mit Gemüse","Cookit","Fleisch","www.cookit-kitchen.de/rezepte/sesam-haehnchen-mit-gemuese/"],
  ["cookit-huehnerfrikassee","Hühnerfrikassee mit Leipziger Allerlei","Cookit","Fleisch","www.cookit-kitchen.de/rezepte/huehnerfrikassee-mit-leipziger-allerlei/"],
  ["cookit-kartoffeleintopf","Gemüse-Kartoffel-Eintopf mit Würstchen","Cookit","Suppen & Eintöpfe","www.cookit-kitchen.de/rezepte/gemuese-kartoffeleintopf-mit-wuerstchen/"],
  ["cookit-lachs-couscous","Zitronen-Couscous mit Lachs","Cookit","Fisch","www.cookit-kitchen.de/rezepte/zitronen-couscous-mit-lachs/"],
  ["cookit-koettbullar","Köttbullar mit Kartoffelstampf","Cookit","Fleisch","www.cookit-kitchen.de/rezepte/koettbullar-mit-preiselbeeren-und-stampf/"],
  ["cookit-thai-curry","Gelbes Thai-Curry (vegan)","Cookit","Vegan","www.cookit-erleben.de/rezepte/vegetarische-rezepte/veganes-gelbes-curry"],
  ["cookit-kritharaki","Mediterranes Kritharaki mit Gemüse","Cookit","Vegetarisch","www.cookit-erleben.de/rezepte/vegetarische-rezepte/mediterranes-one-pot-kritharaki-mit-gemuese"]
];
const providers={'emmikochteinfach.de':'Emmi kocht einfach','gaumenfreundin.de':'Gaumenfreundin','einfachkochen.de':'Einfach Kochen','chefkoch.de':'Chefkoch','cookit-kitchen.de':'Cookit-Kitchen','cookit-erleben.de':'Cookit erleben'};
const catalog=Object.freeze(rows.map(([id,name,group,category,path])=>Object.freeze({id,name,group,category,url:'https://'+path,source:providers[new URL('https://'+path).hostname.replace(/^www\./,'')]})));
const groups=Object.freeze([...new Set(catalog.map(x=>x.group))]);
const sources=Object.freeze([...new Set(catalog.map(x=>x.source))].sort((a,b)=>a.localeCompare(b,'de')));
function canonicalUrl(value){
  if(!value||!C.safeUrl(value))return '';
  const u=new URL(value),host=u.hostname.toLowerCase().replace(/^www\./,'');
  const chef=host==='chefkoch.de'&&u.pathname.match(/^\/rezepte\/(\d+)(?:\/|$)/);
  if(chef)return host+'/rezepte/'+chef[1];
  for(const key of [...u.searchParams.keys()])if(/^utm_/i.test(key)||['cmpscreen','fbclid','gclid'].includes(key))u.searchParams.delete(key);
  u.searchParams.sort();
  return host+(u.port?'\x3a'+u.port:'')+u.pathname.replace(/\/+$/,'')+u.search;
}
const recipeId=idea=>'idea-'+idea.id;
function findExisting(idea,recipes){
  const key=canonicalUrl(idea.url);
  return recipes.find(r=>r.id===recipeId(idea))||recipes.find(r=>key&&canonicalUrl(r.sourceUrl)===key);
}
function searchable(value){return value.toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu,'').replace(/ß/g,'ss');}
function filter({query='',group='',source='',onlyNew=false}={},recipes=[]){
  const words=searchable(query.trim()).split(/\s+/).filter(Boolean);
  return catalog.filter(idea=>(!group||idea.group===group)&&(!source||idea.source===source)&&(!onlyNew||!findExisting(idea,recipes))&&words.every(word=>searchable([idea.name,idea.group,idea.category,idea.source].join(' ')).includes(word)));
}
function seed(idea){return C.validateRecipe({...C.recipeDefaults(),id:recipeId(idea),name:idea.name,category:idea.category,minutes:null,source:idea.source,sourceUrl:idea.url,tags:idea.group==='Cookit'?['Cookit']:[]});}
return {catalog,groups,sources,canonicalUrl,recipeId,findExisting,filter,seed};
});
