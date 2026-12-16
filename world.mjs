import {MAPS,STEP,dist2,clamp} from './data.mjs';

// Each layout is rotationally symmetric. Terrain coordinates are continuous even
// though navigation uses a coarser grid. Resources and neutral points are separate.
const worlds=new Map();
export function world(input) {
  const index=typeof input==='number'?input:input.map;
  const layout=typeof input==='number'?0:(input.layout||0);
  const legacy=!!input.legacy;
  const key=index+':'+layout+':'+legacy;
  if(worlds.has(key))return worlds.get(key);
  const {w,h}=MAPS[index];
  const flip=({x,y})=>({x:w-x,y:h-y});
  const shapes=[],patches=[],landmarks=[],decor=[];
  const mirror=(x,y)=>[{x,y},flip({x,y})];
  const bases=[legacy?[676,1194]:[373,1217],[512,1700],legacy?[592,1810]:[593,1890],[850,2470]][index];
  const starts=mirror(...bases);
  const borders=[ [156,88],[185,135],[176,154],[145,130] ][index];
  const edge={x:borders[0],y:borders[1]};
  function hill(x,y,r,style=0) {
    for(let p of mirror(x,y))shapes.push({...p,r,style});
  }
  function field(x,y,kind,amount) {
    for(let p of mirror(x,y))patches.push({...p,i:patches.length,kind,amount});
  }
  function cluster(x,y,rich=false) {
    field(x-67,y-28,0,rich?2600:1550);
    field(x+23,y-40,1,rich?2150:1250);
    field(x+65,y+36,2,rich?1500:880);
  }
  const [bx,by]=bases;
  field(bx-138,by+92,0,2740);
  field(bx-43,by+151,0,2270);
  field(bx+56,by+148,1,2150);
  field(bx+149,by+77,2,1280);
  if(index===0) {
    landmarks.push(...mirror(390,765));
    if(legacy){cluster(369,1090);cluster(1425,1175)}
    else {cluster(968,1180);cluster(1380,1150)}
    hill(556,816,87);hill(585,711,84,1);hill(531,626,61);
    hill(970,914,55,1);hill(874,913,49,2);
    hill(223,459,86);hill(306,452,46,2);
    hill(1612,986,65,1);hill(1665,1036,36,2);
    hill(legacy?331:730,1353,54,4);hill(1180,1378,48,3);
  }
  if(index===1) {
    landmarks.push(...mirror(512,legacy?733:647));
    cluster(1020,1718);cluster(1890,1665,true);
    cluster(385,1116);if(legacy)cluster(1220,345,true);else cluster(1300,695,true);
    hill(645,1304,91);hill(715,1239,87,1);hill(804,1192,85);
    hill(875,1134,48,2);hill(503,1242,47,3);
    hill(675,502,102);hill(789,466,67,1);
    hill(1283,1625,105,1);hill(1337,1521,90);hill(1386,1421,88,2);
    hill(1452,1948,54,4);hill(902,1950,72,1);
    hill(241,1471,56,1);hill(1103,869,90,1);
    hill(1732,1283,68);hill(1872,1299,58,1);
  }
  if(index===2) {
    landmarks.push(...mirror(755,790));
    if(legacy)cluster(1054,1870,true);else cluster(882,2070,true);
    cluster(437,1230);cluster(424,477,true);
    cluster(1607,599,true);cluster(legacy?2214:2050,1514);cluster(1510,1977);
    hill(889,1520,107);hill(1020,1495,92,1);hill(1141,1514,73);
    hill(1275,1490,81,1);hill(1492,1497,47,3);
    hill(639,1284,74,1);hill(634,1185,78);hill(622,1103,54,1);
    hill(334,814,108);hill(370,937,69,1);
    hill(408,1493,81,1);hill(277,1529,63,2);
    hill(1196,1101,105,1);hill(1164,985,69);
    hill(1260,1922,77);hill(1246,2039,73,4);
    hill(698,389,93,1);hill(743,271,67,0);hill(995,229,50,3);
    hill(1821,1764,90,1);hill(1817,1658,73);hill(1793,1536,89,1);
    hill(2446,1927,40,4);hill(875,1099,40,2);
  }
  if(index===3) {
    landmarks.push(...mirror(900,1250));
    // Expansion pockets alternate along the outer trail. A small outpost by
    // the middle pass can supply either flank without becoming a bottleneck.
    cluster(1440,2525,true);cluster(519,1980);cluster(374,2770,true);
    cluster(1105,1800,true);cluster(1760,2130);
    cluster(2380,2800,true);cluster(2880,2200);cluster(3660,2700,true);
    cluster(3770,1860,true);
    hill(630,2835,82,1);hill(731,2870,102);hill(867,2900,77,2);
    hill(353,2450,64,3);hill(325,2362,100);hill(386,2286,66,1);
    hill(765,2090,95);hill(886,2080,92,1);hill(984,2120,66,3);
    hill(1227,2304,61,1);hill(1302,2231,80);hill(1349,2106,90,1);
    hill(1540,2750,68,4);hill(1704,2660,83,1);hill(1800,2636,116);
    hill(1914,2555,111,1);hill(1990,2445,83);
    hill(2207,2150,70,4);hill(2235,2020,95);hill(2303,1920,86,1);
    hill(2395,1860,62,3);hill(2465,1815,70,1);
    hill(2630,2442,102);hill(2696,2580,114,1);hill(2672,2700,68,3);
    hill(2986,2872,80,4);hill(3187,2451,63,2);hill(3226,2360,105);
    hill(3281,2240,87,1);hill(3530,2242,63,4);
    hill(3903,2416,74,1);hill(3870,2316,98);hill(3806,2208,67,3);
    hill(1706,1716,82,1);hill(1602,1642,92);hill(1492,1590,70,1);
    hill(685,1626,112);hill(583,1548,82,1);hill(479,1511,56,2);
  }
  landmarks.splice(1,0,{x:w/2,y:h/2});
  if(layout)remix({index,layout,w,h,edge,shapes,starts,patches,landmarks});
  // Scatter small purely cosmetic details, never a path-blocking object.
  let s=26307+index+layout;
  const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<w*h/18500;i++){
    let p={x:rand()*w,y:rand()*h};
    if([...starts,...landmarks].some(o=>dist2(p,o)<170**2)||
      shapes.some(o=>dist2(p,o)<(o.r+12)**2)||patches.some(o=>dist2(p,o)<40**2))continue;
    decor.push({...p,style:rand()<.75?2:3,size:10+rand()**3*29,flip:rand()<.5});
  }
  const m={index,layout,w,h,starts,edge,shapes,patches,landmarks,decor};
  // Keep the most recent previews and the active match, not every rolled seed.
  if(worlds.size>15)worlds.delete(worlds.keys().next().value);
  worlds.set(key,m);return m;
}

// Reroll the neutral area without touching starting resources. Landmarks,
// satellite economies and passes are paired by rotation, with a guaranteed
// navigable margin between obstacle clusters.
function remix(m) {
  const {w,h,layout,shapes,starts,patches,landmarks,edge}=m;
  let state=(layout*8123747+21)>>>0;
  const roll=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const flip=p=>({x:w-p.x,y:h-p.y});
  const outer=landmarks[0];
  const a={x:clamp(outer.x+(roll()-.5)*140,edge.x+115,w*.39),y:outer.y+(roll()-.5)*198};
  landmarks[0]=a;landmarks[2]=flip(a);
  for(let i=8;i<patches.length;i+=6) {
    const group=patches.slice(i,i+6);
    for(let n=0;n<45;n++){
      const dx=(roll()-.5)*w*.34,dy=(roll()-.5)*h*.29;
      const moved=group.map((p,j)=>({x:p.x+(j%2?-dx:dx),y:p.y+(j%2?-dy:dy)}));
      if(moved.some(p=>!inside(m,p,63)||starts.some(s=>dist2(p,s)<301**2)||
         landmarks.some(l=>dist2(l,p)<141**2)||
         patches.some(q=>!group.includes(q)&&dist2(q,p)<186**2)))continue;
      if(dist2(moved[0],moved[1])<336**2)continue;
      for(let j=0;j<6;j++)Object.assign(group[j],moved[j]);
      break;
    }
  }
  const target=shapes.length;
  shapes.length=0;
  for(let i=0;i<320&&shapes.length<target;i++){
    const r=42+roll()*55,angle=roll()*Math.PI;
    const x=edge.x+roll()*(w-2*edge.x),y=edge.y+roll()*(h/2-edge.y);
    const count=Math.min((target-shapes.length)/2,1+Math.floor(roll()*3));
    const candidate=[];
    for(let j=0;j<count;j++){
      const p={x:x+Math.cos(angle)*r*1.18*j,y:y+Math.sin(angle)*r*1.18*j};
      const radius=j?r*(.65+.35*roll()):r;
      if(!inside(m,p,18)||dist2(p,flip(p))<(180+2*radius)**2||
        starts.some(s=>dist2(s,p)<(radius+269)**2)||
        landmarks.some(l=>dist2(l,p)<(radius+125)**2)||
        patches.some(f=>dist2(f,p)<(radius+88)**2)||
        shapes.some(q=>dist2(q,p)<(q.r+radius+144)**2)||
        candidate.some(q=>dist2(flip(q),p)<(q.r+radius+144)**2))break;
      const style=roll()<.18?4:roll()<.53?0:roll()<.64?1:roll()<.78?2:3;
      candidate.push({...p,r:radius,style});
    }
    for(const p of candidate)shapes.push(p,{...p,...flip(p)});
  }
}
export function inside(w,p,margin=0){
  return p.x>=w.edge.x+margin&&p.x<=w.w-w.edge.x-margin&&
         p.y>=w.edge.y+margin&&p.y<=w.h-w.edge.y-margin;
}
export function bounded(w,p,m=0){
  return {x:clamp(p.x,w.edge.x+m,w.w-w.edge.x-m),y:clamp(p.y,w.edge.y+m,w.h-w.edge.y-m)};
}

const grids=new WeakMap();
export function navigation(g){
  let grid=grids.get(g);
  if(!grid||grid.revision!==g.revision) {
    grid=new Grid(g);grids.set(g,grid);
  }
  return grid;
}

// Rebuilt only after a building footprint changes. Each obstacle includes
// clearance for units, with diagonal corner cutting forbidden.
class Grid {
  constructor(g) {
    const m=world(g);
    this.world=m;
    this.revision=g.revision;
    this.w=m.w/STEP;this.h=m.h/STEP;
    const n=this.w*this.h;
    this.block=new Uint8Array(n);
    const blockDisk=(p,r)=>{
      for(let y=Math.max(0,Math.floor((p.y-r)/STEP));y<=Math.min(this.h-1,Math.floor((p.y+r)/STEP));y++)
        for(let x=Math.max(0,Math.floor((p.x-r)/STEP));x<=Math.min(this.w-1,Math.floor((p.x+r)/STEP));x++){
          if(((x+.5)*STEP-p.x)**2+((y+.5)*STEP-p.y)**2<r*r)this.block[y*this.w+x]=1;
        }
    };
    for(let i=0;i<n;i++)if(!inside(m,this.point(i),6))this.block[i]=1;
    for(const o of m.shapes)blockDisk(o,o.r+13);
    for(const o of g.objects)if(!o.mobile&&o.hp>0)blockDisk(o,o.r+10);
    this.routes=new Map();
    this.previous=new Int32Array(n);
    this.cost=new Float32Array(n);
    this.visited=new Uint32Array(n);this.closed=new Uint32Array(n);this.pass=0;
    this.heap=new Int32Array(n*4);this.priorities=new Float64Array(n*4);
    this.directions=[1,-1,this.w,-this.w,this.w+1,this.w-1,1-this.w,-this.w-1];
  }
  point(i) {return {x:(i%this.w+.5)*STEP,y:(Math.floor(i/this.w)+.5)*STEP}}
  index(p) {return Math.floor(p.y/STEP)*this.w+Math.floor(p.x/STEP)}
  free(p){return inside(this.world,p,4)&&!this.block[this.index(p)]}
  nearest(p,from=p) {
    const a=bounded(this.world,p,10);
    if(this.free(a))return a;
    let r=0,idx=this.index(a),x=idx%this.w,y=idx/this.w|0;
    while(++r<=10){
      let best=null,dd=Infinity;
      for(let j=Math.max(0,y-r);j<=Math.min(this.h-1,y+r);j++)
        for(let i=Math.max(0,x-r);i<=Math.min(this.w-1,x+r);i++){
          let cell=j*this.w+i;
          if(this.block[cell])continue;
          const q=this.point(cell),d=dist2(a,q)+.002*dist2(from,q);
          if(d<dd){best=q;dd=d}
        }
      if(best)return best;
    }
    return null;
  }
  clear(a,b) {
    // Visit every grid cell crossed by the segment, including thin corner
    // intersections that can be missed by fixed-distance samples.
    const dx=b.x-a.x,dy=b.y-a.y,sx=Math.sign(dx),sy=Math.sign(dy),w=this.w;
    const goal=this.index(b);
    let at=this.index(a);
    if(at===goal)return !this.block[goal];
    let x=sx===0?Infinity:((Math.floor(a.x/STEP)+(sx>0?1:0))*STEP-a.x)/dx;
    let y=sy===0?Infinity:((Math.floor(a.y/STEP)+(sy>0?1:0))*STEP-a.y)/dy;
    const stepx=STEP/Math.abs(dx),stepy=STEP/Math.abs(dy);
    for(let i=0;i<w+this.h;i++){
      if(x+1e-8<y){at+=sx;x+=stepx}
      else if(y+1e-8<x){at+=sy*w;y+=stepy}
      else{
        if(this.block[at+sx]||this.block[at+sy*w])return false;
        at+=sx+sy*w;x+=stepx;y+=stepy;
      }
      if(this.block[at])return false;
      if(at===goal)return true;
    }
    return false;
  }
  push(id,priority) {
    let i=this.count++;
    const heap=this.heap,pr=this.priorities;
    while(i>0){
      const p=(i-1)>>1;
      if(pr[p]<=priority)break;
      heap[i]=heap[p];pr[i]=pr[p];i=p;
    }
    heap[i]=id;pr[i]=priority;
  }
  pop(){
    const heap=this.heap,p=this.priorities,id=heap[0],n=--this.count;
    let i=0;
    while(i*2+1<n){
      let a=i*2+1;
      if(a+1<n&&p[a+1]<p[a])a++;
      if(p[a]>=p[n])break;
      heap[i]=heap[a];p[i]=p[a];i=a;
    }
    heap[i]=heap[n];p[i]=p[n];return id;
  }
  // Weighted A* with octile heuristic and a straight-line simplification pass.
  route(from,to) {
    let origin=this.nearest(from),dest=this.nearest(to,from);
    if(!origin||!dest)return null;
    if(this.clear(origin,dest))return [dest];
    const start=this.index(origin),goal=this.index(dest),w=this.w;
    const key=start*this.block.length+goal;
    const cached=this.routes.get(key);
    if(cached)return this.clear(origin,cached[0])?[...cached,dest]:[this.point(start),...cached,dest];
    const gx=goal%w,gy=(goal/w)|0,pass=++this.pass;
    const {visited,closed,block,cost,previous}=this;
    this.count=0;this.push(start,0);cost[start]=0;visited[start]=pass;
    while(this.count){
      const i=this.pop();
      if(i===goal){
        let rev=[];
        for(let j=goal;j!==start;j=previous[j])rev.push(this.point(j));
        const path=[];
        let at=this.point(start);
        for(let k=rev.length-1;k>=0;k--){
          while(k>0&&this.clear(at,rev[k-1]))k--;
          path.push(rev[k]);at=rev[k];
        }
        if(this.routes.size>=1600)this.routes.clear();
        this.routes.set(key,path);
        return this.clear(origin,path[0])?[...path,dest]:[this.point(start),...path,dest];
      }
      if(closed[i]===pass)continue;
      closed[i]=pass;
      for(let j=0;j<8;j++){
        const next=i+this.directions[j];
        if(block[next]||closed[next]===pass)continue;
        if(j>=4&&(block[i+(j%2?-1:1)]||block[i+(j<6?w:-w)]))continue;
        let d=cost[i]+(j<4?10:14);
        if(visited[next]===pass&&d>=cost[next])continue;
        visited[next]=pass;previous[next]=i;cost[next]=d;
        let dx=Math.abs(gx-next%w),dy=Math.abs(gy-((next/w)|0));
        this.push(next,d+1.025*(10*Math.max(dx,dy)+4*Math.min(dx,dy)));
      }
    }
    return null;
  }
}
