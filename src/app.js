// Top level: owns the renderer, input, audio, UI and whichever mode is live
// (menu backdrop, garage, race). Also the persistence of profile, settings,
// records and ghosts.
import * as THREE from 'three';
import { Renderer } from './render/renderer.js';
import { Input } from './core/input.js';
import { AudioEngine } from './core/audio.js';
import { Session } from './game/session.js';
import { TRACKS, getTrackDef } from './track/tracks.js';
import { MEDALS } from './track/medals.js';
import { DEFAULT_CAR } from './car/model.js';
import { UI } from './ui/ui.js';
import { load, save } from './util/storage.js';
import { mulberry32 } from './util/math.js';
import { randomBotCar, BOT_NAMES } from './car/presets.js';
import { sanitize, buildDef } from './track/custom.js';
import { RaceIntro } from './game/intro.js';
import { pickTarget } from './game/nuke.js';
import { findCar, PITSTOP_TIME, YEET_TIME, AD_TIME, SUPERYEET_TIME, PITPRO_TIME } from './game/pranks.js';
import { OmegaYeetScene } from './game/scenes/omega.js';
import { AdScene } from './game/scenes/ad.js';
import { PitstopScene } from './game/scenes/pitstop.js';
import { YeetScene } from './game/scenes/yeet.js';
import { SuperYeetScene } from './game/scenes/superyeet.js';
import { HeavenScene } from './game/scenes/heaven.js';
import { ProPitScene } from './game/scenes/propit.js';
import { getTheme } from './track/themes.js';
import { loadCityMap } from './track/maps/index.js';

export const VERSION = '1.0.0';
const NO_INPUT = { throttle: 0, brake: 0, steer: 0, handbrake: 0, analog: false, lookBack: false };
export const NUKE_COOLDOWN = 20; // seconds between one player's nukes
export const PRANK_COOLDOWN = { missile: 30, yeet: 45, crash: 40, precalc: 30, advertisement: 60, fly: 30, fullbox: 40, c4: 40 };
// once a race each
const ONCE = { pitstop: 'One pit stop per race', superyeet: 'One super yeet per race', pitpro: 'One pro pit stop per race', pitnuke: 'One pit stop nuke per race' };
const SELF = new Set(['missile', 'fly', 'pitpro']); // no target

export const DEFAULT_SETTINGS = {
  quality: 'auto', camera: 'chase', fov: 70, units: 'kmh', master: 0.8, music: 0.5, sfx: 0.8,
  showFps: false, ghost: true, touch: 'auto', shake: true, name: '', raceIntro: true,
};

// wait until the browser has painted (so a loading card is visible before heavy
// work); falls back to a timer because hidden tabs get no animation frames
export function afterPaint() {
  return new Promise((res) => {
    let done = false;
    const go = () => { if (!done) { done = true; res(); } };
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 80);
  });
}

export class App {
  constructor() {
    this.canvas = document.getElementById('game');
    this.settings = { ...DEFAULT_SETTINGS, ...load('settings', {}) };
    if (!['auto', 'low', 'medium', 'high', 'ultra'].includes(this.settings.quality)) this.settings.quality = 'auto';
    const params = new URLSearchParams(location.search);
    this.params = params;
    if (params.get('quality')) this.settings.quality = params.get('quality');
    this.profile = load('profile', null) || { name: '', car: { ...DEFAULT_CAR }, created: Date.now() };
    this.profile.car = { ...DEFAULT_CAR, ...this.profile.car };
    this.records = load('records', {});
    // 'auto' starts on high and steps down after a short benchmark in the menu;
    // the result is never saved, so every launch re-measures
    this.autoQ = { t: 0, frames: [], done: this.settings.quality !== 'auto' };
    this.renderer = new Renderer(this.canvas, this.effectiveQuality());
    this.input = new Input();
    this.audio = new AudioEngine(this.settings);
    this.ui = new UI(this);
    this.session = null;
    this.mode = 'boot';
    this.last = performance.now();
    this.fps = 60;
    this.frameTimes = [];
    this.net = null;
    window.addEventListener('resize', () => this.renderer.resize());
    this.input.on('pause', () => this.onPause());
    // online: Enter / T opens the chat line (after this key event, so the T isn't typed)
    // Enter / T opens the chat line online; in any other race it takes commands (/nuke)
    this.input.on('chat', () => {
      const s = this.session;
      if (this.mode !== 'race' || !s || this.ui.current !== 'hud' || (s.paused && s.mode !== 'online')) return;
      setTimeout(() => this.ui.chat.open(), 0);
    });
    this.input.on('detonate', () => this.detonate());
    this.input.on('restart', () => { if (this.mode === 'race' && this.session?.mode === 'timetrial' && !this.session.paused) this.restartRace(); });
    this.input.on('camera', () => {
      if (this.mode !== 'race' || !this.session || this.raceIntro?.cinematic) return;
      const m = this.session.camera.cycle();
      this.settings.camera = m;
      this.saveSettings();
      this.ui.toast(`Camera: ${m}`);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'race' && this.session && !this.session.paused && this.session.mode !== 'online') this.onPause();
    });
  }

  saveSettings() { save('settings', this.settings); }

  effectiveQuality() {
    return this.settings.quality === 'auto' ? this.autoLevel || 'high' : this.settings.quality;
  }

  setQuality(q) {
    this.settings.quality = q;
    this.saveSettings();
    if (q === 'auto') { this.autoLevel = null; this.autoQ = { t: 0, frames: [], done: false }; }
    this.renderer.setQuality(this.effectiveQuality());
  }

  // measure the menu backdrop for a few seconds and step quality down if slow
  _autoQuality(dt) {
    const a = this.autoQ;
    if (a.done || this.mode !== 'menu' || document.hidden) return;
    a.t += dt;
    if (a.t < 1.5) return;
    a.frames.push(dt);
    if (a.t < 5) return;
    const fps = a.frames.length / a.frames.reduce((x, y) => x + y, 0);
    const cur = this.effectiveQuality();
    const order = ['low', 'medium', 'high'];
    let next = cur;
    if (fps < 34) next = 'low';
    else if (fps < 50) next = order[Math.max(0, order.indexOf(cur) - 1)];
    if (next !== cur) {
      this.autoLevel = next;
      this.renderer.setQuality(next);
      this.ui.toast(`Graphics set to ${next[0].toUpperCase() + next.slice(1)} for smoother play`);
      a.t = 0; a.frames = []; // re-check once at the new level
      if (next === 'low') a.done = true;
    } else a.done = true;
  }
  saveProfile() { save('profile', this.profile); }
  saveRecords() { save('records', this.records); }

  start() {
    const dev = this.params.get('dev');
    this.ui.boot(() => {
      if (dev === 'race') {
        this.startRace({ def: getTrackDef(this.params.get('track') || TRACKS[0].id), mode: this.params.get('mode') || 'timetrial', bots: +(this.params.get('bots') || 0) });
      } else if (dev === 'garage') {
        this.ui.show('garage');
      } else if (this.params.get('room')) {
        this.toMenu('online'); // invite link: straight to the join screen
      } else {
        this.toMenu();
      }
    });
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---- modes -------------------------------------------------------------------
  toMenu(screen = 'title') {
    this.endSession();
    this.mode = 'menu';
    this.ui.show(screen);
    this.audio.setMusic('menu');
    // build the backdrop race after the menu has painted
    const token = (this._menuToken = {});
    afterPaint().then(() => { if (this._menuToken === token && this.mode === 'menu' && !this.session) this.startDemo(); });
  }

  startDemo(trackId) {
    const pool = TRACKS.filter((t) => t.showcase !== false);
    const def = trackId ? getTrackDef(trackId) : pool[Math.floor(Math.random() * pool.length)];
    const rnd = mulberry32((Date.now() & 0xffff) + 7);
    const bots = [];
    for (let i = 0; i < 5; i++) bots.push({ name: BOT_NAMES[i], custom: randomBotCar(rnd), skill: 0.9 + rnd() * 0.1 });
    this.session = new Session(this, { def, mode: 'demo', laps: 99, bots, player: null });
    this.session.camera.setMode('orbit');
    this.session.countdown = 0.01;
    this.demoCam = { t: 0, target: 0, switchAt: 7 };
    this.session.focus = this.session.entries[0];
  }

  endSession() {
    if (this.raceIntro) { this.raceIntro.dispose(); this.raceIntro = null; }
    this.endFilm();
    if (this.session) { this.session.dispose(); this.session = null; }
    this.audio.stopEngines();
  }

  // Typed commands from the chat line. Returns true if it was one.
  command(text) {
    const [word, ...rest] = text.trim().split(/\s+/);
    const cmd = word.toLowerCase();
    if (!cmd.startsWith('/')) return false;
    const arg = rest.join(' ');
    if (cmd === '/nuke') this.nuke();
    else if (cmd === '/missile') this.prank('missile');
    else if ((cmd === '/pitstop' && arg.toLowerCase() === 'pro') || cmd === '/pitstoppro') this.prank('pitpro');
    else if (cmd === '/pitstop') this.prank('pitstop', arg);
    else if (cmd === '/pitstopnuke') this.prank('pitnuke', arg);
    else if (cmd === '/1v1') this.prank('1v1', arg);
    else if (cmd === '/yeet') this.prank('yeet', arg);
    else if (cmd === '/crash') this.prank('crash', arg);
    else if (cmd === '/precalc') this.prank('precalc', arg);
    else if (cmd === '/advertisement' || cmd === '/ad') this.prank('advertisement', arg);
    else if (cmd === '/fly') this.prank('fly');
    else if (cmd === '/fullbox') this.prank('fullbox', arg);
    else if (cmd === '/superyeet') this.prank('superyeet', arg);
    else if (cmd === '/c4') { if (!arg && this.session?.pranks.charged()) this.detonate(); else this.prank('c4', arg); }
    return true;
  }

  // /missile, /pitstop <name>, /yeet <name>: checked here offline, by the host online
  prank(kind, name = '') {
    const s = this.session;
    if (!s || this.mode !== 'race') return;
    const me = s.player;
    if (s.state !== 'racing') { this.ui.toast('Wait for the green light'); return; }
    if (this.cutscene) { this.ui.toast('Wait for the film to finish'); return; }
    if (!me || me.race.finished || me.out) { this.ui.toast('Not right now'); return; }
    if ((kind === 'fly' || kind === 'pitpro' || kind === '1v1') && (me.boxed || me.wreckAt || me.fx || me.burn || me.flight)) { this.ui.toast('Not right now'); return; }
    let target = null;
    if (!SELF.has(kind)) {
      const f = findCar(s, name, me.id);
      if (!f.car) {
        this.ui.toast(name ? `No driver called "${name}"` : 'Who?', 'err');
        return;
      }
      target = f.car;
      if (target.out || target.fx || target.quiz || target.burn || target.boxed) { this.ui.toast(`${target.name} is already busy`); return; }
      if (target.race.finished) { this.ui.toast(`${target.name} has already finished`); return; }
      if (kind === 'c4' && target.c4) { this.ui.toast(`${target.name} already has one`); return; }
    }
    if (kind === 'c4' && s.pranks.charged()) { this.ui.toast('One charge at a time'); return; }
    if (s.mode === 'online' && this.net) { this.net.prank(kind, target?.id); return; }
    const used = s.prankUsed || (s.prankUsed = {});
    if (ONCE[kind] && used[kind]) { this.ui.toast(ONCE[kind]); return; }
    const cd = PRANK_COOLDOWN[kind], now = performance.now();
    if (cd && now - (used[kind] || -1e9) < cd * 1000) { this.ui.toast(`/${kind} reloading - ${Math.ceil(cd - (now - used[kind]) / 1000)} s`); return; }
    used[kind] = ONCE[kind] ? true : now;
    this.applyPrank({ kind, by: me.id, target: target?.id });
  }

  // a prank goes off (every client runs it, from the host's message online)
  applyPrank(m) {
    const s = this.session;
    if (!s) return;
    if (m.kind === 'missile') { s.pranks.arm(m.by); return; }
    const clean = (e) => (e ? e.name.replace(/\s*\(AI\)$/, '') : '');
    const by = s.entries.find((x) => x.id === m.by);
    if (m.kind === 'fly') { s.pranks.fly(m.by); if (by && by !== s.player) this.ui.toast(`${clean(by)} grew wings`); return; }
    const who = s.entries.find((x) => x.id === m.target);
    const nm = clean(who);
    if (m.kind === 'fullbox') { s.pranks.fullbox(m.by, m.target); if (who !== s.player && by !== s.player) this.ui.toast(`${clean(by)} fullboxed ${nm}`); return; }
    if (m.kind === '1v1') { s.pranks.duel(m.by, m.target); if (who !== s.player && by !== s.player) this.ui.toast(`${clean(by)} and ${nm} are having a 1v1`); return; }
    if (m.kind === 'duelend') {
      // the winner's back in the race; the loser gets the omega yeet
      const win = s.entries.find((x) => x.id === m.winner), lose = win === by ? who : by;
      if (!win || !lose) return;
      if ((win === s.player || lose === s.player) && s.pranks.duelGame) s.pranks.duelGame.result(win === s.player);
      if (win.out?.kind === 'duel') s.pranks.release(win);
      const e = s.pranks.omega(lose.id);
      if (e === s.player) this.playFilm('omega', e, { pauses: false, skippable: false });
      else if (s.mode !== 'online' && win === s.player) this.playFilm('omega', e, { pauses: true, skippable: true });
      else this.ui.toast(`${clean(win)} won the 1v1 - ${clean(lose)} got omega yeeted`);
      return;
    }
    if (m.kind === 'c4') { s.pranks.plant(m.by, m.target); if (who !== s.player) this.ui.toast(by === s.player ? `C4 is up ${nm}'s ass` : `${clean(by)} put C4 up ${nm}'s ass`); return; }
    if (m.kind === 'c4boom') {
      // the driver has to talk their way out of heaven; the caller watches an AI do it
      const film = who === s.player ? { onBack: (said) => this.heavenBack(who, said) }
        : s.mode !== 'online' && by === s.player ? { auto: true, pauses: true, skippable: true } : null;
      if (s.pranks.blowC4(m.target, film) && who !== s.player) this.ui.toast(`${nm} died`);
      return;
    }
    if (m.kind === 'risen') { if (who?.out?.kind === 'heaven') s.pranks.release(who); return; }
    if (m.kind === 'pitnuke') { s.pranks.tyreNuke(m.target); if (who !== s.player) this.ui.toast(`${nm}'s tyres got nuked`); return; }
    if (m.kind === 'crash') { s.pranks.crash(m.target); if (who !== s.player) this.ui.toast(`${nm} crashed`); return; }
    if (m.kind === 'precalc') { s.pranks.quiz(m.target); if (who !== s.player) this.ui.toast(`${nm} got a precalc question`); return; }
    const secs = { pitstop: PITSTOP_TIME, advertisement: AD_TIME, superyeet: SUPERYEET_TIME, pitpro: PITPRO_TIME }[m.kind] || YEET_TIME;
    const e = s.pranks.sendOut(m.kind === 'pitpro' ? m.by : m.target, m.kind, secs);
    if (!e) return;
    const name = e.name.replace(/\s*\(AI\)$/, '');
    if (e === s.player) this.playFilm(m.kind, e, { pauses: false, skippable: false }); // you have to watch
    else if (s.mode !== 'online' && m.by === s.player?.id) this.playFilm(m.kind, e, { pauses: true, skippable: true }); // watch what you did
    else this.ui.toast({ yeet: `${name} was yeeted to Mars`, superyeet: `${name} was super yeeted to Pluto`, advertisement: `${name} is watching an ad`, pitpro: `${name} is in for a pro pit stop` }[m.kind] || `${name} is stuck in a botched pit stop`);
  }

  // the end of a 1v1, from the referee's duel screen; online the host passes it
  // on to everybody
  duelResult(by, target, winner) {
    const s = this.session;
    if (!s) return;
    if (s.mode === 'online' && this.net) this.net.duelResult(by, target, winner);
    else this.applyPrank({ kind: 'duelend', by, target, winner });
  }

  // set off your charge
  detonate() {
    const s = this.session;
    if (!s || this.mode !== 'race' || this.cutscene || s.paused) return;
    const e = s.pranks.charged();
    if (!e) return;
    if (e.out) { this.ui.toast(`${e.name} isn't on the track right now`); return; }
    if (s.mode === 'online' && this.net) this.net.detonate(e.id);
    else this.applyPrank({ kind: 'c4boom', by: s.player.id, target: e.id });
  }

  // your driver's allowed back from heaven; online the host tells everybody
  heavenBack(e, said) {
    if (this.session?.mode === 'online' && this.net) this.net.risen(e.id, said);
    else this.applyPrank({ kind: 'risen', target: e.id });
  }

  // a duel message from the other player, for the duel screen
  duelMsg(from, d) {
    const g = this.session?.pranks.duelGame;
    if (g && g.foeId === from) g.recv(d);
  }

  playFilm(kind, e, opts) {
    this.cutscene?.dispose();
    const Scene = { pitstop: PitstopScene, advertisement: AdScene, superyeet: SuperYeetScene, pitpro: ProPitScene, omega: OmegaYeetScene, heaven: HeavenScene }[kind] || YeetScene;
    this.cutscene = new Scene(this, e, opts);
    this.ui.hudLayer.classList.add('cinema');
    this.ui.touch.setActive(false);
    this.audio.setPaused(true); // engines quiet while it plays
  }

  endFilm() {
    const c = this.cutscene;
    if (!c) return;
    this.cutscene = null;
    c.dispose();
    if (!this.raceIntro?.cinematic) this.ui.hudLayer.classList.remove('cinema');
    if (this.ui.current === 'hud') this.ui.touch.setActive(true);
    this.audio.setPaused(!!this.session?.paused);
  }

  // /nuke: everyone else is blown off the track. Online the host starts it for
  // everybody; offline it goes off here.
  nuke() {
    const s = this.session;
    if (!s || this.mode !== 'race') return;
    if (s.state !== 'racing') { this.ui.toast('Wait for the green light'); return; }
    if (s.nuke) { this.ui.toast('One nuke at a time'); return; }
    if (s.mode === 'online' && this.net) { this.net.nuke(); return; }
    const now = performance.now();
    if (now - (this._lastNuke || -1e9) < NUKE_COOLDOWN * 1000) { this.ui.toast(`Nuke reloading - ${Math.ceil(NUKE_COOLDOWN - (now - this._lastNuke) / 1000)} s`); return; }
    if (s.launchNuke(s.player.id, pickTarget(s, s.player.id))) this._lastNuke = now;
  }

  // a track in a real town fetches its map data first (buildings, streets)
  async prepTown(def) {
    const id = getTheme(def.theme).cityMap;
    if (id) { try { await loadCityMap(id); } catch (e) { console.warn('town map', e); } }
  }

  // the pre-race intro (not for time trials, restarts or test runs)
  introOn() {
    return this.settings.raceIntro !== false && !this.params.has('nointro') && !this.params.has('dev');
  }

  async startRace(opts) {
    this.endSession();
    this.mode = 'loading';
    const { intro: introOpt, ...keep } = opts;
    const mode = opts.mode || 'timetrial';
    const intro = mode === 'race' && introOpt !== false && this.introOn();
    if (intro) this.audio.prepIntro(); // the song loads while the track builds
    this.ui.loading(opts.def);
    await afterPaint();
    const def = opts.def;
    await this.prepTown(def);
    const rec = this.records[def.id];
    const ghostOn = this.settings.ghost && mode === 'timetrial';
    const ghost = ghostOn ? load('ghost.' + def.id, null) : null;
    const bots = [];
    if (mode === 'race') {
      const rnd = mulberry32(Date.now() & 0xffff);
      const n = opts.bots ?? 5;
      const first = Math.floor(rnd() * BOT_NAMES.length); // consecutive names: never two the same
      const skillBase = { easy: 0.72, medium: 0.83, hard: 0.92, pro: 1.0 }[opts.difficulty || 'medium'];
      for (let i = 0; i < n; i++) bots.push({ name: BOT_NAMES[(first + i) % BOT_NAMES.length], custom: randomBotCar(rnd), skill: skillBase - rnd() * 0.05 + (i === 0 ? 0.03 : 0) });
    }
    this.lastRace = { ...keep, def, mode };
    this.session = new Session(this, {
      def, mode, laps: opts.laps, bots,
      player: { name: this.playerName(), custom: this.profile.car },
      ghost, pbSplits: rec?.splits || null, slot: mode === 'race' ? bots.length : 0,
      rubber: mode === 'race' && ['easy', 'medium'].includes(opts.difficulty || 'medium'),
    });
    this.mode = 'race';
    this.ui.loading(null);
    this.ui.show('hud');
    this.audio.setMusic(null);
    this.audio.startEngines(this.session);
    if (intro) this.raceIntro = new RaceIntro(this, this.session);
  }

  restartRace() {
    if (!this.lastRace) return;
    this.startRace({ ...this.lastRace, intro: false });
  }

  quitRace() {
    this.ui.closeOverlay();
    if (this.net) {
      if (this.session?.mode === 'online' || this.ui.current === 'lobby') {
        this.net.leave();
        this.net = null;
      }
    }
    if (this.lastRace?.editor && this.session?.mode !== 'online') { this.openEditor(); return; }
    this.toMenu(this.lastRace && this.session?.mode !== 'online' ? 'play' : 'title');
  }

  // Track Builder (renders its own preview scene, like the garage)
  openEditor(data) {
    this.endSession();
    this.mode = 'editor';
    this.ui.show('editor', data);
    this.audio.setMusic('menu');
  }

  openGarage(fromLobby = false) {
    this.endSession();
    this.mode = 'garage';
    this.garageReturn = fromLobby ? 'lobby' : 'title';
    this.ui.show('garage');
    this.audio.setMusic('menu');
  }

  closeGarage() {
    const back = this.garageReturn || 'title';
    this.garageReturn = null;
    if (back === 'lobby' && this.net) { this.net.updateCar(); this.toMenu('lobby'); }
    else this.toMenu('title');
  }

  // ---- online -------------------------------------------------------------------
  async startOnlineRace(m) {
    const net = this.net;
    if (!net) return;
    let def = null;
    if (m.def) { try { def = buildDef(sanitize(m.def)); } catch (e) { this.ui.toast('The host\'s custom track could not be loaded: ' + e.message, 'err'); return; } }
    else def = getTrackDef(m.trackId);
    if (!def) return;
    const me = m.grid.find((g) => g.id === net.selfId);
    if (!me) { this.ui.toast('Race started without you - you will join the next one.'); return; }
    this.endSession();
    this.mode = 'loading';
    if (m.intro) this.audio.prepIntro();
    this.ui.loading(def);
    await afterPaint();
    await this.prepTown(def);
    if (this.net !== net) { this.ui.loading(null); return; }
    const bots = net.isHost ? m.grid.filter((g) => g.kind === 'bot').map((g) => ({ id: g.id, name: g.name, custom: g.car, skill: g.skill, slot: g.slot })) : [];
    const remotes = m.grid.filter((g) => g.id !== net.selfId && (g.kind === 'player' || !net.isHost)).map((g) => ({ id: g.id, name: g.name, custom: g.car, slot: g.slot }));
    this.endSession();
    this.lastRace = null;
    this.session = new Session(this, {
      def, mode: 'online', laps: m.laps, bots, remotes,
      player: { name: this.playerName(), custom: this.profile.car }, playerId: net.selfId, slot: me.slot,
    });
    this.session.startAt = m.startAt;
    this.mode = 'race';
    this.ui.loading(null);
    this.ui.show('hud');
    this.audio.setMusic(null);
    this.audio.startEngines(this.session);
    // the host pushed the start back for the intro; with it off here, just count down
    if (m.intro) this.raceIntro = new RaceIntro(this, this.session, { watch: this.introOn() });
  }

  onNetLobby() {
    this.toMenu('lobby');
  }

  onNetClosed(reason) {
    this.net = null;
    this.toMenu('online');
    this.ui.toast(reason || 'Disconnected', 'err');
  }

  playerName() { return (this.profile.name || '').trim() || 'Player'; }

  onPause() {
    if (this.mode !== 'race' || !this.session) return;
    if (this.raceIntro?.skip()) return; // Esc during the intro skips it
    if (this.cutscene) { if (this.cutscene.skippable) this.cutscene.skip(); return; }
    if (this.ui.current === 'results') return;
    if (this.session.mode === 'online') { this.ui.togglePause(); return; }
    const p = !this.session.paused;
    this.session.paused = p;
    this.audio.setPaused(p);
    if (p) this.ui.overlay('pause'); else this.ui.closeOverlay();
  }

  resume() {
    if (this.session) { this.session.paused = false; this.audio.setPaused(false); }
    this.ui.closeOverlay();
  }

  // ---- race events -------------------------------------------------------------
  handleEvents() {
    const s = this.session;
    for (const ev of s.takeEvents()) {
      switch (ev.type) {
        case 'count': this.audio.beep(ev.n); this.ui.hud?.countdown(ev.n); break;
        case 'go': this.audio.beep(0); this.ui.hud?.countdown(0); break;
        case 'checkpoint': this.audio.play('checkpoint'); this.ui.hud?.split(ev.time, ev.delta, 'CHECKPOINT'); break;
        case 'lap': this.audio.play('lap'); this.ui.hud?.split(ev.time, ev.delta, `LAP ${ev.lap}`); break;
        case 'boost': if (ev.id === s.focus?.id) this.audio.play('boost'); break;
        case 'respawn': if (ev.id === s.player?.id) this.audio.play('respawn'); break;
        case 'finish': this.onFinish(ev); break;
        default: break;
      }
      this.net?.onSessionEvent?.(ev);
    }
  }

  onFinish(ev) {
    const s = this.session;
    const def = s.opts.def;
    this.audio.play('finish');
    if (s.player?.car) s.effects.confetti(s.player.car.pos, s.player.car.vel);
    const ms = Math.round(ev.time * 1000);
    let pb = false;
    if (s.mode === 'timetrial' || s.mode === 'race') {
      const rec = this.records[def.id] || {};
      const key = s.laps && s.laps !== def.laps ? 'bestL' + s.laps : 'best';
      if (rec[key] == null || ms < rec[key]) {
        pb = true;
        rec[key] = ms;
        if (key === 'best') {
          rec.splits = ev.splits;
          const gd = s.ghostData();
          if (gd) save('ghost.' + def.id, gd);
        }
        rec.date = Date.now();
      }
      rec.runs = (rec.runs || 0) + 1;
      this.records[def.id] = rec;
      this.saveRecords();
    }
    s.autopilot = true;
    const medal = s.mode === 'online' ? null : medalFor(def, ms);
    this.lastResult = { time: ms, pb, medal, trackId: def.id, mode: s.mode, delta: ev.delta };
    const racers = s.entries.filter((x) => x.kind !== 'ghost').length;
    this.ui.hud.finish({ time: ms, pb, medal, mode: s.mode, place: s.player?.place || 1, racers, prev: this.records[def.id]?.best });
    this.audio.play('slam');
    setTimeout(() => { if (this.session === s) { this.ui.hud.clearFinish(); this.showResults(); } }, 4400);
  }

  showResults() {
    this.ui.show('results', this.lastResult);
  }

  // ---- main loop ------------------------------------------------------------------
  frame(t) {
    requestAnimationFrame((tt) => this.frame(tt));
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    this.tick(dt);
  }

  tick(dt) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 30) this.frameTimes.shift();
    this.fps = this.frameTimes.length / this.frameTimes.reduce((a, b) => a + b, 0);
    this.input.pollPad();
    this._autoQuality(dt);
    const inp = this.input.state();
    if (this.mode === 'garage' && this.ui.garage) {
      this.ui.garage.update(dt);
    } else if (this.mode === 'editor' && this.ui.editor) {
      this.ui.editor.update(dt);
    } else if (!this.session) {
      this.renderer.renderer.setClearColor(0x0b101b, 1);
      this.renderer.renderer.clear();
    } else if (this.session && this.cutscene) {
      // a film: the race runs on underneath (online) or waits (offline)
      const c = this.cutscene;
      if (!c.pauses) {
        this.session.update(dt, NO_INPUT);
        if (this.mode === 'race') this.handleEvents();
        if (this.net) this.net.tick(dt);
      }
      c.update(dt);
      if (this.cutscene === c) this.renderer.renderScene(c.scene, c.camera);
      if (c.done) this.endFilm();
    } else if (this.session) {
      if (this.raceIntro) {
        this.raceIntro.update(dt); // moves the camera before the frame is drawn
        if (this.raceIntro?.state === 'done') this.raceIntro = null;
      }
      this.session.update(dt, inp);
      if (this.mode === 'menu') this._demoDirector(dt);
      if (this.mode === 'race') this.handleEvents();
      if (this.net) this.net.tick(dt);
      this.audio.update(this.session, dt, inp);
      this.renderer.render();
    }
    this.ui.update(dt);
  }

  // cut between bots in the menu backdrop like a TV director
  _demoDirector(dt) {
    const s = this.session, d = this.demoCam;
    d.t += dt;
    if (d.t > d.switchAt) {
      d.t = 0;
      d.switchAt = 6 + Math.random() * 5;
      const others = s.entries.filter((e) => e !== s.focus);
      s.focus = others[Math.floor(Math.random() * others.length)] || s.focus;
      s._attachHeadlight();
      const modes = ['orbit', 'chase', 'far', 'orbit'];
      const m = modes[Math.floor(Math.random() * modes.length)];
      s.camera.setMode(m);
      if (m === 'orbit') { s.camera.orbit.radius = 9 + Math.random() * 6; s.camera.orbit.height = 2 + Math.random() * 3; s.camera.orbit.speed = (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.2); }
      s.camera.snap(s._camTarget(s.focus));
    }
  }

  devHandle() {
    const app = this;
    return {
      app, THREE,
      // advance the game by n frames of dt without rAF (for headless capture);
      // only the last frame is rendered unless every=true
      step(n = 1, dt = 1 / 60, every = false) {
        const r = app.renderer.render;
        for (let i = 0; i < n; i++) {
          if (!every && i < n - 1) app.renderer.render = () => {};
          app.tick(dt);
          app.renderer.render = r;
        }
      },
      async shot(name) {
        app.renderer.render();
        const url = app.canvas.toDataURL('image/png');
        await fetch('/__shot?name=' + encodeURIComponent(name), { method: 'POST', body: url });
        return name;
      },
      tracks: TRACKS,
    };
  }
}

// trackId, or a track definition (custom tracks carry their own AI-set medals)
export function medalFor(track, ms) {
  const m = typeof track === 'object' ? (track.custom ? track.medals : MEDALS[track.id]) : MEDALS[track];
  if (!m) return null;
  if (ms <= m.author) return 'author';
  if (ms <= m.gold) return 'gold';
  if (ms <= m.silver) return 'silver';
  if (ms <= m.bronze) return 'bronze';
  return null;
}
