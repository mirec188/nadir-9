// Plan entries are immutable. Edit snapshots only copy the list of commands,
// never the simulation, and the undo stack lives only for the current pause.
import {act,byId,hq,production,schedule} from './rules.mjs';
import {center,dist2,RES} from './data.mjs';
import {world} from './world.mjs';
export const MAX_PLAN=96;
export function beginHistory(plan=[]) {
  // A reloaded plan may still be shortened one step at a time.
  return {past:plan.map((_,i)=>plan.slice(0,i)), future:[]};
}
export function remember(history,current,next,action='add'){
  if(action==='undo'){
    history.past.pop();
    history.future.push(current);
  }else if(action==='redo'){
    history.future.pop();
    history.past.push(current);
  }else{
    history.past.push(current);
    if(history.past.length>MAX_PLAN)history.past.shift();
    history.future.length=0;
  }
  return next;
}
export function prepareStep(g,entry,prior){
  const cmd=schedule(entry,prior);
  // Automatic training can move to another factory when steps change order.
  // Remember where it landed, without locking the command to that factory.
  if(cmd.op==='train')return {...cmd,source:production(g,0,cmd.k,cmd.id).dest?.id};
  if(cmd.op==='sell'){
    const o=byId(g,cmd.id);
    if(o)return {...cmd,at:{x:o.x,y:o.y}};
  }
  return cmd;
}
export function editPlan(base,plan,history,action,i) {
  let commands=plan.slice();
  switch(action) {
    case 'undo':commands=history.past.at(-1);break;
    case 'redo':commands=history.future.at(-1);break;
    case 'clear':if(!commands.length)return {};commands=[];break;
    case 'drop':if(!commands[i])return {};commands.splice(i,1);break;
    case 'up':case 'down':{
      const j=action==='up'?i-1:i+1;
      if(!commands[i]||!commands[j])return {};
      [commands[i],commands[j]]=[commands[j],commands[i]];
      break;
    }
    default:return {};
  }
  if(!commands)return {};
  const candidate=structuredClone(base),next=[];
  for(const entry of commands) {
    const cmd=prepareStep(candidate,entry,next);
    const error=act(candidate,0,cmd);
    if(error)return {error};
    next.push(cmd);
  }
  return {game:candidate,plan:remember(history,plan,next,action)};
}

export function planLocation(g,cmd){
  const ids=cmd.ids||[cmd.fixedId||cmd.source||cmd.id||hq(g,0)?.id];
  const selection=ids.map(id=>byId(g,id)).filter(o=>o&&!o.side);
  const position=cmd.p||cmd.at||(selection.length?center(selection):null);
  if(!position)return null;
  const w=world(g),node=g.nodes.find(n=>dist2(n,position)<95**2);
  const patch=cmd.kind==='gather'?g.patches[cmd.target]:null;
  const place=patch?RES[patch.kind]:node?'Bod '+'ABC'[node.i]:
    dist2(w.starts[0],position)<185**2?'Domov':
    dist2(w.starts[1],position)<185**2?'Základňa CPU':'';
  const point=Math.round(position.x)+' / '+Math.round(position.y);
  return {position,ids:selection.map(o=>o.id),label:place?place+' · '+point:point};
}
