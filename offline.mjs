// Service worker installation is opt-in. The single-file edition has no manifest.
const available=window.isSecureContext&&'serviceWorker' in navigator&&'caches' in window&&
    !!document.querySelector('link[rel="manifest"]')&&/^https?:$/.test(location.protocol);
const scope=available?new URL('./',document.baseURI).href:'';
const script=available?new URL('sw.js',scope).href:'';
const prefix='nadir9-static:'+scope+':';
export let offline=available?'checking':'hidden';
export const labels={
  checking:'Kontrolujem dostupnosť offline',
  idle:'Uložiť hru na hranie offline',
  saving:'Ukladám hru na hranie offline…',
  ready:'Hra je uložená offline · odstrániť kópiu',
  removing:'Odstraňujem offline kópiu…',
  failed:'Offline kópia sa neuložila · skúsiť znova',
  retained:'Kópia zostala uložená · skúsiť znova'
};
const localWorker=w=>w?.scriptURL===script;
const ours=r=>r?.scope===scope&&[r.installing,r.active,r.waiting].some(localWorker);
if(available){
  navigator.serviceWorker.getRegistration(scope).then(async registration=>{
    if(registration&&!ours(registration)){offline='hidden';return}
    const stored=(await caches.keys()).some(name=>name.startsWith(prefix));
    offline=ours(registration)&&stored?'ready':'idle';
  }).catch(()=>offline='hidden').finally(()=>window.dispatchEvent(new Event('offline-ready')));
}
function whenActive(worker) {
  return new Promise((resolve,reject)=>{
    const check=()=>{
      if(worker.state==='activated'){worker.removeEventListener('statechange',check);resolve()}
      else if(worker.state==='redundant'){worker.removeEventListener('statechange',check);reject(Error('Install failed'))}
    };
    worker.addEventListener('statechange',check);check();
  });
}
export async function changeCache(remove=false) {
  if(!available||!['idle','failed','ready','retained'].includes(offline))return;
  offline=remove?'removing':'saving';
  try {
    const current=await navigator.serviceWorker.getRegistration(scope);
    if(current&&!ours(current)){offline='hidden';return}
    if(remove){
      if(current&&!await current.unregister())throw Error('Remove failed');
      for(const key of await caches.keys())if(key.startsWith(prefix))await caches.delete(key);
      offline='idle';
    }else{
      if(current&&!((await caches.keys()).some(name=>name.startsWith(prefix))))await current.unregister();
      const reg=await navigator.serviceWorker.register(script,{scope,updateViaCache:'none'});
      const worker=reg.installing||reg.waiting||reg.active;
      if(!localWorker(worker))throw Error('Invalid worker');
      await whenActive(worker);
      offline='ready';
    }
  }catch{offline=remove?'retained':'failed'}
}
