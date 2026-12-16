import {BUILD,CAN_PRODUCE,RES,TPS,clamp,dist2,center,closest} from './data.mjs';
import {own,act,create,hq,byId,production,buildingOrder,nameOf} from './rules.mjs';
import {tick} from './simulation.mjs';
import {beginHistory,remember,prepareStep,editPlan,planLocation,MAX_PLAN} from './plans.mjs';
import {world,bounded} from './world.mjs';
import {ready} from './assets.mjs';
import {Scene} from './view.mjs';
import {attach} from './input.mjs';
import {$,button,show,lobby,options,help,menu,checkpoints,end,hud,hint,orderLabel,rate} from './panels.mjs';
import {enable,play,unlock} from './sound.mjs';
import {read,store,savedBattle} from './storage.mjs';
import {offline,changeCache} from './offline.mjs';

const modal=$('#modal');
function uiState(){
  return {speed:1,groups:[[],[],[],[]],views:[null,null,null,null],style:0,march:false,ids:[],box:null,hover:null,boxMode:false,
    inspect:null,resource:null,node:null,material:0,panel:'',placing:null,aim:'',ghost:null,ping:null,chain:false};
}
const app={
  opts:{race:0,level:1,map:3,layout:0,mode:0,fog:true,opening:0,enemyRace:2,limit:80,...read('options')},
  g:null,ui:uiState(),dialog:'',loaded:false,sound:read('audio')??true,edge:read('edge')??false,
  scene:new Scene($('#map'),$('#mini')),frozen:null,plan:[],lastNotice:null,
  refresh(){this.dirty=true;if(this.g)hud(this)},
  hint(){if(this.g)hint(this)},
  selection(){return this.g?this.ui.ids.map(id=>byId(this.g,id)).filter(o=>o&&!o.side):[]},
  producer(k){
    const sel=this.selection().filter(o=>!o.build&&CAN_PRODUCE[o.k]?.includes(k));
    const delay=o=>o.queue.reduce((sum,item)=>sum+item.left,0);
    return sel.sort((a,b)=>delay(a)-delay(b))[0]?.id||0;
  },
  notify(text,position=null,warn=false,delay=2100) {
    const n=$('#toast');
    clearTimeout(this.timer);n.hidden=!text;n.textContent=text;
    n.className=(warn?'warn ':'')+(position?'jump':'');
    n.onclick=position?()=>{this.scene.center(position);n.hidden=true}:null;
    this.timer=setTimeout(()=>n.hidden=true,delay);
  },
  error(text){this.notify(text,null,true);play('error')},
  save(key='save') {
    if(!this.g||this.g.winner!==null)return true;
    const {speed,ids,groups,chain,style,march,views}=this.ui;
    const result=store(key,{base:this.frozen||this.g,wasPaused:!!this.frozen,plan:this.plan,groups,speed,ids,chain,style,march,views,
      camera:this.scene.camera,memory:this.scene.memory()});
    if(!result&&key==='save'&&!this.storageWarning){
      this.storageWarning=true;
      this.error('Prehliadač neuložil hru. Skontroluj voľné miesto.');
    }
    return result;
  },
  start(saved=null) {
    modal.close();this.dialog='';this.plan=[];this.frozen=null;this.ui=uiState();
    this.notify('');this.storageWarning=false;
    const ui=this.ui;
    if(saved){
      // Earlier preview saves predate the wider spacing on Echo. Preserve
      // their original passes, bases and resource clusters until the rematch.
      saved.base.legacy??=true;
      this.g=structuredClone(saved.base);
      const {level,map,mode,fog}=this.g;
      this.opts={race:this.g.team[0].race,level,map,mode,fog,layout:this.g.layout||0,
        opening:this.g.opening||0,enemyRace:this.g.enemyRace??2,limit:this.g.limit||80};
      Object.assign(ui,{groups:saved.groups,speed:saved.speed,ids:saved.ids,chain:saved.wasPaused===false||saved.chain,
        style:saved.style||0,march:!!saved.march,views:saved.views||ui.views});
      this.frozen=saved.base;
      for(let original of saved.plan) {
        const cmd=prepareStep(this.g,original,this.plan);
        if(!act(this.g,0,cmd))this.plan.push(cmd);
      }
    }else{
      this.g=create(this.opts);
      ui.ids=[hq(this.g,0).id];
    }
    this.history=beginHistory(this.plan);
    this.lastNotice=this.g.notes.at(-1);
    $('#lobby').hidden=true;$('#game').hidden=false;
    $('#radar').className='';
    this.refresh();
    this.scene.setMap(this.opts.map,saved?.camera,saved?.memory,this.g.layout,this.g.legacy);
    this.save();play('resume');
    this.notify(saved?'Bitka je pozastavená':this.g.opening===1?'Začni výrobou ťažiara alebo postav '+nameOf(this.g,0,2)+'.':matchMedia('(pointer:coarse)').matches?
      'Potiahni mapu. Ťukni na čatu a potom na cieľ.':'Ľavým vyberáš, pravým velíš. Medzera zastaví čas.',null,false,4500);
    accumulator=0;last=performance.now();
  },
  home(){
    modal.close();this.dialog='';this.g=null;this.frozen=null;this.plan=[];this.ui=uiState();
    this.history=null;this.scene.bg=null;this.scene.m=null;
    lobby(this,savedBattle()?.base);
  },
  finish(){
    store('save',null);play(this.g.winner?'lose':'win');end(this);
  },
  clearModes(){
    Object.assign(this.ui,{panel:'',placing:null,aim:'',ghost:null,boxMode:false,box:null});
  },
  open(key){
    const show=this.ui.panel!==key;
    this.clearModes();if(show)this.ui.panel=key;
    this.notify('');this.refresh();$('#drawer').scrollTop=0;
  },
  select(ids,add=false,focus=false){
    const ui=this.ui;
    this.clearModes();
    ui.inspect=null;ui.resource=null;ui.node=null;
    if(add&&ids.length) {
      const first=byId(this.g,ids[0]);
      const current=this.selection().filter(o=>first?.mobile?o.mobile:o.k===first?.k).map(o=>o.id);
      ui.ids=ids.length===1&&current.includes(ids[0])?current.filter(id=>!ids.includes(id)):[...new Set([...current,...ids])];
    }else ui.ids=ids;
    if(ids.length)play('select');
    if(focus&&ui.ids.length)this.focus();
    this.notify('');this.refresh();
  },
  showResource(p){this.select([]);this.ui.resource=p.i;this.refresh()},
  inspect(o){this.select([]);this.ui.inspect=o.id;this.refresh()},
  inspectNode(n){this.select([]);this.ui.node=n.i;this.refresh()},
  focus(){
    const a=this.selection(),ui=this.ui,g=this.g;
    const p=a.length?center(a):g.patches[ui.resource]||byId(g,ui.inspect)||g.nodes[ui.node]||hq(g,0);
    if(p)this.scene.center(p);
  },
  choose(unitList,focus=false){
    if(!unitList.length){this.error('Žiadna dostupná jednotka');return}
    const same=unitList.length===this.ui.ids.length&&unitList.every(o=>this.ui.ids.includes(o.id));
    this.select(unitList.map(o=>o.id),false,focus||same);
  },
  pause(silent=false) {
    const ui=this.ui;
    this.clearModes();
    if(this.frozen){
      this.frozen=null;this.plan=[];this.history=null;ui.chain=false;
      if(!silent){this.notify('Čas beží');play('resume')}
    }else{
      this.frozen=structuredClone(this.g);this.history=beginHistory();ui.chain=true;
      if(!silent){this.notify('Čas stojí. Priprav rozkazy a otvor plán.');play('pause')}
    }
    this.refresh();this.save();last=performance.now();accumulator=0;
  },
  issue(cmd,message,close=false) {
    if(this.frozen&&this.plan.length>=MAX_PLAN){this.error('Plán obsahuje 96 rozkazov. Spusti čas.');return false}
    if(this.frozen&&cmd.op==='build')cmd.fixedId=this.g.next;
    if(this.frozen&&cmd.op==='cancel')cmd.expected=byId(this.g,cmd.id)?.queue[cmd.index]?.k;
    if(this.frozen)cmd=prepareStep(this.g,cmd,this.plan);
    const err=act(this.g,0,cmd);
    if(err){this.error(err);return false}
    if(this.frozen)this.plan=remember(this.history,this.plan,[...this.plan,cmd]);
    if(close)this.clearModes();
    this.notify(message||orderLabel(this.g,cmd),null,false,1250);
    play(cmd.op==='build'||cmd.op==='dispatch'?'construct':'move');
    this.refresh();this.save();return true;
  },
  revise(op,i) {
    if(!this.frozen)return;

    const changed=editPlan(this.frozen,this.plan,this.history,op,i);
    if(changed.error){this.error('Plán zostal nezmenený · '+changed.error);return}
    if(!changed.game){this.notify('Žiadna ďalšia zmena');return}
    this.g=changed.game;this.plan=changed.plan;this.lastNotice=this.g.notes.at(-1);
    this.scene.positions.clear();this.scene.fogTime=-1;
    this.notify(op==='undo'?'Zmena vrátená':op==='redo'?'Zmena obnovená':'Plán upravený');this.refresh();this.save();
  },
  locate(index){
    const command=this.plan[index];
    if(!this.frozen||!command)return;
    const target=planLocation(this.g,command);
    if(!target){this.notify('Miesto už nie je dostupné');return}
    this.select(target.ids);
    this.scene.center(target.position);
    this.ui.ping={...target.position,side:command.kind==='focus'?1:0,t:performance.now()};
    this.notify((index+1)+' · '+orderLabel(this.g,command));
  },
  buy(k){
    const id=this.producer(k),err=production(this.g,0,k,id).error;
    if(err){this.error(err);return}
    if(BUILD.includes(k)){
      this.clearModes();this.ui.placing=k;
      this.notify('V zelenej zóne staviaš hneď. Ďalej vyšleš ťažiara.');
      this.refresh();return;
    }
    this.issue({op:'train',k,id});
  },
  place(repeat=false){
    const ui=this.ui;
    if(!ui.placing||!ui.ghost)return;
    const p={...ui.ghost},k=ui.placing;
    const {worker,error}=buildingOrder(this.g,0,k,p,ui.ids);
    if(error){this.error(error);return}
    const cmd=worker?{op:'dispatch',id:worker.id,k,p,append:repeat||ui.chain,autoChain:!!this.frozen&&ui.chain&&!repeat}:{op:'build',k,p};
    if(this.issue(cmd,null,!repeat)){
      const o=worker||this.g.objects.at(-1);
      if(!repeat){
        ui.ids=[o.id];ui.node=null;ui.resource=null;ui.inspect=null;
        this.refresh();
      }
    }
  },
  group(n,overwrite,add){
    const ui=this.ui,idx=n-1;
    const group=ui.groups[idx].map(i=>byId(this.g,i)).filter(Boolean);
    if(!group.length||overwrite){
      const ids=this.selection().map(o=>o.id);
      if(!ids.length&&!overwrite){this.error('Najprv vyber jednotky alebo budovy');return}
      ui.groups[idx]=ids;
      this.notify('Skupina '+n+(ids.length?' uložená':' vymazaná'));this.refresh();this.save();
    }else if(add){
      const compatible=this.selection().filter(o=>group[0].mobile?o.mobile:o.k===group[0].k);
      this.select([...new Set([...compatible,...group].map(o=>o.id))]);
    }
    else this.choose(group);
  },
  issueOrders(units,kind,p=null,append=false,target=0) {
    if(!units.length){this.error('Najprv vyber jednotky');return false}
    const ids=units.map(o=>o.id);
    const autoChain=!!this.frozen&&this.ui.chain&&!append;
    const cmd={op:'order',ids,kind,p:p?{x:p.x,y:p.y}:null,append:append||this.ui.chain,autoChain,target,
      style:this.ui.style,march:this.ui.march};
    if(this.issue(cmd,null,true)) {
      if(p)this.ui.ping={x:p.x,y:p.y,t:performance.now(),side:kind==='focus'?1:0};
      return true;
    }
  },
  orderAt(p,{obj,patch,node,append=false,mini=false}={}) {
    const ui=this.ui,list=this.selection(),selected=list[0],g=this.g;
    if(!selected){this.error('Najprv vyber jednotky');return}
    if(!selected.mobile){
      this.issue({op:'rally',id:selected.id,ids:list.map(o=>o.id),p:{x:p.x,y:p.y}},'Zhromaždisko nastavené',true);return;
    }
    if(!ui.aim&&obj?.side===1&&obj.seen) {
      const army=list.filter(o=>o.army);
      if(army.length){this.issueOrders(army,'focus',obj,append,obj.id);return}
    }
    if(!ui.aim&&patch&&list.some(o=>o.k===8)){
      this.issueOrders(list.filter(o=>o.k===8),'gather',patch,append,patch.i);return;
    }
    const origin=node||p;
    const kind=ui.aim||(list.some(o=>o.army)?'attack':'move');
    this.issueOrders(list,kind,bounded(world(g),origin,14),append);
  },
  go(n){
    const g=this.g,w=world(g);
    let list=this.selection().filter(o=>o.mobile);
    if(!list.length){list=own(g,0).filter(o=>o.army);this.select(list.map(o=>o.id))}
    let p=n===3?{x:w.starts[0].x,y:w.starts[0].y-132}:n===4?w.starts[1]:g.nodes[n];
    if(this.issueOrders(list,n===3?'move':'attack',p))this.scene.center(p);
  },
  assignWorker(index,material) {
    const g=this.g,a=own(g,0).filter(o=>o.k===8),patch=g.patches[index];
    const kind=patch?.kind??material;
    if(!a.length){this.error('Najprv vyrob ťažiara');return}
    const desired=patch||closest(g.patches,hq(g,0),p=>p.amount>0&&p.kind===kind);
    if(!desired){this.error('Táto surovina sa už minula');return}
    const available=a.filter(o=>o.patch==null&&!o.orders.length);
    const unit=closest(available.length?available:a,desired,o=>!g.patches[o.patch]||g.patches[o.patch].kind!==kind)||
      closest(a,desired);
    this.issueOrders([unit],'gather',desired,false,desired.i);
  },
  aim(kind){
    let list=this.selection();
    if(kind==='rally'&&(!list.length||!CAN_PRODUCE[list[0].k]||list[0].k===3)){
      this.error('Vyber výrobnú budovu');return;
    }
    if(kind!=='rally'&&!list.some(o=>o.mobile)) {
      this.select(own(this.g,0).filter(o=>o.army).map(o=>o.id));
      if(!this.ui.ids.length){this.error('Najprv vyrob jednotky');return}
    }
    this.clearModes();this.ui.aim=kind;this.refresh();
  },
  perform(action,{overwrite=false,add=false}={}) {
    if(!this.loaded)return;
    unlock();
    const [key,v,j]=action.split('-'),n=+v,ui=this.ui,g=this.g,scene=this.scene;
    const list=this.selection(),o=list[0],all=g?own(g,0):[],mov=list.filter(o=>o.mobile);
    play();
    switch(key) {
    case 'race':case 'level':case 'map':case 'mode':case 'fog':case 'opening':case 'enemyRace':case 'limit':
      if(key==='map'&&this.opts.map!==n)this.opts.layout=0;
      this.opts[key]=key==='fog'?!!n:n;store('options',this.opts);
      if(modal.open)options(this);else lobby(this,savedBattle()?.base);break;
    case 'reroll':case 'original':
      this.opts.layout=key==='original'?0:1+Math.floor(Math.random()*9999);
      store('options',this.opts);options(this);break;
    case 'layout':{
      const input=$('#layout-id');
      if(!input.value.trim()||!/^\d{1,4}$/.test(input.value)){
        input.setCustomValidity('Zadaj číslo od 0 do 9999.');input.reportValidity();
        input.oninput=()=>input.setCustomValidity('');break;
      }
      this.opts.layout=Number(input.value);
      store('options',this.opts);options(this);modal.scrollTop=0;break;
    }
    case 'options':options(this);break;
    case 'audio':
      this.sound=!this.sound;enable(this.sound);unlock();play();store('audio',this.sound);
      if(g)menu(this);else lobby(this,savedBattle()?.base);break;
    case 'edge':this.edge=!this.edge;store('edge',this.edge);menu(this);break;
    case 'offline':case 'removeOffline':{
      if(key==='offline'&&['ready','retained'].includes(offline)){
        show(this,'Odstrániť offline kópiu?', '<p>Rozohranú bitku si ponecháš. Pri ďalšom otvorení budeš na načítanie hry potrebovať internet.</p>'+
          button('removeOffline','Odstrániť kópiu','outlined')+button('menu','Späť','primary'),'','offlineConfirm');
      }else{
        const done=changeCache(key==='removeOffline');menu(this);
        done.then(()=>{if(this.dialog==='menu'&&modal.open)menu(this)});
      }
      break;
    }
    case 'start':
      if(savedBattle())show(this,'Nová bitka','<p>Nová bitka nahradí automatickú pozíciu. Ručne uložené pozície ti zostanú.</p>'+button('restart','Začať odznova','primary'),'','confirm');
      else this.start();break;
    case 'load':{
      const data=savedBattle();
      if(data)this.start(data);else lobby(this);
      break;
    }
    case 'slots':checkpoints(this);break;
    case 'record':case 'recall':case 'erase':{
      const storageKey='slot'+n;
      const snapshot=savedBattle(storageKey);
      if(!['1','2','3'].includes(v))return;
      if(j!=='yes'){
        const overwrite=key==='record'&&snapshot;
        const recall=key==='recall'&&(g||savedBattle());
        const erase=key==='erase';
        if(overwrite||recall||erase){
          const title=overwrite?'Prepísať pozíciu '+n+'?':recall?'Načítať pozíciu '+n+'?':'Zmazať pozíciu '+n+'?';
          const explanation=overwrite?'Nahradíš ju práve rozohranou bitkou.':recall?
            'Nahradíš automatickú pozíciu. Ručne uložené pozície zostanú zachované.':
            'Túto ručne uloženú pozíciu už nebude možné načítať.';
          show(this,title,'<p>'+explanation+'</p>'+button(action+'-yes',overwrite?'Prepísať':recall?'Načítať':'Zmazať','primary')+button('slots','Späť','outlined'),'','slotConfirm');
          break;
        }
      }
      if(key==='recall'){
        if(snapshot)this.start(snapshot);else checkpoints(this,'Pozícia už nie je dostupná.');
        break;
      }
      if(key==='erase'){
        checkpoints(this,store(storageKey,null)?'Pozícia '+n+' bola zmazaná.':'Pozíciu sa nepodarilo zmazať.');
        break;
      }
      if(g)checkpoints(this,this.save(storageKey)?'Bitka uložená na pozícii '+n+'.':'Uloženie zlyhalo. Skontroluj voľné miesto v prehliadači.');
      break;
    }
    case 'restartAsk':show(this,'Odveta','<p>Chceš zahodiť túto bitku a začať odznova?</p>'+button('restart','Začať odznova','primary'),'','confirm');break;
    case 'restart':this.start();break;
    case 'saveHome':if(this.save())this.home();else show(this,'Hra sa neuložila','<p>Prehliadač nepovolil úložisko. Odchodom stratíš rozohranú bitku.</p>'+button('home','Odísť bez uloženia','outlined'),'Späť na mapu');break;
    case 'home':this.home();break;
    case 'close':
      modal.close();if(!g)lobby(this,savedBattle()?.base);
      this.dialog='';last=performance.now();break;
    case 'help':help(this);break;
    case 'menu':menu(this);break;
    case 'speed':ui.speed=n;menu(this);this.refresh();break;
    case 'pace':ui.speed=(ui.speed+1)%4;this.refresh();this.notify('Rýchlosť '+String(rate(ui.speed)).replace('.',',')+'×');break;
    case 'pause':this.pause();break;
    case 'locate':this.locate(n);break;
    case 'undo':case 'redo':case 'clear':case 'up':case 'down':case 'drop':this.revise(key,n);break;
    case 'plan':case 'build':case 'train':case 'science':case 'orders':case 'goals':case 'details':this.open(key);break;
    case 'resource':ui.material=n;this.open('economy');break;
    case 'trade':this.issue({op:'trade',index:n},'Výmena dokončená');break;
    case 'allocate':this.assignWorker(null,n);break;
    case 'send':this.assignWorker(n);break;
    case 'pop':this.open('build');this.notify('Kapacitu zvyšuje '+nameOf(g,0,11));break;
    case 'dismiss':this.clearModes();this.notify('');this.refresh();break;
    case 'chain':ui.chain=!ui.chain;this.notify(ui.chain?'Pridať cieľ na koniec trasy':'Nahradiť predošlú trasu');this.refresh();break;
    case 'buy':this.buy(n);break;
    case 'place':this.place(add);break;
    case 'loop':{
      const dest=byId(g,n);
      if(dest)this.issue({op:'repeat',id:n,k:+j},dest.repeat?'Opakovanie vypnuté':'Výroba sa bude opakovať');
      break;
    }
    case 'cancel':this.issue({op:'cancel',id:n,index:+j},'Objednávka zrušená');break;
    case 'clearRally':this.issue({op:'rally',id:o.id,ids:list.map(obj=>obj.id),p:null},'Zhromaždisko zrušené');break;
    case 'repair':this.issue({op:'repair',id:o.id},o.repair?'Oprava zastavená':'Oprava zadaná');break;
    case 'sellAsk':show(this,nameOf(g,0,o.k),'<p>'+(o.build?'Zrušením stavby získaš späť 75 % nákladov.':'Rozobratím získaš späť najviac polovicu nákladov podľa stavu budovy.')+' Rozpracované objednávky sa vrátia v plnej hodnote.</p>'+button('sell-'+o.id,'Potvrdiť','primary'),'','sell');break;
    case 'sell':modal.close();this.issue({op:'sell',id:n},'Stavba odstránená',true);break;
    case 'army':this.choose(all.filter(o=>o.army));break;
    case 'worker':this.choose(all.filter(o=>o.k===8));break;
    case 'idle':{
      const idle=all.filter(o=>o.k===8&&o.patch==null&&!o.orders.length);
      if(idle.length)this.choose(idle,true);else this.notify('Všetci ťažiari pracujú');break;
    }
    case 'cycle':{
      const army=all.filter(o=>o.army);
      if(army.length)this.choose([army[(army.indexOf(o)+1)%army.length]],true);
      break;
    }
    case 'group':this.group(n,overwrite,add);break;
    case 'formation':ui.style=n;this.refresh();this.save();break;
    case 'march':ui.march=!ui.march;this.refresh();this.save();break;
    case 'single':if(byId(g,n))this.select([n],false,true);break;
    case 'bookmark':{
      if(overwrite||!ui.views[n-1]){
        ui.views[n-1]={...scene.camera};this.save();this.refresh();
        this.notify('Pohľad '+n+' uložený');
      }else{
        scene.camera={...ui.views[n-1]};scene.limit();this.clearModes();this.refresh();
        this.notify('Pohľad '+n);
      }
      break;
    }
    case 'filter':this.choose(mov.filter(o=>o.k===n));break;
    case 'type':this.choose(all.filter(o=>o.k===n));break;
    case 'box':{
      const active=ui.boxMode;this.clearModes();ui.boxMode=!active;this.refresh();break;
    }
    case 'go':this.go(n);break;
    case 'look':scene.center(g.nodes[n]||world(g).starts[1]);this.clearModes();this.refresh();break;
    case 'event':if(g.notes[n])scene.center(g.notes[n]);this.clearModes();this.refresh();break;
    case 'aim':this.aim(v);break;
    case 'attackEntity':{
      const enemy=byId(g,n);
      if(!enemy?.seen){this.error('Cieľ už nevidíš');break}
      const units=all.filter(o=>o.army);this.select(units.map(o=>o.id));this.issueOrders(units,'focus',enemy,false,enemy.id);break;
    }
    case 'stop':case 'hold':case 'auto':this.issueOrders(mov,key);break;
    case 'homebase':scene.center(world(g).starts[0],true);this.select([hq(g,0).id]);break;
    case 'center':this.focus();break;
    case 'mini':$('#radar').classList.toggle('large');break;
    case 'radar':$('#radar').classList.toggle('closed');break;
    case 'world':if(scene.camera.z>scene.min+.04)scene.zoom(.001);else scene.center(world(g).starts[0],true);break;
    case 'zoomIn':scene.zoom(1.3);break;
    case 'zoomOut':scene.zoom(1/1.3);break;
    }
  }
};
let accumulator=0,last=0,painted=0;
const pan=attach(app);
function frame(now) {
  const dt=clamp(now-last,0,400);last=now;
  const g=app.g;
  if(g&&app.loaded&&!modal.open&&!document.hidden) {
    pan(dt);
    if(!app.frozen&&g.winner===null){
      accumulator+=dt*rate(app.ui.speed);
      while(accumulator>=100) {
        tick(g);accumulator-=100;
        const latest=g.notes.at(-1);
        if(latest&&latest!==app.lastNotice) {
          app.lastNotice=latest;app.notify(latest.text,latest,latest.danger,latest.danger?3900:2100);
          play(latest.danger?'alert':'done');
        }
        for(const f of g.fx)if(f.t===g.time&&f.seen) {
          const p=app.scene.toScreen(f);
          if(p.x>0&&p.y>0&&p.x<app.scene.w&&p.y<app.scene.h)play(f.burst?'blast':'shot');
        }
        if(g.time%3===0)app.refresh();
        if(g.time%50===0)app.save();
        if(g.winner!==null){app.refresh();app.finish();break}
      }
    }
    const {ui,scene}=app,cam=scene.camera;
    const frameKey=[cam.x,cam.y,cam.z,scene.w,scene.h,ui.hover,ui.ghost?.x,ui.ghost?.y,ui.box?.b.x,ui.box?.b.y,ui.ping&&now-ui.ping.t<1000?now:0].join(':');
    if(now-painted>=15&&(!app.frozen||app.dirty||app.previousFrame!==frameKey)) {
      app.dirty=false;app.previousFrame=frameKey;
      app.scene.render(g,app.ui,app.frozen?1:accumulator/100,now);painted=now;
    }
  }
  requestAnimationFrame(frame);
}
modal.addEventListener('cancel',e=>{e.preventDefault();if(app.dialog!=='end')app.perform('close')});
new ResizeObserver(()=>app.scene.resize()).observe($('#field'));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&app.g&&app.g.winner===null){
    if(!app.frozen)app.pause(true);app.save();
  }
  last=performance.now();accumulator=0;
});
window.addEventListener('pagehide',()=>app.save());
window.addEventListener('offline-ready',()=>{if(app.dialog==='menu'&&modal.open)menu(app)});
window.addEventListener('pointerdown',unlock,{once:true});
enable(app.sound);
lobby(app,savedBattle()?.base);
ready.then(()=>{
  app.loaded=true;
  $('[data-act="start"]').disabled=false;$('#startLabel').textContent='Spustiť bitku';
  lobby(app,savedBattle()?.base);requestAnimationFrame(frame);
}).catch(err=>{
  console.error(err);
  $('#startLabel').textContent='Chyba načítania · obnov stránku';
});
