import { STOPS, GIFT, ARRIVE_METERS, gpsReady, meters } from './data.js?v=48';
import { TIMINGS } from './timings.js?v=48';
import { canoeSvg, plankBg, tile, ICONS } from './shapes.js?v=48';
import { makePost, TAG } from './post.js?v=48';
const $ = (s, r = document) => r.querySelector(s), app = $('#app');
let st = { found: 0, permission: null };
try { st = { ...st, ...JSON.parse(localStorage.getItem('unlocking-new') || '{}') }; } catch {}
const save = () => { try { localStorage.setItem('unlocking-new', JSON.stringify(st)); } catch {} };
let stream, watch, timer, raf, token = 0, boat, post;
// One narrator for everything: a recorded file per story and per word, played start to finish.
const KEY = ['ooxor', 'tiat', 'aapo', 'moomat'], voice = new Audio(); voice.preload = 'auto';
const clip = {}; [...KEY, ...KEY.map(k => 'word-' + k)].forEach(n => fetch(`assets/audio/${n}.m4a?v=48`).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { clip[n] = URL.createObjectURL(b); }).catch(() => {}));
const src = n => clip[n] || `assets/audio/${n}.m4a?v=48`;
function speak(name, end) { voice.pause(); voice.muted = false; voice.src = src(name); voice.onended = () => end?.(); voice.ontimeupdate = null; return voice.play().catch(() => {}); }
function hush() { voice.pause(); voice.onended = null; voice.ontimeupdate = null; document.querySelectorAll('.round.playing').forEach(b => b.classList.remove('playing')); }
function cleanup() { token++; boat?.stop(); boat = null; stream?.getTracks().forEach(t => t.stop()); stream = null; if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; clearInterval(timer); cancelAnimationFrame(raf); hush(); }
const img = (n, a = '', c = '') => `<img src="assets/${n}" alt="${a}" class="${c}">`;
const round = (n, label, act, off = '') => `<button class="round ${off}" data-a="${act}" aria-label="${label}">${ICONS[n.split(/[.-]/)[0]] || img(n)}</button>`;
const backBtn = `<button class="back" data-a="back" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>`;
const bar = s => s.say ? `${s.mean}  ·  [${s.say}]` : s.mean;
const label2 = i => `PLANK ${i + 1} OF 4`;

/* Home */
function home(scroll) {
  cleanup(); const done = st.found >= 4, P = 'From the park at the north end to where the water opens into Alamitos Bay. The story moves outward as you walk: land, then water, then open sea.';
  const steps = [['Scan the code','One QR code at the entrance of Marina Vista Park opens the walk on your phone'],['Start walking','Allow location when your phone asks, then follow the path along the water.'],['A word pops up','At each of the 4 stops, a Tongva word pops up.'],['Play the story','Tap AR & Tap “Play the story”.'],['Complete the Ti’at','Collect all the 4 words, complete your canoe and unlock the story']];
  const n = Math.min(st.found, 4), left = 4 - n, shore = left ? `${left} plank${left > 1 ? 's' : ''} still on the shore` : 'Your canoe is full';
  app.innerHTML = `<div class="screen scroll" id="home">
  <section class="hero"><h1>Unlocking Stories!</h1>${img('logo-paddlers.svg?v=48','Three paddlers in a ti’at on the water','logo')}
   <p>Follow the shore, hear how the Tongva cared for the land and sea, and build your own ti’at along the way.</p>
   <div class="pills"><span>4 stops</span><span>12 min walk</span><span>0.6 miles</span></div>
   <button class="btn" data-a="map">${done ? 'Hear the message' : n ? 'Continue your walk' : 'Start your walk'}</button><button class="btn line" data-a="to:how">See how it works</button></section>
  <div class="tabs"><div class="bar">${canoeSvg(n, 'mark')}<div><b>${n} of 4 words</b><span>${shore}</span></div><button class="btn sm" data-a="map">${done ? 'Hear it' : n ? 'Continue' : 'Start'}</button></div>
   <nav><button data-a="to:how" class="on">Walk</button><button data-a="to:route">Route</button><button data-a="to:words">Words</button></nav></div>
  <section id="how"><h2>How It Works</h2><p>Start at Marina Vista Park and follow the shore, hear how the Tongva cared for the land and sea, and build your own ti’at along the way.</p>
   <h4>Steps you need to follow</h4><div class="cards steps" tabindex="0" role="group" aria-label="Steps, scroll sideways">${steps.map((s, i) => `<article><b class="num">${i + 1}</b><h3>${s[0]}</h3><p>${s[1]}</p></article>`).join('')}</div><div class="dots">${steps.map((_, i) => `<button data-a="step:${i}" aria-label="Step ${i + 1}" class="${i ? '' : 'on'}"></button>`).join('')}</div>
   <div class="panel">${canoeSvg(n)}<div><h2>${n} out of 4 words</h2><p>${shore}</p></div><div class="tiles">${STOPS.map((_, i) => tile(i < n, '0' + (i + 1))).join('')}</div></div></section>
  <section id="route"><h2>The Route</h2><p>${P}</p><div class="mini">${STOPS.map((s, i) => `<div class="mstop">${tile(i < n, '0' + (i + 1))}<div><b>${s.route[0]}</b><p>${s.route[1]}</p></div></div>`).join('')}</div><button class="btn line" data-a="map">I’m here</button></section>
  <section id="words"><h2>The four planks</h2><p>Tap a plank to open its word. Planks you have not found yet stay on the shore.</p>${STOPS.map((s, i) => { const have = i < n; return `<button class="word ${have ? 'have' : 'need'}" data-a="${have ? 'story:' + i : 'map'}">${plankBg(have)}<span class="top"><small>${label2(i)}</small><em>${have ? 'In your canoe' : 'On the shore'}</em></span><strong>${have ? s.word : 'Find this plank on the trail'}</strong><span class="foot"><span>${have ? s.mean : 'Theme: ' + s.mean}</span><i>${have ? ICONS.play : ICONS.lock}</i></span></button>`; }).join('')}</section>
  <section class="future" id="future">${done ? message() : `<div class="voice"><small>Full canoe</small><h2>A message for the future</h2><p>Collect all four words to fill your canoe and unlock the story waiting at the end of the shore.</p><button class="btn white" disabled>Unlock at the end</button></div>`}${st.found ? '<button class="restart" data-a="reset">Restart the walk</button>' : ''}</section></div>`;
  const h = $('#home'), secs = ['how', 'route', 'words'].map(i => $('#' + i));
  h.addEventListener('scroll', () => { let k = 0; secs.forEach((s, i) => { if (s.offsetTop - $('.tabs').offsetHeight - 40 <= h.scrollTop) k = i; }); if (navTo) { k = tabOf(navTo); clearTimeout(navEnd); navEnd = setTimeout(() => { navTo = null; }, 160); } mark(k); $('.tabs').classList.toggle('stuck', h.scrollTop >= $('.hero').offsetHeight); });
  carousel($('.steps'));
  if (scroll) goTo(scroll, false);
  if (!st.permission) permission();
}
// While a tab tap is scrolling the page, its tab stays lit instead of flickering through the ones passed.
let navTo = null, navEnd; const tabOf = id => Math.max(0, ['how', 'route', 'words', 'future'].indexOf(id) === 3 ? 2 : ['how', 'route', 'words'].indexOf(id)); const mark = k => document.querySelectorAll('.tabs nav button').forEach((t, i) => { t.classList.toggle('on', i === k); if (i === k) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
function goTo(id, smooth = true) { const h = $('#home'), e = $('#' + id); if (h && e) { navTo = id; mark(tabOf(id)); clearTimeout(navEnd); navEnd = setTimeout(() => { navTo = null; }, 400); h.scrollTo({ top: e.offsetTop - $('.tabs').offsetHeight + 1, behavior: smooth ? 'smooth' : 'auto' }); } }
// Steps: swipe on a phone, drag or arrow keys on a computer, or tap a dot.
const stepAt = (c, i) => c.children[i].offsetLeft - c.children[0].offsetLeft;
function carousel(c) {
  let x0 = null, s0; const dots = document.querySelectorAll('.dots button');
  c.addEventListener('scroll', () => { let k = 0; for (let i = 0; i < c.children.length; i++) if (Math.abs(stepAt(c, i) - c.scrollLeft) < Math.abs(stepAt(c, k) - c.scrollLeft)) k = i; if (c.scrollLeft > 4 && c.scrollLeft >= c.scrollWidth - c.clientWidth - 4) k = c.children.length - 1; dots.forEach((d, i) => d.classList.toggle('on', i === k)); });
  c.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; x0 = e.clientX; s0 = c.scrollLeft; c.setPointerCapture(e.pointerId); c.classList.add('drag'); });
  c.addEventListener('pointermove', e => { if (x0 != null) c.scrollLeft = s0 + x0 - e.clientX; });
  const up = () => { if (x0 == null) return; x0 = null; const at = c.scrollLeft; c.classList.remove('drag'); c.scrollLeft = at; let k = 0; for (let i = 0; i < c.children.length; i++) if (Math.abs(stepAt(c, i) - at) < Math.abs(stepAt(c, k) - at)) k = i; c.scrollTo({ left: stepAt(c, k), behavior: 'smooth' }); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
}
function overlay(html, cls = '') { const d = document.createElement('div'); d.className = 'dim ' + cls; d.innerHTML = html; app.append(d); return d; }
function permission() { overlay(`<div class="perm" role="dialog" aria-modal="true">${img('location.svg')}<h3>Allow “Unlocking Stories!”<br>to access your location?</h3><p>“Unlocking Stories!” uses your location for mapping or other location services. This information is private and secure.</p><button class="btn" data-a="perm:always">Allow While Using Website</button><button class="btn line" data-a="perm:once">Allow Once</button><button class="link" data-a="perm:no">Don’t Allow</button></div>`); }
function story(i) { $('.dim')?.remove(); hush(); const s = STOPS[i]; overlay(`<div class="story" role="dialog" aria-modal="true"><header><small>${label2(i)}</small><button class="x" data-a="close" aria-label="Close">${ICONS.close}</button></header><h1>${s.word}</h1><div class="hear"><div><b>Hear the story</b><span>Read aloud</span></div>${round('play-lg.svg', 'Read the story aloud', 'read:' + i)}</div><dl><dt>Theme</dt><dd>${s.mean}</dd><dt>Say it</dt><dd>${s.say}</dd><dt>What it holds</dt><dd>${s.story.join('<br><br>')}</dd></dl><h4>Other planks</h4><div class="cards o">${STOPS.map((o, k) => k === i || k >= st.found ? '' : `<article data-a="story:${k}"><h3>${o.word}</h3><p>${o.mean}</p></article>`).join('')}</div></div>`); }
const message = () => `<div class="final"><small>Full canoe</small><h2>The Story of the Changing Shoreline</h2><div class="box">${canoeSvg(4)}</div><small>History as the way forward</small><p>Marine Stadium is a man-made venue. When it was carved into the coast, it changed how the water moves, and how the sea meets the land. Long before that, the Tongva lived here through rising and falling seas. They respected the land and let the water behave as it should, building their lives around its rhythms instead of against them. Today, rising sea levels threaten our coast again.</p><p><em>Unlocking Stories</em> asks us to look back at what the Tongva did, so we can use the land wisely in the future and protect what we have. With LA28 bringing the Olympic and Paralympic Games to this very water, now is the moment to learn from the people who cared for it first.</p><button class="btn white" data-a="share">Share the Canoe</button></div>`;
// Opens the home page at its last section, with the message unlocking in view.
function final() { cleanup(); home(); const f = $('#future'); f.classList.add('unlocking'); goTo('future', false); }

/* Map */
const Y = [125, 346, 560, 774];
function mapHtml(i) { return `<div class="screen mapscreen">${backBtn}<div class="mapwrap"><div class="map"><div class="ground"></div><div class="park"><b>Marina Vista Park</b></div><svg class="coast" viewBox="0 0 440 820" preserveAspectRatio="none" aria-hidden="true"><path class="shallow" d="M276 0C296 90 268 150 284 240S272 400 290 490 268 640 286 720 278 800 282 820H440V0Z"/><path class="sea" d="M300 0C316 90 292 150 306 240S296 400 312 490 292 640 308 720 300 800 304 820H440V0Z"/><g class="waves"><path d="M336 110q12-9 24 0t24 0 24 0"/><path d="M346 300q12-9 24 0t24 0 24 0"/><path d="M334 520q12-9 24 0t24 0 24 0"/><path d="M346 700q12-9 24 0t24 0 24 0"/></g></svg><div class="trail"></div>${STOPS.map((s, k) => `<div class="spot ${k < i ? 'found' : k === i ? 'next' : ''}" style="top:${Y[k]}px"><div><b>${k < i ? s.word : k === i ? 'Head towards this Stop' : 'Stop ' + (k + 1)}</b><small>${k < i ? 'In your canoe' : k > i ? s.ahead + ' m ahead' : 'Next plank'}</small></div>${tile(k < i, '0' + (k + 1))}</div>`).join('')}<button class="you" aria-label="You are here"><i></i></button></div></div>
  <footer>${canoeSvg(Math.min(i, 4))}<div><b id="dist"></b><p>Keep walking towards Naples bay</p></div><button class="btn walk" data-a="walk">Simulate walk</button><button class="homebtn" data-a="home">Home</button></footer></div>`; }
let here = 0, skip = null;
function place(i, frac, dist) { const a = i ? Y[i - 1] : 69, f = Math.min(1, Math.max(0, frac)), y = a + (Y[i] - a) * f; const you = $('.you'); if (!you) return; you.style.top = y + 'px'; $('#dist').textContent = `${Math.round(dist)} m away from Stop ${i + 1}.`; }
function map() {
  cleanup(); if (st.found === 0) import('./hand.js?v=48').then(m => m.preload()).catch(() => {}); const i = Math.min(st.found, 3); if (st.found >= 4) return final();
  app.innerHTML = mapHtml(i); const s = STOPS[i]; here = 0; place(i, i ? .18 : 0, s.leg);
  $('.you').scrollIntoView({ block: 'center' }); if (skip === i) { place(i, 1, 0); walkLabel(i); }
  if (gpsReady && st.permission !== 'no' && navigator.geolocation) {
    let first; $('#dist').textContent = 'Finding your location…';
    watch = navigator.geolocation.watchPosition(p => { const d = meters({ lat: p.coords.latitude, lng: p.coords.longitude }, s); first ??= Math.max(d, 1); place(i, 1 - d / first, d); if (d > ARRIVE_METERS * 1.5 && skip === i) { skip = null; walkLabel(i); } if (d <= ARRIVE_METERS && skip !== i) reached(i); },
      () => { $('#dist') && ($('#dist').textContent = 'Location unavailable. Try Simulate walk.'); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
}
function walkLabel(i) { const b = $('.walk'); if (b) b.textContent = skip === i ? 'Open this Stop' : 'Simulate walk'; }
function walk() { const i = st.found, s = STOPS[i]; if (skip === i) return reached(i); if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; } const b = $('.walk'); b.disabled = true; b.textContent = 'Walking…'; const t0 = performance.now(), base = i ? .18 : 0;
  clearInterval(timer); timer = setInterval(() => { const f = Math.min(1, (performance.now() - t0) / 3500); place(i, base + (1 - base) * f, s.leg * (1 - f)); if (f >= 1) { clearInterval(timer); reached(i); } }, 40); }
function reached(i) { cleanup(); if (i === 3) import('./moomat.js?v=3').then(m => m.preload()).catch(() => {}); if (i === 2) import('./reef.js?v=48').then(m => m.preload()).catch(() => {}); if (i === 0) import('./hand.js?v=48').then(m => m.preload()).catch(() => {}); skip = null; const s = STOPS[i]; $('.dim')?.remove(); overlay(`<div class="sheet tule"><div class="box">${canoeSvg(i, '', i)}</div><h2>You’ve reached Stop ${i + 1}</h2><small>The word is</small><h1>${s.word}</h1><p>${bar(s)}</p>${s.desc ? `<p>${s.desc}</p>` : ''}<button class="btn blue" data-a="ar:${i}">Open camera</button></div>`, 'bottom'); }

/* Camera: the tap on Open camera asks the phone directly. This card only appears when the browser is refusing. */
function askCamera(i) { overlay(`<div class="perm" role="dialog" aria-modal="true">${img('camera-ask.svg')}<h3>Your camera is blocked</h3><p>Allow the camera for this page in your browser’s site settings, then try again. If you opened this inside another app, open the link in Safari or Chrome instead.</p><button class="btn" data-a="ar:${i}">Try again</button><button class="btn line" data-a="copylink">Copy the link</button><button class="link" data-a="nocard">Continue without the camera</button></div>`); }
function openCamera(i) { try { if (i === 1 || (i === 3 && !matchMedia('(prefers-reduced-motion: reduce)').matches)) window.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); } catch {} ar(i, true); }
const CAM = [{ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }, { video: { facingMode: 'environment' } }, { video: true }];
async function getCamera(list = CAM) { try { return await navigator.mediaDevices.getUserMedia(list[0]); } catch (e) { if (list.length > 1 && !['NotAllowedError', 'SecurityError'].includes(e.name)) return getCamera(list.slice(1)); throw e; } }

/* Camera and story player */
let P = null;
function ar(i, useCam) {
  cleanup(); const wanted = useCam && navigator.mediaDevices?.getUserMedia ? getCamera() : null; wanted?.catch(() => {});
  const s = STOPS[i], words = s.story.join(' ').split(/\s+/), sail = i === 1, palm = i === 0, sea = i === 2, routes = i === 3; P = { i, words, at: 0, on: false, text: true, t: TIMINGS[i] };
  app.innerHTML = `<div class="screen ar${routes ? ' routes' : ''}">${backBtn}${routes ? '<div class="sky" hidden></div>' : ''}<video playsinline muted autoplay></video>${routes ? ROUTES : ''}${sail || palm || sea ? `<canvas class="boat${palm ? ' front' : ''}"></canvas>` : ''}<div class="frame"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><span class="cam">${ICONS.camera}</span><p class="note" hidden></p>${sail ? '<div class="hint" hidden role="status"><b>Point your camera at the water.</b><p>Hold steady and your ti’at will float onto it.</p><i><u></u></i><button class="link" data-a="place" hidden>Place it here</button></div><button class="snap" data-a="snap" aria-label="Take a photo of your ti’at" hidden></button>' : ''}${palm ? '<div class="hint" hidden role="status"><b>Bring your hand in front of the camera</b><p>Open your palm and hold it still.</p><i><u></u></i><button class="link" data-a="place" hidden>Continue without a hand</button></div><div class="gift" role="status" hidden></div><p class="tip" role="status" hidden></p>' : ''}</div><div class="player"><span>Play the Story</span><p class="cap"></p><input type="range" min="0" max="${words.length}" value="0" aria-label="Story position"><div class="ctl">${round('rewind.svg','Back','seek:-12','bare')}${round('volume.svg','Mute the voice','voice')}${round('play-lg.svg','Play','play')}${round('text.svg','Captions','text')}${round('forward.svg','Forward','seek:12','bare')}</div><button class="link fin" data-a="done:${i}">Finish Story</button></div></div>`;
  hush(); voice.src = src(KEY[i]); prime(); voice.ontimeupdate = () => sync(); voice.onended = () => finish();
  $('.player input').addEventListener('input', e => jump(+e.target.value));
  paint(); const mine = token;
  const fail = m => { const n = $('.note'); if (n && mine === token) { n.hidden = false; n.innerHTML = `${m} The story still plays.<br><button class="link" data-a="ar:${i}">Turn on camera</button>`; } };
  if (!wanted) { fail(useCam ? 'Camera needs a secure (HTTPS) link.' : 'Camera is off.'); if (sea) reefScene(mine); if (routes) waterScene(mine, false); return autoplay(); }
  const show = x => { stream = x; const v = $('video'); v.muted = true; v.setAttribute('playsinline', ''); v.srcObject = x; v.play().catch(() => {}); v.onloadedmetadata = () => v.play().catch(() => {}); $('.cam').hidden = true; $('.note').hidden = true; if (routes) { $('.sky').hidden = true; v.hidden = false; } };
  wanted.then(x => { if (mine !== token) return x.getTracks().forEach(t => t.stop()); show(x); autoplay(); const v = $('video'); if (sail) float(mine, v); if (palm) acorns(mine, v); if (sea) reefScene(mine); if (routes) waterScene(mine, true); })
    .catch(e => { if (mine !== token) return; const blocked = ['NotAllowedError', 'SecurityError'].includes(e.name); fail(e.name === 'NotFoundError' ? 'No camera found.' : e.name === 'NotReadableError' ? 'Another app is using the camera.' : 'Your camera is blocked.'); if (sea) reefScene(mine); if (routes) waterScene(mine, false); if (blocked) askCamera(i); else autoplay(); });
  // Phones end the camera when the page goes to the background; reopen it on return.
  reopen = () => { if (mine !== token) return; if (stream && stream.getVideoTracks()[0]?.readyState === 'ended') getCamera().then(x => mine === token ? show(x) : x.getTracks().forEach(t => t.stop())).catch(() => {}); else $('video')?.play().catch(() => {}); };
}
let reopen; document.addEventListener('visibilitychange', () => { if (!document.hidden && $('.ar')) reopen?.(); });
// Phones only allow sound that began with a tap, so the recording is started silently during the tap that opens this screen.
function prime() { const me = P, mine = token; me.priming = true; voice.muted = true; const end = () => { if (P !== me || mine !== token) return; me.priming = false; if (!me.on) { voice.pause(); voice.currentTime = 0; } voice.muted = !!me.mute; }; voice.play().then(end, end); }
// The story starts by itself 1 second after the screen opens (once any camera prompt is answered), unless the visitor used Play first.
const STORY_AFTER = 1000;
function autoplay() { const me = P, mine = token; if (!me || me.auto) return; me.auto = true; setTimeout(() => { if (mine === token && P === me && !me.touched && !me.on) play(true); }, STORY_AFTER); }
async function float(mine, v) {
  const hint = $('.hint'); hint.hidden = false;
  try { const m = await import('./ar.js?v=48'); if (mine !== token) return; const b = await m.startBoat($('canvas.boat'), v, { onPlaced: () => { if (mine !== token) return; hint.hidden = true; $('.snap').hidden = false; }, level: k => { const u = $('.hint u'); if (u) u.style.width = k * 100 + '%'; } });
    if (mine !== token) return b.stop(); boat = b; b.snapshot = () => m.snapshot(v, $('canvas.boat')); setTimeout(() => { const l = $('.hint .link'); if (mine === token && l) l.hidden = false; }, 6000);
  } catch { if (mine === token) hint.innerHTML = '<b>The ti’at couldn’t load</b><p>The story still plays.</p>'; }
}
// Stop 1: one acorn on the palm, then one falls every 5 seconds to be caught. The word appears 5 seconds in and stays until the story ends.
async function acorns(mine, v) {
  const hint = $('.hint'), title = hint.querySelector('b'), text = hint.querySelector('p'); hint.hidden = false; text.textContent = 'Getting the camera ready…'; let shown = false;
  try { const m = await import('./hand.js?v=48'); if (mine !== token) return;
    const h = await m.startHand($('canvas.boat'), v, { onReady: () => { text.textContent = 'Open your palm and hold it still.'; }, every: GIFT.every, hang: GIFT.hang, fall: GIFT.fall, onDrop: () => tip(true), onCatch: () => tip(false), floor: () => $('.player')?.offsetTop, level: k => { const u = $('.hint u'); if (u) u.style.width = k * 100 + '%'; },
      onPlaced: () => { if (mine !== token) return; hint.hidden = true; setTimeout(() => { if (mine !== token) return; shown = true; hint.hidden = true; gift(); }, GIFT.after * 1000); },
      onLow: low => { if (mine === token && boat && !boat.state?.placed) text.textContent = low ? 'A little higher, above the story.' : 'Open your palm and hold it still.'; }, onSeen: here => { if (mine !== token || shown) return; hint.hidden = here; title.textContent = 'Bring your hand back'; text.textContent = 'The acorns are waiting for your palm.'; } });
    if (mine !== token) return h.stop(); boat = h; tipped = false; setTimeout(() => { const l = $('.hint .link'); if (mine === token && l) l.hidden = false; }, 8000);
  } catch { if (mine === token) { hint.hidden = false; hint.innerHTML = '<b>The acorns couldn’t load</b><p>The story still plays.</p>'; } }
}
// Shown with the first falling acorn, gone after the first catch.
let tipped = false; function tip(on) { const t = $('.tip'); if (!t) return; if (on && tipped) return; tipped = true; t.hidden = !on; if (on) t.textContent = boat?.state?.manual ? 'Drag to catch the acorns' : 'Move your hand to catch the acorns'; }
// Stop 3: the underwater corner. It needs no tracking, so it also runs when the camera is off.
async function reefScene(mine) { try { const m = await import('./reef.js?v=48'); if (mine !== token) return; const r = await m.startReef($('canvas.boat'), { floor: () => $('.player')?.offsetTop, shift: 45 }); if (mine !== token) return r.stop(); boat = r; } catch { const n = $('.note'); if (mine === token && n) { n.hidden = false; n.textContent = 'The underwater scene couldn’t load. The story still plays.'; } } }
// Stop 4: water routes over the camera, driven by the recording's clock. After the story comes a short ending, then Continue.
const ROUTES = '<canvas class="boat" aria-hidden="true"></canvas><div class="labels" aria-hidden="true"></div><div class="guide" hidden><span>Line up the water’s edge with this line</span><button class="btn" data-a="place">Start here</button></div><button class="hit" data-a="skip" aria-label="Skip the ending" hidden>Tap to skip</button><button class="btn after" data-a="done:3" hidden>Continue</button>';
async function waterScene(mine, live) {
  const me = P; $('.sky').hidden = live; $('video').hidden = !live; let base, gyro = [0, 0], wait; const motion = e => { if (e.beta == null || e.gamma == null) return; base ??= [e.gamma, e.beta]; gyro = [(base[0] - e.gamma) / 25, (base[1] - e.beta) / 25]; };
  const length = () => voice.duration > 1 ? voice.duration : 55.4, clock = () => me.priming ? 0 : me.ending ? length() + Math.min(me.tail, (performance.now() - me.ending) / 1000) : Math.min(voice.currentTime, length());
  try { const m = await import('./moomat.js?v=3'); if (mine !== token) return; const t = performance.now(), b = await m.startMoomat($('canvas.boat'), { floor: () => $('.player')?.offsetTop, clock, labels: $('.labels'), story: STOPS[3].story, times: TIMINGS[3], duration: length, tilt: () => gyro[0] || gyro[1] ? gyro : [.35 * Math.sin(performance.now() / 5200), .2 * Math.sin(performance.now() / 6700)] });
    if (mine !== token) return b.stop(); addEventListener('deviceorientation', motion); const g = $('.guide'), put = () => { clearTimeout(wait); if (mine !== token) return; g.hidden = true; b.put(); $('.ar').classList.add('ready'); };
    me.tail = m.ENDING; $('.sky').style.setProperty('--hy', b.horizon + 'px'); boat = { put, get placed() { return b.placed; }, get state() { return b.state; }, finish() { b.finish(); me.ending = performance.now(); $('.hit').hidden = false; }, stop() { clearTimeout(wait); removeEventListener('deviceorientation', motion); b.stop(); } };
    if (!live) return put(); g.style.top = b.horizon + 'px'; g.hidden = false; wait = setTimeout(put, Math.max(600, 2000 - (performance.now() - t)));
  } catch { const n = $('.note'); if (mine === token && n) { n.hidden = false; n.textContent = 'The scene couldn’t load. The story still plays.'; } }
}
function endOver() { if (!P?.ending) return; P.ending = performance.now() - P.tail * 1000; $('.hit').hidden = true; const a = $('.after'); a.hidden = false; a.style.top = $('.player').offsetTop - 76 + 'px'; }
function endOff() { if (!P?.ending) return; P.ending = 0; clearTimeout(P.over); $('.hit').hidden = $('.after').hidden = true; }
function gift() { const g = $('.gift'); if (!g) return; g.innerHTML = `${plankBg(true)}<small>The word for acorn</small><strong></strong><span></span>`; g.querySelector('strong').textContent = GIFT.word; g.querySelector('span').textContent = GIFT.mean; g.hidden = false; }
function snap() { if (!boat) return; st.photo = { src: boat.snapshot(), kind: 'ar' }; save(); const f = document.createElement('div'); f.className = 'flash'; app.append(f); setTimeout(() => f.remove(), 500); const n = $('.note'); n.hidden = false; n.textContent = 'Saved for your story post'; setTimeout(() => { n.hidden = true; }, 1600); }
// Captions keep letters, numbers, full stops and quotes (’ is part of words like ti’at). One entry per spoken word, so timing stays in step.
const plain = w => w.replace(/[^\p{L}\p{M}\p{N}.“”‘’"']+/gu, ' ').trim();
function paint() { const c = $('.cap'); if (!c || !P) return; c.hidden = !P.text; const size = P.i === 3 ? 10 : 14, from = Math.max(0, Math.floor(Math.min(P.at, P.words.length - 1) / size) * size), seg = P.words.slice(from, from + size).map(plain), k = P.at - from; c.innerHTML = `<b>${seg.slice(0, k).filter(Boolean).join(' ')}</b> ${seg.slice(k).filter(Boolean).join(' ')}`; const r = $('.player input'); r.value = P.at; r.style.setProperty('--p', P.at / P.words.length * 100 + '%'); }
function sync() { if (!P || P.priming) return; let n = P.t.findIndex(t => t > voice.currentTime); if (n < 0) n = P.words.length; if (n !== P.at) { P.at = n; paint(); } }
// The audio's own time updates come only about four times a second, so while it plays the caption is checked every frame.
let follow; const tick = () => { if (!P?.on || voice.paused) return void (follow = 0); sync(); follow = requestAnimationFrame(tick); }; voice.addEventListener('playing', () => { if (!follow) follow = requestAnimationFrame(tick); });
function jump(n) { if (!P) return; endOff(); P.at = Math.max(0, Math.min(P.words.length, n)); voice.currentTime = P.t[P.at] ?? Math.max(0, (voice.duration || 0) - .2); paint(); }
function play(on) { P.on = on; const b = $('[data-a=play]'); b.classList.toggle('playing', on); b.setAttribute('aria-label', on ? 'Pause' : 'Play'); if (!on) return voice.pause(); if (voice.ended) { endOff(); voice.currentTime = 0; } const me = P; voice.muted = !!P.mute; voice.play().catch(() => { if (P !== me) return; play(false); $('.player>span').textContent = 'Tap play to hear the story'; }); }
function finish() { if (!P) return; const i = P.i, mine = token; P.at = P.words.length; paint(); play(false); if (P.i === 3 && boat?.placed) { boat.finish(); if (st.found < 4) { st.found = 4; save(); } const me = P; me.over = setTimeout(() => P === me && endOver(), me.tail * 1000); } else if (boat?.placed) { boat.finish(); setTimeout(() => mine === token && done(i), 2500); } else done(i); }
function done(i) { cleanup(); P = null; if (st.found <= i) { st.found = i + 1; save(); } const s = STOPS[i], last = i === 3; app.innerHTML = mapHtml(i + 1); place(Math.min(i, 3), 1, 0); $('.you').scrollIntoView({ block: 'center' });
  overlay(`<div class="sheet done"><small>${label2(i)}</small><h1>${s.word}</h1><div class="art m${i}">${i === 1 ? canoeSvg(2, '', 1) : ''}</div><div class="hear"><div><b>Hear it spoken</b><span>${s.say}</span></div>${round('volume.svg', 'Hear the word', 'word:' + i)}</div><dl><dt>Meaning</dt><dd>${s.mean}</dd><dt>Your canoe</dt><dd>${i + 1} of 4 words</dd><dt>${last ? 'Journey' : 'Next'}</dt><dd>${last ? 'Your journey is complete!' : 'Head to the next Stop, 0.1 miles away'}</dd></dl><button class="btn blue" data-a="${last ? 'final' : 'map'}">${last ? 'See the final message' : 'Find plank ' + (i + 2) + ' next'}</button><button class="btn line" data-a="ar:${i}">Replay</button></div>`, 'bottom'); if (i !== 1) fetch(s.art).then(r => r.text()).then(t => { const a = $('.art.m' + i); if (a) a.innerHTML = t; }).catch(() => {}); }
/* Share drawer */
const ICON = { whatsapp: '<path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3Z"/><path d="M9 8.2c-.9.6-.8 2 .4 3.7s2.9 2.9 4.3 3c1 .1 1.8-.7 1.8-1.5l-2-1-1 1c-1.2-.5-2-1.3-2.5-2.5l1-1-.9-1.9Z"/>', instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>', facebook: '<circle cx="12" cy="12" r="9"/><path d="M15 8h-1.5c-1 0-1.5.6-1.5 1.5V21M9.5 13H15"/>' };
const APPS = [['whatsapp', 'WhatsApp'], ['instagram', 'Instagram Story'], ['facebook', 'Facebook Story']];
async function share() {
  $('.drawer')?.closest('.dim').remove(); post = null;
  const d = overlay(`<div class="sheet drawer" role="dialog" aria-modal="true"><button class="x" data-a="unshare" aria-label="Close">${ICONS.close}</button><h2>Share your ti’at</h2><p>Where would you like to share it?</p><div class="preview" aria-label="Your story post"></div><div class="apps">${APPS.map(([k, n]) => `<button data-a="send:${k}" disabled><span class="round"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg></span>${n}</button>`).join('')}</div><label class="link">${st.photo ? 'Change photo' : 'Add your own photo'}<input type="file" accept="image/*" hidden></label>${st.photo ? '<button class="link" data-a="nophoto">Use the illustrated post</button>' : ''}<p class="msg" role="status"></p></div>`, 'bottom');
  d.querySelector('input').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const b = await createImageBitmap(f), c = document.createElement('canvas'), k = Math.min(1, 1280 / Math.max(b.width, b.height)); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); st.photo = { src: c.toDataURL('image/jpeg', .82), kind: 'upload' }; save(); share(); } catch { $('.msg').textContent = 'That photo couldn’t be opened. Try another.'; } });
  const blob = await makePost(st.photo); if (!d.isConnected) return; if (!blob) { $('.msg').textContent = 'The post couldn’t be made. Try again.'; return; }
  post = new File([blob], 'my-tiat-story.png', { type: 'image/png' }); const u = URL.createObjectURL(blob), p = new Image(); p.alt = 'Your story post'; p.onload = () => URL.revokeObjectURL(u); p.src = u; d.querySelector('.preview').append(p); d.querySelectorAll('.apps button').forEach(b => { b.disabled = false; });
}
// A website can't open Instagram's or Facebook's story editor directly, so this hands the image to the phone's share sheet.
async function send(k) {
  const name = APPS.find(a => a[0] === k)[1], msg = t => { const m = $('.msg'); if (m) m.textContent = t; }; if (!post) return;
  if (navigator.canShare?.({ files: [post] })) { msg(`Choose ${name.replace(' Story', '')} in the share sheet.`); try { await navigator.share(k === 'whatsapp' ? { files: [post], text: TAG } : { files: [post] }); } catch (e) { if (e.name !== 'AbortError') msg('Sharing didn’t work. Try again.'); else msg(''); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(post); a.download = post.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); msg(`Image saved. Open ${name.replace(' Story', '')} on your phone and add it${k === 'whatsapp' ? ' to a chat.' : ' to your story.'}`);
}

/* Back: the on-screen button and the phone's own back gesture do the same thing */
const atRoot = () => !!$('#home') && !$('.drawer, .story');
function goBack() {
  if ($('.drawer')) return acts.unshare(); if ($('.perm')) return $('.perm').closest('.dim').remove(); if ($('.story')) return acts.close();
  if ($('.ar')) { const i = P.i; if (st.found > i) return done(i); cleanup(); P = null; app.innerHTML = mapHtml(i); place(i, 1, 0); $('.you').scrollIntoView({ block: 'center' }); return reached(i); }
  if ($('.sheet.done')) return st.found >= 4 ? final() : map();
  if ($('.sheet')) { skip = st.found; return map(); }
  if ($('.mapscreen')) return home();
}
let armed = false;
new MutationObserver(() => { if (!armed && !atRoot()) { armed = true; history.pushState({ inside: 1 }, ''); } }).observe(app, { childList: true });
addEventListener('popstate', () => { armed = false; if (atRoot()) return history.back(); goBack(); if (!atRoot()) { armed = true; history.pushState({ inside: 1 }, ''); } });

const acts = { back: () => armed ? history.back() : goBack(), step: n => { const c = $('.steps'); c.scrollTo({ left: stepAt(c, +n), behavior: 'smooth' }); }, map, home: () => home(), to: goTo, story: n => story(+n), final, share, send, unshare: () => { $('.drawer')?.closest('.dim').remove(); }, nophoto: () => { delete st.photo; save(); share(); }, walk, snap: () => snap(), place: () => boat?.put(), skip: () => { clearTimeout(P.over); endOver(); },
  nocard: () => { $('.perm')?.closest('.dim').remove(); autoplay(); }, copylink: async () => { const b = $('[data-a=copylink]'); try { await navigator.clipboard.writeText(location.origin + location.pathname); b.textContent = 'Link copied'; } catch { b.textContent = location.host + location.pathname; } }, reset: () => { st.found = 0; skip = null; delete st.photo; save(); home(); },
  perm: v => { st.permission = v; if (v !== 'once') save(); $('.dim')?.remove(); if (v !== 'no' && navigator.geolocation) navigator.geolocation.getCurrentPosition(() => {}, () => {}); },
  close: () => { hush(); $('.dim')?.remove(); }, read: n => { const b = $('[data-a^=read]'); if (!voice.paused) return hush(); b.classList.add('playing'); speak(KEY[n], hush); }, word: n => speak('word-' + KEY[n]),
  ar: n => { $('.perm')?.closest('.dim').remove(); openCamera(+n); }, done: n => done(+n), play: () => { P.touched = true; play(!P.on); $('.player>span').textContent = 'Play the Story'; }, seek: n => jump(P.at + +n),
  voice: () => { P.mute = !P.mute; voice.muted = P.mute; const b = $('[data-a=voice]'); b.classList.toggle('off', P.mute); b.setAttribute('aria-label', P.mute ? 'Unmute the voice' : 'Mute the voice'); }, text: () => { P.text = !P.text; $('[data-a=text]').classList.toggle('off', !P.text); paint(); } };
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [k, v] = b.dataset.a.split(':'); acts[k]?.(v); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('.drawer')) return acts.unshare(); if (e.key === 'Escape' && $('.dim [data-a=close]')) acts.close(); });
home();
