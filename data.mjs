// Distances use world units. The simulation runs at ten steps per game second.
export const TPS = 10;
export const STEP = 24;
export const RACES = ['Únia', 'Veyra'];
export const DIFFICULTY = ['Ľahká', 'Stredná', 'Ťažká'];
export const RES = ['Ruda', 'Železo', 'Zlato'];
export const MODES = ['Dobytie', 'Prevaha'];
export const FORMATIONS = ['Blok', 'Línia', 'Stĺp', 'Rozptyl'];
export const OPENINGS = [
  {name:'Kolónia',stock:[325,175,75],miners:[0,0,1,2,2,3],army:true,
    description:'Veliteľstvo, výrobná budova, šiesti ťažiari a tri bojové jednotky.'},
  {name:'Výsadok',stock:[220,90,25],miners:[0,1,2,3],army:false,
    description:'Začni s veliteľstvom a štyrmi ťažiarmi. O prvej budove rozhodneš sám.'},
  {name:'Hojnosť',stock:[900,525,300],miners:[0,0,1,2,2,3],army:true,
    description:'Bežná kolónia s veľkými zásobami. Vhodné na rýchly rozvoj viacerých základní.'}
];
export const MAPS = [
  {name:'Roklina Echo', file:'canyon', w:1920, h:1536, type:'Púšť',
    brief:'Otvorený stred, dva bočné priesmyky. Vhodná na prvú bitku.'},
  {name:'Ľadovec Kora', file:'ice', w:2304, h:2112, type:'Ľad',
    brief:'Základne v opačných rohoch. Ľadové hrebene delia mapu na koridory.'},
  {name:'Delta Iris', file:'delta', w:3072, h:2304, type:'Džungľa',
    brief:'Rozľahlé územie s bohatými ložiskami. Preskúmaj krídla a založ ďalšie kolónie.'},
  {name:'Kaldera Nox', file:'nox', w:4224, h:3168, type:'Sopka',
    brief:'Najväčšia mapa. Lávové hrebene, voľné boky a miesto pre niekoľko základní.'}
];
export const GOAL = 300;
export const MAX_SUPPLY = 80;
export const BUILD = [1,11,2,7,3,10];
export const UNITS = [8,4,5,6,9];
export const TECH = [12,13,14,15,16,17];
export const NAMES = [
  ['Centrála','Prekladisko','Továreň','Laboratórium','Jazdec','Atlas','Sokol','Strážna veža',
    'Ťažiar','Kolós','Hangár','Sklad','Extrakcia','Pancier','Zosilnenie','Pohony','Radar','Servisná sieť'],
  ['Srdce roja','Hniezdo','Liaheň','Svätyňa','Pazúr','Titán','Manta','Strážny tŕň',
    'Zberač','Goliáš','Vzdušné hniezdo','Kukly','Extrakcia','Krunier','Zosilnenie','Pohony','Echolokácia','Obnova']
];
export const INFO = [
  'Veliteľstvo a príjem surovín. Chráň ho.',
  'Príjem surovín, nová stavebná zóna a výroba ťažiarov.',
  'Pozemné jednotky a vlastné zhromaždisko.',
  'Výskum technológií a prístup k obliehaniu.',
  'Rýchla jednotka. Výhoda proti letcom.',
  'Ťažká jednotka. Výhoda proti ľahkým.',
  'Preletí cez prekážky. Výhoda proti ťažkým.',
  'Automaticky bráni okolie vrátane vzduchu.',
  'Ťaží suroviny a umožňuje stavbu v teréne.',
  'Dlhý dosah proti stavbám. Nezasiahne letcov.',
  'Výroba lietajúcich jednotiek.',
  'Zvýši kapacitu kolónie o 12.',
  'Ťažiari odvezú o 40 % viac surovín.',
  'O 20 % menšie škody na jednotkách.',
  'Útok jednotiek je silnejší o 25 %.',
  'Rýchlosť všetkých jednotiek stúpne o 22 %.',
  'Dohľad jednotiek a stavieb stúpne o 35 %.'
];
export function info(race,k) {
  return k===17 ? (race ? 'Jednotky mimo boja sa samy liečia.' :
    'Veliteľstvo a prekladiská opravujú blízke jednotky a budovy.') : INFO[k];
}
export const PERKS = [
 'Jednotky a stavby vydržia o 7 % viac. Po 8 sekundách bez zásahu sa bojové jednotky pohybujú o 7 % rýchlejšie. Servisná sieť opravuje okolie základní.',
 'Bojové jednotky sú o 15 % rýchlejšie, zberači o 4 %. Po výskume Obnovy sa mimo boja liečia kdekoľvek.'
];
// ore, iron, gold, duration in seconds
export const COST = [
  [0,0,0,0],[125,60,0,17],[135,65,0,18],[125,60,25,18],
  [55,15,0,7],[90,65,5,12],[80,40,40,12],[100,65,20,16],
  [50,0,0,8],[135,90,50,18],[145,80,40,21],[70,20,0,9],
  [115,50,40,25],[125,100,55,26],[135,85,65,26],[85,65,40,23],
  [75,25,35,16],[160,85,90,30]
];
// hp, radius, speed, attack range, damage, attack cooldown, sight, population, sprite size
const TABLE = [
  [2800,52,0,202,32,8,355,0,125],
  [810,39,0,0,0,0,305,0,94],
  [1050,43,0,0,0,0,235,0,100],
  [780,38,0,0,0,0,240,0,91],
  [115,13,104,121,13,8,262,1,39],
  [300,18,59,103,30,11,218,2,53],
  [164,15,125,155,20,9,306,2,57],
  [740,28,0,205,32,9,275,0,76],
  [86,12,82,0,0,0,205,1,37],
  [245,20,46,253,47,19,285,3,62],
  [925,43,0,0,0,0,250,0,103],
  [620,31,0,0,0,0,190,0,78]
];
export const STATS = TABLE.map(([hp,r,speed,range,dmg,cd,sight,pop,size],k)=>
  ({hp,r,speed,range,dmg,cd,sight,pop,size,k,mobile:speed>0,air:k===6,army:speed>0&&k!==8}));
export const PRODUCER = {4:[2],5:[2],6:[10],8:[0,1],9:[2]};
export const CAN_PRODUCE = {0:[8],1:[8],2:[4,5,9],3:TECH,10:[6]};
export const BONUS = {4:6,5:4,6:5};
export const maximum = (race,k)=>Math.round(STATS[k].hp*(race?1:1.07));
export const art = (race,k)=>k<8?race*8+k:16+race*4+k-8;
export const dist2 = (a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
export const dist = (a,b)=>Math.sqrt(dist2(a,b));
export const clamp = (x,l,h)=>Math.max(l,Math.min(h,x));
export function closest(list,from,check=()=>true) {
  let best=null,dd=Infinity;
  for(const a of list) {
    const d=dist2(a,from);
    if(d<dd&&check(a)){best=a;dd=d}
  }
  return best;
}
export function center(list) {
  return list.reduce((v,o)=>({x:v.x+o.x/list.length,y:v.y+o.y/list.length}),{x:0,y:0});
}
export function clock(ticks) {
  return [Math.floor(ticks/600),Math.floor(ticks/10)%60].map(n=>String(n).padStart(2,'0')).join(':');
}
// Fixed market rates at the command center. Each row is a net resource change.
export const TRADE=[[120,0,-75],[-80,65,0],[0,-110,40]];
