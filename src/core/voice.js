// Listens on the microphone for one word. Three ways, best first:
//   words   the browser's own speech recognition (Chrome, Edge, Safari); on the
//           device where the browser can, otherwise by the browser's speech service
//   shout   no speech recognition (Firefox, Brave): the mic's level, measured here -
//           any good loud shout counts
//   none    no microphone, or it was refused: the caller has to offer typing
// The game itself records nothing and sends nothing anywhere. stop() turns the
// microphone off, and must always be called when whatever's listening goes away.
export class Listener {
  // match: a RegExp for the word
  // on: { state(name), text(words, final), heard() }
  //   states: asking, words, shout, none
  constructor(match, on) {
    this.match = match;
    this.on = on;
    this.state = 'idle';
    this.live = false;
    this.fails = 0;
  }

  _set(state) {
    if (this.state === state) return;
    this.state = state;
    this.on.state?.(state);
  }

  async start() {
    if (this.live) return;
    this.live = true;
    this.fails = 0;
    this._set('asking');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { this._shout(); return; }
    let local = false;
    try { local = (await SR.available?.({ langs: ['en-US'], processLocally: true })) === 'available'; } catch { /* an older browser */ }
    if (this.live) this._words(SR, local);
  }

  _words(SR, local) {
    const r = (this.rec = new SR());
    r.lang = 'en-US';
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 4;
    if (local) r.processLocally = true;
    const began = performance.now();
    // some browsers start one that never says another word, not even that it's quiet
    this.mute = setTimeout(() => { if (this.live) { this._drop(); this._shout(); } }, 15000);
    r.onstart = () => { if (this.live) this._set('words'); };
    r.onspeechstart = () => clearTimeout(this.mute);
    r.onresult = (e) => {
      if (!this.live) return;
      clearTimeout(this.mute);
      this.fails = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const said = Array.from(res, (a) => a.transcript);
        if (said.some((t) => this.match.test(t))) { this._heard(said.find((t) => this.match.test(t))); return; }
        this.on.text?.(said[0].trim(), res.isFinal);
      }
    };
    r.onerror = (e) => {
      if (!this.live) return;
      if (e.error === 'not-allowed' || e.error === 'audio-capture') this._none();
      else if (e.error === 'network' || e.error === 'service-not-allowed' || e.error === 'language-not-supported') { this._drop(); this._shout(); }
      // 'no-speech' and 'aborted' just end it: onend starts it again
    };
    r.onend = () => {
      if (!this.live || this.rec !== r) return;
      clearTimeout(this.mute);
      // it stops by itself after a silence; keep going, unless it won't stay up
      if (performance.now() - began < 1000 && ++this.fails > 3) { this._drop(); this._shout(); return; }
      this.retry = setTimeout(() => { if (this.live) this._words(SR, local); }, 250);
    };
    try { r.start(); } catch { this._drop(); this._shout(); }
  }

  async _shout() {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { if (this.live) this._none(); return; }
    if (!this.live) { stream.getTracks().forEach((t) => t.stop()); return; }
    this.stream = stream;
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    ctx.resume?.();
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an); // (not to the speakers)
    const buf = new Float32Array(an.fftSize);
    let room = 0, n = 0, loud = 0;
    this._set('shout');
    this.timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
      if (n < 12) { room += rms / 12; n++; return; } // how noisy is it in here?
      loud = rms > Math.max(0.05, room * 3) ? loud + 1 : Math.max(0, loud - 0.5);
      if (loud >= 6) this._heard(''); // about a third of a second of it
    }, 50);
  }

  _heard(words) {
    if (!this.live) return;
    this.stop();
    this.on.heard?.(words);
  }

  _none() { this._drop(); this.live = false; this._set('none'); }

  // everything off, the microphone included
  _drop() {
    clearTimeout(this.retry);
    clearTimeout(this.mute);
    clearInterval(this.timer);
    const r = this.rec;
    this.rec = null;
    if (r) { r.onstart = r.onspeechstart = r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch { /* it had already stopped */ } }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ctx?.close?.();
    this.ctx = null;
  }

  stop() {
    this.live = false;
    this._drop();
    this.state = 'idle';
  }
}
