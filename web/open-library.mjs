// Share only request timing across the reading desk and ISBN view. No search terms or identifiers.
const key = 'coolcode:bookgraveyard:open-library-time';
export const pauseMessage = until =>
  'Open Library asked us to slow down. Try again in '+Math.max(1, Math.ceil((until-Date.now())/1000))+' seconds or use the catalogue links.';

export function retryUntil(header, now) {
  const raw = header?.trim() || '';
  const deadline = /^\d+$/.test(raw) ? now + Number(raw)*1000 : Date.parse(raw);
  return Math.max(now+60000, Number.isFinite(deadline) ? deadline : 0);
}

export class LibraryPaused extends Error {}

export function makePacer({now=Date.now, sleep=ms=>new Promise(r=>setTimeout(r,ms)), storage, locks}={}) {
  let next = 0, paused = 0, tail = Promise.resolve();
  const save = () => {
    try { storage?.setItem(key, JSON.stringify([next,paused])); } catch { /* Private mode */ }
  };
  return function request(gapMs, send) {
    async function run(){
      try {
        const times = JSON.parse(storage?.getItem(key) ?? 'null');
        if(Array.isArray(times) && times.length===2 && times.every(Number.isSafeInteger)) {
          next = Math.max(next,times[0]);
          paused = Math.max(paused,times[1]);
        }
      } catch { /* Continue with this page's queue if storage is blocked. */ }
      if (paused>now()) throw new LibraryPaused(pauseMessage(paused));
      while (next>now()) await sleep(next-now());
      next = now()+Math.max(1100,Number(gapMs)||1200);
      save();
      const response = await send();
      if(response.status===429) {
        paused = retryUntil(response.headers.get('Retry-After'),now());
        save();
        throw new LibraryPaused(pauseMessage(paused));
      }
      return response;
    }
    const pending = tail.then(()=>locks ? locks.request(key,run) : run());
    tail = pending.catch(()=>{});
    return pending;
  };
}

let storage;
try { storage=globalThis.localStorage; } catch { /* Per-page pacing still applies. */ }
export const requestOpenLibrary = makePacer({storage,locks:globalThis.navigator?.locks});
