/*
 * Bruitatouille : micro et lecture des sons. Les prises sont des échantillons bruts gardés en mémoire, jamais envoyés ni enregistrés.
 * Le micro n'est ouvert que le temps d'une prise : sur iPhone, un micro resté ouvert baisse le volume du haut-parleur.
 */
(function (w) {
  'use strict';
  let ctx = null, live = [], token = 0, current = null;
  const PROC = 'registerProcessor("prise",class extends AudioWorkletProcessor{process(i){const c=i[0][0];if(c)this.port.postMessage(c.slice());return true}})';
  const session = function (type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* ignoré */ } };
  /** À appeler depuis un geste : les navigateurs bloquent le son sinon. */
  function wake() { ctx = ctx || new (w.AudioContext || w.webkitAudioContext)(); return ctx.state === 'running' ? Promise.resolve() : ctx.resume(); }
  const stream = function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('sans micro'));
    /* ces traitements sont faits pour la parole : ils effaceraient souffles, clics et sifflements */
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  };
  const close = function (s) { s.getTracks().forEach(function (t) { t.stop(); }); };

  w.BruitMicro = {
    wake: wake,
    /** Demande l'autorisation, puis referme le micro. */
    demande: function () { return wake().then(stream).then(close); },
    /**
     * Une prise. o.avant() : promesse attendue une fois le micro ouvert (décompte). o.max : secondes.
     * o.niveau(0 à 1, avancement) : à chaque bloc. Rend { fin(), abandon(), prise: promesse de { x, sr } }.
     */
    prise: function (o) {
      let end, drop, over = false;
      const prise = (async function () {
        stop(); await wake(); session('play-and-record');
        const s = await stream(); let node, src;
        try {
          if (over) throw new Error('abandon');
          if (o.avant) await o.avant();
          if (over) throw new Error('abandon');
          src = ctx.createMediaStreamSource(s); const parts = []; let size = 0;
          await new Promise(function (ok, ko) {
            const max = o.max * ctx.sampleRate, guard = setTimeout(ok, o.max * 1000 + 1500);      /* micro coupé par le système : la prise se termine quand même */
            end = function () { clearTimeout(guard); ok(); }; drop = function () { clearTimeout(guard); ko(new Error('abandon')); };
            s.getTracks()[0].onended = end;
            const take = function (c) {
              if (size >= max) return;
              parts.push(c); size += c.length; let m = 0; for (let i = 0; i < c.length; i += 4) m = Math.max(m, Math.abs(c[i]));
              if (o.niveau) o.niveau(Math.min(1, Math.sqrt(m) * 1.15), Math.min(1, size / max)); if (size >= max) end();
            };
            (async function () {
              if (!ctx.ready) ctx.ready = ctx.audioWorklet ? ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([PROC], { type: 'text/javascript' }))).then(function () { return true; }, function () { return false; }) : Promise.resolve(false);
              if (await ctx.ready) {
                node = new AudioWorkletNode(ctx, 'prise', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
                node.port.onmessage = function (e) { take(e.data); };
              } else {
                node = ctx.createScriptProcessor(2048, 1, 1); node.onaudioprocess = function (e) { take(new Float32Array(e.inputBuffer.getChannelData(0))); };
              }
              src.connect(node); node.connect(ctx.destination);      /* sortie silencieuse : sans elle, certains navigateurs n'appellent pas le nœud */
            })().catch(ko);
          });
          const x = new Float32Array(size); let at = 0; parts.forEach(function (c) { x.set(c, at); at += c.length; });
          return { x: x, sr: ctx.sampleRate };
        } finally { if (src) src.disconnect(); if (node) node.disconnect(); close(s); session('playback'); }
      })();
      return { prise: prise, fin: function () { if (end) end(); }, abandon: function () { over = true; if (drop) drop(); } };
    },
    /** Charge un fichier son. Rend { x, sr }. */
    charge: async function (url) {
      const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status + ' pour ' + url);
      const C = w.OfflineAudioContext || w.webkitOfflineAudioContext, b = await new C(1, 44100, 44100).decodeAudioData(await r.arrayBuffer());
      return { x: b.getChannelData(0).slice(), sr: b.sampleRate };
    },
    envers: function (s) { return { x: s.x.slice().reverse(), sr: s.sr }; },
    joue: joue, stop: stop
  };
  /** Lit un son. o.vitesse : voix déguisée ; o.radio : son de vieille radio. La promesse rend true s'il est allé au bout. */
  function joue(s, o) {
    o = o || {}; stop(); const my = ++token; session('playback');
    return wake().then(function () {
      if (my !== token) return false;
      const b = ctx.createBuffer(1, s.x.length, s.sr), n = ctx.createBufferSource(), g = ctx.createGain(); b.copyToChannel(s.x, 0);
      let top = .02; for (let i = 0; i < s.x.length; i += 3) top = Math.max(top, Math.abs(s.x[i]));
      g.gain.value = Math.min(20, .85 / top); n.buffer = b; n.playbackRate.value = o.vitesse || 1; n.connect(g); live = [n]; let last = g;
      if (o.radio) {
        [['highpass', 600], ['lowpass', 2300], ['lowpass', 2300]].forEach(function (f) { const q = ctx.createBiquadFilter(); q.type = f[0]; q.frequency.value = f[1]; last.connect(q); last = q; });
        const d = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 4) * .7; d.curve = c; last.connect(d); last = d;
      }
      last.connect(ctx.destination);
      return new Promise(function (ok) { current = ok; n.onended = function () { if (my === token) { current = null; ok(true); } }; n.start(); });
    });
  }
  function stop() { token++; live.forEach(function (n) { try { n.stop(); } catch (e) { /* déjà arrêté */ } }); live = []; if (current) { const c = current; current = null; c(false); } }
})(window);
