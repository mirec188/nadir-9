import {RACES,DIFFICULTY,MODES,RES,MAPS,STATS,NAMES,FORMATIONS,PERKS,BUILD,UNITS,TECH,CAN_PRODUCE,TRADE,GOAL,art,COST,clock,info,TPS,OPENINGS} from './data.mjs';
import {own,production,population,byId,buildingOrder,nameOf,tech} from './rules.mjs';
import {paintIcons,mapPreview,pic} from './assets.mjs';
import {offline,labels} from './offline.mjs';
import {savedBattle,hasSlots,slots} from './storage.mjs';
import {planLocation} from './plans.mjs';

export const $=s=>document.querySelector(s);
export const icon=n=>'<svg class="icon" aria-hidden="true"><use href="#'+n+'"/></svg>';
export const gem=i=>'<i class="gem g'+i+'" title="'+RES[i]+'"></i>';
export function button(act,html,css='',title='',disabled=false) {
  return '<button data-act="'+act+'" class="'+css+'"'+(title?' title="'+title+'" aria-label="'+title+'"':'')+(disabled?' disabled':'')+'>'+html+'</button>';
}
const tab=(id,name,on)=>button(id,name,'choice'+(on?' active':''));
const quick=(act,ic,name,cls='')=>button(act,icon(ic)+name,cls);
const wrap=(html,css='flexLine')=>'<div class="'+css+'">'+html+'</div>';
const desc=text=>'<div class="desc">'+text+'</div>';
const set=(id,html)=>{
  const el=$(id);
  if(el.cached===html)return false;
  el.innerHTML=el.cached=html;
  paintIcons(el);return true;
};
const speeds=[.5,1,1.5,2];
export const rate=i=>speeds[i];
const hotkeys=[['build','build','Stavby','B'],['train','train','Výroba','V'],['science','science','Výskum','R'],['orders','target','Rozkazy','Q']];
const orderNames={auto:'Automatická ťažba',gather:'Ťažba',attack:'Postup',move:'Presun',stop:'Stop',hold:'Držať pozíciu',focus:'Cielený útok',patrol:'Hliadka',rally:'Zhromaždisko'};
export function orderLabel(g,cmd){
  const n=cmd.k==null?'':nameOf(g,0,cmd.k);
  if(cmd.op==='order')return orderNames[cmd.kind]+' · '+cmd.ids.length+
    (cmd.style&&cmd.ids.length>1&&['attack','move','patrol'].includes(cmd.kind)?' · '+FORMATIONS[cmd.style]:'');
  if(cmd.op==='build')return 'Stavba · '+n;
  if(cmd.op==='dispatch')return 'Vyslať ťažiara · '+n;
  if(cmd.op==='train')return (cmd.k>=12?'Výskum · ':'Výroba · ')+n;
  return {repeat:'Opakovanie výroby',rally:'Zhromaždisko',sell:'Rozobrať stavbu',repair:'Oprava',cancel:'Zrušiť objednávku',trade:'Výmena surovín'}[cmd.op];
}
export function lobby(app,saved) {
  const {race,level,map,mode}=app.opts;
  $('#lobby').hidden=false;$('#game').hidden=true;
  const thumb=$('#options');
  thumb.innerHTML='<canvas width="170" height="128"></canvas><span>'+MAPS[map].name+'<strong>'+MODES[mode]+' · '+['M','L','XL','XXL'][map]+'</strong></span>'+icon('down');
  if(app.loaded)mapPreview(thumb.querySelector('canvas'),map,app.opts.layout,app.opts);
  $('#races').innerHTML=RACES.map((n,i)=>button('race-'+i,'<span class="radio">'+icon('check')+'</span>'+pic(i?14:5,310)+'<b>'+n+'</b><small>'+['Silný pancier','Rýchly presun'][i]+'</small>','race '+(i===race?'selected':''),PERKS[i])).join('');
  $('#levels').innerHTML=DIFFICULTY.map((n,i)=>button('level-'+i,n,i===level?'selected':'')).join('');
  for(let b of document.querySelectorAll('#races button,#levels button'))b.setAttribute('aria-pressed',b.classList.contains('selected'));
  $('.tools [data-act="audio"]').innerHTML=icon(app.sound?'sound':'mute');
  $('#saved')?.remove();
  if(app.loaded){
    const resume=saved?button('load',icon('play')+' Pokračovať · '+RACES[saved.team[0].race]+' · '+clock(saved.time),'outlined'):'';
    const manual=hasSlots()?button('slots',icon('save')+'<span> Uložené bitky</span>','outlined','Uložené bitky'):'';
    if(resume||manual)$('.setup').insertAdjacentHTML('beforeend','<div id="saved">'+resume+manual+'</div>');
  }
  if(app.loaded)paintIcons($('#lobby'));
}
export function show(app,title,body,close='Zavrieť',kind='info') {
  const modal=$('#modal');
  let scroll=modal.open&&app.dialog===kind?modal.scrollTop:0;
  app.dialog=kind;
  modal.innerHTML='<div class="row"><h2>'+title+'</h2>'+(kind!=='end'?button('close',icon('close'),'square','Zavrieť'):'')+'</div>'+body+
    (close?'<div class="dialogfoot">'+button('close',close,'primary')+'</div>':'');
  if(!modal.open)modal.showModal();
  modal.scrollTop=scroll;paintIcons(modal);
}
export function options(app) {
  const {map,mode,fog,layout,limit,opening,enemyRace}=app.opts;
  const expand=app.dialog==='options'&&$('#custom')?.open;
  const custom='<details id="custom"'+(expand?' open':'')+'><summary>Vlastné pravidlá · '+OPENINGS[opening].name+' · '+limit+'</summary>'+
    '<h3>Štart oboch strán</h3>'+wrap([1,0,2].map(i=>tab('opening-'+i,OPENINGS[i].name,i===opening)).join(''),'modes')+
    desc(OPENINGS[opening].description+' '+OPENINGS[opening].stock.map((qty,i)=>gem(i)+qty).join(' '))+
    '<h3>Rasa CPU</h3>'+wrap([2,0,1].map(i=>tab('enemyRace-'+i,RACES[i]||'Opačná',i===enemyRace)).join(''),'modes')+
    '<h3>Maximálna kapacita</h3>'+wrap([80,120,160].map(i=>tab('limit-'+i,i,i===limit)).join(''),'modes')+
    desc('Ťažšie jednotky zaberú viac miest. Pri veľkých armádach závisí plynulosť hry od výkonu zariadenia.')+
    '<h3>Číslo rozloženia</h3><div class="seed"><input id="layout-id" type="text" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4" aria-label="Číslo rozloženia mapy" value="'+layout+'">'+button('layout','Použiť','choice')+'</div>'+
    desc('Zadaj číslo od 1 do 9999 pre rovnaké rozloženie na inom zariadení. Nula vráti pôvodnú mapu.')+'</details>';
  const choices=MAPS.map((m,i)=>tab('map-'+i,'<canvas width="230" height="173"></canvas><span><b>'+m.name+'</b><strong>'+m.type+' · '+m.w+' × '+m.h+'</strong>'+m.brief+'</span>',map===i).replace('class="choice','class="map-choice choice')).join('');
  const openRules=expand||app.dialog!=='options'&&matchMedia('(min-width:880px) and (min-height:920px)').matches;
  show(app,'Mapa a pravidlá','<div class="optionsGrid"><div><div class="mapGrid">'+choices+'</div><div class="mapBrief desc">'+MAPS[map].brief+'</div>'+
    wrap(button('reroll',icon('patrol')+' Premiešať','choice')+button('original','Pôvodná','choice','Obnoviť pôvodné rozloženie',!app.opts.layout),'modes')+
    (app.opts.layout?desc('Rozloženie č. '+app.opts.layout+' · nové ložiská a prekážky na mape '+MAPS[map].name):'')+
    '</div><div><h3>Podmienka víťazstva</h3>'+wrap(MODES.map((n,i)=>tab('mode-'+i,n,mode===i)).join(''),'modes')+
    desc(mode?'Získaj '+GOAL+' bodov držaním väčšiny stanovíšť alebo znič veliteľstvo CPU.':'Znič nepriateľské veliteľstvo. Hrá sa bez časového aj bodového limitu.')+
    '<h3>Hmla vojny</h3>'+wrap(tab('fog-1','Zapnutá',fog)+tab('fog-0','Vypnutá',!fog),'modes')+
    desc(fog?'Vidíš len protivníkov v dosahu svojich jednotiek, stavieb a stanovíšť.':'Obaja vidíte pohyb jednotiek aj stavby na celej mape.')+(openRules?custom.replace('<details id="custom">','<details id="custom" open>'):custom)+'</div></div>','Potvrdiť','options');
  $('#modal').querySelectorAll('canvas').forEach((el,i)=>mapPreview(el,i,i===map?app.opts.layout:0,app.opts));
  $('#layout-id').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();app.perform('layout')}};
  $('#custom').ontoggle=()=>{
    if(!openRules&&$('#custom')?.open)$('#custom').scrollIntoView({block:'start'});
  };
}
export function help(app) {
  const a=app.opts.race,n=NAMES[a],opening=OPENINGS[app.opts.opening],cap=app.opts.limit;
  const entry=(h,t,open=false)=>'<details'+(open?' open':'')+'><summary>'+h+'</summary>'+t+'</details>';
  show(app,'Poľná príručka',
    '<p><b>'+RACES[a]+'</b> · '+PERKS[a]+'</p>'+
    entry('Prvé rozkazy','<p>Zvolený štart · <b>'+opening.name+'</b>. '+opening.description+' Tvoja farba je tyrkysová, CPU je červený. Kamera sleduje tvoju zónu v dolnej časti mapy.</p><p>Skús <b>Pauza → Stavby → '+n[opening.army?11:2]+'</b>. Zvoľ miesto pri základni. '+(opening.army?'':'Spusti čas a počkaj na dostavbu. ')+'Vo výrobe objednaj jednotky. Tlačidlom s dvoma šípkami vyber armádu a cez <b>Rozkazy</b> ju pošli na bod B. Potom spusti čas.</p>',true)+
    entry('Víťazstvo a prieskum','<p><b>Dobytie</b> vyhráš zničením nepriateľského veliteľstva. V režime <b>Prevaha</b> stačí aj '+GOAL+' bodov. Dva či tri obsadené body dávajú jeden bod za sekundu.</p><p>Na obsadenie A, B alebo C potrebuješ 6 sekúnd s armádou v kruhu bez súpera. Súperovi musíš bod najprv odobrať. Každý obsadený bod poskytuje rozhľad, rudu a zlato aj v Dobytí.</p><p>Minimapa ukazuje ložiská a štartovacie pozície. V hmle vidíš poslednú známu polohu objavených budov. Preskúmaj terén rýchlou jednotkou.</p>')+
    entry('Ovládanie palcom','<p>Potiahnutím posúvaš mapu. Priblíž ju dvomi prstami alebo tlačidlami + a −. Ťuknutie na minimapu presunie kameru. V prehľade mapy ťukni na miesto bez vybratej čaty a kamera ho priblíži. Ťuknutie na portrét zameria výber.</p><p>Ťukni na vlastnú jednotku, potom na zem, súpera alebo ložisko. Dvojťuk vyberie rovnaký typ v zábere. Výber rámčekom zapni ikonou rohov alebo podrž prst a potiahni. Ak rámček zahŕňa armádu, ťažiarov nechá pracovať.</p><p>Čísla 1 až 4 sú tvoje skupiny. Ťukni na prázdne číslo pre uloženie, podrž ho pre prepísanie. Opätovným výberom sa na skupinu presunieš. Ťukni na cieľ bitky vľavo hore. V paneli môžeš uložiť štyri polohy kamery a skákať medzi základňami.</p>')+
    entry('Myš a klávesnica','<p>Ľavým tlačidlom vyberáš, ťahaním kreslíš rámček. Pravým zadáš rozkaz. Pravé alebo stredné tlačidlo s ťahom posúva mapu. Kolieskom priblížiš mapu. V menu môžeš zapnúť aj posun pri jej okraji. Pravým klikom na minimapu vyšleš výber.</p><p><kbd>WASD</kbd> alebo šípky posúvajú mapu. <kbd>Medzera</kbd> pauza, <kbd>F2</kbd> armáda, <kbd>Home</kbd> domov, <kbd>F</kbd> zameranie, <kbd>Z</kbd> prehľad.</p><p><kbd>Ctrl + 1–4</kbd> uloží skupinu. <kbd>Alt + 1–4</kbd> vyvolá polohu kamery alebo uloží novú do voľnej pozície. Pridaj <kbd>Shift</kbd> na prepísanie. <kbd>Shift</kbd> pridá jednotku k výberu, zaradí ďalší rozkaz alebo zopakuje stavbu.</p><p><kbd>B</kbd> stavby, <kbd>V</kbd> výroba, <kbd>R</kbd> výskum, <kbd>Q</kbd> rozkazy, <kbd>T</kbd> postup, <kbd>M</kbd> presun, <kbd>P</kbd> hliadka, <kbd>G</kbd> zhromaždisko, <kbd>X</kbd> stop, <kbd>H</kbd> držať pozíciu, <kbd>I</kbd> voľný ťažiar. <kbd>Esc</kbd> krok späť.</p>')+
    entry('Ekonomika a rozširovanie','<p>'+gem(0)+' Ruda, '+gem(1)+' železo a '+gem(2)+' zlato sa pripočítajú pri dovoze. Vyber ťažiara a pošli ho na ložisko. Ťuknutím na surovinu v hornej lište otvoríš správu ťažby a obchod. Noví ťažiari si sami hľadajú prácu.</p><p>Pri veliteľstve, prekladisku alebo ťažiarovi začne stavba hneď. Na vzdialené miesto vyšleš vybraného alebo najbližšieho dostupného ťažiara. Kým dorazí, žltý obrys označuje rezerváciu. Pri odvolaní alebo strate ťažiara sa náklady vrátia.</p><p>Pri ložiskách postav <b>'+n[1]+'</b>. Pridelený ťažiar tam začne pracovať a ostatní budú mať kratšiu cestu. Stavba <b>'+n[11]+'</b> pridá 12 miest do limitu '+cap+'. Vyber vlastnú stavbu a otvor jej podrobnosti pre opravu, rozobratie či zmenu výroby.</p>')+
    entry('Jednotky a výroba',UNITS.map(k=>'<p><b>'+n[k]+'</b> · '+info(a,k)+'</p>').join('')+'<p>Dvojklikom alebo dvojťukom vyberieš rovnaké budovy v zábere. Takúto skupinu môžeš uložiť. Výroba v skupine sa rozdelí podľa dĺžky radu.</p><p>Po výbere výrobnej budovy nastav zhromaždisko pravým klikom alebo tlačidlom vlajky. Pri výrobe bez výberu sa automaticky použije najkratší rad. Objednávku zrušíš v rade výroby. Tlačidlom Opakovať necháš budovu vyrábať zvolenú jednotku vždy, keď máš miesto a suroviny. Tlačidlom Vypnúť zastavíš opakovanie.</p>')+
    entry('Taktická pauza a trasy','<p>Počas pauzy sa zastaví CPU aj tvoja ekonomika. Nové stavby, výroba aj výskum rezervujú suroviny. Tlačidlo <b>Plán</b> otvorí zoznam. Ťuknutím na názov rozkazu prejdeš na jeho cieľ. Šípkami zmeníš poradie, krížikom odstrániš krok. Poslednú zmenu vrátiš cez <b>Späť</b> alebo <kbd>Ctrl + Z</kbd>. Obnoviť ju môžeš priamo v pláne alebo cez <kbd>Ctrl + Shift + Z</kbd>. Ak po zmene niektorý krok prestane byť platný, hra ju odmietne.</p><p><b>Postup</b> zastaví jednotky v boji. <b>Presun</b> pokračuje aj počas boja. <b>Hliadka</b> opakuje trasu tam a späť. Jednotky bez rozkazu strážia okolie, pri rozkaze Držať zostanú na mieste. Zapnuté reťazenie alebo Shift pridá ďalšie body na cestu. Stop trasu zmaže.</p><p>V Rozkazoch nastav rozostavenie v cieli. V línii pokryješ širší priestor, stĺp sa hodí na úzke prechody. Spoločné tempo prispôsobí rýchlosť najpomalšej jednotke čaty.</p>')+
    entry('Uložená bitka','<p>Hra si pamätá poslednú rozohranú bitku. V menu počas hry otvor <b>Uložené bitky</b> a odlož si až tri ďalšie pozície aj s rozkazmi z pauzy. Pozície sa ukladajú iba v tomto prehliadači na tejto adrese. Číslo rozloženia v menu ti umožní založiť novú bitku na rovnakom teréne aj na inom zariadení. Pri návrate začína v pauze. Nová bitka po potvrdení nahradí iba automatickú pozíciu.</p>'),
    'Rozumiem','help');
}
export function checkpoints(app,notice='') {
  const entries=slots.map(n=>{
    const snapshot=savedBattle('slot'+n),base=snapshot?.base;
    const desc=base?MAPS[base.map].name+' · '+RACES[base.team[0].race]+' · '+clock(base.time):'Voľná pozícia';
    const info=base?'<small>'+MODES[base.mode]+' · '+DIFFICULTY[base.level]+(snapshot.plan.length?' · Plán '+snapshot.plan.length:'')+'</small>':'';
    const controls=(base?button('recall-'+n,'Načítať','choice active'):'')+
      (app.g?button('record-'+n,base?'Prepísať':'Uložiť tu','choice'):'')+
      (base?button('erase-'+n,icon('close'),'choice','Zmazať pozíciu '+n):'');
    return '<div class="slot"><h3>Pozícia '+n+'</h3><b>'+desc+'</b>'+info+(controls?wrap(controls,'modes'):'')+'</div>';
  }).join('');
  show(app,'Uložené bitky',
    '<p>Automatická pozícia sa aktualizuje počas hry. Tieto tri pozície si spravuješ sám v tomto prehliadači.</p>'+
    (notice?'<p role="status" class="slotNotice">'+notice+'</p>':'')+entries+
    (app.g?button('menu','Späť do menu','outlined'):''),app.g?'Späť na mapu':'Zavrieť','slots');
}
export function menu(app) {
  const {map,level,mode,race}=app.opts;
  show(app,'Prestávka','<p>'+MAPS[map].name+(app.g.layout?' #'+app.g.layout:'')+' · '+MODES[mode]+' · '+clock(app.g.time)+'<br>'+RACES[race]+' vs. '+RACES[app.g.team[1].race]+' (CPU) · '+DIFFICULTY[level]+'<br>'+OPENINGS[app.opts.opening].name+' · Kapacita '+app.opts.limit+'</p>'+
    '<h3>Rýchlosť hry</h3>'+wrap(speeds.map((x,i)=>tab('speed-'+i,String(x).replace('.',',')+'×',app.ui.speed===i)).join(''),'modes')+
    (matchMedia('(any-pointer:fine)').matches?button('edge','Posun kurzorom pri okraji · '+(app.edge?'zapnutý':'vypnutý'),'outlined'):'')+
    button('help','Ako hrať','outlined')+button('audio','Zvuk '+(app.sound?'zapnutý':'vypnutý'),'outlined')+
    (offline!=='hidden'?button('offline',labels[offline],'outlined','',['checking','saving','removing'].includes(offline))+
      desc(offline==='ready'?'Hru znovu otvoríš na tejto adrese aj bez pripojenia.':'Súbory hry zaberú približne 5 MB v tomto prehliadači.'):'')+
    button('slots',icon('save')+' Uložené bitky','outlined')+button('saveHome','Uložiť a odísť','outlined')+button('restartAsk','Začať odznova','outlined'),
    'Späť na mapu','menu');
}
export function end(app) {
  const g=app.g,win=!g.winner;
  show(app,win?'Víťazstvo':'Porážka','<p>'+g.reason+' · '+clock(g.time)+'</p><div class="results">'+
    ['Strana','Frakcia','Body','Zničené ciele','Vyrobené jednotky','Postavené budovy','Výskum','Vyťažené suroviny'].map((x,i)=>
      '<span>'+x+'</span>'+g.team.map((s,side)=>'<b>'+[side?'CPU':'Ty',RACES[s.race],Math.floor(s.score/TPS),s.kills,s.trained,s.built,s.tech.length,s.harvest.reduce((a,b)=>a+b,0)][i]+'</b>').join('')).join('')+'</div>'+
    button('restart','Odveta','primary')+button('home','Hlavné menu','outlined'),'','end');
}
function seconds(ticks){return Math.ceil(ticks/TPS)+' s'}
function hp(o){return Math.ceil(o.hp)+' / '+o.max}
function progress(val){return '<span class="bar"><i style="width:'+Math.min(100,val*100)+'%"></i></span>'}
function tile(app,k){
  const g=app.g,r=app.opts.race;
  const {error}=production(g,0,k,app.producer(k));
  const price=COST[k].slice(0,3).map((v,i)=>v?gem(i)+v:'').join('');
  const cost='<div class="cost">'+price+'<small class="'+(error?'error':'')+'">'+
    (error||(UNITS.includes(k)?STATS[k].pop+(STATS[k].pop===1?' miesto · ':' miesta · '):'')+COST[k][3]+' s')+'</small></div>';
  const badge=TECH.includes(k)?'<span class="badge">'+icon(['work','shield','army','way','target','plus'][k-12])+'</span>':pic(art(r,k));
  return button('buy-'+k,badge+'<div><strong>'+NAMES[r][k]+'</strong><small>'+info(r,k)+'</small></div>'+cost,'tile'+(error?' unavailable':''));
}
function queue(app,makers) {
  const g=app.g;
  const tasks=makers.flatMap(o=>o.queue.map((q,i)=>{
    const label=nameOf(g,0,q.k),img=q.k<12?pic(art(app.opts.race,q.k)):label;
    return button('cancel-'+o.id+'-'+i,img+(i?'':seconds(q.left))+icon('close'),'','Zrušiť · '+label);
  }));
  const loops=makers.filter(o=>o.k!==3&&(o.repeat||o.queue.length)).map(o=>{
    const k=o.repeat||o.queue.at(-1).k;
    return button('loop-'+o.id+'-'+k,icon('patrol')+(o.repeat?'Vypnúť':'Opakovať')+' · '+nameOf(g,0,k),o.repeat?'active':'','Opakovanie · '+nameOf(g,0,k));
  });
  const control=loops.length?wrap(loops.join(''),'queue'):'';
  return control+(tasks.length?'<h3>V rade · ťuknutím zrušíš</h3>'+wrap(tasks.join(''),'queue'):'');
}
function getStock(g) {
  const miners=[0,0,0];
  for(let o of own(g,0))if(o.k===8&&o.patch!==null)miners[g.patches[o.patch].kind]++;
  const {used,queued,cap}=population(g,0);
  return g.team[0].res.map((n,i)=>button('resource-'+i,pic(24+i,80)+'<b>'+Math.floor(n)+'</b><small>'+RES[i]+' · '+miners[i]+'</small>','',RES[i]+' · počet ťažiarov '+miners[i])).join('')+
    button('pop',icon('people')+'<b>'+(used+queued)+'/'+cap+'</b><small>Kapacita</small>',used+queued>=cap?'full':'','Kapacita kolónie');
}
function selectedUI(app) {
  const g=app.g,ui=app.ui,r=g.team[0].race,list=app.selection(),o=list[0];
  const p=g.patches[ui.resource],enemy=byId(g,ui.inspect),node=g.nodes[ui.node];
  let title='',sub='',thumb='',bar='',actions='',portrait='center',inside='orders';
  if(o){
    const same=list.every(x=>x.k===o.k);
    thumb=pic(art(r,o.k))+(list.length===1?'':'<b>'+list.length+'</b>');
    title=same?nameOf(g,0,o.k)+(list.length>1?' × '+list.length:''):'Výber · '+list.length;
    bar=progress(list.reduce((s,u)=>s+u.hp,0)/list.reduce((s,u)=>s+u.max,0));
    if(!o.mobile) {
      inside='details';
      sub=list.length>1?'Skupina budov':o.build?'Stavba · '+seconds(o.build):o.queue.length?nameOf(g,0,o.queue[0].k)+' · '+seconds(o.queue[0].left):o.repeat?'Opakuje · '+nameOf(g,0,o.repeat):hp(o);
      if(!o.build){
        if(CAN_PRODUCE[o.k])actions+=quick(o.k===3?'science':'train',o.k===3?'science':'train',o.k===3?'Výskum':'Výroba');
        if(o.k===0)actions+=quick('resource-0','trade','Trh');
        if(CAN_PRODUCE[o.k]&&o.k!==3)actions+=quick('aim-rally','flag','Cieľ');
      }
      actions+=quick('details','settings','Detail');
    }else{
      const names={move:'Presun',attack:'Postup',focus:'Cielený útok',patrol:'Hliadka',site:'Na stavbu',gather:'Ťažba'};
      sub=list.length===1?hp(o)+' · '+(o.patch!=null?RES[g.patches[o.patch].kind]:o.hold?'Drží pozíciu':o.target?'Boj':names[o.orders[0]?.kind]||'Čaká'):'Výber čaty';
      if(same){
        actions+=o.k===8?quick('auto','work','Ťažiť'):quick('aim-attack','target','Postup');
        actions+=quick('aim-move','way','Presun')+quick('stop','stop','Stop');
      }else {
        for(let k of UNITS){
          const n=list.filter(a=>a.k===k).length;
          if(n)actions+=button('filter-'+k,pic(art(r,k))+n,'',nameOf(g,0,k));
        }
      }
      if(list.length===1)inside='details';
    }
  }else if(p){
    title=RES[p.kind];sub=p.amount+' zostáva';thumb=pic(24+p.kind);portrait='center';inside='resource-'+p.kind;
    actions=quick('send-'+p.i,'work','Ťažiť')+quick('worker','people','Výber');
  }else if(enemy&&enemy.seen){
    title=nameOf(g,1,enemy.k);sub='CPU · '+hp(enemy);bar=progress(enemy.hp/enemy.max);thumb=pic(art(g.team[1].race,enemy.k));inside='details';
    actions=quick('attackEntity-'+enemy.id,'target','Útok');
  }else if(node) {
    title='Bod '+'ABC'[node.i];sub=['Tvoj bod','Bod CPU','Neutrálny'][node.owner===-1?2:node.owner];thumb=pic(27);
    actions=quick('go-'+node.i,'flag','Obsadiť');
  }else{
    title='Kolónia · '+RACES[r];sub='Vyber jednotku';thumb=icon('box');portrait='homebase';
    actions=quick('homebase','home','Domov')+quick('idle','work','Voľní')+quick('army','army','Čata');
  }
  return button(portrait,thumb,'portrait','Zamerať')+button(inside,'<strong>'+title+'</strong><small>'+sub+'</small>'+bar,'selbody')+'<div class="micro">'+actions+'</div>';
}
export function hint(app){
  const {g,ui}=app,box=$('#hint');
  box.hidden=!(ui.placing||ui.aim||ui.boxMode);
  $('#field').classList.toggle('placing',!!ui.placing);
  $('#field').classList.toggle('directing',!!ui.aim||ui.boxMode);
  $('#map').classList.toggle('aiming',!box.hidden);
  if(box.hidden)return;
  let text='Potiahni rámček alebo ťukni na jednotky',extra=button('dismiss','Hotovo','confirm');
  if(ui.placing){
    const {error,worker}=ui.ghost?buildingOrder(g,0,ui.placing,ui.ghost,ui.ids):{};
    text=error||nameOf(g,0,ui.placing)+(worker?' · vyšleš ťažiara':' · vyber miesto');
    extra=button('place',icon('check')+(worker?' Vyslať':' Postaviť'),'confirm','Potvrdiť stavbu',!ui.ghost||!!error);
  }else if(ui.aim){text=orderNames[ui.aim]+' · vyber cieľ';extra=''}
  set('#hint',button('dismiss',icon('close'),'','Zrušiť')+'<span>'+text+'</span>'+extra);
}
export function hud(app) {
  const {g,ui}=app,paused=!!app.frozen;
  const a=own(g,0),n=a.filter(o=>o.army).length,idle=a.filter(o=>o.k===8&&o.patch==null&&!o.orders.length).length;
  ui.ids=ui.ids.filter(id=>a.some(o=>o.id===id));
  ui.groups=ui.groups.map(group=>group.filter(id=>a.some(o=>o.id===id)));
  const b=g.nodes.map(p=>'<i style="color:'+['#5cf5da','#ff7a83','#cedbe1'][p.owner===-1?2:p.owner]+'">'+'ABC'[p.i]+'</i>').join('');
  set('#stock',getStock(g));
  set('#timer',button('pace',icon('clockIcon')+clock(g.time)+'<small>'+String(speeds[ui.speed]).replace('.',',')+'×</small>','','Rýchlosť hry'));
  set('#status',button('goals',g.mode?'<strong>Ty '+Math.floor(g.team[0].score/TPS)+'</strong>'+b+'<b>CPU '+Math.floor(g.team[1].score/TPS)+'</b> / '+GOAL:icon('target')+'Znič veliteľstvo CPU '+b,'','Ciele bitky'));
  set('#quick',button('homebase',icon('home'),'','Domov (Home)')+button('army',icon('army')+n,'','Celá armáda (F2)')+
    button('worker',icon('work')+(idle||''),idle?'active':'','Ťažiari')+
    button('box',icon('box'),ui.boxMode?'active':'','Označiť rámčekom')+
    ui.groups.map((ids,i)=>{
      const group=ids.filter(id=>a.some(o=>o.id===id));
      const active=group.length&&group.length===ui.ids.length&&group.every(id=>ui.ids.includes(id));
      return button('group-'+(i+1),i+1+(group.length?'<small>'+group.length+'</small>':''),'group '+(active?'active ':'')+(group.length?'bound':''),'Skupina '+(i+1)+' · podrž alebo Ctrl + '+(i+1)+' na prepísanie');
    }).join(''));
  set('#selection',selectedUI(app));
  $('#game').classList.toggle('paused',paused);
  $('#plan').hidden=!paused;
  if(paused)set('#plan',button('plan',icon('squares')+' Plán · '+app.plan.length,ui.panel==='plan'?'active':'')+button('undo',icon('undo')+' Späť','','Vrátiť poslednú zmenu',!app.history.past.length)+
    button('chain',icon('shift')+(ui.chain?' Reťaziť':' Nahradiť'),ui.chain?'active':'','Pripájať ďalšie body trasy')+button('clear','Zrušiť plán','','Odstrániť všetky kroky',!app.plan.length));
  const nav=[...hotkeys,['pause',paused?'play':'pause',paused?'Spustiť':'Pauza','␣']];
  set('#nav',nav.map(([key,ic,label,b])=>button(key,'<kbd>'+b+'</kbd>'+icon(ic)+label,
    ui.panel===key||ui.placing&&key==='build'||ui.aim&&key==='orders'?'active':key==='pause'&&paused?'resume':'' )).join(''));
  set('#miniFooter',button('mini',icon('mapicon'),'','Veľkosť minimapy')+button('world',icon('focus'),'','Prehľad mapy (Z)')+button('homebase',icon('home'),'','Domov')+button('radar',icon('down'),'','Skryť alebo zobraziť minimapu'));
  set('#zooms',button('zoomIn',icon('plus'),'','Priblížiť')+button('zoomOut',icon('minus'),'','Oddialiť')+
    button('center',icon('focus'),'','Zamerať výber (F)'));
  hint(app);drawer(app);
}
function details(app,list) {
  const {g,ui}=app,o=list[0]||byId(g,ui.inspect);
  if(!o||o.side&&!o.seen)return desc('Cieľ nie je viditeľný.');
  const race=g.team[o.side].race;
  if(list.length>1&&!o.mobile){
    let panel=desc('Skupina budov · '+nameOf(g,0,o.k)+' × '+list.length);
    if(CAN_PRODUCE[o.k])panel+=wrap(o.k===3?quick('science','science','Výskum'):
      quick('train','train','Výroba')+quick('aim-rally','flag','Spoločný cieľ'));
    if(list.some(x=>x.rally))panel+=wrap(quick('clearRally','close','Zrušiť spoločný cieľ'));
    return panel+queue(app,list)+'<h3>Prejsť na budovu</h3>'+list.map((x,i)=>wrap(
      button('single-'+x.id,icon('focus')+nameOf(g,0,x.k)+' '+(i+1)+' · '+(x.build?seconds(x.build):hp(x))+' · V rade '+x.queue.length)
    )).join('');
  }
  let body='<div class="stat">'+pic(art(race,o.k))+'<span>'+nameOf(g,o.side,o.k)+'<small>'+RACES[race]+' · '+hp(o)+'</small></span></div>'+progress(o.hp/o.max)+desc(info(race,o.k));
  const data=STATS[o.k];
  if(data.dmg)body+=desc('Sila '+Math.round(data.dmg*(o.mobile&&tech(g,o.side,14)?1.25:1))+' · dosah '+data.range+' · dohľad '+Math.round(data.sight*(tech(g,o.side,16)?1.35:1)));
  if(o.side)return body+wrap(quick('attackEntity-'+o.id,'target','Vyslať armádu'));
  if(o.mobile)return body+wrap(quick('orders','target','Rozkazy')+quick('type-'+o.k,'people','Celý typ'));
  if(o.build)return body+desc('Dokončenie za '+seconds(o.build))+wrap(button('sellAsk','Zrušiť stavbu','sell'));
  let buttons='';
  if(CAN_PRODUCE[o.k]){
    buttons+=o.k===3?quick('science','science','Výskum'):quick('train','train','Výroba')+quick('aim-rally','flag','Zhromaždisko');
  }
  if(o.rally)buttons+=quick('clearRally','close','Zrušiť cieľ');
  if(o.k===0)buttons+=quick('resource-0','trade','Trh');
  body+=queue(app,[o])+wrap(buttons);
  const count=own(g,0).filter(a=>a.k===o.k).length;
  if(count>1)body+=wrap(quick('type-'+o.k,'squares','Všetky budovy tohto typu · '+count));
  if(o.hp<o.max-1)body+=desc('Oprava mimo paľby stojí 1 rudu za 8 bodov.')+wrap(button('repair',o.repair?'Zastaviť opravu':'Opraviť stavbu'));
  if(o.k)body+=wrap(button('sellAsk','Rozobrať stavbu','sell'));
  return body;
}
export function drawer(app) {
  const {g,ui}=app,el=$('#drawer'),a=own(g,0),list=app.selection();
  const panel=ui.panel;
  el.hidden=!panel;$('#game').classList.toggle('showdrawer',!!panel);
  if(!panel)return;
  let title='',body='';
  if(['build','train','science'].includes(panel)) {
    const build=panel==='build',study=panel==='science';
    title=build?'Stavby':study?'Výskum':'Výroba';
    const maker=list.find(o=>CAN_PRODUCE[o.k]&&!o.build&&!o.mobile&&(study?o.k===3:o.k!==3));
    const makers=a.filter(o=>CAN_PRODUCE[o.k]&&(study?o.k===3:o.k!==3));
    if(build)body=desc('V zelenej zóne začne stavba hneď. Na vzdialené miesto vyšleš ťažiara.');
    else {
      if(maker)body=desc(list.length>1?'Výroba sa rozdelí medzi označené budovy podľa dĺžky radu.':'Vybraná budova · '+nameOf(g,0,maker.k)+'. Ostatné typy sa zaradia automaticky.');
      body+=queue(app,makers);
    }
    body+=(build?BUILD:study?TECH:UNITS).map(k=>tile(app,k)).join('');
  }else if(panel==='details'){
    title='Podrobnosti';body=details(app,list);
  }else if(panel==='orders'){
    title='Rozkazy';
    const workers=list.some(o=>o.k===8);
    if(!list.length)body=desc('Vyber čatu alebo celý typ jednotky.');
    else if(!list[0].mobile)body+=wrap(quick('details','settings','Správa stavby')+
      (CAN_PRODUCE[list[0].k]&&list[0].k!==3?quick('aim-rally','flag','Zhromaždisko'):''));
    else{
      body+=wrap(quick('aim-attack','target','Postup')+quick('aim-move','way','Presun')+quick('aim-patrol','patrol','Hliadka'),'unitLine');
      body+=wrap(quick('stop','stop','Stop')+quick('hold','shield','Držať')+quick('chain','shift','Reťaziť',ui.chain?'active':''));
      if(workers)body+=wrap(quick('auto','work','Ťažiť automaticky')+quick('build','build','Stavať'));
    }
    body+='<h3>Rýchle ciele</h3>'+wrap(button('go-3','Domov')+['A','B','C'].map((x,i)=>button('go-'+i,x,g.nodes[i].owner===0?'active':'')).join('')+button('go-4','CPU'));
    if(list.some(x=>x.army)){
      body+='<h3>Rozostavenie v cieli</h3>'+wrap(FORMATIONS.map((name,i)=>button('formation-'+i,name,ui.style===i?'active':'')).join(''));
      body+=wrap(quick('march',ui.march?'check':'arrows',ui.march?'Spoločné tempo':'Vlastná rýchlosť',ui.march?'active':''));
      body+=desc(ui.march?'Pri ďalšom presune pôjdu všetci tempom najpomalšej jednotky.':'Pre spoločný postup zapni rovnaké tempo celej čaty.');
    }
    body+='<h3>Vybrať podľa typu</h3>'+wrap(UNITS.map(k=>button('type-'+k,pic(art(app.opts.race,k))+nameOf(g,0,k)+' · '+a.filter(o=>o.k===k).length)).join(''),'unitLine');
    body+=desc('Ulož výber ťuknutím na voľné číslo 1 – 4. Podržaním skupinu prepíšeš.');
  }else if(panel==='economy'){
    title='Ťažba a obchod';
    body=desc('Počet ťažiarov podľa suroviny. Zvoľ surovinu a priraď jej ďalšieho ťažiara.');
    body+=wrap(RES.map((r,i)=>{
      const count=a.filter(o=>o.k===8&&o.patch!=null&&g.patches[o.patch].kind===i).length;
      return button('allocate-'+i,pic(24+i)+r+' · '+count+' +',ui.material===i?'active':'');
    }).join(''),'unitLine');
    body+=wrap(quick('idle','focus','Voľní')+quick('worker','work','Ťažiari')+quick('buy-8','plus','Ťažiar'));
    body+='<h3>Trh veliteľstva</h3>'+TRADE.map((v,i)=>{
      let src=v.findIndex(n=>n<0),dst=v.findIndex(n=>n>0);
      return wrap(button('trade-'+i,gem(src)+(-v[src])+' '+RES[src]+' '+icon('way')+gem(dst)+v[dst]+' '+RES[dst]));
    }).join('')+desc('Ťažiar stojí '+gem(0)+COST[8][0]+'. Kapacitu rozšíriš stavbou '+nameOf(g,0,11)+'.');
  }else if(panel==='plan'){
    title='Taktický plán';
    body=desc('Ťuknutím na rozkaz nájdeš jeho cieľ. Šípkami zmeň poradie, krížikom odstráň krok.');
    if(app.history.future.length)body+=wrap(button('redo','Obnoviť poslednú zmenu'));
    body+=app.plan.map((cmd,i)=>{
      const location=planLocation(g,cmd),name=orderLabel(g,cmd);
      const label=location?button('locate-'+i,name+'<small>'+location.label+'</small>','task-name','Zamerať · '+name+' · '+location.label):'<span>'+name+'</span>';
      return '<div class="task"><b>'+(i+1)+'</b>'+label+
        button('up-'+i,icon('down'),'','Vyššie',!i)+button('down-'+i,icon('down'),'','Nižšie',i===app.plan.length-1)+button('drop-'+i,icon('close'),'','Odstrániť')+'</div>';
    }).join('')||desc('Zatiaľ nemáš žiadne rozkazy.');
  }else if(panel==='goals'){
    title=MODES[g.mode]+' · '+MAPS[g.map].name;
    body=desc(g.mode?'Znič veliteľstvo CPU alebo získaj '+GOAL+' bodov držaním väčšiny stanovíšť.':'Znič nepriateľské veliteľstvo. Bez bodového limitu.');
    body+=desc('Bod A, B či C obsaď armádou na 6 sekúnd. Získaš rozhľad a pasívny príjem rudy a zlata.');
    body+=wrap(g.nodes.map((n,i)=>button('look-'+i,'ABC'[i]+' · '+['Ty','CPU','Voľný'][n.owner===-1?2:n.owner])).join(''));
    body+=wrap(quick('homebase','home','Domov')+quick('look-3','focus','Základňa CPU'));
    const depots=a.filter(o=>o.k===1);
    if(depots.length)body+='<h3>Ďalšie základne</h3>'+wrap(depots.map((o,i)=>button('single-'+o.id,icon('home')+(i+1))).join(''),'queue');
    body+='<h3>Uložené pohľady</h3>'+wrap(ui.views.map((v,i)=>button('bookmark-'+(i+1),icon(v?'focus':'plus')+' '+(i+1),v?'active':'')).join(''));
    body+=desc('Ťukni na voľné číslo pre uloženie pohľadu. Podrž ho pre prepísanie.');
    body+='<h3>Udalosti</h3>'+[...g.notes].reverse().slice(0,5).map((n,i)=>wrap(button('event-'+(g.notes.length-i-1),clock(n.t)+' · '+n.text))).join('');
  }
  set('#drawer','<div class="sheethead"><h2>'+title+'</h2>'+button('dismiss',icon('close'),'','Zavrieť')+'</div>'+body);
}
