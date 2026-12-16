let engine,master,enabled=true,lastShot=0;
export function enable(on){enabled=on;if(master)master.gain.value=on?.21:0}
export function unlock() {
  if(!enabled)return;
  try {
    if(!engine){
      engine=new AudioContext();master=engine.createGain();
      master.gain.value=.21;master.connect(engine.destination);
    }
    if(engine.state==='suspended')engine.resume();
  } catch{}
}
function tone(hz,end,life,volume=.25,delay=0,type='sine') {
  if(!engine||!enabled)return;
  const start=engine.currentTime+delay;
  const o=engine.createOscillator(),v=engine.createGain();o.type=type;
  o.frequency.setValueAtTime(hz,start);
  o.frequency.exponentialRampToValueAtTime(end,start+life);
  v.gain.setValueAtTime(.0001,start);
  v.gain.exponentialRampToValueAtTime(volume,start+.007);
  v.gain.exponentialRampToValueAtTime(.0001,start+life);
  o.connect(v);v.connect(master);o.start(start);o.stop(start+life+.01);
}
export function play(type='tap'){
  switch(type) {
  case 'tap':tone(390,640,.095,.16);break;
  case 'select':tone(700,860,.12,.14);tone(460,490,.1,.1,.055);break;
  case 'move':tone(480,725,.15,.23);tone(300,365,.2,.16,.07);break;
  case 'construct':tone(180,105,.28,.38);tone(470,870,.24,.21,.08);break;
  case 'error':tone(185,126,.23,.3,0,'triangle');break;
  case 'pause':tone(820,370,.27,.25);break;
  case 'resume':tone(370,820,.27,.25);break;
  case 'alert':tone(192,400,.28,.28,0,'triangle');tone(192,400,.28,.28,.2,'triangle');break;
  case 'done':tone(587,587,.22,.21);tone(880,880,.4,.15,.13);break;
  case 'win':case 'lose':
    (type==='win'?[294,370,440,587,740]:[392,349,294,220]).forEach((n,i)=>tone(n,n,.95,.32,i*.155,'triangle'));
    break;
  case 'blast':tone(123,30,.4,.33,0,'triangle');tone(73,36,.52,.31);break;
  case 'shot':
    if(performance.now()-lastShot<140)return;
    lastShot=performance.now();tone(510,95,.15,.058,0,'triangle');break;
  }
}
