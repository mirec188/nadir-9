import {MAPS,art,clamp} from './data.mjs';
import {world} from './world.mjs';
const images=['units','expansion','cliffs','basalt',...MAPS.map(m=>m.file)].map(name=>{
  const img=new Image();img.src='assets/'+name+'.webp';return img;
});
export const ready=Promise.all(images.map(i=>i.decode()));

const boxes=[
  [14,4,284,291],[316,45,306,244],[632,17,305,278],[960,21,283,259],
  [22,362,269,237],[307,310,316,307],[634,331,330,247],[976,303,240,310],
  [6,620,305,311],[318,644,299,277],[629,635,308,289],[940,622,312,303],
  [30,1001,248,200],[300,949,314,271],[616,940,343,307],[958,940,277,293],
  [24,66,265,231],[317,38,311,264],[640,21,289,280],[964,87,269,183],
  [44,365,220,220],[314,321,312,291],[642,350,291,247],[968,370,270,205],
  [24,655,274,239],[328,676,287,213],[641,677,288,208],[957,638,285,270],
  [15,972,291,235],[330,950,278,266],[640,970,284,246],[947,967,298,246],
  [6,27,304,272],[325,7,293,294],[644,78,278,198],[942,16,304,275],
  [3,316,306,288],[320,304,303,304],[644,385,279,202],[948,308,291,298],
  [3,608,309,312],[315,638,307,275],[631,677,303,227],[937,628,309,278],
  [7,943,304,287],[332,936,284,301],[619,935,298,301],[953,955,283,265],
  [12,105,631,480],[653,23,569,591],[49,775,531,351],[645,707,565,483]
];
export function sprite(c,i,x,y,w,flip=false,stretch=1) {
  const b=boxes[i];if(!b)return;
  const [sx,sy,sw,sh]=b,scale=w/Math.max(sw,sh),dw=sw*scale,dh=sh*scale*stretch;
  if(flip){c.save();c.translate(x,0);c.scale(-1,1);x=0}
  c.drawImage(images[Math.floor(i/16)],sx,sy,sw,sh,x-dw/2,y-dh/2,dw,dh);
  if(flip)c.restore();
}
// In a mirror match, the second colony wears a red livery. Cache the
// small silhouettes once so normal animation adds no per-pixel cost.
const enemyArt=new Map();
export function enemySprite(c,i,x,y,w,flip=false){
  if(!enemyArt.has(i)){
    const tile=canvas(256,256),ctx=tile.getContext('2d');
    sprite(ctx,i,128,128,256);
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle='#ff183b4d';ctx.fillRect(0,0,256,256);
    enemyArt.set(i,tile);
  }
  if(flip){c.save();c.translate(x,0);c.scale(-1,1);x=0}
  c.drawImage(enemyArt.get(i),x-w/2,y-w/2,w,w);
  if(flip)c.restore();
}
export const pic=(i,w=116)=>'<canvas width="'+w+'" height="'+w+'" data-sprite="'+i+'"></canvas>';
export function paintIcons(root=document){
  for(const el of root.querySelectorAll('canvas[data-sprite]')){
    const c=el.getContext('2d');c.clearRect(0,0,el.width,el.height);
    sprite(c,+el.dataset.sprite,el.width/2,el.height/2,el.width);
  }
}
export function canvas(w,h) {
  const el=document.createElement('canvas');
  el.width=w;el.height=h;return el;
}
export function oval(c,x,y,rx,ry,fill,stroke,width=1) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
export function line(c,x,y,bx,by,color,width=1) {
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(bx,by);c.stroke();
}
export function shadow(c,x,y,size,opacity=.55) {
  const g=c.createRadialGradient(x,y,0,x,y,size);
  g.addColorStop(0,'rgba(12,14,24,'+opacity+')');g.addColorStop(.64,'rgba(17,15,28,'+opacity*.68+')');g.addColorStop(1,'#0e132000');
  c.fillStyle=g;c.fillRect(x-size,y-size,size*2,size*2);
}
export function terrain(index,layout,legacy) {
  const m=world({map:index,layout,legacy});
  // Keep the terrain texture under 28 MiB on mobile, independent of world size.
  const ratio=Math.min(1,3072/m.w),scene=canvas(m.w*ratio,m.h*ratio),c=scene.getContext('2d',{alpha:false});
  c.scale(scene.width/m.w,scene.height/m.h);
  c.drawImage(images[4+index],0,0,m.w,m.h);
  c.fillStyle=['#48283119','#13263c19','#08333a30','#28183c27'][index];c.fillRect(0,0,m.w,m.h);
  // Tiny rocks, tufts and weathered tracks set the scale of the battlefield.
  const rock=index===3?48:32+index*4;
  for(let o of m.decor) {
    c.globalAlpha=o.style===2?.75:.82;
    sprite(c,rock+o.style,o.x,o.y,o.size,o.flip);
  }
  c.globalAlpha=1;
  for(let p of m.starts) {
    const s=p===m.starts[0]?-1:1;
    c.save();c.translate(p.x,p.y);c.rotate(s*Math.PI/2+.24);
    for(let i=0;i<3;i++) {
      c.rotate((i-1)*.86);
      const grad=c.createLinearGradient(0,0,240,0);
      grad.addColorStop(0,'#371d2355');grad.addColorStop(1,'#46242800');
      c.setLineDash([2,3]);c.strokeStyle=grad;c.lineWidth=5;
      for(let y of [-12,12]){
        c.beginPath();c.moveTo(20,y);c.bezierCurveTo(100,y,115,y+14,245,y-45);c.stroke()
      }
    }
    c.restore();
  }
  for(const [j,o] of [...m.shapes].sort((a,b)=>a.y-b.y).entries()) {
    const {x,y,r,style}=o;
    const i=style===4?28+(index+j)%4:rock+style;
    shadow(c,x+10,y+9,1.36*r,.62);
    c.save();c.translate(x,y);
    for(let n=0;n<6;n++) {
      const t=13*j+n*2.39;
      sprite(c,rock+2,Math.cos(t)*r,Math.sin(t)*r*.85,r*(.22+.25*(n%2)),n%2===0);
    }
    sprite(c,i,0,-r*.24,r*2.38,j%3===0);
    if(!style||style===1)
      sprite(c,j%4===0?44+index:rock+3,r*.63,r*.29,r*.88,true);
    c.restore();
  }
  return scene;
}
export function mapPreview(el,index,layout,opts={}) {
  const m=world({map:index,layout}),c=el.getContext('2d');
  c.save();
  c.scale(el.width/m.w,el.height/m.h);c.drawImage(images[4+index],0,0,m.w,m.h);
  const rock=index===3?48:32+index*4;
  for(let o of m.shapes)sprite(c,o.style===4?29:rock+o.style,o.x,o.y,o.r*2.45);
  for(let p of m.patches)oval(c,p.x,p.y,25,25,['#44d6f9','#efeff8','#ffd065'][p.kind],'#102636',7);
  for(let p of m.landmarks)sprite(c,27,p.x,p.y,165);
  for(let i=0;i<2;i++) {
    const p=m.starts[i];
    oval(c,p.x,p.y,120,120,'#001c2eb3',i?'#ff5361':'#4bffeb',18);
    const you=opts.race||0,other=opts.enemyRace<2?opts.enemyRace:1-you;
    const draw=i&&you===other?enemySprite:sprite;
    draw(c,art(i?other:you,0),p.x,p.y,181);
  }
  c.restore();
}
