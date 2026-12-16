import {STATS,art,clamp,dist2,COST,TPS} from './data.mjs';
import {packExploration,unpackExploration} from './exploration.mjs';
import {world,navigation} from './world.mjs';
import {buildingOrder,buildRadius,sight,own} from './rules.mjs';
import {terrain,sprite,enemySprite,oval,line,shadow,canvas} from './assets.mjs';
const colors=['#48ffe3','#ff5969','#fff1d2'];
const gems=['#65efff','#ecedf4','#ffcb3e'];
const tau=2*Math.PI;
function tag(c,x,y,text,color='#ffeed5',w=31) {
  c.fillStyle='#061725eb';c.beginPath();c.roundRect(x-w/2,y-9,w,18,4);c.fill();
  c.font='13px BC';c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.fillText(text,x,y);
}
function marker(c,p,k,size=14) {
  const clr=colors[k];
  oval(c,p.x,p.y,size,size*.8,'#0c182876',clr,1.8);
  line(c,p.x-4,p.y,p.x+4,p.y,clr,1.5);line(c,p.x,p.y-4,p.x,p.y+4,clr,1.5);
}
function resource(c,p,selected,t,zoom) {
  const {x,y,amount,kind}=p;
  if(!amount) {
    c.globalAlpha=.46;sprite(c,34,x,y,39);c.globalAlpha=1;
    return;
  }
  const size=amount<325?53:73;
  oval(c,x,y+11,size*.45,size*.21,'#2f1e2a72',selected?gems[kind]:null,2);
  if(selected)oval(c,x,y+4,44,38,'#3b3d4558',gems[kind],2);
  sprite(c,24+kind,x,y,size);
  const a=Math.sin(p.i*19+.003*t);
  if(a>.80){
    const l=7*(a-.80)*5;
    const dx=x+(p.i%3-1)*12,dy=y-12;
    line(c,dx-l,dy,dx+l,dy,'#fffada',1.8);
    line(c,dx,dy-l,dx,dy+l,'#fffada',1.8);
  }
  if(zoom<.44)oval(c,x,y,8,8,gems[kind],'#0f1f29',2);
}
function relay(c,n,time,zoom) {
  const {x,y,owner,meter}=n,col=colors[owner===-1?2:owner];
  oval(c,x,y,94,94,'#17202b2d',col+'95',1.3);
  c.setLineDash([12,7]);oval(c,x,y,86,86,null,col+'bc',1.8);c.setLineDash([]);
  if(meter){
    c.beginPath();c.arc(x,y,90,-Math.PI/2,-Math.PI/2+tau*Math.abs(meter)/60);
    c.strokeStyle=colors[+(meter<0)];c.lineWidth=4;c.stroke();
  }
  oval(c,x,y+22,49,21,'#13243677');sprite(c,27,x,y-5,109);
  if(owner!==-1)oval(c,x,y-12,9+Math.sin(time/585)*2,9,null,col,2);
  if(zoom>=.65)tag(c,x,y-70,'ABC'[n.i],col,28);
}
function renderEntity(c,g,o,pos,selected,time,zoom,hover) {
  const {x,y}=pos,{k,side,build,mobile,r}=o,spec=STATS[k],color=colors[side];
  const w=spec.size,ago=g.time-o.hit;
  const lift=o.air?10+Math.sin(time/300+o.id)*3:o.moved>=g.time-1?Math.cos(time/60+o.id):0;
  if(mobile){
    oval(c,x,y+r*.51,r*1.14,r*.66,'#0e122180');
    if(selected||hover) {
      oval(c,x,y+4,r+6,r*.73+5,color+'39','#09242cac',4.8);
      oval(c,x,y+4,r+6,r*.73+5,null,hover?'white':color,2);
    }else{
      oval(c,x,y+r*.56,r+2,r*.66,null,color+'e2',side?1.8:1);
    }
    if(o.moved===g.time&&!o.air) {
      for(let j=0;j<3;j++){
        const s=(j/3+(time%430)/430)%1;
        oval(c,x-o.face*(r+s*19),y+9+Math.sin(j*9+o.id)*4,3+s*5,2+s*4,
          'rgba(248,218,180,'+(.34-.33*s)+')');
      }
    }
  } else {
    shadow(c,x+3,y+r*.5,r*1.51);
    oval(c,x,y+r*.45,r*1.12,r*.55,color+'17',color+'d4',1.8);
    if(selected||hover) {
      c.setLineDash([14,5]);
      oval(c,x,y+r*.32,r*1.28,r*.83,'#0a1a235c',hover?'white':color,2.4);
      c.setLineDash([]);
    }
  }
  if(zoom<.44&&mobile) {
    oval(c,x,y,8,8,color,'#142933',2);
    return;
  }
  const frame=art(g.team[side].race,k);
  c.globalAlpha=build?.52:1;
  const draw=side&&g.team[0].race===g.team[1].race?enemySprite:sprite;
  draw(c,frame,x,y-lift,w,mobile&&(k===5?o.face<0:o.face>0));
  c.globalAlpha=1;
  if(ago<2)oval(c,x,y,w*.4,w*.35,'#ffd3b047');
  if(o.k===8){
    if(o.load)sprite(c,24+o.resource,x-6*o.face,y-9,19);
    if(o.work>0&&o.patch!==null) {
      const p=g.patches[o.patch];
      line(c,x,y,p.x,p.y,gems[p.kind]+'90',2.2);
      oval(c,p.x,p.y,3+Math.sin(time/47),3,'#fffad7');
    }
  }
  if(o.build){
    const t=time%1700/1700;
    line(c,x-r,y+r-2*r*t,x+r,y+r-2*r*t,color,2);
  }
  if(!mobile&&o.hp<o.max*.45&&!build) {
    for(let i=0;i<5;i++){
      const a=((time+550*i)%2400)/2400;
      oval(c,x+Math.sin(a*6+i)*7+8,y-a*54,6+10*a,7+7*a,'rgba(24,22,31,'+(.6-.55*a)+')');
    }
  }
  const q=o.queue[0];
  const ty=y-w*.47-lift,sw=mobile?32:k===0?90:58;
  if(selected||hover||o.hp<o.max-1||k===0||side||q||build) {
    const bar=(y,p,color,h=4)=>{
      c.fillStyle='#081520f2';c.fillRect(x-sw/2-1,y-1,sw+2,h+2);
      c.fillStyle=color;c.fillRect(x-sw/2,y,sw*clamp(p,0,1),h);
    };
    bar(ty,o.hp/o.max,side?colors[1]:o.hp<o.max*.31?'#ffa551':color,mobile?3:4);
    if((!side&&q)||build) {
      const total=COST[build?o.k:q.k][3]*TPS;
      bar(ty+6,1-(build||q.left)/total,'#ffb965',3);
      if(!side)tag(c,x,y+w*.25,Math.ceil((build||q.left)/TPS)+' s','#ffdb93',37);
    }
    if(o.repair)tag(c,x,y+22,'+',colors[0],22);
  }
}
function fx(c,g,f,time){
  const age=Math.max(0,(time-f.t*100)/100);
  if(!f.seen)return;
  if(f.burst) {
    const a=age/7;
    oval(c,f.x,f.y,2+f.size*a,2+f.size*a,'rgba(255,144,82,'+Math.max(0,.68-a)+')','#ffd49c',1);
    for(let i=0;i<9;i++){
      const d=f.size*a*(1+Math.sin(i*17)*.45);
      const x=Math.cos(i*2.39),y=Math.sin(i*2.39);
      line(c,f.x+x*d,f.y+y*d,f.x+x*(d+6),f.y+y*(d+6),'#fff4c2',2);
    }
  } else {
    const a=clamp(age/2.5,0,1),b=Math.max(a-.44,0);
    const dx=f.bx-f.x,dy=f.by-f.y;
    const col=colors[f.side];
    line(c,f.x+dx*b,f.y+dy*b,f.x+dx*a,f.y+dy*a,col+'ad',f.power?7:4);
    line(c,f.x+dx*b,f.y+dy*b,f.x+dx*a,f.y+dy*a,'#fff9ce',1.7);
    if(a>=1)oval(c,f.bx,f.by,f.power?9:5,f.power?9:5,'#fff2c2',col,2);
  }
}
function path(c,o,points,col,zoom,t) {
  if(!points.length)return;
  const size=1/Math.max(.5,zoom);
  c.setLineDash([6*size,4*size]);c.lineDashOffset=-(t/70)%(10*size);
  let prev=o;
  for(let p of points) {
    line(c,prev.x,prev.y,p.x,p.y,'#132638af',3.6*size);
    line(c,prev.x,prev.y,p.x,p.y,col,1.8*size);
    prev=p;
  }
  c.setLineDash([]);c.lineDashOffset=0;
}

export class Scene {
  constructor(el,mini) {
    this.el=el;this.c=el.getContext('2d',{alpha:false});
    this.mini=mini;this.mc=mini.getContext('2d',{alpha:false});
    this.w=0;this.h=0;
    this.camera={x:0,y:0,z:1};this.positions=new Map();
  }
  setMap(index,cam=null,memory=null,layout=0,legacy=false) {
    this.m=world({map:index,layout,legacy});
    this.bg=terrain(index,layout,legacy);
    this.mini.width=384;this.mini.height=384*this.m.h/this.m.w;
    this.mini.style.aspectRatio=this.m.w+'/'+this.m.h;
    this.miniBg=canvas(this.mini.width,this.mini.height);
    this.miniBg.getContext('2d').drawImage(this.bg,0,0,this.miniBg.width,this.miniBg.height);
    this.fog=canvas(this.m.w/12,this.m.h/12);
    this.explored=unpackExploration(memory,this.fog.width*this.fog.height);
    this.packedMemory=null;
    this.miniTime=-1;this.fogTime=-1;this.positions.clear();this.paths=new Map();this.coverage=null;
    this.resize();
    const p=this.m.starts[0];
    this.camera=cam||{x:p.x,y:p.y-18,z:this.defaultZoom()};
    this.limit();
  }
  defaultZoom(){return clamp(Math.min(this.w/477,this.h/482),.67,1.58)}
  resize(){
    if(!this.m||!this.el.clientWidth)return;
    this.w=this.el.clientWidth;this.h=this.el.clientHeight;
    this.ratio=Math.min(2,Math.max(1,window.devicePixelRatio||1));
    const width=Math.round(this.w*this.ratio),height=Math.round(this.h*this.ratio);
    if(this.el.width!==width||this.el.height!==height){this.el.width=width;this.el.height=height}
    this.min=Math.min(this.w/this.m.w,this.h/this.m.h)*.99;
    this.limit();
  }
  limit() {
    const cam=this.camera;
    cam.z=clamp(cam.z,this.min,Math.max(2.55,this.min));
    const dx=Math.min(this.m.w/2,this.w*.5/cam.z);
    const dy=Math.min(this.m.h/2,this.h*.5/cam.z);
    cam.x=clamp(cam.x,dx,this.m.w-dx);
    cam.y=clamp(cam.y,dy,this.m.h-dy);
  }
  pan(dx,dy){this.camera.x+=dx/this.camera.z;this.camera.y+=dy/this.camera.z;this.limit()}
  center(p,reset=false) {
    if(reset||this.camera.z<=this.min+.04)this.camera.z=this.defaultZoom();
    this.camera.x=p.x;this.camera.y=p.y;this.limit();
  }
  zoom(mult,x=this.w/2,y=this.h/2) {
    const cam=this.camera,prev=cam.z;
    cam.z=clamp(prev*mult,this.min,Math.max(2.55,this.min));
    cam.x+=(x-this.w/2)*(1/prev-1/cam.z);
    cam.y+=(y-this.h/2)*(1/prev-1/cam.z);
    this.limit();
  }
  toWorld({x,y}) {
    const a=this.camera;
    return {x:a.x+(x-this.w/2)/a.z,y:a.y+(y-this.h/2)/a.z};
  }
  toScreen(p) {
    const a=this.camera;
    return {x:(p.x-a.x)*a.z+this.w/2,y:(p.y-a.y)*a.z+this.h/2};
  }
  memory(){
    return this.packedMemory??=packExploration(this.explored);
  }
  // Persistent terrain exploration and soft current sight are independent.
  updateFog(g) {
    if(!g.fog||this.fogTime===g.time)return;
    this.fogTime=g.time;this.packedMemory=null;
    const c=this.fog.getContext('2d'),{width:w,height:h}=this.fog;
    const sources=own(g,0).map(o=>({x:o.x/12,y:o.y/12,r:sight(g,o)/12}));
    for(let p of g.nodes)if(p.owner===0)sources.push({x:p.x/12,y:p.y/12,r:262/12});
    for(let a of sources) {
      const r=a.r;
      for(let y=Math.max(0,Math.floor(a.y-r));y<Math.min(h,a.y+r);y++){
        const d=Math.sqrt(Math.max(0,r*r-(a.y-y)**2));
        if(d>0)this.explored.fill(1,y*w+Math.max(0,Math.ceil(a.x-d)),y*w+Math.min(w,Math.ceil(a.x+d)));
      }
    }
    const mask=c.createImageData(w,h);
    for(let i=0;i<this.explored.length;i++){
      mask.data[i*4]=6;mask.data[i*4+1]=19;mask.data[i*4+2]=31;
      mask.data[i*4+3]=this.explored[i]?118:207;
    }
    c.putImageData(mask,0,0);
    c.globalCompositeOperation='destination-out';
    for(let a of sources) {
      const grad=c.createRadialGradient(a.x,a.y,a.r*.86,a.x,a.y,a.r*1.09);
      grad.addColorStop(0,'#000');grad.addColorStop(1,'#0000');
      c.fillStyle=grad;c.fillRect(a.x-a.r*1.1,a.y-a.r*1.1,a.r*2.2,a.r*2.2);
    }
    c.globalCompositeOperation='source-over';
  }
  buildArea(c,g,z) {
    // One unified perimeter, rather than a stack of translucent circles.
    const areas=own(g,0).filter(o=>!o.build&&buildRadius(o));
    const key=areas.map(o=>o.id+'|'+Math.round(o.x)+'|'+Math.round(o.y)).join(',');
    if(this.coverage?.key!==key) {
      const w=this.m.w,h=this.m.h;
      const ratio=Math.min(.5,1280/w);
      const mask=this.coverage?.mask||canvas(w*ratio,h*ratio),layer=mask.getContext('2d');
      layer.setTransform(mask.width/w,0,0,mask.height/h,0,0);layer.clearRect(0,0,w,h);
      const fill=(border,color)=>{
        layer.fillStyle=color;layer.beginPath();
        for(const o of areas) {
          const r=buildRadius(o)+border;
          layer.moveTo(o.x+r,o.y);layer.arc(o.x,o.y,r,0,tau);
        }
        layer.fill();
      };
      fill(3,'#63ffebcf');layer.globalCompositeOperation='destination-out';
      fill(0,'black');layer.globalCompositeOperation='source-over';fill(0,'#1ad8bc34');
      this.coverage={key,mask};
    }
    c.drawImage(this.coverage.mask,0,0,this.m.w,this.m.h);
  }
  pathPreview(g,o,orders) {
    if(o.air)return orders;
    let r=this.paths.get(o.id);
    // Reuse a route until it changes or the simulation advances.
    if(r&&r.tick===g.time&&r.orders===orders&&r.len===orders.length&&r.rev===g.revision)return r.path;
    let path=[],start=o;
    for(const order of orders) {
      const segment=navigation(g).route(start,order);
      if(!segment)break;
      path.push(...segment);start=segment.at(-1);
    }
    this.paths.set(o.id,{tick:g.time,orders,len:orders.length,rev:g.revision,path});
    return path;
  }
  drawMini(g,ui) {
    const c=this.mc,w=this.m.w,h=this.m.h,scale=this.mini.width/w;
    c.setTransform(scale,0,0,scale,0,0);
    c.drawImage(this.miniBg,0,0,w,h);
    if(g.fog)c.drawImage(this.fog,0,0,w,h);
    const size=w/126;
    for(let p of g.patches)if(p.amount>0)oval(c,p.x,p.y,size*.68,size*.68,gems[p.kind],'#172735',size*.18);
    for(let p of g.nodes){
      const col=colors[p.owner===-1?2:p.owner];
      c.save();c.translate(p.x,p.y);c.rotate(Math.PI/4);
      c.fillStyle=col;c.fillRect(-size*1.6,-size*1.6,size*3.2,size*3.2);
      c.fillStyle='#102330';c.fillRect(-size,-size,size*2,size*2);c.restore();
    }
    // A single representative route stays legible even for a large army.
    const lead=g.objects.find(o=>!o.side&&ui.ids.includes(o.id)&&(o.orders.length||o.rally));
    if(lead) {
      const points=lead.rally?[lead.rally]:lead.orders;
      const route=lead.rally?points:this.pathPreview(g,lead,points);
      const color=points[0].kind==='site'?'#ffcd72':points[0].kind==='focus'?'#ff838a':'#77ffeb';
      c.lineJoin='round';
      c.beginPath();c.moveTo(lead.x,lead.y);
      for(const p of route)c.lineTo(p.x,p.y);
      c.strokeStyle='#061521d4';c.lineWidth=size*1.35;c.stroke();
      c.strokeStyle=color;c.lineWidth=size*.7;c.stroke();
      for(const p of points)oval(c,p.x,p.y,size*1.35,size*1.35,'#0e2939',color,size*.74);
    }
    const enemy=this.m.starts[1];
    oval(c,enemy.x,enemy.y,size*3.5,size*3.5,'#33182e',colors[1],size*.8);
    for(let o of Object.values(g.team[0].known)) {
      c.fillStyle='#a9424e';c.fillRect(o.x-size,o.y-size,2*size,2*size);
    }
    for(let o of g.objects)if(!o.side||o.seen){
      const r=o.k===0?size*2:o.mobile?size*.76:size*1.14;
      c.fillStyle=ui.ids.includes(o.id)?'#fffeda':colors[o.side];
      c.fillRect(o.x-r,o.y-r,r*2,r*2);
      if(!o.side&&o.k===8)for(const q of o.orders)if(q.kind==='site'){
        c.strokeStyle='#ffcb74';c.lineWidth=size*.7;
        c.strokeRect(q.x-size*1.9,q.y-size*1.9,size*3.8,size*3.8);
      }
    }
    for(let p of g.notes)if(p.danger&&g.time-p.t<70)
      oval(c,p.x,p.y,size*(3+g.time%12/2),size*(3+g.time%12/2),null,'#ff8b67',size*.68);
    const {x,y,z}=this.camera,vw=this.w/z,vh=this.h/z;
    c.strokeStyle='#fff9eacf';c.lineWidth=4/scale;
    const x0=Math.max(8,x-vw/2),y0=Math.max(8,y-vh/2);
    c.strokeRect(x0,y0,Math.min(w-8,x+vw/2)-x0,Math.min(h-8,y+vh/2)-y0);
  }
  render(g,ui,interpolation,now) {
    if(!this.w)return;
    const c=this.c,cam=this.camera,w=this.m.w,h=this.m.h,z=cam.z,scale=this.ratio*z;
    const t=(g.time+interpolation)*100,selected=new Set(ui.ids);
    const onscreen=p=>Math.abs(p.x-cam.x)<this.w/(2*z)+160&&Math.abs(p.y-cam.y)<this.h/(2*z)+160;
    c.setTransform(1,0,0,1,0,0);
    c.fillStyle='#091621';c.fillRect(0,0,this.el.width,this.el.height);
    if(z*w<this.w-2||z*h<this.h-2){
      c.setTransform(this.ratio,0,0,this.ratio,0,0);
      for(let x=this.w/2%40;x<this.w;x+=40)line(c,x,0,x,this.h,'#23425466',.8);
      for(let y=this.h/2%40;y<this.h;y+=40)line(c,0,y,this.w,y,'#23425466',.8);
    }
    c.setTransform(scale,0,0,scale,this.el.width/2-cam.x*scale,this.el.height/2-cam.y*scale);
    c.drawImage(this.bg,0,0,w,h);
    for(let p of g.patches)if(onscreen(p))resource(c,p,p.i===ui.resource,t,z);
    for(let p of g.nodes)if(onscreen(p))relay(c,p,t,z);
    if(g.fog) {
      this.updateFog(g);
      for(let p of Object.values(g.team[0].known)){
        const draw=g.team[0].race===g.team[1].race?enemySprite:sprite;
        if(g.time-p.last>=3)draw(c,art(g.team[1].race,p.k),p.x,p.y,STATS[p.k].size);
      }
      
      c.globalAlpha=clamp(.65+z*.46,.7,1);
      c.drawImage(this.fog,0,0,w,h);c.globalAlpha=1;
    }
    if(z<.65){
      for(const p of g.nodes){
        const scale=Math.min(1/z,7);
        c.save();c.translate(p.x,p.y);c.scale(scale,scale);
        tag(c,0,-12,'ABC'[p.i],colors[p.owner===-1?2:p.owner],20);c.restore();
      }
      for(const [which,p] of this.m.starts.entries()) {
        c.save();c.translate(p.x,p.y);c.scale(1/z,1/z);
        tag(c,0,-Math.max(23,z*81),which?'CPU':'TY',colors[which],which?36:28);c.restore();
      }
    }
    if(ui.placing)this.buildArea(c,g,z);
    const units=[];
    let drawn=0;
    for(let o of g.objects){
      if(o.side&&!o.seen)continue;
      if(!o.side&&o.k===8)for(let q of o.orders)if(q.kind==='site'&&onscreen(q)){
        const r=STATS[q.k].r;
        c.save();c.setLineDash([6,5]);
        oval(c,q.x,q.y,r+7,r+7,'#ffc45020','#ffcb74',2/z);
        c.globalAlpha=.6;sprite(c,art(g.team[0].race,q.k),q.x,q.y,STATS[q.k].size);
        c.restore();
        if(z>.52)tag(c,q.x,q.y+r+7,'Na ceste','#ffcb74',63);
      }
      if(selected.has(o.id)){
        if(selected.size>5&&o.orders.length&&o.k!==8){
          const end=o.orders.at(-1);
          if(end.kind!=='focus')oval(c,end.x,end.y,4/z,3/z,'#43fade65','#71fff4b0',1/z);
        }
        if(!o.mobile&&STATS[o.k].range)
          oval(c,o.x,o.y,STATS[o.k].range,STATS[o.k].range,'#71fff40b','#81ffdf99',1.5/z);
        if(o.rally) {
          path(c,o,[o.rally],colors[0],z,t);marker(c,o.rally,0);
        }
        if(o.orders.length&&drawn++<(selected.size>5?1:5)){
          const route=o.orders;
          path(c,o,this.pathPreview(g,o,route),route[0].kind==='focus'?colors[1]:colors[0],z,t);
          if(drawn===1||selected.size<=4)for(let [n,p] of route.entries()){
            marker(c,p,p.kind==='focus'?1:0,9/z);
            if(drawn===1&&route.length>1){
              c.save();c.translate(p.x,p.y);c.scale(1/z,1/z);
              tag(c,0,-18,String(n+1),colors[0],18);c.restore();
            }
          }
        }
        if(o.patch!=null&&selected.size<8)path(c,o,[g.patches[o.patch]],'#ffe0a2',z,t);
      }
      if(onscreen(o))units.push(o);
    }
    units.sort((a,b)=>a.air-b.air||a.y-b.y);
    for(let o of units){
      let last=this.positions.get(o.id);
      if(!last||last.tick!==g.time){
        const near=last&&dist2(o,last)<60**2&&g.time-last.tick===1;
        last={x:o.x,y:o.y,px:near?last.x:o.x,py:near?last.y:o.y,tick:g.time};
        this.positions.set(o.id,last);
      }
      const pos={x:last.px+(o.x-last.px)*interpolation,y:last.py+(o.y-last.py)*interpolation};
      renderEntity(c,g,o,pos,selected.has(o.id),t,z,ui.hover===o.id);
    }
    for(let f of g.fx)fx(c,g,f,t);
    if(ui.placing&&ui.ghost) {
      const k=ui.placing,p=ui.ghost,r=STATS[k].r;
      const {error:invalid,worker}=buildingOrder(g,0,k,p,ui.ids);
      const color=invalid?colors[1]:worker?'#ffcb74':colors[0];
      if(worker)path(c,worker,[p],color,z,t);
      if(k===7)oval(c,p.x,p.y,STATS[k].range,STATS[k].range,color+'12',color,1.2/z);
      oval(c,p.x,p.y,r+6,r+6,color+'55',color,2.5/z);
      c.globalAlpha=.78;sprite(c,art(g.team[0].race,k),p.x,p.y,STATS[k].size);c.globalAlpha=1;
      const label=invalid?'Nevhodné miesto':worker?'Vyslať ťažiara':'Možno stavať';
      c.save();c.translate(p.x,p.y-r-18/z);c.scale(1/z,1/z);tag(c,0,0,label,color,106);c.restore();
    }
    if(ui.ping&&now-ui.ping.t<1000)marker(c,ui.ping,ui.ping.side,(12+21*(1-(now-ui.ping.t)/1000))/z);
    if(ui.box) {
      const a=ui.box.a,b=ui.box.b;
      c.strokeStyle=colors[0];c.lineWidth=1.7/z;c.fillStyle='#23dfc42b';
      c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
    }
    if(this.miniTime!==g.time||ui.ids!==this.miniIds||this.lastCam!==cam.x+':'+cam.y+':'+cam.z+':'+this.w+':'+this.h||this.miniRevision!==g.revision) {
      this.drawMini(g,ui);this.miniTime=g.time;this.miniIds=ui.ids;this.miniRevision=g.revision;
      this.lastCam=cam.x+':'+cam.y+':'+cam.z+':'+this.w+':'+this.h;
    }
  }
}
