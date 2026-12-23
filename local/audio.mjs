const preference = 'pixel-local-sound';
const backgrounds = {
  home: ['sun', .25],
  cottage: ['sun', .25],
  pantry: ['paws', .21],
  play: ['paws', .14],
  bird: ['paws', .21],
  scarf: ['paws', .21],
  rug: ['paws', .21],
  breakfast: ['paws', .21],
  flower: ['paws', .21],
  match: ['paws', .14],
  pairs: ['paws', .14],
  song: null, // Keep both the demonstration and the player's turn clear.
  sleep: ['dream', .17],
};
const pitches = [523.25, 659.25, 783.99, 880]; // C5, E5, G5, A5
// First bite as a fraction of each four-frame eating animation.
const biteAt = { apple: .25, porridge: .25, cookie: .375 };

function choirNote(context, frequency) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.round(rate * .64), rate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const phase = 2 * Math.PI * frequency * t;
    const attack = Math.min(1, t / .012);
    const release = Math.min(1, (.64 - t) / .08);
    const chime = Math.sin(phase) + .28 * Math.sin(2 * phase) * Math.exp(-7 * t)
      + .12 * Math.sin(3 * phase) * Math.exp(-14 * t);
    samples[i] = .19 * attack * release * Math.exp(-4.3 * t) * chime;
  }
  return buffer;
}

export function setupAudio(root) {
  let enabled = true;
  try { enabled = localStorage.getItem(preference) !== 'off'; }
  catch { /* The switch still works for the current session. */ }

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'sound-toggle';
  toggle.setAttribute('aria-label', 'Звук');
  toggle.innerHTML = '<span aria-hidden="true"></span>';

  let context;
  let scene;
  const clips = new Map();
  const playing = { background: null, voice: null, note: null, action: null, success: null };

  function load(name) {
    if (typeof name === 'number') {
      if (!clips.has(name)) clips.set(name, choirNote(context, pitches[name]));
      return clips.get(name);
    }
    if (!clips.has(name)) {
      const clip = fetch(new URL(`./audio/${name}.wav`, import.meta.url))
        .then(response => {
          if (!response.ok) throw Error(response.statusText);
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes))
        .catch(() => {
          clips.delete(name);
          return null;
        });
      clips.set(name, clip);
    }
    return clips.get(name);
  }

  function stop(channel, fade = .025) {
    const track = playing[channel];
    playing[channel] = null;
    if (!track?.source) return;
    const now = context.currentTime;
    track.volume.gain.setTargetAtTime(0, now, fade / 4);
    track.source.stop(now + fade);
  }

  async function play(channel, name, level = 1, delay = 0) {
    if (!enabled || document.hidden || !context) return;
    const loop = channel === 'background';
    const current = playing[channel];
    if (current?.name === name && (loop || name === 'purr')) {
      if (loop && current.level !== level) {
        current.level = level;
        current.volume?.gain.setTargetAtTime(level, context.currentTime, .14);
      }
      return;
    }
    stop(channel, loop ? .25 : .025);
    const startAt = context.currentTime + delay;
    const track = { name, level };
    playing[channel] = track;
    const buffer = await load(name);
    // Navigation, mute or another move may have superseded the pending clip.
    if (playing[channel] !== track) return;
    if (!buffer) {
      playing[channel] = null;
      return;
    }
    const source = context.createBufferSource();
    const volume = context.createGain();
    track.source = source;
    track.volume = volume;
    source.buffer = buffer;
    source.loop = loop;
    source.connect(volume).connect(context.destination);
    volume.gain.value = loop ? 0 : level;
    if (loop) volume.gain.setTargetAtTime(track.level, context.currentTime, .14);
    source.onended = () => {
      source.disconnect();
      volume.disconnect();
      if (playing[channel] === track) playing[channel] = null;
    };
    source.start(startAt);
  }

  function silence() {
    for (const channel of Object.keys(playing)) stop(channel);
  }

  function sync() {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? 'Выключить звук' : 'Включить звук';
    if (!enabled || document.hidden) return silence();
    const background = backgrounds[scene];
    if (background) play('background', ...background);
    else stop('background', .18);
    if ((scene === 'pantry' || scene === 'breakfast') && context) {
      for (const meal of Object.keys(biteAt)) load(meal);
      load('purr');
    }
    if (root.className === 'minigame' && context) {
      load('purr');
      load('meow');
      if (scene === 'match') {
        load('swap');
        load('row');
      }
      if (scene === 'pairs') {
        load('flip');
        load('pair');
      }
    }
  }

  function unlock() {
    if (!enabled || document.hidden || context?.state === 'running') return;
    try {
      context ??= new AudioContext();
      context.resume().catch(() => {});
      sync();
    } catch { /* Audio may be unavailable in the embedded browser. */ }
  }

  toggle.addEventListener('click', event => {
    event.stopPropagation();
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? 'on' : 'off'); }
    catch { /* Keep the in-memory preference. */ }
    unlock();
    sync();
  });
  root.addEventListener('click', unlock);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', silence);
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', event => {
    if (event.key !== preference) return;
    enabled = event.newValue !== 'off';
    sync();
  });

  return {
    render(nextScene) {
      scene = nextScene;
      root.querySelector('header .balance')?.after(toggle);
      stop('note');
      stop('action');
      stop('success');
      // The last match can still be purring as the reward appears.
      if (root.className !== 'quest') stop('voice');
      sync();
    },
    react(mood, singing) {
      play('voice', mood === 'happy' ? 'purr' : 'meow', singing ? .22 : .52);
    },
    eat(meal, full) {
      const duration = full ? .88 : 1.2;
      play('action', meal, 1, duration * biteAt[meal]);
      if (full) play('voice', 'purr', .67, duration);
    },
    swap() {
      play('action', 'swap');
    },
    row() {
      play('success', 'row');
    },
    flip(matched = false) {
      play('action', 'flip');
      if (matched) play('success', 'pair');
    },
    closeCards() {
      play('action', 'flip', .6);
    },
    note(index, demo = false) {
      if (demo) stop('voice');
      play('note', index);
    },
  };
}
