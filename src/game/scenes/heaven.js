// /c4, detonated: the driver dies and goes to heaven. Up through the clouds to
// the golden gates and a very large God, who won't send anybody back until they
// call him "daddy" - out loud, into the microphone (see core/voice.js; typing is
// only for a player whose microphone can't be used). An AI works it out by itself.
// Nobody's kept for ever: after HEAVEN_MAX seconds he gives up on them.
import * as THREE from 'three';
import { h } from '../../ui/dom.js';
import { buildCar } from '../../car/model.js';
import { Listener } from '../../core/voice.js';
import { mulberry32 } from '../../util/math.js';
import { Cutscene, person, walk, box, ball, tube, textPanel, glowMat, puffBall, ease, mix, V } from './kit.js';

export const HEAVEN_MAX = 90; // he gives up on a player after this long
export const HEAVEN_AI = 16; // an AI's whole visit
const RISE = 3.6, GATES = 5.6, MEET = 7.6, OUTRO = 4.5, AI_SAYS = 10.2;
const SHAFT = 300; // the way up is filmed over here, clear of the set
// "daddy", and the ways speech recognition spells it ("god daddy" -> "GoDaddy")
export const DADDY = /dadd?(?:y|ie|i|ee)/i;
const NOPE = ["that's not my name", 'try again', 'louder', 'warmer. no, colder', 'say it like you mean it', "i'm waiting"];

export class HeavenScene extends Cutscene {
  // auto: an AI's visit (somebody's watching it); onBack(said) once he's agreed
  constructor(app, victim, { auto = false, onBack = null, ...opts } = {}) {
    super(app, { length: auto ? HEAVEN_AI : 1e6, ...opts });
    this.auto = auto;
    this.onBack = onBack;
    this.name = (victim.name || 'Racer').replace(/\s*\(AI\)$/, '');
    this.rnd = mulberry32(77);
    this.said = null; // when they said it
    this.nope = 0;
    this.nod = 0;
    this.puffs = [];
    this.cues = new Set();
    if (!opts.skippable) this.el.querySelector('.cut-skip').textContent = '';
    this.build(victim);
  }

  cue(n, fn) { if (!this.cues.has(n)) { this.cues.add(n); fn(); } }

  // ---- the set -------------------------------------------------------------------------
  build(victim) {
    const sc = this.scene;
    sc.background = new THREE.Color(0xbfe0ff);
    sc.fog = new THREE.Fog(0xe6f1ff, 60, 260);
    this.hemi.intensity = 1.5;
    this.hemi.groundColor.set(0xfff0d0);
    this.sun.color.set(0xfff0c8);
    this.sun.position.set(-20, 60, 50);
    const cloud = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const gold = new THREE.MeshLambertMaterial({ color: 0xf0c040, emissive: 0x5a3c00, flatShading: true });
    const puff = (x, y, z, r) => { const m = ball(r, cloud, x, y, z, 1); m.scale.y = 0.55; sc.add(m); return m; };
    // a floor of cloud, and banks of it further out
    for (let i = 0; i < 150; i++) {
      const a = this.rnd() * Math.PI * 2, d = 3 + this.rnd() * 95;
      puff(Math.cos(a) * d, -2.4 - this.rnd() * 1.4, Math.sin(a) * d, 3 + this.rnd() * 5);
    }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; puff(Math.cos(a) * 85, 2 + this.rnd() * 9, Math.sin(a) * 85 - 10, 9 + this.rnd() * 9); }
    for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1; const m = puff(SHAFT + s * (9 + this.rnd() * 34), -20 + this.rnd() * 85, -8 - this.rnd() * 40, 2 + this.rnd() * 5); m.scale.y = 0.6; } // clouds to fly up past
    // the gates, open, with the name over them
    for (const x of [-9, 9]) {
      const post = tube(0.9, 1.1, 13, gold, 10); post.position.set(x, 5.5, -9); sc.add(post);
      sc.add(ball(1.4, gold, x, 12.6, -9, 1));
      for (let k = 0; k < 5; k++) { const bar = tube(0.13, 0.13, 8.5 - k * 0.5, gold, 6); bar.position.set(x + Math.sign(x) * (0.9 + k * 0.9), 3.4 - k * 0.2, -8 + k * 0.7); sc.add(bar); }
    }
    const sign = textPanel(['HEAVEN'], 11, 2.2, { bg: '#fffaf0', fg: '#c8901a' });
    sign.position.set(0, 14.6, -9.2);
    sc.add(sign, box(11.6, 0.35, 0.5, gold, 0, 13.4, -9.3), box(11.6, 0.35, 0.5, gold, 0, 15.8, -9.3));
    // light pouring out from behind him
    this.rays = new THREE.Group();
    const rayMat = new THREE.MeshBasicMaterial({ color: 0xfff2b8, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false });
    for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 80), rayMat); p.position.y = 44; const g = new THREE.Group(); g.add(p); g.rotation.z = (i / 14) * Math.PI * 2; this.rays.add(g); }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(4.6, 28), rayMat); glow.position.z = -0.1; this.rays.add(glow);
    this.rays.position.set(0, 13, -34);
    sc.add(this.rays);
    this.buildGod(cloud, gold);
    // the driver: a small white robe, a halo and wings; and the car, also deceased
    const d = (this.driver = person({ suit: 0xf6f6fa, trim: 0xf0c040 }));
    this.halo(d, 0.3, 2.25);
    this.wings = [-1, 1].map((s) => { const w = new THREE.Group(); for (let k = 0; k < 4; k++) { const f = box(0.7 - k * 0.1, 0.13, 0.04, 0xffffff, s * (0.36 - k * 0.04), 0.16 - k * 0.14, 0); f.rotation.z = s * (0.5 - k * 0.22); w.add(f); } w.position.set(s * 0.08, 1.35, -0.22); d.add(w); return w; });
    sc.add(d);
    this.car = buildCar(victim.custom, { shadows: false });
    this.halo(this.car.group, 0.75, 1.75);
    sc.add(this.car.group);
    // the way back down
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 90, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0b0).multiplyScalar(1.5), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.beam.position.set(0, 20, -2);
    sc.add(this.beam);
  }

  halo(parent, r, y) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.13, 6, 20), glowMat(0xffd860, 2));
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    parent.add(m);
    return m;
  }

  // about 12 m of him, sitting on a cloud: robe, long beard, eyebrows that move
  buildGod(cloud, gold) {
    const g = (this.god = new THREE.Group());
    const robe = new THREE.MeshLambertMaterial({ color: 0xfdfbf4, flatShading: true });
    const skin = new THREE.MeshLambertMaterial({ color: 0xd9a57c, flatShading: true });
    const hair = new THREE.MeshLambertMaterial({ color: 0xf4f4f8, flatShading: true });
    const seat = ball(6, cloud, 0, -1, -1.5, 1); seat.scale.set(1.35, 0.6, 1); g.add(seat);
    const lap = ball(3.4, robe, 0, 2.2, 1, 1); lap.scale.set(1.25, 0.75, 1.15); g.add(lap);
    const body = tube(2.1, 3.3, 6.4, robe, 12); body.position.y = 5; g.add(body);
    const sash = tube(2.75, 2.95, 0.7, gold, 12); sash.position.y = 4.1; g.add(sash);
    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Group();
      a.position.set(s * 2.3, 7.4, 0);
      const sleeve = tube(0.8, 1.35, 4.2, robe, 9); sleeve.position.y = -2; a.add(sleeve);
      a.add(ball(0.85, skin, 0, -4.4, 0, 1));
      a.rotation.z = s * 0.35;
      g.add(a);
      return a;
    });
    const head = (this.head = new THREE.Group());
    head.position.y = 9.8;
    head.add(ball(1.9, skin, 0, 0, 0, 1));
    const top = ball(2.05, hair, 0, 0.55, -0.5, 1); head.add(top);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.6, 9), hair); beard.rotation.x = Math.PI + 0.12; beard.position.set(0, -2.5, 0.95); head.add(beard);
    const tache = box(1.9, 0.42, 0.5, hair, 0, -0.62, 1.82); head.add(tache);
    head.add(ball(0.42, skin, 0, -0.1, 1.95, 1));
    this.mouth = box(0.8, 0.2, 0.2, 0x5a2a22, 0, -1.05, 1.95); head.add(this.mouth);
    this.brows = [-1, 1].map((s) => {
      head.add(ball(0.3, 0xffffff, s * 0.72, 0.38, 1.62, 1), ball(0.16, 0x2a5a9a, s * 0.7, 0.36, 1.86, 0));
      const b = box(0.95, 0.22, 0.3, hair, s * 0.75, 0.92, 1.75); head.add(b);
      return b;
    });
    this.halo(head, 2.1, 3);
    g.add(head);
    g.position.set(0, 1, -17);
    this.scene.add(g);
  }

  // ---- calling him ------------------------------------------------------------------------
  listen() {
    this.say = h('span.hv-said', '');
    this.stateEl = h('b.hv-state', '');
    this.typed = h('input.hv-type', { type: 'text', maxLength: 30, placeholder: 'type it then', autocomplete: 'off', spellcheck: false });
    this.typed.addEventListener('keydown', (e) => {
      e.stopPropagation(); // (not the game's keys)
      if (e.key !== 'Enter') return;
      const t = this.typed.value.trim();
      this.typed.value = '';
      if (DADDY.test(t)) this.heard(); else if (t) this.wrong(t);
    });
    this.retry = h('button.hv-btn', { type: 'button', onclick: () => this.mic?.start() }, '🎤 Turn on the mic');
    this.panel = h('div.hv-mic', this.stateEl, this.say, h('div.hv-row', this.retry, this.typed),
      this.note = h('small'));
    this.el.append(this.panel);
    this.mic = new Listener(DADDY, {
      state: (s) => this.micState(s),
      text: (t, final) => { if (final) this.wrong(t); else this.say.textContent = `“${t}”`; },
      heard: () => this.heard(),
    });
    this.micState('asking');
    this.mic.start();
  }

  micState(s) {
    this.panel.className = 'hv-mic ' + s;
    this.stateEl.textContent = { asking: '🎤 Allow the microphone', words: '🎤 Listening - say it out loud', shout: '🎤 Listening - shout it', none: 'No microphone' }[s] || '';
    this.note.textContent = s === 'words' ? 'Your browser turns it into text. The game records nothing, and the other players can’t hear you.' : s === 'none' ? '' : 'The game records nothing, and the other players can’t hear you.';
    this.panel.querySelector('.hv-row').style.display = s === 'none' ? '' : 'none'; // typing only when there's no mic to use
    if (s === 'none') this.typed.focus({ preventScroll: true });
  }

  wrong(t) {
    if (this.said != null) return;
    this.say.textContent = `“${t}”`;
    this.nope++;
    this.nod = 1;
    this.app.audio.play('buzz');
  }

  // it's been said (or he's given up waiting)
  heard(gaveUp = false) {
    if (this.said != null) return;
    this.said = this.t;
    this.gaveUp = gaveUp;
    if (!this.auto) this.length = this.t + OUTRO;
    this.closeMic();
    this.app.audio.play('choir');
  }

  closeMic() {
    this.mic?.stop();
    this.mic = null;
    this.panel?.classList.add('gone');
  }

  // ---- the film ------------------------------------------------------------------------------
  play(t, dt) {
    const a = this.app.audio, d = this.driver, c = this.car.group;
    this.rays.rotation.z = t * 0.06;
    this.god.position.y = 1 + Math.sin(t * 0.8) * 0.25;
    for (const [i, w] of this.wings.entries()) w.rotation.y = (i ? 1 : -1) * (0.35 + Math.sin(t * 9) * 0.35);
    this.nod = Math.max(0, this.nod - dt * 1.2);
    this.head.rotation.y = Math.sin(this.nod * 16) * 0.28 * this.nod; // no, no, no
    walk(d, 0, 0);
    this.cue('in', () => a.play('choir'));
    if (t < RISE) {
      // up past the clouds, still in the car's company
      const y = t * 9;
      d.position.set(SHAFT - 1.6, y + Math.sin(t * 2) * 0.1, 0);
      d.rotation.set(0, 0.35, Math.sin(t * 1.3) * 0.08);
      c.position.set(SHAFT + 2.2, y - 0.2 + Math.sin(t * 1.6) * 0.2, -1.5);
      c.rotation.set(-0.35, 0.6 + t * 0.25, 0.1);
      this.caption('YOU DIED', 'c4. in the ass.');
      if (Math.random() < dt * 8) this.puffs.push(puffBall(this.scene, V(SHAFT + (Math.random() - 0.5) * 7, y - 2, (Math.random() - 0.5) * 3), { glow: false, color: 0xffffff, size: 0.7, life: 1.1, rise: -2 }));
      this.look(V(SHAFT - 0.6, y + 0.9, 9.5), V(SHAFT + 0.2, y + 1.7, 0), 48);
    } else if (t < GATES && this.said == null) {
      // the gates, and him behind them
      d.position.set(-1, 0.1, 6); d.rotation.set(0, Math.PI, 0);
      c.position.set(3, 0.6, 7); c.rotation.set(0, Math.PI - 0.3, 0);
      const k = ease(t, RISE, GATES);
      this.caption('', '');
      this.look(V(-3 + k, 4.5 + k, 27 - k * 3), V(0, 8.4, -8), 50);
    } else if (this.said == null) this.meet(t, dt);
    else this.goHome(t - this.said, dt);
    this.puffs = this.puffs.filter((f) => !f(dt));
  }

  meet(t) {
    const a = this.app.audio;
    // face to face: the driver flutters up in front of him
    const d = this.driver;
    d.position.set(2.5, 5.2 + Math.sin(t * 2.4) * 0.18, -5); d.rotation.set(0, Math.PI + 0.25, 0);
    this.car.group.position.set(-9, 1, 3);
    this.look(V(-1.2 + Math.sin(t * 0.3) * 0.5, 7, 2), V(0, 9.7, -17), 50);
    this.cue('hello', () => a.play('godvoice'));
    const talk = t < MEET || this.nod > 0;
    this.mouth.scale.y = talk ? 1 + Math.abs(Math.sin(t * 11)) * 2.2 : 1;
    this.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (0.12 + 0.25 * this.nod); });
    if (t < MEET) { this.caption('OH. IT’S YOU.', 'you want to go back, do you?'); return; }
    if (this.auto) {
      if (t < AI_SAYS) this.caption('CALL ME DADDY', `${this.name} is thinking about it`);
      else { this.cue('ai', () => a.play('boing')); this.caption('“…daddy?”', this.name); if (t > AI_SAYS + 1.2) this.heard(); }
      return;
    }
    this.cue('listen', () => this.listen());
    this.caption('CALL ME DADDY', this.nope ? NOPE[(this.nope - 1) % NOPE.length] : 'out loud. or stay here.');
    // the race is over, or he's had enough
    const net = this.app.session?.mode === 'online' ? this.app.net : null;
    if (t > HEAVEN_MAX || (net && net.state !== 'racing')) this.heard(true);
  }

  // forgiven: a beam of light, and down through the floor
  goHome(k) {
    const a = this.app.audio;
    this.arms[1].rotation.x = -2.2 * ease(k, 0.2, 0.9); // go on then
    this.brows.forEach((b) => { b.rotation.z = 0; b.position.y = 0.92 + 0.28 * ease(k, 0, 0.4); });
    this.beam.material.opacity = 0.22 * ease(k, 0.6, 1.4);
    if (this.gaveUp) this.caption('FINE. JUST GO.', 'you are no fun');
    else this.caption('THAT’S BETTER', k < 2 ? 'was that so hard?' : 'now get back out there');
    const down = ease(k, 1.8, 3.6);
    const inn = ease(k, 0.5, 1.5);
    this.driver.position.set(mix(-2.6, -1.5, inn), mix(3, 2.2, inn) - down * 26, -2);
    this.driver.rotation.set(0, 0.4 + down * 5, 0);
    this.car.group.position.set(mix(5, 1, inn), 2.4 - down * 30, -2);
    this.car.group.rotation.set(down * 0.6, 0.7 + down * 2, down * 0.4);
    if (k > 1.8) this.cue('fall', () => a.play('slide'));
    this.look(V(-3.5, 4.8, 13), V(0, 6.2 - down * 1.5, -8), 50);
    if (k > OUTRO - 0.7 && !this.auto) this.cue('back', () => this.onBack?.(!this.gaveUp));
  }

  dispose() {
    this.closeMic(); // whatever ends the scene, the microphone goes off
    super.dispose();
  }
}
