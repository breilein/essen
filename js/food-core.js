(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MealFood=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const groups=Object.freeze([
 {id:'produce',emoji:'🥕',name:'Obst & Gemüse'},
 {id:'meat',emoji:'🥩',name:'Fleisch, Wurst, Fisch & Eier'},
 {id:'dairy',emoji:'🧀',name:'Milchprodukte & Kühlregal'},
 {id:'bread',emoji:'🍞',name:'Brot & Backwaren'},
 {id:'pantry',emoji:'🍝',name:'Nudeln, Reis & Konserven'},
 {id:'frozen',emoji:'❄️',name:'Tiefkühlprodukte'},
 {id:'seasoning',emoji:'🧂',name:'Gewürze & Backzutaten'},
 {id:'drinks',emoji:'🍷',name:'Getränke'},
 {id:'other',emoji:'🛒',name:'Sonstiges'}
]);
const norm=value=>String(value??'').toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const rows=[
 ['produce','🍎','Äpfel','Apfel'],['produce','🍌','Bananen','Banane'],['produce','🍐','Birnen','Birne'],['produce','🍊','Orangen','Orange'],['produce','🍋','Zitronen','Zitrone'],['produce','🍇','Trauben','Weintrauben'],['produce','🍓','Erdbeeren','Erdbeere'],['produce','🫐','Heidelbeeren','Blaubeeren'],['produce','🥑','Avocado','Avocados'],['produce','🍅','Tomaten','Tomate Kirschtomaten Cherrytomaten'],['produce','🥒','Gurken','Gurke Salatgurke'],['produce','🫑','Paprika','Paprikaschote Paprikaschoten'],['produce','🥕','Möhren','Karotten Möhre Karotte'],['produce','🥦','Brokkoli',''],['produce','🥬','Blumenkohl',''],['produce','🥬','Spitzkohl','Weißkohl Wirsing Rotkohl Kohl'],['produce','🥬','Salat','Kopfsalat Eisbergsalat Rucola Feldsalat'],['produce','🥬','Spinat','Babyspinat Blattspinat'],['produce','🧅','Zwiebeln','Zwiebel Schalotten Frühlingszwiebeln Lauchzwiebeln'],['produce','🧄','Knoblauch','Knoblauchzehe'],['produce','🥬','Lauch','Porree Lauchstange Lauchstangen'],['produce','🥔','Kartoffeln','Kartoffel Süßkartoffeln'],['produce','🥒','Zucchini',''],['produce','🍆','Auberginen','Aubergine'],['produce','🍄','Champignons','Pilze Champignon Pfifferlinge'],['produce','🫛','Erbsen','Zuckerschoten'],['produce','🫛','Grüne Bohnen','Buschbohnen'],['produce','🌽','Mais','Maiskolben'],['produce','🥬','Spargel',''],['produce','🌿','Petersilie','Basilikum Dill Schnittlauch Koriander'],
 ['meat','🥚','Eier','Ei'],['meat','🍗','Hähnchenbrust','Hähnchen Hähnchenfilet Hähnchengeschnetzeltes Hähnchenhackfleisch'],['meat','🍗','Putenbrust','Pute Putengeschnetzeltes'],['meat','🥩','Hackfleisch','Rinderhack Schweinehack'],['meat','🥩','Rindfleisch','Steak Rindersteak'],['meat','🥩','Schweinefleisch','Schweinefilet Schnitzel'],['meat','🥓','Kochschinken','Schinken'],['meat','🥓','Speck','Speckwürfel Bacon'],['meat','🌭','Bratwurst','Würstchen Bockwurst'],['meat','🥩','Kasseler','Kassler'],['meat','🥩','Salami','Aufschnitt'],['meat','🐟','Lachs','Lachsfilet'],['meat','🐟','Kabeljau','Kabeljaufilet Fisch Fischfilet Seelachs'],['meat','🐟','Forelle',''],['meat','🦐','Garnelen','Garnele Shrimps'],
 ['dairy','🥛','Milch','Vollmilch H Milch'],['dairy','🥛','Hafermilch','Haferdrink Sojadrink'],['dairy','🧈','Butter',''],['dairy','🧈','Margarine',''],['dairy','🥛','Sahne','Kochsahne Schlagsahne Schmand'],['dairy','🥛','Cremefine','Cremefin'],['dairy','🥛','Crème fraîche','Creme fraiche'],['dairy','🥛','Naturjoghurt','Joghurt'],['dairy','🥛','Quark','Magerquark'],['dairy','🧀','Käse','Geriebener Käse Reibekäse'],['dairy','🧀','Frischkäse',''],['dairy','🧀','Camembert','Camenbert'],['dairy','🧀','Gouda',''],['dairy','🧀','Emmentaler',''],['dairy','🧀','Mozzarella',''],['dairy','🧀','Feta','Schafskäse'],['dairy','🧀','Parmesan','Pecorino'],['dairy','🧀','Hüttenkäse','Körniger Frischkäse'],['dairy','🥟','Tortellini','Ravioli Kühlregal'],['dairy','🥟','Gnocchi','Schupfnudeln'],['dairy','🥛','Pudding','Dessert'],['dairy','🥡','Tofu','Räuchertofu'],
 ['bread','🍞','Brot','Vollkornbrot Mischbrot'],['bread','🥖','Baguette',''],['bread','🥖','Brötchen','Brötchen Aufbackbrötchen'],['bread','🍞','Toastbrot','Toast'],['bread','🥯','Wraps','Tortilla Tortillas'],['bread','🥐','Croissants','Croissant'],['bread','🍪','Kekse','Zwieback'],
 ['pantry','🍝','Nudeln','Spaghetti Penne Fusilli Pasta Rigatoni Bandnudeln'],['pantry','🍚','Reis','Basmatireis Jasminreis Risottoreis'],['pantry','🍚','Couscous','Perlcouscous'],['pantry','🍚','Bulgur',''],['pantry','🍝','Kritharaki','Orzo'],['pantry','🥫','Passierte Tomaten','Tomatenpassata Stückige Tomaten Dosentomaten'],['pantry','🥫','Tomatenmark',''],['pantry','🥫','Kidneybohnen','Weiße Bohnen Bohnenkonserve'],['pantry','🥫','Kichererbsen',''],['pantry','🥫','Linsen','Rote Linsen'],['pantry','🐟','Thunfisch (Dose)','Thunfisch'],['pantry','🥫','Mais (Dose)','Maiskonserve'],['pantry','🥫','Sauerkraut',''],['pantry','🥫','Kokosmilch',''],['pantry','🍯','Honig',''],['pantry','🍓','Marmelade','Konfitüre'],['pantry','🥣','Haferflocken','Müsli'],['pantry','🥜','Nüsse','Mandeln Walnüsse'],['pantry','🍫','Schokolade',''],['pantry','🥫','Pesto','Basilikumpesto'],
 ['frozen','❄️','Erbsen (TK)',''],['frozen','❄️','Spinat (TK)',''],['frozen','❄️','Gemüse (TK)','Suppengemüse Tiefkühlgemüse'],['frozen','❄️','Pizza (TK)','Tiefkühlpizza'],['frozen','🍟','Pommes (TK)','Pommes Frites'],['frozen','🐟','Fischstäbchen',''],
 ['seasoning','🧂','Salz','Jodsalz'],['seasoning','🧂','Pfeffer','Cayennepfeffer'],['seasoning','🌶️','Paprikapulver','Currypulver Curry Kreuzkümmel Gyrosgewürz Gewürzmischung'],['seasoning','🌿','Oregano','Italienische Kräuter Basilikum getrocknet'],['seasoning','🫒','Olivenöl','Öl Rapsöl Sonnenblumenöl'],['seasoning','🍶','Essig','Balsamico Balsamicoessig Rotweinessig Weißweinessig'],['seasoning','🥣','Gemüsebrühe','Brühe Hühnerbrühe Rinderbrühe'],['seasoning','🥫','Senf','Ketchup Mayonnaise'],['seasoning','🥫','Sojasauce','Sojasoße'],['seasoning','🌾','Mehl','Weizenmehl'],['seasoning','🍬','Zucker','Vanillezucker Puderzucker'],['seasoning','🌾','Paniermehl','Semmelbrösel'],['seasoning','🌾','Backpulver','Hefe Speisestärke'],
 ['drinks','💧','Mineralwasser','Wasser Sprudel'],['drinks','🥤','Cola','Cola Zero Limonade Fanta Sprite'],['drinks','🧃','Apfelsaft','Orangensaft Saft Schorle'],['drinks','☕','Kaffee','Kaffeebohnen'],['drinks','🍵','Tee','Schwarztee Kräutertee'],['drinks','🍺','Bier','Pils Weizenbier'],['drinks','🍷','Wein','Rotwein Weißwein Roséwein'],['drinks','🥂','Sekt','Prosecco']
];
const catalog=Object.freeze(rows.map(([group,emoji,name,aliases])=>Object.freeze({group,emoji,name,aliases})).sort((a,b)=>a.name.localeCompare(b.name,'de')));
const map=new Map(catalog.map(x=>[norm(x.name),x]));
const rules=catalog.flatMap(x=>[norm(x.name),...x.aliases.split(' ').map(norm)].filter(s=>s.length>=3).map(s=>({s,x}))).sort((a,b)=>b.s.length-a.s.length);
function classify(name){
 const n=norm(name);
 if(/(?:^| )tk(?: |$)|tiefkuhl|tiefgefroren|gefroren/.test(n))return {group:'frozen',emoji:map.get(n)?.emoji||'❄️'};
 // Compound words and qualified ingredients use the longest matching food name.
 if(/(?:passierte|stuckige|dose|konserve|abtropfgewicht)/.test(n)&&/tomate|mais|bohne|kichererbse|thunfisch/.test(n))return {group:'pantry',emoji:/thunfisch/.test(n)?'🐟':'🥫'};
 const exact=map.get(n);if(exact)return exact;
 const found=rules.find(({s})=>n===s||n.startsWith(s+' ')||n.endsWith(' '+s)||n.includes(' '+s+' ')||s.length>=5&&n.includes(s));
 return found?.x||{group:'other',emoji:'🛒'};
}
function search(query){const q=norm(query);return catalog.filter(x=>!q||norm(x.name).includes(q)||norm(x.aliases).includes(q));}
const groupIndex=id=>{const i=groups.findIndex(g=>g.id===id);return i<0?groups.length:i;};
function sort(rows,mode,key,order=[]){
 const rank=new Map(order.map((k,i)=>[k,i]));
 return [...rows].sort((a,b)=>mode==='manual'?(rank.get(key(a))??Infinity)-(rank.get(key(b))??Infinity)||groupIndex(classify(a.name).group)-groupIndex(classify(b.name).group)||a.name.localeCompare(b.name,'de'):mode==='group'?groupIndex(classify(a.name).group)-groupIndex(classify(b.name).group)||a.name.localeCompare(b.name,'de'):a.name.localeCompare(b.name,'de'));
}
function move(keys,from,to,after=false){
 if(from===to||!keys.includes(from)||!keys.includes(to))return [...keys];
 const copy=keys.filter(k=>k!==from),at=copy.indexOf(to);copy.splice(at+(after?1:0),0,from);return copy;
}
return {catalog,groups,search,classify,sort,move};
});
