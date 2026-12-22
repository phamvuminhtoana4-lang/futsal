window.SoundEngine = (() => {
  let ctx = null;
  let muted = false;
  const externalFiles = {
    hit: 'sounds/hit.wav',
    heavy: 'sounds/heavy.wav',
    slash: 'sounds/slash.wav',
    guard: 'sounds/guard.wav',
    dash: 'sounds/dash.wav',
    ult: 'sounds/ult.wav',
    ko: 'sounds/ko.wav'
  };
  const loadedAudio = {};

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  // Thử nạp âm thanh trong thư mục sounds/ nếu có
  Object.entries(externalFiles).forEach(([key, src]) => {
    const a = new Audio();
    a.oncanplaythrough = () => { loadedAudio[key] = src; };
    a.onerror = () => {};
    a.src = src;
  });

  function playNoise(dur, vol = 0.14, highpass = 600) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = highpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start();
  }

  function playTone(fStart, fEnd, dur, type = 'sawtooth', vol = 0.14) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(fStart, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  function play(name) {
    if (muted) return;
    if (loadedAudio[name]) {
      const a = new Audio(loadedAudio[name]);
      a.volume = 0.65;
      a.play().catch(() => {});
      return;
    }
    ensureCtx();
    switch (name) {
      case 'hit':
        playTone(190, 55, 0.11, 'triangle', 0.22);
        playNoise(0.09, 0.18, 900);
        break;
      case 'heavy':
        playTone(130, 36, 0.24, 'sawtooth', 0.24);
        playNoise(0.22, 0.25, 420);
        break;
      case 'slash':
        playNoise(0.14, 0.18, 2200);
        playTone(720, 220, 0.12, 'sine', 0.12);
        break;
      case 'fire':
        playNoise(0.32, 0.26, 360);
        playTone(150, 48, 0.3, 'sawtooth', 0.18);
        break;
      case 'thunder':
        playNoise(0.36, 0.28, 1400);
        playTone(950, 90, 0.28, 'square', 0.14);
        break;
      case 'guard':
        playTone(620, 380, 0.1, 'triangle', 0.18);
        playNoise(0.06, 0.12, 3200);
        break;
      case 'haki':
        playTone(320, 980, 0.22, 'sine', 0.2);
        playTone(640, 1400, 0.24, 'triangle', 0.12);
        break;
      case 'dash':
        playNoise(0.12, 0.14, 1500);
        break;
      case 'ult':
        playTone(95, 320, 0.28, 'sawtooth', 0.22);
        setTimeout(() => playNoise(0.42, 0.3, 450), 120);
        break;
      case 'ko':
        playTone(140, 28, 0.65, 'sawtooth', 0.28);
        playNoise(0.55, 0.28, 300);
        break;
      default:
        playTone(260, 110, 0.08, 'square', 0.1);
    }
  }

  return {
    play,
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; }
  };
})();
