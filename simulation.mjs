import {dist,dist2,closest,STATS,BONUS,GOAL,COST,TPS} from './data.mjs';
import {train,own,hq,byId,assignPatch,autoGather,command,nameOf,note,spawn,vision,tech,cancelSites,startSite} from './rules.mjs';
import {world,bounded,navigation} from './world.mjs';
import {think} from './cpu.mjs';

export function speed(g,o,pace=0) {
  const base=pace?Math.min(pace,STATS[o.k].speed):STATS[o.k].speed;
  // Veyra maintains its pace under pressure. Union combat units regain
  // their marching speed after eight seconds without taking damage.
  const faction=g.team[o.side].race?(o.k===8?1.04:1.15):(o.army&&g.time-o.hit>8*TPS?1.07:1);
  return base*faction*(tech(g,o.side,15)?1.22:1);
}
function face(o,dx){
  if(Math.abs(dx)>1)o.face=dx>0?1:-1;
}
function walk(g,o,p,stopDistance=8) {
  const d=dist2(o,p);
  if(d<=stopDistance*stopDistance)return true;
  const nav=navigation(g);
  if(!o.dest||dist2(o.dest,p)>18**2||o.pathRevision!==g.revision) {
    o.dest={x:p.x,y:p.y};o.pathRevision=g.revision;
    o.path=o.air?[bounded(world(g),p,12)]:nav.route(o,p);
    if(!o.path) {
      o.path=[];
      if(!o.side&&g.time-g.team[0].lastThreat>5)note(g,'Cesta je uzavretá',o);
      return true;
    }
  }
  if(!o.path.length)return true;
  if(!o.air) {
    if(!nav.clear(o,o.path[0])){
      o.path=nav.route(o,p)||[];
      if(!o.path.length)return true;
    }
    while(o.path.length>1&&nav.clear(o,o.path[1]))o.path.shift();
  }
  const dest=o.path[0],len=dist(o,dest);
  const step=speed(g,o,p===o.orders[0]?p.pace:0)/TPS;
  face(o,dest.x-o.x);
  o.moved=g.time;
  // A neighbor can nudge a moving unit, never erase its entire step.
  o.pushLeft=.59*Math.min(step,len);
  if(len<=step){
    o.x=dest.x;o.y=dest.y;o.path.shift();
  } else {
    o.x+=(dest.x-o.x)*step/len;o.y+=(dest.y-o.y)*step/len;
  }
  return !o.path.length;
}
function clearPath(o){o.dest=null;o.path=[]}
function deliver(g,o,all) {
  const s=g.team[o.side];
  if(o.load) {
    const planned=o.depot&&byId(g,o.depot);
    const depot=planned||closest(all,o,b=>b.k<=1&&!b.build&&b.hp>0);
    if(!depot)return;
    if(walk(g,o,depot,depot.r+32)&&!depot.build&&dist2(o,depot)<(depot.r+55)**2) {
      s.res[o.resource]+=o.load;s.harvest[o.resource]+=o.load;
      o.load=0;o.depot=0;clearPath(o);
      if(o.orders.length)o.patch=null;
    }
    return;
  }
  let p=g.patches[o.patch];
  if(!p?.amount) {
    if(o.orders.length){o.patch=null;clearPath(o);return}
    const next=closest(g.patches,o,a=>a.kind===p?.kind&&a.amount>0);
    if(next)assignPatch(o,next);else autoGather(g,o);
    return;
  }
  if(dist2(o,p)>42**2) {
    o.work=0;walk(g,o,p,30);
    return;
  }
  face(o,p.x-o.x);
  if(++o.work>=34) {
    o.resource=p.kind;
    o.load=Math.min(p.amount,Math.ceil([12,8,5][p.kind]*(tech(g,o.side,12)?1.4:1)));
    p.amount-=o.load;o.work=0;clearPath(o);
    if(!p.amount&&!o.side)note(g,'Vyčerpané ložisko · hľadám ďalšie',p);
  }
}
function construction(g,o) {
  const s=g.team[o.side],sign=o.side?-1:1;
  if(o.build) {
    const ticks=COST[o.k][3]*TPS;
    o.hp=Math.min(o.max,o.hp+o.max*.78/ticks);
    if(!--o.build) {
      s.built++;
      if(!o.side)note(g,nameOf(g,0,o.k)+' · hotovo',o);
    }
    return;
  }
  if(o.repair&&g.time%2===0&&g.time-o.hit>20) {
    if(s.res[0]>=1&&o.hp<o.max) {
      s.res[0]--;o.hp=Math.min(o.max,o.hp+8);
    }
    if(o.hp>=o.max||s.res[0]<1)o.repair=false;
  }
  // Pay for one new order at a time. Full supply or missing resources
  // suspend automatic production without spending anything.
  if(o.repeat&&!o.queue.length&&g.time%5===0)train(g,o.side,o.repeat,o.id);
  const q=o.queue[0];
  if(!q||--q.left>0)return;
  o.queue.shift();
  if(q.k>=12){
    s.tech.push(q.k);
    if(!o.side)note(g,nameOf(g,0,q.k)+' · preskúmané',o);
    return;
  }
  const a=o.rally?Math.atan2(o.rally.y-o.y,o.rally.x-o.x):-sign*Math.PI/2;
  const radius=o.r+32;
  const p={x:o.x+Math.cos(a)*radius,y:o.y+Math.sin(a)*radius};
  let start=navigation(g).nearest(p,o);
  if(!start)start=world(g).starts[o.side];
  const unit=spawn(g,o.side,q.k,start);s.trained++;
  if(o.rally) {
    const patch=closest(g.patches,o.rally,x=>x.amount>0);
    if(q.k===8&&patch&&dist2(o.rally,patch)<50**2)assignPatch(unit,patch);
    else command(g,o.side,[unit],q.k===8?'move':'attack',o.rally);
  } else if(q.k===8)autoGather(g,unit);
}
function inReach(o,e,extra=0) {
  return dist2(o,e)<=(STATS[o.k].range+e.r+extra)**2;
}
function fire(g,o,e) {
  if(o.cd)return;
  const spec=STATS[o.k];
  let damage=spec.dmg*(e.k===BONUS[o.k]?1.6:1);
  if(o.k===9&&!e.mobile)damage*=2.6;
  if(o.mobile&&tech(g,o.side,14))damage*=1.25;
  if(e.mobile&&tech(g,e.side,13))damage*=.8;
  o.shot=g.time;face(o,e.x-o.x);
  e.hp-=damage;e.hit=g.time;
  o.cd=spec.cd;
  g.fx.push({x:o.x,y:o.y,bx:e.x,by:e.y,side:o.side,t:g.time,
    power:o.k===9,seen:o.seen||e.seen||o.side===0});
  if(!e.side&&(!e.mobile||e.k===8)&&g.time-g.team[0].lastThreat>62) {
    note(g,e.mobile?'Ťažiari pod útokom':'Útok na základňu',e,true);g.team[0].lastThreat=g.time;
  }
  if(e.hp<=0) {
    if(e.k===8&&e.orders.some(q=>q.kind==='site')){
      cancelSites(g,e);
      if(!e.side)note(g,'Strata ťažiara · stavebné náklady vrátené',e,true);
    }
    g.team[o.side].kills++;
    if(!e.mobile)g.revision++;
    if(!e.side&&!e.mobile)note(g,'Strata · '+nameOf(g,0,e.k),e,true);
    g.fx.push({x:e.x,y:e.y,t:g.time,burst:true,size:e.mobile?25:60,seen:!e.side||e.seen});
  }
}
function nextOrder(o) {
  const q=o.orders.shift();clearPath(o);o.target=0;
  if(q?.kind==='patrol'&&!o.orders.length) {
    o.orders.push({kind:'patrol',...q.start,pace:q.pace,start:{x:q.x,y:q.y}});
  }
}
function chooseEnemy(o,enemies,extra) {
  let selected=null,priority=Infinity;
  for(let e of enemies) {
    if(e.hp<=0||!e.seen||(o.k===9&&e.air)||!inReach(o,e,extra))continue;
    let d=dist2(o,e);
    if(o.k===9&&!e.mobile)d-=100000;
    else if(e.army||e.k===7||e.k===0)d-=40000;
    if(e.id===o.target)d-=4000;
    if(!inReach(o,e))d+=95000;
    if(d<priority){selected=e;priority=d}
  }
  return selected;
}
function behavior(g,o,enemies,all) {
  let task=o.orders[0];
  if(o.k===8) {
    if(o.patch!=null)return deliver(g,o,all);
    if(task?.kind==='site'){
      if(walk(g,o,task,165)){
        const structure=startSite(g,o,task);nextOrder(o);
        if(!o.orders.length) {
          // A new remote base should serve its own resource cluster.
          const nearby=structure?.k===1&&closest(g.patches,task,p=>p.amount&&dist2(p,task)<357**2);
          if(nearby){assignPatch(o,nearby);o.depot=structure.id}
          else autoGather(g,o);
        }
      }
      return;
    }
    if(task?.kind==='gather'){
      nextOrder(o);
      o.patch=task.target;o.work=0;
      return;
    }
    if(task&&walk(g,o,task))nextOrder(o);
    return;
  }
  if(!STATS[o.k].dmg||o.build)return;
  if(o.cd)o.cd--;
  if(task?.kind==='focus') {
    const e=byId(g,task.target);
    if(!e||!e.seen||(o.k===9&&e.air)) {
      if(!e||o.k===9&&e.air){nextOrder(o);return}
      task.kind='attack';task.target=0;
    } else {
      task.x=e.x;task.y=e.y;o.target=e.id;
      if(inReach(o,e))fire(g,o,e);else walk(g,o,e);
      return;
    }
  }
  const strict=task?.kind==='move';
  const chasing=task?.kind==='attack'||task?.kind==='patrol';
  const guarding=!task&&o.army&&!o.hold;
  if(guarding&&!o.guard)o.guard={x:o.x,y:o.y};
  const guardRange=guarding&&dist2(o,o.guard)<52**2?36:0;
  const enemy=chooseEnemy(o,enemies,chasing?85:guardRange);
  o.target=enemy?.id||0;
  if(enemy) {
    if(inReach(o,enemy))fire(g,o,enemy);else if(chasing||guarding)walk(g,o,enemy);
    if(!strict)return;
  }
  if(task&&walk(g,o,task,12))nextOrder(o);
  else if(guarding&&!enemy&&dist2(o,o.guard)>35**2)walk(g,o,o.guard,24);
}
// Local separation is only among neighboring mobile units, never through rock.
function separate(g) {
  const nav=navigation(g),cells=new Map();
  const shift=(o,dx,dy)=>{
    const d=Math.hypot(dx,dy);
    if(!d)return;
    const f=o.moved===g.time?Math.min(o.pushLeft/d,1):o.hold?.15:1;
    const p={x:o.x+dx*f,y:o.y+dy*f};
    // At a tight corner a sideways nudge may break line of travel and make
    // several units keep replanning back to the same grid square forever.
    // Only separate a walking unit if it can still reach its next waypoint.
    const moving=o.moved===g.time&&o.path.length;
    if(o.air||nav.free(p)&&(!moving||nav.clear(p,o.path[0]))){
      o.x=p.x;o.y=p.y;
      if(o.moved===g.time)o.pushLeft=Math.max(0,o.pushLeft-f*d);
    }
  };
  for(let o of g.objects)if(o.mobile) {
    const k=(o.x/48|0)+(o.y/48|0)*256;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=cells.get(k+i+256*j);
      if(!group)continue;
      for(let e of group){
        if(o.air!==e.air)continue;
        const rr=o.r+e.r+2,d2=dist2(o,e);
        if(d2>=rr*rr)continue;
        const d=Math.sqrt(d2);
        const dx=d?(o.x-e.x)/d:1,dy=d?(o.y-e.y)/d:0,f=(rr-d)*.27;
        shift(o,dx*f,dy*f);shift(e,-dx*f,-dy*f);
      }
    }
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(o);
    if(o.air)Object.assign(o,bounded(nav.world,o,12));
    else if(!nav.free(o)){
      const p=nav.nearest(o);
      if(p){o.x=p.x;o.y=p.y;clearPath(o)}
    }
  }
}
function capture(g) {
  for(const p of g.nodes) {
    let a=false,b=false;
    for(let o of g.objects)if(o.army&&dist2(o,p)<94**2){
      if(o.side)b=true;else a=true;
    }
    if(a===b)continue;
    p.meter=Math.min(60,Math.max(-60,p.meter+(a?1:-1)));
    if(!p.meter)p.owner=-1;
    if(Math.abs(p.meter)===60){
      const team=+(p.meter<0);
      if(team!==p.owner)note(g,(team?'CPU získal bod ':'Máš bod ')+'ABC'[p.i],p);
      p.owner=team;
    }
  }
}
function economy(g,side,all) {
  const s=g.team[side],nodes=g.nodes.filter(p=>p.owner===side).length;
  s.res[0]+=.058+.04*nodes;s.res[1]+=.026;s.res[2]+=.01+.018*nodes;
  if(g.mode&&nodes>=2)s.score++;
  if(g.time%10||!s.tech.includes(17))return;
  const depots=all.filter(o=>o.k<=1&&!o.build);
  for(let o of all)if(o.hp<o.max&&o.hp>0&&!o.build&&g.time-o.hit>55) {
    if(s.race?o.mobile:depots.some(d=>dist2(o,d)<260**2))o.hp=Math.min(o.max,o.hp+(o.mobile?6:10));
  }
}
export function tick(g,cpus=[-1,g.level]){
  if(g.winner!==null)return;
  g.time++;
  if(g.time%3===1)vision(g);
  for(let i=0;i<2;i++)if(cpus[i]>=0)think(g,i,cpus[i]);
  let groups=[own(g,0),own(g,1)];
  for(let i=0;i<2;i++) {
    economy(g,i,groups[i]);
    for(let o of groups[i])if(!o.mobile)construction(g,o);
  }
  for(let i of (g.time%2?[1,0]:[0,1]))
    for(let o of groups[i])if(o.hp>0)behavior(g,o,groups[1-i],groups[i]);
  g.objects=g.objects.filter(o=>o.hp>0);
  g.fx=g.fx.filter(f=>g.time-f.t<(f.burst?7:4));
  separate(g);capture(g);
  for(let side=0;side<2;side++)if(!hq(g,1-side)||g.team[side].score>=GOAL*TPS){
    g.winner=side;g.reason=hq(g,1-side)?'Kontrola územia':'Zničenie veliteľstva';break;
  }
}
