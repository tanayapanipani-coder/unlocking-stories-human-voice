import { STOPS, ARRIVE_METERS, gpsReady, meters } from './data.js?v=6';
import { TIMINGS } from './timings.js?v=6';
import { makePost, TAG } from './post.js?v=6';
const $ = (s, r = document) => r.querySelector(s), app = $('#app');
let st = { found: 0, permission: null, camera: null };
try { st = { ...st, ...JSON.parse(localStorage.getItem('unlocking') || '{}') }; } catch {}
const save = () => { try { localStorage.setItem('unlocking', JSON.stringify(st)); } catch {} };
let stream, watch, timer, raf, token = 0, boat, camOnce = false, post;
// One narrator for everything: a recorded file per story and per word, played start to finish.
const KEY = ['ooxor', 'tiat', 'aapo', 'moomat'], voice = new Audio(); voice.preload = 'auto';
const clip = {}; [...KEY, ...KEY.map(k => 'word-' + k)].forEach(n => fetch(`assets/audio/${n}.m4a?v=6`).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { clip[n] = URL.createObjectURL(b); }).catch(() => {}));
const src = n => clip[n] || `assets/audio/${n}.m4a?v=6`;
function speak(name, end) { voice.pause(); voice.muted = false; voice.src = src(name); voice.onended = () => end?.(); voice.ontimeupdate = null; return voice.play().catch(() => {}); }
function hush() { voice.pause(); voice.onended = null; voice.ontimeupdate = null; document.querySelectorAll('.round.playing').forEach(b => b.classList.remove('playing')); }
function cleanup() { token++; boat?.stop(); boat = null; stream?.getTracks().forEach(t => t.stop()); stream = null; if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; clearInterval(timer); cancelAnimationFrame(raf); hush(); }
const img = (n, a = '', c = '') => `<img src="assets/${n}" alt="${a}" class="${c}">`;
const round = (n, label, act, off = '') => `<button class="round ${off}" data-a="${act}" aria-label="${label}">${img(n)}</button>`;
const backBtn = `<button class="back" data-a="back" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>`;
const bar = s => s.say ? `${s.mean}  ·  [${s.say}]` : s.mean;
const canoe = i => img(`reached-${i + 1}.png`, `Canoe, plank ${i + 1} of 4`, 'reach');

/* Home */
function home(scroll) {
  cleanup(); const done = st.found >= 4, P = 'From the park at the north end to where the water opens into Alamitos Bay. The story moves outward as you walk: land, then water, then open sea.';
  const steps = [['Scan the code','One QR code at the entrance of Marina Vista Park opens the walk on your phone'],['Start walking','Allow location when your phone asks, then follow the path along the water.'],['A word pops up','At each of the 4 stops, a Tongva word pops up.'],['Play the story','Tap AR & Tap “Play the story”.'],['Complete the Ti’at','Collect all the 4 words, complete your canoe and unlock the story']];
  app.innerHTML = `<div class="screen scroll" id="home">
  <section class="hero"><h1>Unlocking<br>Stories!</h1>${img('hero.png','Paddlers in a ti’at on the water','hero-img')}
   <p class="lead">Follow the shore, hear how the Tongva cared for land and sea, and build your own ti’at along the way.</p>
   <div class="pills"><span>4 Stops</span><span>12 min walk</span><span>0.6 miles</span></div>
   <div class="row"><button class="btn" data-a="map">${st.found && !done ? 'Continue your walk' : 'Start your walk'}</button><button class="btn line" data-a="to:how">See how it works</button></div></section>
  <nav class="tabs"><button data-a="to:how" class="on">Walk</button><button data-a="to:route">Route</button><button data-a="to:words">Words</button></nav>
  <section class="white" id="how"><h1>How it works</h1><p>Start at Marina Vista Park and Follow the shore, hear how the Tongva cared for land and sea, and build your own ti’at along the way.</p>${img('canoe-wood.png','A finished wooden canoe','wood')}
   <p class="label">STEPS YOU NEED TO FOLLOW</p><div class="cards steps" tabindex="0" role="group" aria-label="Steps, scroll sideways">${steps.map((s, i) => `<article><b class="num">${i + 1}</b><h3>${s[0]}</h3><p>${s[1]}</p></article>`).join('')}</div><div class="dots">${steps.map((_, i) => `<button data-a="step:${i}" aria-label="Step ${i + 1}" class="${i ? '' : 'on'}"></button>`).join('')}</div></section>
  <section class="cream" id="route"><h1>The Route</h1><p>${P}</p><button class="btn" data-a="map">I’m Here</button>
   <div class="mini">${img('route-water.svg','','mini-water')}<i></i>${STOPS.map((s, i) => `<div class="mstop" style="top:${26 + 91 * i}px"><div><b class="${i ? '' : 'red'}">${s.route[0]}</b><p>${s.route[1]}</p></div><em>0${i + 1}</em></div>`).join('')}</div></section>
  <section class="white words" id="words"><h2>What the words might be</h2><p>${P}</p><div class="planks">${STOPS.map((s, i) => `${i ? img('rope.svg','','rope') : ''}<div class="plank" data-a="story:${i}"><small>STOP ${i + 1}</small><div><span><b>${s.home}</b><i>${s.mean}</i></span><button class="round s" aria-label="Open the ${s.word} story">${img('play.svg')}</button></div></div>`).join('')}</div></section>
  <section class="future" id="future"><h2>A message for the future</h2><p>${P}</p>${done ? message() : img('canoe-outline.svg','','outline') + '<button class="btn pale" disabled>Unlock at the end</button>'}${st.found ? '<button class="restart" data-a="reset">Restart the walk</button>' : ''}</section></div>`;
  const h = $('#home'), secs = ['how', 'route', 'words'].map(i => $('#' + i));
  h.addEventListener('scroll', () => { let k = 0; secs.forEach((s, i) => { if (s.offsetTop - $('.tabs').offsetHeight - 40 <= h.scrollTop) k = i; }); if (navTo) { k = tabOf(navTo); clearTimeout(navEnd); navEnd = setTimeout(() => { navTo = null; }, 160); } mark(k); $('.tabs').classList.toggle('stuck', h.scrollTop >= $('.hero').offsetHeight); });
  carousel($('.steps'));
  if (scroll) goTo(scroll, false);
  if (!st.permission) permission();
}
// While a tab tap is scrolling the page, its tab stays lit instead of flickering through the ones passed.
let navTo = null, navEnd; const tabOf = id => Math.max(0, ['how', 'route', 'words', 'future'].indexOf(id) === 3 ? 2 : ['how', 'route', 'words'].indexOf(id)); const mark = k => document.querySelectorAll('.tabs button').forEach((t, i) => { t.classList.toggle('on', i === k); if (i === k) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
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
function story(i) { $('.dim')?.remove(); hush(); const s = STOPS[i]; overlay(`<div class="story" role="dialog" aria-modal="true"><header><span class="label">STOP ${i + 1} OF 4</span><button class="x" data-a="close" aria-label="Close">${img('close.svg')}</button></header><p class="mean">${bar(s)}</p><div class="head"><h1>${s.word}</h1>${round('play-lg.svg', 'Read the story aloud', 'read:' + i)}</div><span class="label">STORY</span>${s.story.map(p => `<p>${p}</p>`).join('')}<span class="label">OTHER STOPS</span><div class="cards o">${STOPS.map((o, k) => k === i ? '' : `<article data-a="story:${k}"><h3>${o.word}</h3><p>${o.mean}</p></article>`).join('')}</div></div>`); }
const message = () => `<div class="final"><h3>The Story of the Changing Shoreline</h3>${img('canoe-orange.svg','Completed canoe')}<small>HISTORY AS THE WAY FORWARD</small><p>Marine Stadium is a man-made venue. When it was carved into the coast, it changed how the water moves, and how the sea meets the land. Long before that, the Tongva lived here through rising and falling seas. They respected the land and let the water behave as it should, building their lives around its rhythms instead of against them. Today, rising sea levels threaten our coast again.</p><p><em>Unlocking Stories</em> asks us to look back at what the Tongva did, so we can use the land wisely in the future and protect what we have. With LA28 bringing the Olympic and Paralympic Games to this very water, now is the moment to learn from the people who cared for it first.</p><button class="btn black" data-a="share">Share the Canoe</button></div>`;
// Opens the home page at its last section, with the message unlocking in view.
function final() { cleanup(); home(); const f = $('#future'); f.classList.add('unlocking'); goTo('future', false); }

/* Map */
const Y = [125, 346, 560, 774];
function mapHtml(i) { return `<div class="screen mapscreen">${backBtn}<div class="mapwrap"><div class="map"><div class="grid">${'<i></i>'.repeat(40)}</div>${img('park.svg','','park')}<div class="road"></div>${img('water.svg','','water')}${img('path.svg','','path')}${STOPS.map((s, k) => `<div class="spot ${k < i ? 'found' : k === i ? 'next' : ''}" style="top:${Y[k]}px"><div><b>${k < i ? 'You’ve found this spot' : k === i ? 'Head towards this spot' : 'Spot ' + (k + 1)}</b>${k > i ? `<small>${s.ahead}m  ahead</small>` : ''}</div><em>0${k + 1}</em></div>`).join('')}<button class="you" aria-label="You are here">${img('you.svg')}</button></div></div>
  <footer><div><b id="dist"></b><p>Keep walking towards Naples bay</p></div><button class="btn walk" data-a="walk">Simulate walk</button><button class="homebtn" data-a="home">Home</button></footer></div>`; }
let here = 0, skip = null;
function place(i, frac, dist) { const a = i ? Y[i - 1] : 69, f = Math.min(1, Math.max(0, frac)), y = a + (Y[i] - a) * f; const you = $('.you'); if (!you) return; you.style.top = y + 'px'; $('#dist').textContent = `${Math.round(dist)} m away from spot ${i + 1}.`; }
function map() {
  cleanup(); const i = Math.min(st.found, 3); if (st.found >= 4) return final();
  app.innerHTML = mapHtml(i); const s = STOPS[i]; here = 0; place(i, i ? .18 : 0, s.leg);
  $('.you').scrollIntoView({ block: 'center' }); if (skip === i) { place(i, 1, 0); walkLabel(i); }
  if (gpsReady && st.permission !== 'no' && navigator.geolocation) {
    let first; $('#dist').textContent = 'Finding your location…';
    watch = navigator.geolocation.watchPosition(p => { const d = meters({ lat: p.coords.latitude, lng: p.coords.longitude }, s); first ??= Math.max(d, 1); place(i, 1 - d / first, d); if (d > ARRIVE_METERS * 1.5 && skip === i) { skip = null; walkLabel(i); } if (d <= ARRIVE_METERS && skip !== i) reached(i); },
      () => { $('#dist') && ($('#dist').textContent = 'Location unavailable. Try Simulate walk.'); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
}
function walkLabel(i) { const b = $('.walk'); if (b) b.textContent = skip === i ? 'Open this stop' : 'Simulate walk'; }
function walk() { const i = st.found, s = STOPS[i]; if (skip === i) return reached(i); if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; } const b = $('.walk'); b.disabled = true; b.textContent = 'Walking…'; const t0 = performance.now(), base = i ? .18 : 0;
  clearInterval(timer); timer = setInterval(() => { const f = Math.min(1, (performance.now() - t0) / 3500); place(i, base + (1 - base) * f, s.leg * (1 - f)); if (f >= 1) { clearInterval(timer); reached(i); } }, 40); }
function reached(i) { cleanup(); skip = null; const s = STOPS[i]; $('.dim')?.remove(); overlay(`<div class="sheet"><h2>You’ve Reached!</h2><h3>Spot: ${i + 1}</h3>${canoe(i)}<span class="label">THE WORD IS</span><h1>${s.word}</h1><p class="mean">${bar(s)}</p>${s.desc ? `<p>${s.desc}</p>` : ''}<button class="btn" data-a="ar:${i}">Open Camera</button></div>`, 'bottom'); }

/* Camera access, same card as the location one */
function askCamera(i) { const blocked = st.camera === 'denied'; overlay(`<div class="perm" role="dialog" aria-modal="true">${img('camera-ask.svg')}<h3>Allow “Unlocking Stories!”<br>to access your camera?</h3><p>${blocked ? 'Your browser is blocking the camera. Open this site’s settings in your browser, allow the camera, then try again.' : '“Unlocking Stories!” uses your camera to place each story in the world around you. Nothing is recorded, and photos stay on your phone until you share them.'}</p><button class="btn" data-a="cam:always,${i}">${blocked ? 'Try Again' : 'Allow While Using Website'}</button>${blocked ? '' : `<button class="btn line" data-a="cam:once,${i}">Allow Once</button>`}<button class="link" data-a="cam:no,${i}">Don’t Allow</button></div>`); }
function openCamera(i) { if (st.camera === 'always' || camOnce) ar(i, true); else askCamera(i); }

/* Camera and story player */
let P = null;
function ar(i, useCam) {
  cleanup(); const s = STOPS[i], words = s.story.join(' ').split(/\s+/), sail = i === 1; P = { i, words, at: 0, on: false, text: true, t: TIMINGS[i] };
  app.innerHTML = `<div class="screen ar">${backBtn}<video playsinline muted autoplay></video>${sail ? '<canvas class="boat"></canvas>' : ''}<div class="frame">${img('corner-tl.svg','','c tl')}${img('corner-tr.svg','','c tr')}${img('corner-bl.svg','','c bl')}${img('corner-br.svg','','c br')}${img('camera.svg','','cam')}<p class="note" hidden></p>${sail ? '<div class="hint" hidden role="status"><b>Point your camera at the water</b><p>Hold steady and your ti’at will float onto it.</p><i><u></u></i><button class="link" data-a="place" hidden>Place it here</button></div><button class="snap" data-a="snap" aria-label="Take a photo of your ti’at" hidden></button>' : ''}</div><div class="player"><span>Play the Story</span><p class="cap"></p><input type="range" min="0" max="${words.length}" value="0" aria-label="Story position"><div class="ctl">${round('rewind.svg','Back','seek:-12','bare')}${round('volume.svg','Mute the voice','voice')}${round('play-lg.svg','Play','play')}${round('text.svg','Captions','text')}${round('forward.svg','Forward','seek:12','bare')}</div><button class="link fin" data-a="done:${i}">Finish story</button></div></div>`;
  hush(); voice.muted = false; voice.src = src(KEY[i]); voice.load(); voice.ontimeupdate = () => sync(); voice.onended = () => finish();
  $('.player input').addEventListener('input', e => jump(+e.target.value));
  paint(); const mine = token;
  const fail = m => { const n = $('.note'); if (n && mine === token) { n.hidden = false; n.innerHTML = `${m} The story still plays.<br><button class="link" data-a="askcam:${i}">Turn on camera</button>`; } };
  if (!useCam) return fail('Camera is off.');
  if (!navigator.mediaDevices?.getUserMedia) return fail('Camera needs a secure (HTTPS) link.');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } }).then(async x => {
    if (mine !== token) return x.getTracks().forEach(t => t.stop()); stream = x; const v = $('video'); v.srcObject = x; v.play().catch(() => {}); $('.cam').hidden = true; if (sail) float(mine, v);
  }).catch(e => { if (mine !== token) return; if (e.name === 'NotAllowedError') { st.camera = 'denied'; camOnce = false; save(); } fail(e.name === 'NotFoundError' ? 'No camera found.' : 'Camera is blocked.'); });
}
async function float(mine, v) {
  const hint = $('.hint'); hint.hidden = false;
  try { const m = await import('./ar.js'); if (mine !== token) return; const b = await m.startBoat($('canvas.boat'), v, { onPlaced: () => { if (mine !== token) return; hint.hidden = true; $('.snap').hidden = false; }, level: k => { const u = $('.hint u'); if (u) u.style.width = k * 100 + '%'; } });
    if (mine !== token) return b.stop(); boat = b; b.snapshot = () => m.snapshot(v, $('canvas.boat')); setTimeout(() => { const l = $('.hint .link'); if (mine === token && l) l.hidden = false; }, 6000);
  } catch { if (mine === token) hint.innerHTML = '<b>The ti’at couldn’t load</b><p>The story still plays.</p>'; }
}
function snap() { if (!boat) return; st.photo = { src: boat.snapshot(), kind: 'ar' }; save(); const f = document.createElement('div'); f.className = 'flash'; app.append(f); setTimeout(() => f.remove(), 500); const n = $('.note'); n.hidden = false; n.textContent = 'Saved for your story post'; setTimeout(() => { n.hidden = true; }, 1600); }
// Captions keep letters, numbers, full stops and quotes (’ is part of words like ti’at). One entry per spoken word, so timing stays in step.
const plain = w => w.replace(/[^\p{L}\p{M}\p{N}.“”‘’"']+/gu, ' ').trim();
function paint() { const c = $('.cap'); if (!c || !P) return; c.hidden = !P.text; const from = Math.max(0, Math.floor(Math.min(P.at, P.words.length - 1) / 14) * 14), seg = P.words.slice(from, from + 14).map(plain), k = P.at - from; c.innerHTML = `<b>${seg.slice(0, k).filter(Boolean).join(' ')}</b> ${seg.slice(k).filter(Boolean).join(' ')}`; const r = $('.player input'); r.value = P.at; r.style.setProperty('--p', P.at / P.words.length * 100 + '%'); }
function sync() { if (!P) return; let n = P.t.findIndex(t => t > voice.currentTime); if (n < 0) n = P.words.length; if (n !== P.at) { P.at = n; paint(); } }
function jump(n) { if (!P) return; P.at = Math.max(0, Math.min(P.words.length, n)); voice.currentTime = P.t[P.at] ?? Math.max(0, (voice.duration || 0) - .2); paint(); }
function play(on) { P.on = on; const b = $('[data-a=play]'); b.classList.toggle('playing', on); b.setAttribute('aria-label', on ? 'Pause' : 'Play'); if (!on) return voice.pause(); if (voice.ended) voice.currentTime = 0; voice.play().catch(() => play(false)); }
function finish() { if (!P) return; const i = P.i, mine = token; P.at = P.words.length; paint(); play(false); if (boat?.placed) { boat.finish(); setTimeout(() => mine === token && done(i), 2500); } else done(i); }
function done(i) { cleanup(); P = null; if (st.found <= i) { st.found = i + 1; save(); } const s = STOPS[i], last = i === 3; app.innerHTML = mapHtml(i + 1); place(Math.min(i, 3), 1, 0); $('.you').scrollIntoView({ block: 'center' });
  overlay(`<div class="sheet done"><span class="label left">STOP ${i + 1} OF 4</span><div class="art m${i}">${i === 1 ? img('reached-1.png') : ''}</div>${last ? '<h3>Your journey is complete !</h3>' : ''}<div class="wordrow"><h1>${s.word}</h1>${round('volume.svg','Hear the word','word:' + i)}</div><p class="mean soft">${bar(s)}</p>${last ? '' : '<h3>Head to the next spot</h3><p>0.1 miles away</p>'}<div class="row"><button class="btn" data-a="${last ? 'final' : 'map'}">${last ? 'See the final message' : 'Head to next stop'}</button><button class="btn line" data-a="ar:${i}">Replay</button></div></div>`, 'bottom'); if (i !== 1) fetch(s.art).then(r => r.text()).then(t => { const a = $('.art.m' + i); if (a) a.innerHTML = t; }).catch(() => {}); }
/* Share drawer */
const ICON = { whatsapp: '<path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3Z"/><path d="M9 8.2c-.9.6-.8 2 .4 3.7s2.9 2.9 4.3 3c1 .1 1.8-.7 1.8-1.5l-2-1-1 1c-1.2-.5-2-1.3-2.5-2.5l1-1-.9-1.9Z"/>', instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>', facebook: '<circle cx="12" cy="12" r="9"/><path d="M15 8h-1.5c-1 0-1.5.6-1.5 1.5V21M9.5 13H15"/>' };
const APPS = [['whatsapp', 'WhatsApp'], ['instagram', 'Instagram Story'], ['facebook', 'Facebook Story']];
async function share() {
  $('.drawer')?.closest('.dim').remove(); post = null;
  const d = overlay(`<div class="sheet drawer" role="dialog" aria-modal="true"><button class="x" data-a="unshare" aria-label="Close">${img('close.svg')}</button><h2>Share your ti’at</h2><p>Where would you like to share it?</p><div class="preview" aria-label="Your story post"></div><div class="apps">${APPS.map(([k, n]) => `<button data-a="send:${k}" disabled><span class="round"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg></span>${n}</button>`).join('')}</div><label class="link">${st.photo ? 'Change photo' : 'Add your own photo'}<input type="file" accept="image/*" hidden></label>${st.photo ? '<button class="link" data-a="nophoto">Use the illustrated post</button>' : ''}<p class="msg" role="status"></p></div>`, 'bottom');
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

const acts = { back: () => armed ? history.back() : goBack(), step: n => { const c = $('.steps'); c.scrollTo({ left: stepAt(c, +n), behavior: 'smooth' }); }, map, home: () => home(), to: goTo, story: n => story(+n), final, share, send, unshare: () => { $('.drawer')?.closest('.dim').remove(); }, nophoto: () => { delete st.photo; save(); share(); }, walk, snap: () => snap(), place: () => boat?.put(),
  askcam: n => askCamera(+n), cam: v => { const [k, n] = v.split(','); $('.perm')?.closest('.dim').remove(); st.camera = k; camOnce = k === 'once'; if (k !== 'once') save(); if (k !== 'no') { try { window.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); } catch {} } ar(+n, k !== 'no'); }, reset: () => { st.found = 0; skip = null; delete st.photo; save(); home(); },
  perm: v => { st.permission = v; if (v !== 'once') save(); $('.dim')?.remove(); if (v !== 'no' && navigator.geolocation) navigator.geolocation.getCurrentPosition(() => {}, () => {}); },
  close: () => { hush(); $('.dim')?.remove(); }, read: n => { const b = $('[data-a^=read]'); if (!voice.paused) return hush(); b.classList.add('playing'); speak(KEY[n], hush); }, word: n => speak('word-' + KEY[n]),
  ar: n => openCamera(+n), done: n => done(+n), play: () => play(!P.on), seek: n => jump(P.at + +n),
  voice: () => { voice.muted = !voice.muted; const b = $('[data-a=voice]'); b.classList.toggle('off', voice.muted); b.setAttribute('aria-label', voice.muted ? 'Unmute the voice' : 'Mute the voice'); }, text: () => { P.text = !P.text; $('[data-a=text]').classList.toggle('off', !P.text); paint(); } };
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [k, v] = b.dataset.a.split(':'); acts[k]?.(v); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('.drawer')) return acts.unshare(); if (e.key === 'Escape' && $('.dim [data-a=close]')) acts.close(); });
home();
