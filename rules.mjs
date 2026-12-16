import {TRADE,BUILD,COST,TECH,UNITS,MAX_SUPPLY,NAMES,RES,PRODUCER,CAN_PRODUCE,STATS,TPS,maximum,dist,dist2,closest,center,OPENINGS} from './data.mjs';
import {world,bounded,inside} from './world.mjs';

export const revision=5;
export function create({race=0,level=1,map=0,layout=0,mode=0,fog=true,opening=0,enemyRace=2,limit=MAX_SUPPLY,seed=Date.now()>>>0}={}) {
  const w=world({map,layout});
  const start=OPENINGS[opening];
  const g={version:revision,legacy:false,level,map,layout,mode,fog,seed,opening,enemyRace,limit,time:0,next:1,revision:0,
    winner:null,reason:'',team:[],objects:[],fx:[],notes:[],
    patches:w.patches.map(p=>({...p})),
    nodes:w.landmarks.map((p,i)=>({...p,i,owner:-1,meter:0}))};
  for(let side of [0,1]){
    let s={race:side&&enemyRace<2?enemyRace:race^side,res:[...start.stock],tech:[],score:0,kills:0,built:0,trained:0,harvest:[0,0,0],
      lastThreat:-999,known:{},memory:{},ai:{at:0,moveAt:0,go:0,rush:false,stage:0,attempts:0,profile:0}};
    g.team.push(s);
    const home=w.starts[side],sign=side?-1:1;
    const at=(x,y)=>({x:home.x+x*sign,y:home.y+y*sign});
    spawn(g,side,0,home);
    if(start.army)spawn(g,side,2,at(-147,-51));
    for(let i=0;i<start.miners.length;i++) {
      const o=spawn(g,side,8,at((i-(start.miners.length-1)/2)*39,74+21*(i%2)));
      assignPatch(o,g.patches[side+2*start.miners[i]]);
    }
    if(start.army) {
      spawn(g,side,4,at(-46,-118));spawn(g,side,4,at(5,-124));spawn(g,side,5,at(63,-100));
    }
  }
  g.revision++;
  vision(g);
  return g;
}
export function random(g){
  g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return g.seed/4294967296;
}
export const own=(g,side)=>g.objects.filter(o=>o.side===side&&o.hp>0);
export const byId=(g,id)=>g.objects.find(o=>o.id===id&&o.hp>0);
export const fighters=(g,side)=>g.objects.filter(o=>o.side===side&&o.army&&o.hp>0);
export const hq=(g,side)=>g.objects.find(o=>o.side===side&&o.k===0&&o.hp>0);
export const tech=(g,s,k)=>g.team[s].tech.includes(k);
export const nameOf=(g,s,k)=>NAMES[g.team[s].race][k];
export const buildRadius=o=>o.k===0?335:o.k===1?305:o.k===8?200:0;
export const sight=(g,o)=>o.build?85:STATS[o.k].sight*(tech(g,o.side,16)?1.35:1);
export function note(g,text,p=null,danger=false){
  g.notes.push({text,t:g.time,x:p?.x,y:p?.y,danger});
  if(g.notes.length>10)g.notes.shift();
}
export function spawn(g,side,k,p){
  const max=maximum(g.team[side].race,k),{mobile,air,army,r}=STATS[k];
  const o={id:g.next++,side,k,r,mobile,air,army,x:p.x,y:p.y,hp:max,max,hit:-200,
    seen:!g.fog,cd:0,build:0,repair:false,queue:[],rally:null,orders:[],hold:false,
    target:0,face:side?1:-1,path:[],pathRevision:0,dest:null};
  if(k===8)Object.assign(o,{patch:null,load:0,resource:0,work:0});
  g.objects.push(o);
  return o;
}
export function visibleAt(g,side,p,units=own(g,side)) {
  return !g.fog||units.some(o=>dist2(o,p)<=sight(g,o)**2)||
    g.nodes.some(n=>n.owner===side&&dist2(n,p)<=262**2);
}
export function vision(g){
  const groups=[own(g,0),own(g,1)];
  for(let s=0;s<2;s++){
    const t=g.team[s],units=groups[s];
    for(const o of groups[1-s]){
      o.seen=visibleAt(g,s,o,units);
      if(!o.mobile&&o.seen)t.known[o.id]={id:o.id,k:o.k,x:o.x,y:o.y,side:o.side,last:g.time};
    }
    for(const item of Object.values(t.known))
      if(visibleAt(g,s,item,units)&&!groups[1-s].some(a=>a.id===item.id))delete t.known[item.id];
  }
}
export function population(g,side) {
  let cap=18,used=0,queued=0;
  for(const o of g.objects)if(o.side===side&&o.hp>0) {
    if(o.mobile)used+=STATS[o.k].pop;
    else {
      if(!o.build&&o.k===11)cap+=12;
      for(const q of o.queue)queued+=STATS[q.k]?.pop||0;
    }
  }
  return {cap:Math.min(g.limit||MAX_SUPPLY,cap),used,queued};
}
export function assignPatch(o,patch){
  o.patch=patch.i;o.work=0;o.path=[];o.dest=null;o.target=0;o.orders=[];o.hold=false;o.depot=0;
}
export function autoGather(g,o){
  const close=own(g,o.side),posts=close.filter(a=>a.k<=1&&!a.build);
  const miners=close.filter(a=>a.k===8&&a.id!==o.id&&a.patch!=null);
  const counts=[0,0,0],at={};
  for(const m of miners) {
    const p=g.patches[m.patch];
    counts[p.kind]++;at[p.i]=(at[p.i]||0)+1;
  }
  let best=null,dd=Infinity;
  for(let p of g.patches)if(p.amount>0) {
    let depot=closest(posts,p);if(!depot)continue;
    let d=dist(o,p)*.5+dist(depot,p)+85*(at[p.i]||0)+
      120*(counts[p.kind]+.5)/[.55,.30,.15][p.kind];
    if(d<dd){best=p;dd=d}
  }
  if(best)assignPatch(o,best);
  else {o.patch=null;o.work=0}
}
export function priceError(g,s,k) {
  const res=g.team[s].res;
  const miss=RES.map((r,i)=>res[i]<COST[k][i]?Math.ceil(COST[k][i]-res[i])+' '+r.toLowerCase():'').filter(Boolean);
  return miss.length?'Chýba '+miss.join(', '):'';
}
function pay(g,side,k,multiplier=1){
  for(let i=0;i<3;i++)g.team[side].res[i]-=Math.floor(COST[k][i]*multiplier);
}
export function production(g,side,k,producerId=0) {
  const a=own(g,side);
  const has=j=>a.some(o=>o.k===j&&!o.build);
  const need=j=>({error:'Vyžaduje sa '+nameOf(g,side,j)});
  if(BUILD.includes(k)) {
    if(k===10&&!has(3))return need(3);
    if(k===11&&a.reduce((n,o)=>n+(o.k===11?1:0)+o.orders.filter(q=>q.kind==='site'&&q.k===11).length,0)>=Math.ceil(((g.limit||MAX_SUPPLY)-18)/12))return {error:'Dosiahnutý limit kapacity'};
    return {error:priceError(g,side,k)};
  }
  if(!TECH.includes(k)&&!UNITS.includes(k))return {error:'Neznáma voľba'};
  if(k===9&&!has(3))return need(3);
  const types=TECH.includes(k)?[3]:PRODUCER[k];
  const makers=a.filter(o=>types.includes(o.k)&&!o.build);
  if(!makers.length)return need(types[0]);
  if(TECH.includes(k)) {
    if(tech(g,side,k))return {error:'Dokončené'};
    if(makers.some(o=>o.queue.some(q=>q.k===k)))return {error:'Vo výskume'};
  } else {
    const {used,queued,cap}=population(g,side);
    if(used+queued+STATS[k].pop>cap)return {error:cap===(g.limit||MAX_SUPPLY)?'Limit kolónie':'Chýba kapacita · '+nameOf(g,side,11)};
  }
  const time=o=>o.queue.reduce((sum,q)=>sum+q.left,0);
  const dest=producerId?makers.find(o=>o.id===producerId):makers.sort((a,b)=>time(a)-time(b))[0];
  if(!dest)return {error:'Nedostupná výroba'};
  if(dest.queue.length>=6)return {error:'Plný rad'};
  return {dest,error:priceError(g,side,k)};
}
const inBuildZone=(g,side,p)=>g.objects.some(o=>o.side===side&&!o.build&&o.hp>0&&
  buildRadius(o)>0&&dist2(o,p)<=buildRadius(o)**2);

function siteError(g,side,k,p,remote=false) {
  if(!p||!Number.isFinite(p.x+p.y)||!BUILD.includes(k))return 'Vyber miesto';
  const w=world(g),r=STATS[k].r;
  if(!inside(w,p,r+10))return 'Za hranicou mapy';
  if(w.shapes.some(o=>dist2(p,o)<(o.r+r+15)**2))return 'V ceste je prekážka';
  if(g.patches.some(o=>o.amount>0&&dist2(p,o)<(43+r)**2))return 'Nechaj prístup k surovinám';
  if(g.nodes.some(o=>dist2(p,o)<(88+r)**2))return 'Príliš blízko bodu';
  for(let a of g.objects) {
    if(a.hp<=0||a.air)continue;
    if(a.side===side&&a.k===8&&a.orders.some(q=>q.kind==='site'&&q!==p&&dist2(q,p)<(STATS[q.k].r+r+24)**2))
      return 'Miesto máš už rezervované';
    // Ordering construction outside sight must not reveal hidden enemies.
    if(remote&&a.side!==side&&!a.seen)continue;
    if(dist2(a,p)<(a.r+r+(a.mobile?2:24))**2)
      return a.mobile?'Na mieste je jednotka':'Príliš blízko stavby';
  }
  return '';
}
export function placement(g,side,k,p) {
  if(p&&!inBuildZone(g,side,p))return 'Mimo dosahu · presuň sem ťažiara';
  return siteError(g,side,k,p);
}
export function buildingOrder(g,side,k,p,selection=[]) {
  if(!p||inBuildZone(g,side,p))return {error:siteError(g,side,k,p)};
  const error=siteError(g,side,k,p,true);
  if(error)return {error};
  const all=own(g,side).filter(o=>o.k===8);
  const chosen=all.filter(o=>selection.includes(o.id));
  const candidates=chosen.length?chosen:all.filter(o=>!o.orders.length);
  const idle=candidates.filter(o=>o.patch==null&&!o.orders.length);
  const worker=closest(idle.length?idle:candidates,p);
  if(!worker)return {error:all.length?'Na ďalšiu stavbu vyber ťažiara':'Najprv vyrob ťažiara'};
  if(worker.orders.length>=32)return {error:'Trasa je plná'};
  return {worker};
}

// A distant project lives on the worker, not in the world. It reserves cost
// and footprint, but grants no vision, supply, collision or other benefit
// before the worker gets there. Interruptions refund the unbuilt projects.
export function cancelSites(g,o){
  for(let q of o.orders)if(q.kind==='site')pay(g,o.side,q.k,-1);
}
function dispatch(g,side,c) {
  const worker=byId(g,c.id);
  if(worker?.side!==side||worker.k!==8)return 'Vyber ťažiara';
  const error=production(g,side,c.k).error||siteError(g,side,c.k,c.p,true);
  if(error)return error;
  if(worker.orders.length>=32)return 'Trasa je plná';
  pay(g,side,c.k);
  if(!c.append) {
    cancelSites(g,worker);
    worker.orders=[];worker.path=[];worker.dest=null;
  }
  if(worker.patch!=null) {
    worker.patch=null;worker.work=0;worker.dest=null;worker.path=[];
  }
  worker.hold=false;worker.depot=0;
  worker.orders.push({kind:'site',k:c.k,x:c.p.x,y:c.p.y});
}
export function startSite(g,o,q){
  const error=placement(g,o.side,q.k,q);
  let structure;
  if(error)pay(g,o.side,q.k,-1);
  else structure=beginConstruction(g,o.side,q.k,q);
  if(!o.side)note(g,error?error+' · suroviny vrátené':nameOf(g,0,q.k)+' · výstavba sa začala',q,!!error);
  return structure;
}
export function train(g,side,k,id=0){
  const {dest,error}=production(g,side,k,id);
  if(error)return error;
  pay(g,side,k);dest.queue.push({k,left:COST[k][3]*TPS});
}
export function construct(g,side,k,p,fixedId=0){
  const error=production(g,side,k).error||placement(g,side,k,p);
  if(error)return error;
  pay(g,side,k);
  beginConstruction(g,side,k,p,fixedId);
}
function beginConstruction(g,side,k,p,fixedId=0){
  const o=spawn(g,side,k,p);
  // A plan may reorder two placements. Keep later orders (such as
  // disassembly or setting a rally point) bound to the intended structure.
  if(fixedId){o.id=fixedId;g.next=Math.max(g.next-1,fixedId+1)}
  o.build=COST[k][3]*TPS;o.hp=.22*o.max;
  g.revision++;
  return o;
}
function formation(list,p,i,style=0,from=null) {
  if(list.length===1)return p;
  const n=list.length,size=style===3?62:style?40:35;
  const cols=style===1?Math.min(n,Math.ceil(Math.sqrt(n)*2.3),12):
    style===2?Math.ceil(n/10):Math.ceil(Math.sqrt(n));
  const row=Math.floor(i/cols),width=Math.min(cols,list.length-row*cols);
  const sign=list[0].side?-1:1;
  const cross=(i%cols-(width-1)/2)*size,depth=(row-(Math.ceil(n/cols)-1)/2)*size;
  if(from&&style) {
    // The front rank faces the final point, including on diagonal routes.
    const heading=Math.atan2(p.y-from.y,p.x-from.x),dx=Math.cos(heading),dy=Math.sin(heading);
    return {x:p.x-cross*dy-depth*dx,y:p.y+cross*dx-depth*dy};
  }
  return {x:p.x+sign*cross,y:p.y+sign*depth};
}
export function command(g,side,list,kind,p={},append=false,target=0,style=0,march=false,chainIds=null) {
  if(!list.length)return 'Vyber jednotku';
  const w=world(g);
  const taking=kind==='gather'||kind==='auto';
  if(taking&&!list.some(o=>o.k===8))return 'Vyber ťažiara';
  if(kind==='gather'&&!g.patches[target]?.amount)return 'Ložisko je vyčerpané';
  if(!['auto','stop','hold','gather'].includes(kind)&&!Number.isFinite(p.x+p.y))return 'Vyber cieľ';
  const joins=o=>chainIds?chainIds.includes(o.id):append;
  if(append&&list.some(o=>joins(o)&&o.orders.length>=32))return 'Trasa je plná';
  const origin=kind==='patrol'||style?center(append?list.map(o=>joins(o)?o.orders.at(-1)||o:o):list):null;
  const pace=march&&['attack','move','patrol'].includes(kind)?Math.min(...list.map(o=>STATS[o.k].speed)):0;
  list.forEach((o,i)=>{
    if(o.side!==side||!o.mobile||o.hp<=0||(taking&&o.k!==8))return;
    if(!joins(o)||kind==='stop'||kind==='hold'||kind==='auto') {
      if(o.k===8)cancelSites(g,o);
      o.orders=[];o.path=[];o.dest=null;o.target=0;
      if(o.k===8){o.patch=null;o.work=0;o.depot=0}
    }else if(o.k===8&&o.patch!==null) {
      o.patch=null;o.work=0;o.dest=null;o.path=[];
    }
    o.hold=kind==='hold';o.guard=null;
    if(kind==='stop'||o.hold)return;
    if(kind==='auto')return autoGather(g,o);
    if(kind==='gather'){
      const patch=g.patches[target];
      if(o.orders.length){
        if(o.orders.at(-1).kind==='gather')o.orders.pop();
        o.orders.push({x:patch.x,y:patch.y,kind,target});return;
      }
      return assignPatch(o,patch);
    }
    const q=bounded(w,kind==='focus'?p:formation(list,p,i,style,origin),16);
    const task={...q,kind,target};
    if(pace)task.pace=pace;
    if(kind==='patrol') {
      const previous=o.orders.at(-1);
      task.start=previous?{x:previous.x,y:previous.y}:bounded(w,formation(list,origin,i,style,p),16);
    }
    o.orders.push(task);
  });
}
// In a paused plan the first order replaces a unit's pre-pause route.
// Later waypoints extend the route, even after a reorder or a partial
// change of selection. Explicit Shift orders always append to the old route.
export function schedule(c,prior) {
  if(!c.autoChain)return c;
  const waiting=new Set();
  for(const item of prior){
    if(item.op==='order')for(const id of item.ids)waiting.add(id);
    if(item.op==='dispatch')waiting.add(item.id);
  }
  if(c.op==='dispatch')return {...c,append:waiting.has(c.id)};
  const chainIds=c.ids.filter(id=>waiting.has(id));
  return {...c,append:!!chainIds.length,chainIds};
}
// The same validation is used for live play, tactical planning and the CPU.
export function act(g,side,c) {
  if(g.winner!==null)return 'Bitka skončila';
  if(c.op==='trade') {
    const diff=TRADE[c.index],r=g.team[side].res;
    if(!diff||diff.some((d,i)=>r[i]+d<0))return 'Nedostatok surovín';
    diff.forEach((d,i)=>r[i]+=d);return;
  }
  if(c.op==='order') {
    const a=own(g,side).filter(o=>o.mobile&&c.ids.includes(o.id));
    return command(g,side,a,c.kind,c.p,c.append,c.target,c.style,c.march,c.chainIds);
  }
  if(c.op==='build')return construct(g,side,c.k,c.p,c.fixedId);
  if(c.op==='dispatch')return dispatch(g,side,c);
  if(c.op==='train')return train(g,side,c.k,c.id);
  let o=byId(g,c.id);
  if(!o||o.side!==side||o.mobile)return 'Vyber vlastnú stavbu';
  switch(c.op) {
  case 'repeat': {
    if(o.build||!CAN_PRODUCE[o.k]?.includes(c.k)||!UNITS.includes(c.k))return 'Vyber výrobnú budovu';
    o.repeat=o.repeat===c.k?null:c.k;return;
  }
  case 'cancel': {
    const q=o.queue[c.index];
    if(!q)return 'Rad je prázdny';
    if(c.expected&&q.k!==c.expected)return 'Poradie výroby sa zmenilo';
    pay(g,side,q.k,-1);o.queue.splice(c.index,1);
    if(o.repeat===q.k&&!o.queue.some(task=>task.k===q.k))o.repeat=null;
    return;
  }
  case 'rally': {
    const group=c.ids?c.ids.map(id=>byId(g,id)):[o];
    if(!group.length||group.some(a=>a?.side!==side||!CAN_PRODUCE[a.k]||a.k===3))return 'Tu nemožno nastaviť cieľ';
    for(let b of group)b.rally=c.p?bounded(world(g),c.p,16):null;
    return;
  }
  case 'sell':
    if(!o.k)return 'Veliteľstvo nemožno odstrániť';
    for(let q of o.queue)pay(g,side,q.k,-1);
    pay(g,side,o.k,o.build?-.75:-.5*o.hp/o.max);
    g.objects=g.objects.filter(a=>a!==o);g.revision++;return;
  case 'repair':
    if(o.build||o.hp>=o.max)return 'Oprava nie je potrebná';
    if(!o.repair&&g.team[side].res[0]<1)return 'Chýba ruda';
    o.repair=!o.repair;return;
  default:return 'Neznámy rozkaz';
  }
}
