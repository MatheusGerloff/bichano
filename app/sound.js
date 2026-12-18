// Sons sintetizados na hora (nenhum arquivo de áudio).
const Sound = (() => {
  let ac, voice = 1, on = true, purrNode = null, purrBuf = null, noiseBuf, sleepTimer = 0;
  const ctx = () => {
    if (!ac) {
      ac = new AudioContext();
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    rest();
    return ac;
  };
  // Em silêncio, desliga a placa de som para não gastar CPU.
  const rest = () => { clearTimeout(sleepTimer); sleepTimer = setTimeout(() => (purrNode ? rest() : ac.suspend()), 3000); };
  const env = (g, t, pts) => {
    g.gain.setValueAtTime(0.0001, t);
    for (const [dt, v] of pts) g.gain.linearRampToValueAtTime(Math.max(v, 0.0001), t + dt);
  };
  const noise = (freq, q, pts, type = 'bandpass') => {
    if (!on) return;
    const a = ctx(), t = a.currentTime, n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    n.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; env(g, t, pts);
    n.connect(f).connect(g).connect(a.destination);
    n.start(t, Math.random()); n.stop(t + pts.at(-1)[0] + 0.05);
  };
  const tone = (freq, dur, vol, type = 'sine', when = 0) => {
    if (!on) return;
    const a = ctx(), t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq; env(g, t, [[0.005, vol], [dur, 0]]);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  };
  const glide = (pts, dur, vol, type = 'sine') => {
    if (!on) return;
    const a = ctx(), t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(pts[0], t);
    pts.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + (dur * (i + 1)) / (pts.length - 1)));
    env(g, t, [[0.01, vol], [dur * 0.6, vol * 0.7], [dur, 0]]); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  };
  return {
    whoosh() { noise(700, 1.2, [[0.08, 0.16], [0.35, 0]]); glide([320, 1250], 0.32, 0.05); },
    boing() { glide([190, 420, 230, 380, 250, 330], 0.42, 0.16, 'triangle'); },
    splat() { noise(420, 0.8, [[0.004, 0.5], [0.16, 0]], 'lowpass'); noise(1800, 1, [[0.003, 0.3], [0.07, 0]]); glide([260, 60], 0.2, 0.25); },
    squeak(p = 1) { glide([980 * p, 1250 * p, 820 * p], 0.24, 0.045, 'triangle'); },
    trill() { glide([330 * voice, 470 * voice, 610 * voice, 540 * voice], 0.22, 0.06, 'triangle'); }, // "mrrp?": cumprimento de gato
    hiss() { noise(4200, 0.7, [[0.04, 0.07], [0.45, 0.05], [0.6, 0]], 'highpass'); },
    tweet() { glide([2300, 3100, 2500], 0.11, 0.03); },
    voice(v) { voice = v; }, // timbre do gato da vez
    set(v) { on = v; if (!v) this.purr(false); },
    meow(pitch = 1, len = 0.6) {
      if (!on) return;
      const a = ctx(), t = a.currentTime, o = a.createOscillator(), g = a.createGain(), vib = a.createOscillator(), vg = a.createGain();
      pitch *= voice * (0.93 + Math.random() * 0.14);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(430 * pitch, t);
      for (const [k, f] of [[0.2, 700], [0.55, 640], [1, 390]]) o.frequency.linearRampToValueAtTime(f * pitch, t + k * len);
      vib.frequency.value = 7; vg.gain.value = 9; vib.connect(vg).connect(o.frequency);
      for (const [f0, f1, f2, q, v] of [[700, 1500, 800, 4, 1], [2300, 2900, 2100, 7, 0.45]]) {
        const b = a.createBiquadFilter(), bg = a.createGain();
        b.type = 'bandpass'; b.Q.value = q; bg.gain.value = v;
        b.frequency.setValueAtTime(f0, t);
        b.frequency.linearRampToValueAtTime(f1, t + len * 0.35);
        b.frequency.linearRampToValueAtTime(f2, t + len);
        o.connect(b).connect(bg).connect(g);
      }
      env(g, t, [[0.06, 0.16], [len * 0.6, 0.13], [len, 0]]);
      g.connect(a.destination);
      o.start(t); vib.start(t); o.stop(t + len + 0.05); vib.stop(t + len + 0.05);
    },
    // Ronronado: ruído grave (sem chiado) pulsando ~25 vezes por segundo em ondas suaves, mais forte ao soltar o ar.
    purr(v) {
      if (v && on && !purrNode) {
        const a = ctx(), t = a.currentTime;
        if (!purrBuf) { // ruído marrom, com o fim emendado no começo para o laço não estalar
          const N = a.sampleRate * 2; purrBuf = a.createBuffer(1, N, a.sampleRate); const d = purrBuf.getChannelData(0); let x = 0;
          for (let i = 0; i < N; i++) { x = (x + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = x * 3.5; }
          const k = (d[N - 1] - d[0]) / (N - 1); for (let i = 0; i < N; i++) d[i] -= k * i;
        }
        const n = a.createBufferSource(); n.buffer = purrBuf; n.loop = true;
        const hp = a.createBiquadFilter(), lp1 = a.createBiquadFilter(), lp2 = a.createBiquadFilter();
        hp.type = 'highpass'; hp.frequency.value = 40; lp1.type = lp2.type = 'lowpass'; lp1.frequency.value = lp2.frequency.value = 320; lp1.Q.value = lp2.Q.value = 0.6;
        const am = a.createGain(), l = a.createOscillator(), lg = a.createGain(), l2 = a.createOscillator(), lg2 = a.createGain();
        am.gain.value = 0.5; l.frequency.value = 25; lg.gain.value = 0.38; l2.frequency.value = 50; lg2.gain.value = 0.12; // pulso redondo, sem quinas
        l.connect(lg).connect(am.gain); l2.connect(lg2).connect(am.gain);
        const br = a.createOscillator(), bg = a.createGain(), bf = a.createGain(), breath = a.createGain();
        br.frequency.value = 0.55; bg.gain.value = 0.3; bf.gain.value = 1.5; breath.gain.value = 0.7; // respiração: volume e ritmo sobem e descem
        br.connect(bg).connect(breath.gain); br.connect(bf); bf.connect(l.frequency); bf.connect(l2.frequency);
        const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + 0.8);
        n.connect(hp).connect(lp1).connect(lp2).connect(am).connect(breath).connect(g).connect(a.destination);
        n.start(t, Math.random()); l.start(t); l2.start(t); br.start(t); purrNode = { n, l, l2, br, g };
      } else if (!v && purrNode) {
        const p = purrNode, t = ac.currentTime;
        purrNode = null;
        p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.setTargetAtTime(0, t, 0.15);
        for (const o of [p.n, p.l, p.l2, p.br]) o.stop(t + 1);
      }
    },
    thud(v = 1) { noise(140, 1, [[0.005, 0.35 * v], [0.12, 0]], 'lowpass'); },
    tap() { noise(900, 2, [[0.004, 0.12], [0.05, 0]]); },
    crunch() { noise(2600, 1.5, [[0.005, 0.12], [0.03, 0.02], [0.05, 0.1], [0.09, 0]]); },
    crash() {
      noise(3800, 0.7, [[0.004, 0.4], [0.35, 0]], 'highpass');
      for (const f of [2100, 3170, 4230]) tone(f, 0.25, 0.06, 'triangle', Math.random() * 0.08);
    },
    jingle() { tone(2300 + Math.random() * 900, 0.35, 0.05); tone(3900 + Math.random() * 500, 0.22, 0.03); },
    scratch() { noise(3200, 3, [[0.02, 0.08], [0.1, 0]]); },
  };
})();
