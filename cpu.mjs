import {dist,dist2,closest,center,TECH,BONUS,MAX_SUPPLY} from './data.mjs';
import {own,train,construct,act,command,random,population,tech,placement,autoGather} from './rules.mjs';
import {world} from './world.mjs';

// CPU choices only use the player's known starting location, publicly marked
// objectives, visible opponents and the same actions available to a human.
function buildNear(g,side,k,at,min=112,max=300) {
  const offset=random(g)*Math.PI*2;
  for(let i=0;i<80;i++) {
    const angle=offset+i*2.399963, r=min+(max-min)*Math.sqrt(i/80);
    const p={x:at.x+r*Math.cos(angle),y:at.y+r*Math.sin(angle)};
    if(!placement(g,side,k,p))return !construct(g,side,k,p);
  }
  return false;
}
function expand(g,side,level,a) {
  const t=g.team[side],ai=t.ai;
  if(g.time<[2080,1600,1140][level])return false;
  const posts=a.filter(o=>o.k<=1);
  if(posts.length>=[2,3,4][level])return false;
  if(ai.outpost) {
    const o=a.find(o=>o.id===ai.outpost.id);
    const p=ai.outpost;
    if(!o||g.time-ai.outpost.t>600) {ai.outpost=null;return false}
    if(dist2(o,p)<155**2) {
      if(buildNear(g,side,1,p,70,153)){
        ai.outpost=null;autoGather(g,o);
        const nearby=a.filter(x=>x.k===8&&x!==o).sort((a,b)=>dist2(a,p)-dist2(b,p));
        for(let x of nearby.slice(0,3)) {
          const field=closest(g.patches,p,f=>f.amount&&f.kind===g.patches[x.patch]?.kind);
          if(field)command(g,side,[x],'gather',field,false,field.i);
        }
        return true;
      }
    }
    return false;
  }
  if(t.res[0]<145||t.res[1]<70)return false;
  const origin=posts[0];
  const p=closest(g.patches,origin,f=>f.amount>650&&f.kind===1&&posts.every(d=>dist2(d,f)>420**2));
  if(!p)return false;
  const o=closest(a,p,x=>x.k===8);
  if(!o)return false;
  ai.outpost={id:o.id,x:p.x,y:p.y,t:g.time};
  command(g,side,[o],'move',p);
  return true;
}
function produce(g,side,level,a){
  const t=g.team[side],ai=t.ai,s=t.res,home=a.find(o=>o.k===0);
  if(s[0]<90&&s[2]>(level===2?155:245))act(g,side,{op:'trade',index:0});
  if(s[1]<40&&s[0]>210)act(g,side,{op:'trade',index:1});
  if(s[1]>(level===2?250:460)&&s[2]<160)act(g,side,{op:'trade',index:2});
  const count=k=>a.filter(o=>o.k===k).length;
  const finished=k=>a.some(o=>o.k===k&&!o.build);
  const pop=population(g,side),free=pop.cap-pop.used-pop.queued;
  const incomeTarget=[9,12,18][level];
  const labs=finished(3),factory=finished(2);
  if(level>0)for(let b of a)if(!b.mobile&&!b.build&&!b.repair&&b.hp<b.max*.7&&s[0]>100)act(g,side,{op:'repair',id:b.id});
  for(let o of a)if(o.k===8&&o.patch==null&&!o.orders.length&&o.id!==ai.outpost?.id)autoGather(g,o);
  if(free<=4&&pop.cap<(g.limit||MAX_SUPPLY)&&!a.some(o=>o.k===11&&o.build)) {
    if(buildNear(g,side,11,home))return;
    if(free<=1&&s[0]<70)return;
  }
  if(!count(2)) {buildNear(g,side,2,home);return}
  const workers=count(8);
  if(workers<incomeTarget&&free>0&&!a.some(o=>o.k<=1&&o.queue.length)&&
    (workers<8||workers<7+Math.floor(g.time/[230,140,100][level]))) {
    if(!train(g,side,8)&&level===0)return;
  }
  if(!count(3)&&g.time>[640,535,460][level]&&ai.profile!==1||(!count(3)&&g.time>640)){
    if(buildNear(g,side,3,home)||count(4)+count(5)>1)return;
  }
  if(!count(7)&&g.time>[750,460,380][level]&&s[0]>115){
    const target=world(g).starts[1-side],dx=target.x-home.x,dy=target.y-home.y,d=Math.hypot(dx,dy);
    if(buildNear(g,side,7,{x:home.x+dx/d*169,y:home.y+dy/d*169},10,127))return;
  }
  if(expand(g,side,level,a))return;
  if(ai.outpost&&s[0]<135)return;
  if(labs&&!a.some(o=>o.k===3&&o.queue.length)&&g.time>[920,830,620][level]){
    const next=(level===2?[14,12,13,17,15,16]:[12,14,13,17,15,16]).find(k=>!tech(g,side,k));
    if(next&&s[1]>=100&&s[2]>=90&&a.filter(o=>o.army).length>3){train(g,side,next);return}
  }
  if(labs&&!count(10)&&s[0]>175&&s[2]>50&&(ai.profile===2||g.time>[1540,1100,800][level])) {
    if(buildNear(g,side,10,home))return;
  }
  if(count(2)<[1,2,3][level]&&s[0]>215&&s[1]>100&&g.time>700&&
    a.filter(o=>o.k===2).every(o=>!o.build&&o.queue.length)) {
    if(buildNear(g,side,2,home))return;
  }
  if(level===2&&count(7)<3&&s[0]>365&&s[1]>185&&g.time>1250){
    const depot=a.filter(o=>o.k<=1&&!o.build).at(-1);
    if(buildNear(g,side,7,depot,85,200))return;
  }
  const visible=g.objects.filter(o=>o.side!==side&&o.army&&o.seen);
  if(free<1||!factory)return;
  const army=a.filter(o=>o.army);
  const siege=count(9);
  let pref=(level===2&&count(5)<count(4)&&s[1]>=65)?5:random(g)<.49?4:5;
  if(level&&visible.length&&random(g)<level*.35){
    const n=k=>visible.filter(o=>o.k===k).length;
    pref=[4,5,6].sort((a,b)=>n(BONUS[b])-n(BONUS[a]))[0];
  }
  const useAir=finished(10)&&(!a.some(o=>o.k===10&&o.queue.length));
  if(labs&&army.length>=4&&siege<1+army.length/10&&g.time>900&&s[2]>50)pref=9;
  else if(useAir&&s[2]>40&&(ai.profile===2||random(g)<.48))pref=6;
  if(a.some(o=>o.k===2&&!o.build&&o.queue.length<2)||useAir) {
    const list=[pref,...(useAir?[6]:[]),...(s[1]>100?[5,4]:[4,5])];
    for(let k of list) {
      if(k===6&&!useAir)continue;
      if(k!==6&&!a.some(o=>o.k===2&&!o.build&&o.queue.length<2))continue;
      if(!train(g,side,k))break;
    }
  }
}
function maneuver(g,side,level,a){
  const ai=g.team[side].ai,w=world(g);
  const army=a.filter(o=>o.army);
  if(!army.length)return;
  const home=w.starts[side],other=w.starts[1-side],n=army.length;
  const seen=g.objects.filter(o=>o.side!==side&&o.seen&&o.hp>0);
  const baseThreat=closest(seen,home,o=>o.army&&dist2(o,home)<400**2);
  const vulnerable=seen.filter(o=>o.army&&a.some(d=>d.k<=1&&dist2(o,d)<248**2));
  const threat=baseThreat||vulnerable[0];
  if(threat){
    const group=army.filter(o=>dist2(o,home)<(dist(home,other)*.7)**2||baseThreat&&n<7);
    if(group.length)command(g,side,group,'attack',threat);
    if(baseThreat||group.length===n)return;
  }
  const waiting=army.filter(o=>!o.orders.length&&!o.target);
  const pushAt=[1950,1280,930][level]+(ai.profile===1?-280:0);
  const need=[11,9,10][level]-(ai.profile===1?2:0);
  const ownNodes=g.nodes.filter(p=>p.owner===side);
  const empty=g.nodes.filter(p=>p.owner!==side);
  if(ai.go&&(g.time-ai.go>730||n<3))ai.go=0;
  if(!ai.go&&g.time>pushAt&&n>=need&&(g.mode===0||ownNodes.length>=2||n>=14)){
    ai.go=g.time;ai.attempts++;
    ai.flank=level&&ai.attempts%2===0;
    ai.assault=false;
  }
  if(ai.go) {
    const fresh=army.filter(o=>!o.orders.length&&!o.target);
    if(!ai.assault){
      if(ai.flank) {
        const via=closest(g.nodes,center(army),p=>p.i!==1);
        command(g,side,army,'attack',via);
        command(g,side,army,'attack',other,true);
      }else command(g,side,army,'attack',other);
      ai.assault=true;
    }else if(fresh.length)command(g,side,fresh,'attack',other);
    if(level>0){
      const target=seen.find(o=>o.k===0);
      if(target)command(g,side,army.filter(o=>o.k===9||dist2(o,target)<170**2),'focus',target,false,target.id);
    }
    return;
  }
  if(level===2&&g.time<350) {
    if(!ai.scout){
      const o=army.find(o=>o.k===4);
      const near=closest(g.nodes,home,p=>p.i!==1);
      if(o){command(g,side,[o],'attack',near);ai.scout=o.id}
    }
    return;
  }
  if(g.time<[680,350,185][level])return;
  if(level===2){
    const target=closest(empty.length?empty:g.nodes,center(army));
    const danger=seen.filter(o=>o.army);
    const total=units=>units.reduce((s,o)=>s+o.hp,0);
    const engaged=army.filter(o=>o.target);
    if(engaged.length&&total(army)<total(danger)*.83&&n<7){
      command(g,side,army,'move',{x:home.x,y:home.y+(side?1:-1)*145});
      ai.rally=g.time;return;
    }
    if(ai.rally&&n<7&&g.time-ai.rally<100)return;
    if(n>=4) {
      const idle=army.filter(o=>!o.orders.length&&!o.target&&dist2(o,target)>91**2);
      if(idle.length)command(g,side,idle,'attack',target);
    }
    return;
  }
  if(empty.length) {
    const p=closest(empty,center(army));
    const atHome=army.filter(o=>dist2(o,home)<330**2);
    if(level!==0&&empty.length>=2&&atHome.length>=3&&n>6) {
      const q=closest(empty,home,x=>x!==p);
      command(g,side,atHome,'attack',q);
      command(g,side,army.filter(o=>!atHome.includes(o)),'attack',p);
    }else if(!army.some(o=>o.orders.length)||waiting.length===n)command(g,side,army,'attack',p);
    else if(waiting.length)command(g,side,waiting,'attack',p);
  }else if(waiting.length) {
    const p=closest(g.nodes,other);
    command(g,side,waiting.filter(o=>dist2(o,p)>125**2),'attack',p);
  }
}
export function think(g,side,level) {
  const ai=g.team[side].ai;
  if(!ai.at) {
    ai.profile=Math.floor(random(g)*3);
    ai.at=[95,48,21][level];ai.moveAt=[390,185,109][level];
  }
  if(g.time<ai.at&&g.time<ai.moveAt)return;
  const a=own(g,side);
  if(g.time>=ai.at){
    produce(g,side,level,a);
    ai.at=g.time+[90,52,19][level]+Math.floor(random(g)*8);
  }
  if(g.time>=ai.moveAt){
    maneuver(g,side,level,a);
    ai.moveAt=g.time+[85,58,21][level]+Math.floor(random(g)*7);
  }
}
