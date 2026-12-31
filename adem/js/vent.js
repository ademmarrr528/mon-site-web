/* Le vent : du bruit filtré en direct, aucun fichier audio. Coupé par défaut. */
let ctx, gain, filtre;
export function vent(on) {
  if (!ctx) {
    if (!on) return; ctx = new (window.AudioContext || window.webkitAudioContext)();
    const n = ctx.sampleRate * 6, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let r = 0;
    for (let i = 0; i < n; i++) { r = (r + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = r * 3.2; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / ctx.sampleRate; filtre = ctx.createBiquadFilter(); filtre.type = 'bandpass'; filtre.frequency.value = 420; filtre.Q.value = .8;
    gain = ctx.createGain(); gain.gain.value = 0; const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = .09; lg.gain.value = 190; l.connect(lg).connect(filtre.frequency); s.connect(filtre).connect(gain).connect(ctx.destination); s.start(); l.start();
  }
  ctx.resume(); gain.gain.setTargetAtTime(on ? .55 : 0, ctx.currentTime, .5);
}
export const rafale = (k) => { if (filtre) filtre.Q.setTargetAtTime(.8 + k * 2.5, ctx.currentTime, .2); };
