window.KaiMLBB = window.KaiMLBB || {};

window.KaiMLBB.AUDIO = (function () {
  let ctx: AudioContext | null = null;
  let muted = false;
  let bgmEnabled = true;
  let bgmTrack = 1; // 0 = Sanctuary Calm, 1 = Arena Showdown (Exciting)
  let bgmIntensity = 0;
  let modalDucked = false;
  let calmMode = false;
  let currentBiome = "royal_causeway_modular";
  let suspendedByVisibility = false;
  let bgmTimer: ReturnType<typeof setInterval> | null = null;
  let bgmStep = 0;
  let activeVoices = 0;
  // v8.27.0 Step 3: Dedicated procedural biome ambient soundscape bus (separate from SFX MAX_VOICES)
  let ambientGain: GainNode | null = null;
  let ambientFilter: BiquadFilterNode | null = null;
  let ambientNoiseSrc: AudioBufferSourceNode | null = null;
  let ambientNoiseBuf: AudioBuffer | null = null;
  let ambientAccentTimer: ReturnType<typeof setInterval> | null = null;
  const studioFailed = [false, false];
  const MAX_VOICES = 14;
  const sfxCooldownMap: Record<string, number> = Object.create(null);
  const SFX_COOLDOWN_MS = 50;
  const LEAP_SFX_COOLDOWN_MS = 90;

  try {
    const savedBgm = localStorage.getItem("kai_mlbb_bgm");
    if (savedBgm === "0") bgmEnabled = false;
    const savedTrack = localStorage.getItem("kai_mlbb_bgm_track");
    if (savedTrack === "0" || savedTrack === "1") bgmTrack = Number(savedTrack);
  } catch (_) {}

  const GUZHENG_NOTES = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
  const FLUTE_PHRASE = [587.33, 0, 659.25, 739.99, 0, 880.0, 739.99, 0, 659.25, 587.33, 493.88, 0, 440.0, 493.88, 587.33, 0];
  const ARPEGGIO_IDX = [0, 3, 5, 3, 1, 4, 6, 4, 2, 5, 7, 5, 0, 2, 3, 5];

  function getStudioEls(): [HTMLAudioElement | null, HTMLAudioElement | null] {
    if (typeof document === "undefined") return [null, null];
    return [
      document.getElementById("bgm-audio") as HTMLAudioElement | null,
      document.getElementById("bgm-audio-2") as HTMLAudioElement | null
    ];
  }

  function getActiveEl() {
    const els = getStudioEls();
    return els[bgmTrack] || null;
  }

  function getBiomeAmbientParams(biome: string) {
    if (biome === "sanctuary_valley_modular") return { freq: 520, q: 1.1, gain: 0.024 };
    if (biome === "luminous_mire_modular") return { freq: 330, q: 1.5, gain: 0.022 };
    if (biome === "sakura_shrine_modular") return { freq: 460, q: 1.25, gain: 0.021 };
    return { freq: 420, q: 1.2, gain: 0.020 }; // royal_causeway_modular
  }

  function applyAmbientMix() {
    if (!ambientGain || !ctx) return;
    try {
      const p = getBiomeAmbientParams(currentBiome);
      const duckMult = modalDucked ? 0.35 : 1.0;
      const calmMult = calmMode ? 0.45 : 1.0;
      const target = (muted || !bgmEnabled) ? 0.0001 : (p.gain * duckMult * calmMult);
      ambientGain.gain.setTargetAtTime(target, ctx.currentTime, 0.18);
      if (ambientFilter) {
        ambientFilter.frequency.setTargetAtTime(p.freq, ctx.currentTime, 0.25);
        ambientFilter.Q.setTargetAtTime(p.q, ctx.currentTime, 0.25);
      }
    } catch (_) {}
  }

  function ensureAmbientNoiseBuffer(ac: AudioContext): AudioBuffer {
    if (ambientNoiseBuf && ambientNoiseBuf.sampleRate === ac.sampleRate) return ambientNoiseBuf;
    const len = Math.floor(ac.sampleRate * 2.5);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    // Smooth pink-filtered noise for natural water stream / breeze bed
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      data[i] = (b0 + b1 + b2 + w * 0.012) * 0.42;
    }
    ambientNoiseBuf = buf;
    return buf;
  }

  function playBiomeAccent() {
    if (muted || !bgmEnabled || calmMode || modalDucked || !ctx || ctx.state !== "running") return;
    if (activeVoices >= MAX_VOICES - 5) return;
    try {
      const now = ctx.currentTime;
      if (currentBiome === "sakura_shrine_modular") {
        // Subtle Kyoto pentatonic wind chime (D6, E6, G6, A6, B6)
        const chimes = [1174.66, 1318.51, 1567.98, 1760.0, 1975.53];
        const f = chimes[Math.floor(Math.random() * chimes.length)];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.012, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch (_) {} };
        osc.start(now);
        osc.stop(now + 1.15);
      } else if (currentBiome === "luminous_mire_modular") {
        // Delicate marsh cricket double-chirp
        const f = 4350 + Math.random() * 420;
        for (let k = 0; k < 2; k++) {
          const t0 = now + k * 0.095;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(f, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.009, t0 + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.065);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch (_) {} };
          osc.start(t0);
          osc.stop(t0 + 0.075);
        }
      }
    } catch (_) {}
  }

  function startAmbientBed() {
    if (muted || !bgmEnabled || !ctx || ctx.state !== "running") return;
    try {
      if (!ambientGain) {
        ambientGain = ctx.createGain();
        ambientGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        ambientGain.connect(ctx.destination);
      }
      if (!ambientFilter) {
        ambientFilter = ctx.createBiquadFilter();
        ambientFilter.type = "bandpass";
        const p = getBiomeAmbientParams(currentBiome);
        ambientFilter.frequency.setValueAtTime(p.freq, ctx.currentTime);
        ambientFilter.Q.setValueAtTime(p.q, ctx.currentTime);
        ambientFilter.connect(ambientGain);
      }
      if (!ambientNoiseSrc) {
        const src = ctx.createBufferSource();
        src.buffer = ensureAmbientNoiseBuffer(ctx);
        src.loop = true;
        src.connect(ambientFilter);
        src.start();
        ambientNoiseSrc = src;
      }
      applyAmbientMix();
      if (!ambientAccentTimer) {
        ambientAccentTimer = setInterval(playBiomeAccent, 4600);
      }
    } catch (_) {}
  }

  function stopAmbientBed() {
    if (ambientAccentTimer) { clearInterval(ambientAccentTimer); ambientAccentTimer = null; }
    if (ambientNoiseSrc) {
      try { ambientNoiseSrc.stop(); ambientNoiseSrc.disconnect(); } catch (_) {}
      ambientNoiseSrc = null;
    }
    if (ambientFilter) {
      try { ambientFilter.disconnect(); } catch (_) {}
      ambientFilter = null;
    }
    if (ambientGain) {
      try { ambientGain.disconnect(); } catch (_) {}
      ambientGain = null;
    }
  }

  function setBiome(mapId: string) {
    if (!mapId || mapId === currentBiome) return;
    currentBiome = mapId;
    applyAmbientMix();
  }

  function setCalmMode(v: boolean) {
    calmMode = Boolean(v);
    applyStudioMix();
  }

  function applyStudioMix() {
    applyAmbientMix();
    const el = getActiveEl();
    if (!el) return;
    const baseVol = bgmIntensity === 2 ? 0.56 : (bgmIntensity === 1 ? 0.48 : 0.38);
    const calmMult = calmMode ? 0.65 : 1.0;
    const targetVol = (modalDucked ? Math.min(baseVol, 0.16) : baseVol) * calmMult;
    const targetRate = bgmIntensity === 2 ? 1.07 : (bgmIntensity === 1 ? 1.03 : 1.0);
    try {
      el.volume = Math.max(0, Math.min(1, targetVol));
      if (Math.abs(el.playbackRate - targetRate) > 0.005) el.playbackRate = targetRate;
    } catch (_) {}
  }

  function startStudioBgm() {
    const els = getStudioEls();
    const other = els[bgmTrack === 0 ? 1 : 0];
    if (other && !other.paused) { try { other.pause(); } catch (_) {} }
    const el = getActiveEl();
    if (!el || studioFailed[bgmTrack] || muted || !bgmEnabled) return false;
    applyStudioMix();
    if (!el.paused) return true;
    try {
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (muted || !bgmEnabled || getActiveEl() !== el) {
            try { el.pause(); } catch (_) {}
            return;
          }
          stopFallbackBgm();
          applyStudioMix();
        }).catch(() => {
          if (el.error) studioFailed[bgmTrack] = true;
          if (!bgmTimer && ctx && ctx.state === "running") startFallbackBgm();
        });
      }
      return true;
    } catch (_) {
      studioFailed[bgmTrack] = true;
      return false;
    }
  }

  function stopStudioBgm() {
    getStudioEls().forEach(el => {
      if (el && !el.paused) { try { el.pause(); } catch (_) {} }
    });
  }

  function arm() {
    if (muted) return;
    if (!ctx) {
      try {
        const AC = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) ctx = new AC();
      } catch (_) { ctx = null; }
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    if (bgmEnabled) startBgm();
  }

  function suspend() {
    suspendedByVisibility = false;
    stopBgm();
    stopAmbientBed();
    if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
  }

  function resume() {
    suspendedByVisibility = false;
    if (!muted) {
      if (!ctx) arm();
      else if (ctx.state === "suspended") ctx.resume().catch(() => {});
      if (bgmEnabled) startBgm();
    }
  }

  function setMuted(v: boolean) {
    muted = Boolean(v);
    if (muted) suspend();
    else { arm(); resume(); }
    return muted;
  }
  function isMuted() { return muted; }

  function setBgmEnabled(v: boolean) {
    bgmEnabled = Boolean(v);
    try { localStorage.setItem("kai_mlbb_bgm", bgmEnabled ? "1" : "0"); } catch (_) {}
    if (!bgmEnabled) stopBgm();
    else if (!muted) { arm(); startBgm(); }
    return bgmEnabled;
  }
  function isBgmEnabled() { return bgmEnabled; }

  function setBgmTrack(idx: number) {
    bgmTrack = idx ? 1 : 0;
    try { localStorage.setItem("kai_mlbb_bgm_track", String(bgmTrack)); } catch (_) {}
    if (!muted) {
      if (!ctx) {
        try {
          const AC = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AC) ctx = new AC();
        } catch (_) { ctx = null; }
      }
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    }
    if (bgmEnabled && !muted) {
      stopStudioBgm();
      startBgm();
    }
    return bgmTrack;
  }
  function getBgmTrack() { return bgmTrack; }
  function cycleBgmTrack() { return setBgmTrack(bgmTrack === 0 ? 1 : 0); }

  function setBgmIntensity(level: number) {
    const next = Math.max(0, Math.min(2, level | 0));
    if (next !== bgmIntensity) { bgmIntensity = next; applyStudioMix(); }
  }

  function setModalDucked(duck: boolean) {
    const next = Boolean(duck);
    if (next !== modalDucked) { modalDucked = next; applyStudioMix(); }
  }

  function playTone(f1: number, f2: number, dur: number, type: OscillatorType = "sine", vol = 0.08, delay = 0, attack = 0.015, pan = 0) {
    if (muted || !ctx || ctx.state !== "running" || activeVoices >= MAX_VOICES) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      let panner: StereoPannerNode | null = null;
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      const effVol = Math.max(0.0002, vol * (calmMode ? 0.65 : 1.0));
      gain.gain.linearRampToValueAtTime(effVol, now + Math.min(attack, dur * 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      if (Number.isFinite(pan) && Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === "function") {
        panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }
      let cleaned = false;
      const releaseVoice = () => {
        if (cleaned) return;
        cleaned = true;
        activeVoices = Math.max(0, activeVoices - 1);
        try { osc.disconnect(); gain.disconnect(); if (panner) panner.disconnect(); } catch (_) {}
      };
      let safetyTimer: ReturnType<typeof setTimeout> | null = null;
      osc.onended = () => { if (safetyTimer) clearTimeout(safetyTimer); releaseVoice(); };
      osc.start(now);
      activeVoices++;
      safetyTimer = setTimeout(releaseVoice, Math.ceil((delay + dur + 0.18) * 1000));
      try {
        osc.stop(now + dur + 0.03);
      } catch (_) {
        if (safetyTimer) clearTimeout(safetyTimer);
        releaseVoice();
      }
    } catch (_) {}
  }

  function playNoiseBurst(dur: number, filterFreq: number, q = 1.2, vol = 0.08, delay = 0, pan = 0, filterType: BiquadFilterType = "bandpass") {
    if (muted || !ctx || ctx.state !== "running" || activeVoices >= MAX_VOICES) return;
    try {
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = ensureAmbientNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(60, filterFreq), now);
      filter.Q.setValueAtTime(Math.max(0.3, q), now);
      const gain = ctx.createGain();
      let panner: StereoPannerNode | null = null;
      gain.gain.setValueAtTime(0.0001, now);
      const effVol = Math.max(0.0002, vol * (calmMode ? 0.65 : 1.0));
      gain.gain.linearRampToValueAtTime(effVol, now + Math.min(0.008, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      if (Number.isFinite(pan) && Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === "function") {
        panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }
      let cleaned = false;
      const releaseVoice = () => {
        if (cleaned) return;
        cleaned = true;
        activeVoices = Math.max(0, activeVoices - 1);
        try { src.disconnect(); filter.disconnect(); gain.disconnect(); if (panner) panner.disconnect(); } catch (_) {}
      };
      let safetyTimer: ReturnType<typeof setTimeout> | null = null;
      src.onended = () => { if (safetyTimer) clearTimeout(safetyTimer); releaseVoice(); };
      const offset = Math.random() * Math.max(0.05, (src.buffer.duration || 2.0) - dur - 0.05);
      src.start(now, offset, dur + 0.02);
      activeVoices++;
      safetyTimer = setTimeout(releaseVoice, Math.ceil((delay + dur + 0.18) * 1000));
    } catch (_) {}
  }

  function playBgmTick() {
    const el = getActiveEl();
    if (el && !el.paused) { stopFallbackBgm(); return; }
    if (muted || !bgmEnabled || !ctx || ctx.state !== "running") return;
    if (activeVoices >= MAX_VOICES - 4) return;
    const step = bgmStep++;
    const duckMult = modalDucked ? 0.4 : 1.0;
    const gFreq = GUZHENG_NOTES[ARPEGGIO_IDX[step % ARPEGGIO_IDX.length]];
    playTone(gFreq, gFreq * 0.997, 0.48, "triangle", 0.022 * duckMult, 0, 0.008);
    const fFreq = FLUTE_PHRASE[step % FLUTE_PHRASE.length];
    if (fFreq > 0 && step % 2 === 0) playTone(fFreq, fFreq * 1.003, 0.62, "sine", 0.018 * duckMult, 0.04, 0.09);
  }

  function startFallbackBgm() {
    if (bgmTimer || !bgmEnabled || muted) return;
    if (!ctx || ctx.state !== "running") return;
    bgmTimer = setInterval(playBgmTick, 440);
  }
  function stopFallbackBgm() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  }
  function startBgm() {
    if (!bgmEnabled || muted) return;
    if (!startStudioBgm()) startFallbackBgm();
    startAmbientBed();
  }
  function stopBgm() {
    stopStudioBgm();
    stopFallbackBgm();
    stopAmbientBed();
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      const el = getActiveEl();
      const elPlaying = Boolean(el && !el.paused);
      if (!muted && ((ctx && ctx.state === "running") || elPlaying)) {
        suspend();
        suspendedByVisibility = true;
      }
    } else if (suspendedByVisibility) {
      resume();
    }
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }
  function dispose() {
    stopBgm();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    }
    if (ctx) {
      try { ctx.close().catch(() => {}); } catch (_) {}
      ctx = null;
      ambientNoiseBuf = null;
    }
  }

  function sfx(name: string, opts?: { pan?: number }) {
    if (muted) return;
    const sfxPan = (opts && typeof opts.pan === "number" && Number.isFinite(opts.pan)) ? Math.max(-0.85, Math.min(0.85, opts.pan)) : 0;
    const nowMs = (typeof performance !== "undefined" ? performance.now() : Date.now());
    const isLeapTakeoff = name === "leap_takeoff" || name === "leap_takeoff_heavy";
    const isLeapLand = name === "leap_land" || name === "leap_land_heavy";
    const cdKey = isLeapTakeoff ? "_leap_takeoff" : (isLeapLand ? "_leap_land" : name);
    const cdMs = (isLeapTakeoff || isLeapLand) ? LEAP_SFX_COOLDOWN_MS : SFX_COOLDOWN_MS;
    if (sfxCooldownMap[cdKey] && (nowMs - sfxCooldownMap[cdKey]) < cdMs) return;
    sfxCooldownMap[cdKey] = nowMs;
    // playTone already applies 0.65x in calmMode, so scale leapGain to preserve exact 0.55x total attenuation
    const leapGain = calmMode ? (0.55 / 0.65) : 1.0;
    switch (name) {
      case "attack": playTone(540, 780, 0.11, "triangle", 0.06); break;
      case "s1": playTone(440, 880, 0.22, "sine", 0.08); playTone(660, 1100, 0.2, "triangle", 0.05, 0.04); break;
      case "s2": playTone(320, 680, 0.18, "sine", 0.07); break;
      case "ult": playTone(392, 587, 0.45, "sine", 0.09); playTone(523, 784, 0.45, "triangle", 0.07, 0.08); playTone(659, 1046, 0.5, "sine", 0.06, 0.16); break;
      case "purify": playTone(740, 1180, 0.14, "sine", 0.05); break;
      case "buy": playTone(523, 659, 0.12, "triangle", 0.07); playTone(784, 1046, 0.16, "sine", 0.07, 0.07); break;
      case "sell": playTone(784, 587, 0.12, "triangle", 0.06); playTone(587, 440, 0.14, "sine", 0.05, 0.06); break;
      case "stun": playTone(988, 659, 0.22, "sine", 0.09); playTone(1318, 880, 0.28, "triangle", 0.07, 0.04); break;
      case "potion": playTone(440, 880, 0.18, "sine", 0.07); playTone(659, 1318, 0.22, "sine", 0.06, 0.06); break;
      case "craft":
        playTone(523, 784, 0.14, "triangle", 0.08);
        playTone(659, 988, 0.18, "sine", 0.08, 0.08);
        playTone(1046, 1568, 0.34, "sine", 0.09, 0.16);
        break;
      case "mythic_cast":
        playTone(392, 784, 0.22, "triangle", 0.09);
        playTone(587, 1175, 0.28, "sine", 0.08, 0.06);
        playTone(880, 1760, 0.36, "sine", 0.07, 0.12);
        break;
      case "frost_arrive":
        playTone(1175, 1760, 0.26, "sine", 0.065);
        playTone(1568, 2093, 0.32, "triangle", 0.055, 0.08);
        playTone(880, 1318, 0.38, "sine", 0.05, 0.16);
        break;
      case "clockwork_arrive":
        playTone(220, 196, 0.12, "square", 0.045);
        playTone(294, 262, 0.12, "square", 0.045, 0.10);
        playTone(165, 110, 0.42, "sawtooth", 0.065, 0.20);
        break;
      case "solar_arrive":
        playTone(196, 392, 0.28, "sawtooth", 0.065);
        playTone(294, 587, 0.34, "triangle", 0.07, 0.09);
        playTone(440, 880, 0.42, "sine", 0.07, 0.18);
        break;
      case "colossus": playTone(196, 392, 0.4, "triangle", 0.09); playTone(523, 1046, 0.5, "sine", 0.08, 0.12); break;
      case "prebattle_tick": playTone(660, 880, 0.11, "sine", 0.065); break;
      case "prebattle_go": playTone(392, 523.25, 0.24, "triangle", 0.09); playTone(523.25, 783.99, 0.36, "sine", 0.085, 0.09); playTone(783.99, 1046.5, 0.42, "sine", 0.07, 0.18); break;
      case "warn": playTone(220, 160, 0.2, "sawtooth", 0.04); break;
      case "bush_stealth": playTone(587, 880, 0.16, "sine", 0.038); playTone(880, 1318, 0.19, "triangle", 0.025, 0.045); break;
      case "tower_aggro": playTone(720, 520, 0.10, "sawtooth", 0.055); playTone(740, 480, 0.13, "sawtooth", 0.055, 0.11); break;
      case "void_ult": playTone(138, 48, 0.52, "sawtooth", 0.085); playTone(207, 74, 0.48, "triangle", 0.065, 0.05); playTone(311, 110, 0.42, "sine", 0.05, 0.10); break;
      case "ult_cutin":
        playTone(220, 440, 0.14, "sawtooth", 0.055);
        playTone(440, 880, 0.22, "triangle", 0.065, 0.06);
        break;
      case "multikill_2":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, f * 1.01, 0.24, "triangle", 0.075, i * 0.065));
        break;
      case "multikill_3":
        [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, i) => playTone(f, f * 1.015, 0.28, "triangle", 0.085, i * 0.06));
        playTone(293.66, 587.33, 0.45, "sine", 0.07, 0.05);
        break;
      case "multikill_4":
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => playTone(f, f * 1.02, 0.34, "triangle", 0.09, i * 0.055));
        playTone(261.63, 523.25, 0.55, "sawtooth", 0.055, 0.04);
        break;
      case "victory": [523, 659, 784, 1046].forEach((f, i) => playTone(f, f * 1.01, 0.35, "sine", 0.07, i * 0.09)); break;
      case "water_step":
        playTone(320, 520, 0.08, "sine", 0.028);
        playTone(480, 290, 0.07, "triangle", 0.02, 0.03);
        break;
      case "steam_hiss":
        playTone(1240, 620, 0.16, "triangle", 0.045);
        playTone(880, 1320, 0.14, "sine", 0.035, 0.04);
        break;
      case "dew_pop":
        playTone(587, 880, 0.11, "sine", 0.06);
        playTone(880, 1175, 0.13, "triangle", 0.05, 0.05);
        break;
      case "wind_pad":
        playTone(330, 740, 0.22, "sine", 0.06);
        playTone(494, 988, 0.24, "triangle", 0.045, 0.05);
        break;
      case "shrine_capture":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, f * 1.008, 0.32, "sine", 0.07, i * 0.07));
        break;
      case "ult_clash":
        playTone(196, 392, 0.36, "sawtooth", 0.08);
        playTone(392, 784, 0.32, "triangle", 0.08, 0.04);
        playTone(784, 1568, 0.42, "sine", 0.075, 0.08);
        break;
      case "lotus_pop":
        playTone(659.25, 987.77, 0.22, "triangle", 0.085);
        playTone(987.77, 1318.51, 0.28, "sine", 0.08, 0.05);
        playTone(1318.51, 1760, 0.34, "sine", 0.06, 0.11);
        break;
      case "parry_clang":
        playTone(1046.5, 1567.98, 0.18, "triangle", 0.095);
        playTone(1567.98, 2093, 0.26, "sine", 0.08, 0.03);
        break;
      case "supernova":
        playTone(293.66, 587.33, 0.46, "triangle", 0.09);
        playTone(440, 880, 0.5, "sine", 0.08, 0.06);
        playTone(659.25, 1318.51, 0.56, "sine", 0.075, 0.12);
        playTone(880, 1760, 0.58, "triangle", 0.06, 0.18);
        break;
      case "shutdown":
        [392, 523.25, 659.25, 987.77].forEach((f, i) => playTone(f, f * 1.02, 0.28, "triangle", 0.085, i * 0.065));
        break;
      case "multikill_5":
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => playTone(f, f * 1.02, 0.38, "triangle", 0.095, i * 0.05));
        playTone(261.63, 523.25, 0.65, "sawtooth", 0.06, 0.04);
        break;
      case "phantom_arrive":
        playTone(440, 659.25, 0.24, "sine", 0.065);
        playTone(587.33, 880, 0.3, "triangle", 0.055, 0.08);
        playTone(329.63, 246.94, 0.42, "sawtooth", 0.045, 0.14);
        break;
      case "vine_root":
        playTone(246.94, 164.81, 0.16, "triangle", 0.075);
        playTone(369.99, 493.88, 0.2, "sine", 0.06, 0.04);
        break;
      case "sage_ult":
        playTone(329.63, 493.88, 0.42, "sine", 0.085);
        playTone(440, 659.25, 0.48, "triangle", 0.07, 0.08);
        playTone(659.25, 987.77, 0.56, "sine", 0.065, 0.16);
        break;
      case "clash_break":
        playTone(261.63, 523.25, 0.22, "sawtooth", 0.075);
        playTone(523.25, 1046.5, 0.30, "triangle", 0.09, 0.05);
        playTone(783.99, 1567.98, 0.38, "sine", 0.085, 0.11);
        playTone(1318.51, 2093, 0.42, "sine", 0.07, 0.17);
        break;
      case "twin_ult":
        playTone(392, 587.33, 0.36, "sine", 0.08);
        playTone(493.88, 739.99, 0.40, "triangle", 0.075, 0.06);
        playTone(659.25, 987.77, 0.48, "sine", 0.075, 0.12);
        playTone(987.77, 1479.98, 0.52, "triangle", 0.065, 0.18);
        break;
      case "freeze":
        playTone(1760, 1175, 0.20, "sine", 0.07);
        playTone(2093, 1568, 0.24, "triangle", 0.055, 0.04);
        break;
      case "shatter":
        playTone(1975, 988, 0.12, "triangle", 0.085);
        playTone(2637, 1318, 0.14, "sine", 0.075, 0.03);
        playTone(1480, 620, 0.18, "sawtooth", 0.045, 0.05);
        break;
      case "silence":
        playTone(520, 210, 0.22, "sawtooth", 0.055);
        playTone(390, 165, 0.26, "triangle", 0.05, 0.05);
        break;
      case "chrono_drag":
        playTone(310, 260, 0.10, "square", 0.04);
        playTone(260, 220, 0.12, "square", 0.038, 0.11);
        break;
      case "spore_detonate":
        playTone(240, 540, 0.18, "triangle", 0.08);
        playTone(523.25, 880, 0.28, "sine", 0.075, 0.05);
        playTone(659.25, 1175, 0.30, "triangle", 0.06, 0.10);
        break;
      case "ironwood_ult":
        playTone(130.81, 65.41, 0.42, "sawtooth", 0.085);
        playTone(196.0, 293.66, 0.36, "triangle", 0.08, 0.06);
        playTone(392.0, 523.25, 0.44, "sine", 0.065, 0.14);
        break;
      case "sunpetal_ult":
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => playTone(f, f * 1.03, 0.18, "triangle", 0.06, i * 0.045));
        break;
      case "venom_arrive":
        playTone(185, 290, 0.22, "sawtooth", 0.055);
        playTone(310, 220, 0.28, "triangle", 0.06, 0.08);
        playTone(466, 350, 0.34, "sine", 0.055, 0.16);
        break;
      case "storm_arrive":
        playTone(1480, 740, 0.14, "sawtooth", 0.06);
        playTone(1175, 587, 0.18, "square", 0.05, 0.07);
        playTone(220, 92, 0.42, "sawtooth", 0.07, 0.14);
        break;
      case "kai_arrive":
        playTone(440, 659.25, 0.22, "triangle", 0.065);
        playTone(659.25, 880, 0.26, "sine", 0.06, 0.08);
        playTone(880, 1046.5, 0.34, "sine", 0.055, 0.16);
        break;
      case "sage_arrive":
        playTone(523.25, 659.25, 0.24, "sine", 0.06);
        playTone(783.99, 1046.5, 0.32, "sine", 0.055, 0.09);
        break;
      case "ironwood_arrive":
        playTone(146.83, 110.0, 0.32, "triangle", 0.075);
        playTone(220.0, 293.66, 0.30, "sine", 0.065, 0.10);
        break;
      case "sunpetal_arrive":
        playTone(587.33, 880.0, 0.18, "triangle", 0.06);
        playTone(880.0, 1174.66, 0.26, "sine", 0.055, 0.08);
        break;
      case "storm_ult":
        playTone(1760, 440, 0.18, "sawtooth", 0.075);
        playTone(1318, 294, 0.24, "square", 0.06, 0.06);
        playTone(165, 55, 0.46, "sawtooth", 0.085, 0.12);
        break;
      case "leap_takeoff":
        // v8.38.0 + v8.39.0: Stereo-panned upward pitch-swept air-whoosh for Hero Kai & Allied Companions
        playTone(220, 580, 0.15, "sine", 0.052 * leapGain, 0, 0.015, sfxPan);
        playTone(440, 940, 0.12, "triangle", 0.028 * leapGain, 0.018, 0.015, sfxPan);
        break;
      case "leap_takeoff_heavy":
        // v8.38.0 + v8.39.0: Stereo-panned deeper upward air-whoosh for Heavy Ultimates, Biome Guardians & Bug Kings
        playTone(155, 410, 0.18, "sine", 0.060 * leapGain, 0, 0.015, sfxPan);
        playTone(310, 660, 0.14, "triangle", 0.032 * leapGain, 0.02, 0.015, sfxPan);
        break;
      case "leap_land":
        // v8.38.0 + v8.39.0: Stereo-panned resonant sub-bass ground thud + stone-crack transient on touchdown
        playTone(140, 46, 0.22, "sine", 0.088 * leapGain, 0, 0.012, sfxPan);
        playTone(250, 78, 0.13, "triangle", 0.058 * leapGain, 0.01, 0.012, sfxPan);
        playTone(620, 160, 0.075, "sawtooth", 0.030 * leapGain, 0.012, 0.010, sfxPan);
        break;
      case "leap_land_heavy":
        // v8.38.0 + v8.39.0: Stereo-panned deep seismic sub-bass slam + stone-crack transient
        playTone(112, 36, 0.28, "sine", 0.098 * leapGain, 0, 0.012, sfxPan);
        playTone(196, 62, 0.17, "triangle", 0.066 * leapGain, 0.012, 0.012, sfxPan);
        playTone(520, 125, 0.09, "sawtooth", 0.036 * leapGain, 0.016, 0.010, sfxPan);
        break;
      case "combo3_thunder":
        // v8.47.0: Crisp crackle-thunder snap on Hero Kai combo3 sky-lightning touchdown
        playNoiseBurst(0.065, 3200, 1.4, 0.11 * leapGain, 0, sfxPan, "bandpass");
        playTone(1860, 420, 0.072, "sawtooth", 0.048 * leapGain, 0, 0.005, sfxPan);
        playNoiseBurst(0.085, 2100, 1.8, 0.082 * leapGain, 0.036, sfxPan, "bandpass");
        playTone(1240, 310, 0.062, "square", 0.030 * leapGain, 0.032, 0.005, sfxPan);
        playNoiseBurst(0.27, 260, 0.7, 0.115 * leapGain, 0.016, sfxPan, "lowpass");
        playTone(118, 38, 0.26, "sine", 0.095 * leapGain, 0.012, 0.010, sfxPan);
        break;
      case "hit":
        // v8.50.1: Short punchy impact thud (neutral boss seismic hit & melee impact cue)
        playTone(165, 58, 0.12, "triangle", 0.075 * leapGain, 0, 0.008, sfxPan);
        playNoiseBurst(0.055, 900, 1.1, 0.06 * leapGain, 0, sfxPan, "bandpass");
        break;
    }
  }

  return { arm, suspend, resume, setMuted, isMuted, setBgmEnabled, isBgmEnabled, setBgmTrack, getBgmTrack, cycleBgmTrack, setBgmIntensity, setModalDucked, setBiome, setCalmMode, dispose, startBgm, stopBgm, playTone, sfx };
})();

export {};
