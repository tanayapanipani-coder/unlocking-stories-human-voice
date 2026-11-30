// The Moomat screen on its own: camera, narration, story panel. The picture itself is moomat.js.
import { STOPS } from './data.js?v=42';
import { TIMINGS } from './timings.js?v=42';
import { ICONS } from './shapes.js?v=42';
import { startMoomat, preload, ENDING } from './moomat.js?v=2';
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), story = STOPS[3].story, words = story.join(' ').split(/\s+/), times = TIMINGS[3], LENGTH = 55.4, AFTER = 1000, GUIDE = 2000, FILE = 'assets/audio/moomat.m4a?v=42';
const plain = w => w.replace(/[^\p{L}\p{M}\p{N}.“”‘’"']+/gu, ' ').trim(), back = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
// Narration: the recording, or a silent clock of the same length if the file is missing.
let blob, silent = false; const voice = new Audio(); voice.preload = 'auto';
const file = fetch(FILE).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { blob = URL.createObjectURL(b); }).catch(() => { silent = true; });
const sound = { at: 0, run: 0,
  get length() { return !silent && voice.duration > 1 ? voice.duration : LENGTH; },
  get time() { return silent ? Math.min(LENGTH, this.at + (this.run ? (performance.now() - this.run) / 1000 : 0)) : voice.currentTime; },
  set time(t) { if (silent) { this.at = t; if (this.run) this.run = performance.now(); } else voice.currentTime = t; },
  get over() { return silent ? this.time >= LENGTH : voice.ended; },
  play() { if (silent) { this.run ||= performance.now(); return Promise.resolve(); } return voice.play(); },
  pause() { if (silent) { this.at = this.time; this.run = 0; } else voice.pause(); } };
const CAM = [{ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }, { video: { facingMode: 'environment' } }, { video: true }];
async function getCamera(list = CAM) { try { return await navigator.mediaDevices.getUserMedia(list[0]); } catch (e) { if (list.length > 1 && !['NotAllowedError', 'SecurityError'].includes(e.name)) return getCamera(list.slice(1)); throw e; } }
let S = null; // the open screen
const button = (icon, label, act, cls = '') => `<button class="round ${cls}" data-a="${act}" aria-label="${label}">${ICONS[icon]}</button>`;

function start() { close(); app.innerHTML = `<div class="open"><small>Stop 4</small><h1>Moomat</h1><p>Water connects. Stand by the water and hold up your phone.</p><button class="btn" data-a="open">Open camera</button></div>`; preload(); }
function close() { const s = S; S = null; if (!s) return; cancelAnimationFrame(s.raf); clearTimeout(s.auto); clearTimeout(s.wait); sound.pause(); s.scene?.stop(); s.stream?.getTracks().forEach(t => t.stop()); removeEventListener('deviceorientation', s.motion); }
function open() {
  close(); try { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) window.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); } catch {}
  const wanted = navigator.mediaDevices?.getUserMedia ? getCamera() : Promise.reject({ name: 'insecure' }), s = S = { on: false, text: true, end: 0, mute: false, gyro: [0, 0] }; wanted.catch(() => {});
  app.innerHTML = `<div class="ar"><div class="sky" hidden></div><video playsinline muted autoplay></video><canvas aria-hidden="true"></canvas><div class="labels" aria-hidden="true"></div><button class="back" data-a="back" aria-label="Back">${back}</button><p class="note" role="status" hidden></p><div class="guide" hidden><span>Line up the water’s edge with this line</span><button class="btn" data-a="place">Start here</button></div><button class="hit" data-a="skip" aria-label="Skip the ending" hidden>Tap to skip</button><div class="after" hidden><button class="btn" data-a="continue">Continue</button></div>
   <section class="player" aria-label="Story"><h2 role="status">Play the Story</h2><p class="cap"></p><input type="range" min="0" max="${LENGTH}" step="0.1" value="0" aria-label="Story position"><div class="ctl">${button('rewind', 'Back 10 seconds', 'seek:-10', 'bare')}${button('volume', 'Mute the voice', 'voice')}${button('play', 'Play', 'play', 'play')}${button('text', 'Hide captions', 'text')}${button('forward', 'Forward 10 seconds', 'seek:10', 'bare')}</div></section></div>`;
  $('.player input').addEventListener('input', e => seek(+e.target.value)); prime(s);
  // Tilt, from where the phone was first held
  let base; s.motion = e => { if (e.beta == null || e.gamma == null) return; base ??= [e.gamma, e.beta]; s.gyro = [(base[0] - e.gamma) / 25, (base[1] - e.beta) / 25]; }; addEventListener('deviceorientation', s.motion);
  // No sensors: a slow drift
  const tilt = () => s.gyro[0] || s.gyro[1] ? s.gyro : [.35 * Math.sin(performance.now() / 5200), .2 * Math.sin(performance.now() / 6700)];
  startMoomat($('canvas'), { floor: () => $('.player')?.offsetTop, clock: () => now(s), labels: $('.labels'), story, times, duration: () => sound.length, tilt }).then(m => { if (S !== s) return m.stop(); s.scene = m; $('.sky').style.setProperty('--hy', m.horizon + 'px'); if (s.place) m.put(); const g = $('.guide'); if (g) g.style.top = m.horizon + 'px'; if (s.place) $('.ar').classList.add('ready'); else guide(s); }).catch(() => { if (S !== s) return; note('The scene couldn’t load. The story still plays.'); $('.guide').hidden = true; });
  wanted.then(x => { if (S !== s) return x.getTracks().forEach(t => t.stop()); show(s, x); s.camera = true; s.answered = true; guide(s); auto(s); })
    .catch(e => { if (S !== s) return; $('.sky').hidden = false; $('video').hidden = true; note(e.name === 'insecure' ? 'The camera needs a secure (https) link.' : e.name === 'NotFoundError' ? 'No camera found.' : e.name === 'NotReadableError' ? 'Another app is using the camera.' : 'The camera is blocked. Allow it in your browser’s site settings.'); s.answered = true; place(); auto(s); });
  paint(); const loop = () => { if (S !== s) return; s.raf = requestAnimationFrame(loop); if (s.on && sound.over) { s.on = false; icon(); s.end = performance.now(); $('.hit').hidden = false; } if (s.end && !s.done && performance.now() - s.end > ENDING * 1000) ended(); paint(); }; s.raf = requestAnimationFrame(loop);
}
function show(s, x) { s.stream = x; const v = $('video'); v.muted = true; v.hidden = false; v.srcObject = x; v.play().catch(() => {}); v.onloadedmetadata = () => v.play().catch(() => {}); x.getVideoTracks()[0].onended = () => { if (S === s && !document.hidden) { $('.sky').hidden = false; v.hidden = true; } }; }
document.addEventListener('visibilitychange', () => { const s = S; if (document.hidden || !s?.stream) return; if (s.stream.getVideoTracks()[0]?.readyState === 'ended') getCamera().then(x => { if (S === s) { show(s, x); $('.sky').hidden = true; } else x.getTracks().forEach(t => t.stop()); }).catch(() => { if (S === s) { $('.sky').hidden = false; $('video').hidden = true; } }); else $('video')?.play().catch(() => {}); });
const note = t => { const n = $('.note'); n.textContent = t; n.hidden = false; };
function guide(s) { if (!s.scene || !s.answered || s.place || s.wait) return; $('.guide').style.top = s.scene.horizon + 'px'; $('.guide').hidden = false; s.wait = setTimeout(place, GUIDE); }
function place() { const s = S; if (!s) return; clearTimeout(s.wait); s.place = true; $('.guide').hidden = true; if (!s.scene) return; s.scene.put(); $('.ar').classList.add('ready'); }
// Phones only allow sound that began with a tap, so the recording starts silently during the tap that opens the screen.
function prime(s) { if (blob && voice.src !== blob) voice.src = blob; else if (!blob && !silent) voice.src = FILE; voice.onerror = () => { if (!blob) silent = true; }; sound.time = 0; if (silent) return; s.priming = true; voice.muted = true; const end = () => { if (S !== s || !s.priming) return; s.priming = false; if (!s.on) { voice.pause(); voice.currentTime = 0; } voice.muted = s.mute; }; voice.play().then(end, end); }
function auto(s) { s.auto = setTimeout(() => { if (S === s && !s.touched && !s.on) play(true); }, AFTER); }
function now(s = S) { if (!s || s.priming) return 0; if (s.done) return sound.length + ENDING; return s.end ? sound.length + Math.min(ENDING, (performance.now() - s.end) / 1000) : Math.min(sound.time, sound.length); }
function icon() { const b = $('[data-a=play]'); b.classList.toggle('playing', S.on); b.setAttribute('aria-label', S.on ? 'Pause' : 'Play'); }
function restart() { S.end = 0; S.done = false; $('.hit').hidden = $('.after').hidden = true; }
function play(on) { const s = S; s.on = on; if (on && (s.end || s.done)) { restart(); sound.time = 0; } icon(); if (!on) return sound.pause(); voice.muted = s.mute; $('.player h2').textContent = 'Play the Story'; sound.play().catch(e => { if (S !== s) return; if (e.name === 'NotSupportedError' || silent) { silent = true; return sound.play(); } if (e.name === 'AbortError') return; s.on = false; icon(); $('.player h2').textContent = 'Tap play to hear the story'; }); }
function seek(t) { const s = S, was = s.end || s.done; if (was) restart(); sound.time = Math.max(0, Math.min(sound.length - .05, t)); s.touched ||= false; paint(); }
function ended() { S.done = true; $('.hit').hidden = true; const a = $('.after'); a.hidden = false; a.style.top = ($('.player').offsetTop - 76) + 'px'; a.querySelector('button').focus({ preventScroll: true }); }
function paint() { const c = $('.cap'); if (!c || !S) return; const t = Math.min(now(), sound.length); let n = times.findIndex(x => x > t); if (n < 0) n = words.length; const key = n + '|' + S.text; if (key !== S.key) { S.key = key; const from = Math.max(0, Math.floor(Math.min(n, words.length - 1) / 10) * 10), seg = words.slice(from, from + 10).map(plain), k = n - from; c.style.visibility = S.text ? 'visible' : 'hidden'; c.innerHTML = `<b>${seg.slice(0, k).filter(Boolean).join(' ')}</b> ${seg.slice(k).filter(Boolean).join(' ')}`; } const r = $('.player input'); r.max = sound.length; r.value = t; r.style.setProperty('--p', t / sound.length * 100 + '%'); r.setAttribute('aria-valuetext', `${Math.round(t)} of ${Math.round(sound.length)} seconds`); }
const acts = { open, back: start, place, skip: ended, play: () => { S.touched = true; play(!S.on); }, seek: n => seek(Math.min(now(), sound.length) + +n),
  voice: () => { S.mute = !S.mute; if (!S.priming) voice.muted = S.mute; const b = $('[data-a=voice]'); b.classList.toggle('off', S.mute); b.setAttribute('aria-label', S.mute ? 'Unmute the voice' : 'Mute the voice'); },
  text: () => { S.text = !S.text; const b = $('[data-a=text]'); b.classList.toggle('off', !S.text); b.setAttribute('aria-label', S.text ? 'Hide captions' : 'Show captions'); paint(); },
  continue: () => { dispatchEvent(new CustomEvent('moomat:continue')); start(); } }; // an app that embeds this screen listens for moomat:continue
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const [k, v] = b.dataset.a.split(':'); acts[k]?.(v); });
addEventListener('pagehide', close); addEventListener('pageshow', e => { if (e.persisted) start(); });
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.moomat = { get state() { return S && { ...S.scene?.state, now: now(), on: S.on, done: !!S.done, end: !!S.end, mute: voice.muted, silent, stream: S.stream?.getVideoTracks()[0]?.readyState }; }, seek, play, end(x) { sound.pause(); S.on = false; S.end = performance.now() - x * 1000; } };
start();
