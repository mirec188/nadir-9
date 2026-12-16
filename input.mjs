import {dist,dist2,clamp} from './data.mjs';
import {inside} from './world.mjs';
import {placement} from './rules.mjs';

export function pick(g,p,z,touch=false) {
  let obj,nearest=Infinity;
  // A mobile unit must be selectable even while crossing a mine or structure.
  for(let o of g.objects)if(!o.side||o.seen) {
    const d=dist2(p,o);
    const r=Math.max(o.r+(o.mobile?6:1),(touch?20:10)/z);
    const weight=d/r**2+(o.mobile?0:.37);
    if(d<=r*r&&weight<nearest){nearest=weight;obj=o}
  }
  const patch=g.patches.find(a=>a.amount>0&&dist2(a,p)<Math.max(34,20/z)**2);
  const node=g.nodes.find(a=>dist2(a,p)<70**2);
  return {obj,patch,node};
}
export function attach(app){
  const scene=app.scene,el=scene.el,mini=scene.mini;
  let keys=new Set(),points=new Map(),gesture=null,pinch=null,hold,hot=null,lastClick,miniId=null,press=null,recent=null,mouse=null;
  const active=()=>app.g&&app.g.winner===null&&!document.querySelector('#modal').open;
  const local=(el,e)=>{const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
  for(let t of [el,mini])t.addEventListener('contextmenu',e=>e.preventDefault());
  function cancel(){
    keys.clear();points.clear();pinch=gesture=mouse=null;clearTimeout(hold);
    el.classList.remove('panning');app.ui.box=null;
  }
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);
  el.addEventListener('pointerdown',e=>{
    if(!active()||e.button>2)return;
    e.preventDefault();el.setPointerCapture(e.pointerId);
    const p=local(el,e),touch=e.pointerType!=='mouse',ui=app.ui;
    points.set(e.pointerId,p);
    clearTimeout(hold);
    if(points.size>1) {
      gesture=null;ui.box=null;
      const [a,b]=points.values();
      pinch={d:dist(a,b),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      return;
    }
    const a=scene.toWorld(p);
    let kind=touch||e.button!==0||ui.placing||ui.aim?'pan':'box';
    if(ui.boxMode&&e.button===0)kind='box';
    gesture={from:p,last:p,a,touch,kind,moved:false,right:e.button===2,
      add:e.shiftKey||e.ctrlKey||e.metaKey};
    if(touch&&!ui.placing&&!ui.aim&&!ui.panel){
      hold=setTimeout(()=>{
        if(gesture&&!gesture.moved){
          gesture.kind='box';gesture.held=true;ui.box={a,b:a};
          if(navigator.vibrate)navigator.vibrate(12);
        }
      },340);
    }
  });
  el.addEventListener('pointermove',e=>{
    if(!active())return;
    const ui=app.ui,p=local(el,e),pos=scene.toWorld(p);
    mouse=e.pointerType==='mouse'?p:null;
    if(e.pointerType==='mouse'&&!points.size) {
      ui.hover=pick(app.g,pos,scene.camera.z).obj?.id||null;
      if(ui.placing){ui.ghost=pos;app.hint()}
      return;
    }
    if(!points.has(e.pointerId))return;
    points.set(e.pointerId,p);
    if(pinch&&points.size>1) {
      const [a,b]=points.values(),d=dist(a,b),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
      if(pinch.d>5)scene.zoom(d/pinch.d,pinch.x,pinch.y);
      scene.pan(pinch.x-x,pinch.y-y);
      pinch={d,x,y};return;
    }
    const s=gesture;if(!s)return;
    if(!s.moved&&dist(p,s.from)<(s.touch?7:4))return;
    clearTimeout(hold);s.moved=true;
    if(s.kind==='box'){
      ui.box={a:s.a,b:pos};
    }else{
      el.classList.add('panning');scene.pan(s.last.x-p.x,s.last.y-p.y);
      if(ui.placing&&ui.ghost&&s.touch) {
        ui.ghost=scene.toWorld({x:scene.w/2,y:scene.h*.42});app.hint();
      }
    }
    s.last=p;
  });
  el.addEventListener('pointerup',e=>{
    clearTimeout(hold);points.delete(e.pointerId);
    if(!points.size)pinch=null;
    const s=gesture;gesture=null;el.classList.remove('panning');
    if(!s||!active())return;
    const ui=app.ui;
    if(s.moved&&s.kind==='box'){
      if(!ui.box)return;
      const {a,b}=ui.box;
      const all=app.g.objects.filter(o=>!o.side&&o.mobile&&
        o.x>=Math.min(a.x,b.x)-o.r*.5&&o.x<=Math.max(a.x,b.x)+o.r*.5&&
        o.y>=Math.min(a.y,b.y)-o.r*.5&&o.y<=Math.max(a.y,b.y)+o.r*.5);
      const subset=s.add||!all.some(o=>o.army)?all:all.filter(o=>o.army);
      ui.box=null;ui.boxMode=false;
      app.select(subset.map(a=>a.id),s.add);return;
    }
    ui.box=null;
    if(s.moved||e.button===1)return;
    const pos=scene.toWorld(local(el,e));
    if(ui.panel&&!s.right&&!ui.aim&&!ui.placing){
      app.perform('dismiss');if(s.touch)return;
    }
    if(ui.placing){
      if(s.right){app.perform('dismiss');return}
      ui.ghost=pos;
      if(!s.touch||s.held)app.place(s.add);else app.hint();
      return;
    }
    if(!inside(scene.m,pos,-42)){app.notify('Za hranicou bojiska');return}
    const {obj,patch,node}=pick(app.g,pos,scene.camera.z,s.touch);
    const twice=obj&&lastClick?.id===obj.id&&performance.now()-lastClick.t<380;
    lastClick=obj?{id:obj.id,t:performance.now()}:null;
    if(ui.aim||s.right) {
      app.orderAt(pos,{obj,patch,node,append:s.add});return;
    }
    if(s.touch&&scene.camera.z<=scene.min+.025&&!ui.boxMode&&!app.selection().some(o=>o.mobile)){
      scene.center(pos,true);return;
    }
    if(obj&&!obj.side) {
      if(ui.boxMode&&s.touch) {
        app.select([obj.id],true);ui.boxMode=true;app.refresh();return;
      }
      if((twice||s.held)&&!s.add){
        const list=app.g.objects.filter(o=>!o.side&&o.k===obj.k).filter(o=>{
          const p=scene.toScreen(o);
          return p.x>=0&&p.x<=scene.w&&p.y>=0&&p.y<=scene.h;
        });
        if(!obj.mobile&&list.length===1&&ui.ids[0]===obj.id)app.perform('details');
        else app.select(list.map(o=>o.id));
      }else if(!s.add&&!obj.mobile&&ui.ids[0]===obj.id&&ui.ids.length===1)app.perform('details');
      else app.select([obj.id],s.add);
      return;
    }
    if(s.touch&&ui.ids.length) {
      const selected=app.selection();
      if(selected.some(o=>o.mobile)&&(!patch||selected.some(o=>o.k===8))) {
        app.orderAt(pos,{obj,patch,node});return;
      }
    }
    if(obj)app.inspect(obj);
    else if(patch)app.showResource(patch);
    else if(node)app.inspectNode(node);
    else app.select([]);
  });
  el.addEventListener('pointercancel',cancel);
  el.addEventListener('pointerleave',()=>{app.ui.hover=null;mouse=null});
  el.addEventListener('wheel',e=>{
    e.preventDefault();if(!active())return;
    const a=local(el,e);scene.zoom(Math.exp(-clamp(e.deltaY,-170,170)*.00165),a.x,a.y);
  },{passive:false});
  function radar(e) {
    const u=local(mini,e),p={x:u.x*scene.m.w/mini.clientWidth,y:u.y*scene.m.h/mini.clientHeight};
    if(e.button===2||app.ui.aim) {
      if(e.type==='pointerdown')app.orderAt(p,{append:e.shiftKey,mini:true});
      return;
    }
    scene.center(p);if(app.ui.placing){app.ui.ghost=p;app.hint()}
  }
  mini.addEventListener('pointerdown',e=>{
    if(!active())return;
    e.preventDefault();
    mini.setPointerCapture(e.pointerId);
    if(!app.ui.aim&&e.button===0)miniId=e.pointerId;
    radar(e);
  });
  mini.addEventListener('pointermove',e=>{if(active()&&e.pointerId===miniId)radar(e)});
  const miniEnd=()=>{miniId=null};
  mini.addEventListener('pointerup',miniEnd);mini.addEventListener('pointercancel',miniEnd);
  const move=new Set(['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','KeyW','KeyS','KeyA','KeyD']);
  const shortcuts={Space:'pause',KeyB:'build',KeyV:'train',KeyR:'science',KeyQ:'orders',
    KeyT:'aim-attack',KeyM:'aim-move',KeyP:'aim-patrol',KeyX:'stop',KeyH:'hold',KeyG:'aim-rally',
    F2:'army',F1:'help',Home:'homebase',KeyF:'center',KeyZ:'world',Digit0:'homebase',
    Equal:'zoomIn',Minus:'zoomOut',Backquote:'worker',KeyI:'idle',Tab:'cycle'};
  window.addEventListener('keydown',e=>{
    if(!active())return;
    if(e.code==='Escape'){
      e.preventDefault();
      if(app.ui.panel||app.ui.placing||app.ui.aim||app.ui.boxMode)app.perform('dismiss');
      else if(app.ui.ids.length)app.select([]);else app.perform('menu');
      return;
    }
    if(app.frozen&&(e.ctrlKey||e.metaKey)&&!e.altKey&&['KeyZ','KeyY'].includes(e.code)){
      e.preventDefault();
      if(!e.repeat)app.perform(e.shiftKey||e.code==='KeyY'?'redo':'undo');
      return;
    }
    const digit=/^Digit[1-4]$/.test(e.code);
    if((e.metaKey||e.ctrlKey||e.altKey)&&!digit)return;
    if(digit&&e.altKey){
      e.preventDefault();if(!e.repeat)app.perform('bookmark-'+e.code[5],{overwrite:e.shiftKey});
      return;
    }
    if(move.has(e.code)){keys.add(e.code);e.preventDefault();return}
    const action=digit?'group-'+e.code[5]:shortcuts[e.code];
    if(!action)return;
    e.preventDefault();if(!e.repeat)app.perform(action,{overwrite:e.ctrlKey||e.metaKey,add:e.shiftKey});
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  // Some touch browsers suppress a synthetic click right after a map drag.
  // Handle completed taps ourselves, keeping native click for mouse and keyboard.
  const forget=()=>{clearTimeout(hot);press=null};
  document.addEventListener('pointerdown',e=>{
    forget();
    if(e.pointerType!=='touch'||!e.isPrimary)return;
    const b=e.target.closest('button[data-act]');
    if(!b||b.disabled)return;
    const action=b.dataset.act;
    press={action,id:e.pointerId,x:e.clientX,y:e.clientY,held:false};
    if(action.startsWith('group-')||action.startsWith('bookmark-'))hot=setTimeout(()=>{
      if(press){
        press.held=true;
        app.perform(action,{overwrite:true});
        if(navigator.vibrate)navigator.vibrate(12);
      }
    },500);
  },true);
  document.addEventListener('pointermove',e=>{
    if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>11)forget();
  },true);
  document.addEventListener('pointercancel',forget,true);
  document.addEventListener('pointerup',e=>{
    if(!press||e.pointerId!==press.id)return;
    const a=press;forget();
    recent={x:e.clientX,y:e.clientY,time:performance.now()};
    const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-act]');
    if(!a.held&&b&&!b.disabled&&b.dataset.act===a.action)app.perform(a.action);
  },true);
  document.addEventListener('click',e=>{
    if(e.detail&&recent&&performance.now()-recent.time<550&&Math.hypot(recent.x-e.clientX,recent.y-e.clientY)<14){
      e.preventDefault();e.stopPropagation();recent=null;return;
    }
    const b=e.target.closest('button[data-act]');
    if(b&&!b.disabled)app.perform(b.dataset.act,{overwrite:e.ctrlKey||e.metaKey,add:e.shiftKey});
  },true);
  return dt=>{
    if(!active()){keys.clear();mouse=null;return}
    const a=keys.has('KeyA')||keys.has('ArrowLeft'),d=keys.has('KeyD')||keys.has('ArrowRight');
    const w=keys.has('KeyW')||keys.has('ArrowUp'),s=keys.has('KeyS')||keys.has('ArrowDown');
    let dx=d-a,dy=s-w;
    if(app.edge&&mouse&&!app.ui.panel&&(!gesture||gesture.kind==='box')){
      const motion=(p,size)=>clamp((p-size+16)/16,0,1)-clamp((16-p)/16,0,1);
      dx=dx||motion(mouse.x,scene.w);dy=dy||motion(mouse.y,scene.h);
    }
    if(!dx&&!dy)return;
    scene.pan(dx*dt*.73,dy*dt*.73);
    if(mouse){
      const pos=scene.toWorld(mouse);
      if(app.ui.box)app.ui.box.b=pos;
      if(app.ui.placing){app.ui.ghost=pos;app.hint()}
      app.ui.hover=pick(app.g,pos,scene.camera.z).obj?.id||null;
    }
  };
}
