import { SAVE_KEY, readPet } from './pet.mjs';

const endpoint = 'https://jupazylwksjsxtnoifpu.supabase.co/functions/v1/pet-save';
const tokenKey = SAVE_KEY + ':cloud-token';
const revisionKey = SAVE_KEY + ':cloud-revision';
let lastUploaded;
let syncing = false;

async function sync(onRestore) {
  let token = localStorage.getItem(tokenKey);
  let snapshot = localStorage.getItem(SAVE_KEY);
  if (!token && !snapshot) return;
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(tokenKey, token);
  }
  const headers = { 'x-save-token': token, 'Content-Type': 'application/json' };
  const request = options => fetch(endpoint, { headers, signal: AbortSignal.timeout(12000), ...options });
  let revision = Number(localStorage.getItem(revisionKey)) || 0;
  if (!snapshot || !revision) {
    const remote = await request({});
    if (remote.ok) {
      const row = await remote.json();
      revision = row.revision;
      localStorage.setItem(revisionKey, String(revision));
      if (!localStorage.getItem(SAVE_KEY)) {
        const restored = readPet(JSON.stringify(row.pet));
        if (restored) {
          localStorage.setItem(SAVE_KEY, JSON.stringify(restored));
          onRestore(restored);
        }
        return;
      }
    } else if (remote.status !== 404) return;
    snapshot = localStorage.getItem(SAVE_KEY);
  }
  if (!snapshot || snapshot === lastUploaded) return;
  const result = await request({ method: 'PUT', body: JSON.stringify({ revision, pet: JSON.parse(snapshot) }) });
  if (result.ok) {
    localStorage.setItem(revisionKey, String((await result.json()).revision));
    lastUploaded = snapshot;
  } else if (result.status === 409) {
    localStorage.removeItem(revisionKey);
  }
}

export function startCloudSync(onRestore) {
  async function run() {
    if (syncing || !navigator.onLine) return;
    syncing = true;
    try {
      if (navigator.locks) {
        await navigator.locks.request(tokenKey, { ifAvailable: true }, lock => lock && sync(onRestore));
      } else {
        await sync(onRestore);
      }
    } catch {
      // The local save remains playable offline. Retry on the next sync.
    } finally { syncing = false; }
  }
  run();
  setInterval(() => { if (!document.hidden) run(); }, 15000);
  document.addEventListener('visibilitychange', run);
  window.addEventListener('online', run);
  return run;
}
