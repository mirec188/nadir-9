/* Only the game files below are cached. Never intercept external requests,
   query strings, downloads or other tools sharing this host. Bump VERSION
   when shipping a new set of files. */
const VERSION = '1.1.0';
const ROOT = self.registration.scope;
const PREFIX = 'nadir9-static:' + ROOT + ':';
const CACHE = PREFIX + VERSION;
const entry = new URL('index.html', ROOT).href;
const files = [
  'index.html', 'style.css', 'app.webmanifest',
  'app.mjs', 'assets.mjs', 'cpu.mjs', 'data.mjs', 'exploration.mjs', 'input.mjs', 'offline.mjs', 'panels.mjs', 'plans.mjs',
  'rules.mjs', 'simulation.mjs', 'sound.mjs', 'storage.mjs', 'view.mjs', 'world.mjs',
  'assets/nadir.svg','assets/nadir192.png','assets/nadir512.png',
  'assets/condensed.ttf', 'assets/exo.ttf', 'assets/Barlow-LICENSE.txt', 'assets/Exo-LICENSE.txt',
  'assets/units.webp', 'assets/expansion.webp', 'assets/cliffs.webp', 'assets/basalt.webp',
  'assets/cover.webp', 'assets/canyon.webp', 'assets/ice.webp', 'assets/delta.webp', 'assets/nox.webp',
].map(name=>new URL(name,ROOT).href);
const allowed = new Set(files);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      // Work in small batches to avoid opening too many connections on a phone.
      for(let i=0;i<files.length;i+=5){
        await Promise.all(files.slice(i,i+5).map(async url=>{
          const response=await fetch(url,{cache:'reload',redirect:'error',credentials:'same-origin'});
          if(!response.ok||response.type!=='basic')throw new Error('Missing local game file');
          const html=response.headers.get('Content-Type')?.startsWith('text/html');
          if(url===entry){
            if(!html||!(await response.clone().text()).includes('id="lobby"'))throw new Error('Invalid game page');
          }else if(html)throw new Error('Unexpected login page');
          await cache.put(url,response);
        }));
      }
      await self.skipWaiting();
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||event.request.headers.has('Range'))return;
  const url=event.request.url===ROOT?entry:event.request.url;
  if(!allowed.has(url))return;
  event.respondWith(caches.match(url,{cacheName:CACHE,ignoreVary:true}).then(cached=>cached||fetch(event.request)));
});
