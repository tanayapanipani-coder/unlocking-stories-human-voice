// Stop 1: finds a hand in the camera picture (MediaPipe, on the device). One acorn lands on the palm, then more fall from the top to be caught.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
const BASE = new URL('./vendor/mediapipe/', import.meta.url).href, HOLD = 250, LOST = 700, SIZE = .44;
// Where caught acorns rest, in palm widths: one in the middle, a ring around it, then a small heap.
const SLOTS = [[0, 0, 0], ...[0, 1, 2, 3, 4].map(i => [Math.cos(i * 1.257 + .5) * .39, Math.sin(i * 1.257 + .5) * .36, 0]), ...[0, 1, 2].map(i => [Math.cos(i * 2.094 + 1.1) * .2, Math.sin(i * 2.094 + 1.1) * .19, .3]), [0, 0, .56]];
let tracker;
// Loaded once and kept. Called early from the "You've reached" popup so the camera screen is ready sooner.
export function preload() {
  return tracker ??= (async () => { const { HandLandmarker } = await import('./vendor/mediapipe/vision_bundle.mjs');
    return HandLandmarker.createFromOptions({ wasmLoaderPath: BASE + 'wasm/vision_wasm_internal.js', wasmBinaryPath: BASE + 'wasm/vision_wasm_internal.wasm' }, { baseOptions: { modelAssetPath: BASE + 'hand_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .4, minHandPresenceConfidence: .4, minTrackingConfidence: .4 }); })().catch(e => { tracker = null; throw e; });
}
export async function startHand(canvas, video, { onReady, onPlaced, onSeen, onDrop, onCatch, onMiss, onLow, level, floor, every = 5, hang = .9, gravity = 9.81, speed = 1, palm = .08 }) {
  let [hands, gltf] = await Promise.all([preload(), new GLTFLoader().loadAsync('assets/acorn.glb')]);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 1, 0, -4000, 4000); let W = 1, H = 1;
  const size = () => { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; renderer.setSize(W, H, false); cam.right = W; cam.top = H; cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a7a60, 2.4)); const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.set(.4, 1, 1.2); scene.add(sun);
  const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3()), dim = box.getSize(new THREE.Vector3()), k = 1 / Math.max(dim.x, dim.y, dim.z);
  // Units inside the rig are palm widths.
  const rig = new THREE.Group(); rig.visible = false; scene.add(rig);
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sx = sc.getContext('2d'), g = sx.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(30,15,5,.6)'); g.addColorStop(1, 'rgba(30,15,5,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 64, 64); const shadowTex = new THREE.CanvasTexture(sc);
  const make = turn => { const mats = [], o = gltf.scene.clone(true); o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.metalness = 0; mats.push(m.material); } }); o.scale.setScalar(k); o.position.copy(c).multiplyScalar(-k); const tip = new THREE.Group(); tip.add(o); const a = new THREE.Group(); a.add(tip); return { a, tip, mats, turn }; };
  const held = [], falling = [];
  const settle = it => { const i = held.length, [x, y, z] = SLOTS[i]; Object.assign(it, { slot: new THREE.Vector3(x, y, .18 + z), t: 0 }); if (!z) { it.sh = new THREE.Mesh(new THREE.PlaneGeometry(.5, .45), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); it.sh.position.set(x, y, .01); it.sh.renderOrder = -1; rig.add(it.sh); } rig.add(it.a); held.push(it); };
  const forget = it => { scene.remove(it.a); it.mats.forEach(m => m.dispose()); };
  let under = false, move, moveOn, dead = false, raf, placed = false, since = 0, born = 0, lastSeen = -1e9, lastRun = 0, last = performance.now(), prev = last, vis = 0, seenState = null, stamp = -1, manual = false, size0 = 100, wob = 0;
  const pos = new THREE.Vector3(), tp = new THREE.Vector3(), q = new THREE.Quaternion(), tq = new THREE.Quaternion(), m4 = new THREE.Matrix4(), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(); let tsize = 100;
  let wait = 0, lastX = .5;
  const put = now => { placed = true; born = now; pos.copy(tp); q.copy(tq); size0 = tsize; const it = make(.5); it.a.position.set(0, 0, 1.8); it.a.scale.setScalar(SIZE); settle(it); it.first = true; onPlaced?.(); };
  const drop = () => { let x; do x = .2 + Math.random() * .6; while (Math.abs(x - lastX) < .15); lastX = x; const it = make(Math.random() * 6.3), s = fallSize(); Object.assign(it, { age: 0, x0: x * W, y: H - s * .62, tau: -hang, sway: Math.random() * 6.3, spin: (Math.random() < .5 ? -1 : 1) * (.35 + Math.random() * .4), seen: false }); it.a.position.set(it.x0, it.y, 900); it.a.scale.setScalar(.001); it.s = s; scene.add(it.a); falling.push(it); onDrop?.(falling.length); };
  const fallSize = () => THREE.MathUtils.clamp(size0, 70, 190) * SIZE, room = () => floor?.() ?? H;
  function read(now) {
    if (manual || now - lastRun < 40 || !hands || video.readyState < 2 || !video.videoWidth || !video.videoHeight || video.currentTime === stamp) return; const gap = Math.min(300, now - lastRun); lastRun = now; stamp = video.currentTime;
    let r; try { r = hands.detectForVideo(video, now); } catch { hands = null; tracker?.then(t => { try { t.close(); } catch {} }).catch(() => {}); tracker = null; preload().then(t => { if (!dead) hands = t; }).catch(() => {}); return; } // a failed tracker can't be reused: start a new one
    const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(W / vw, H / vh), X = l => l.x * vw * s + (W - vw * s) / 2, Y = l => H - (l.y * vh * s + (H - vh * s) / 2);
    // Only a palm the person can see counts: on screen and above the story panel. With two, keep the nearest to the last one.
    // The middle of the palm sits between the knuckles and the wrist.
    const mid = [5, 9, 13, 17], at = (l, f) => mid.reduce((t, j) => t + f(l[j]), 0) / 4 * .64 + f(l[0]) * .36, low = H - (floor?.() ?? H); let best = -1, score = Infinity; (r.landmarks || []).forEach((l, i) => { const x = at(l, X), y = at(l, Y); if (x < W * .06 || x > W * .94 || y > H || y < low) return; const d = placed ? Math.hypot(x - tp.x, y - tp.y) : Math.hypot(x - W / 2, y - (H + low) / 2); if (d < score) { score = d; best = i; } });
    const hid = best < 0 && (r.landmarks || []).some(l => at(l, Y) < low); if (!placed && hid !== under) { under = hid; onLow?.(hid); }
    const p = r.landmarks?.[best], w = r.worldLandmarks?.[best]; if (!p || !w) { since = Math.max(0, since - gap); if (!placed) level?.(since / HOLD); return; }
    lastSeen = now; tp.set(at(p, X), at(p, Y), 0); const d = (a, b) => Math.hypot(X(p[a]) - X(p[b]), Y(p[a]) - Y(p[b])); tsize = Math.max(d(5, 17), d(0, 9) * .78);
    u.set(w[17].x - w[5].x, -(w[17].y - w[5].y), -(w[17].z - w[5].z)); v.set(w[9].x - w[0].x, -(w[9].y - w[0].y), -(w[9].z - w[0].z)).normalize(); n.crossVectors(u, v).normalize(); if (n.z < 0) n.negate(); u.crossVectors(v, n).normalize(); m4.makeBasis(u, v, n); tq.setFromRotationMatrix(m4);
    if (!placed) { since += gap; level?.(Math.min(1, since / HOLD)); if (since >= HOLD) put(now); }
  }
  const bounce = t => t < .55 ? 1 - (t / .55) ** 2 : t < .85 ? .16 * (1 - ((t - .7) / .15) ** 2) : t < 1 ? .04 * (1 - ((t - .925) / .075) ** 2) : 0;
  function frame(now) { if (dead) return; raf = requestAnimationFrame(frame); const real = Math.min(2, Math.max(0, now - last) / 1000), dt = Math.min(.05, real); last = now; read(now);
    if (placed) { const here = manual || now - lastSeen < LOST; if (here !== seenState) { seenState = here; onSeen?.(here); } const e = 1 - Math.exp(-dt * 16), ox = pos.x; pos.lerp(tp, e); q.slerp(tq, 1 - Math.exp(-dt * 11)); size0 += (tsize - size0) * e; vis += ((here ? 1 : 0) - vis) * (1 - Math.exp(-dt * 10));
      wob += (THREE.MathUtils.clamp((pos.x - ox) / Math.max(size0, 1) * 6, -.5, .5) - wob) * (1 - Math.exp(-dt * 7));
      rig.visible = vis > .02; rig.position.copy(pos); rig.quaternion.copy(q); rig.scale.setScalar(Math.max(.001, size0 * vis)); rig.updateMatrixWorld(true);
      for (const it of held) { it.t += dt; if (it.first) { const h = bounce(Math.min(1, it.t / .42)); it.a.position.set(0, 0, it.slot.z + h * 1.6); it.a.rotation.z = it.turn; } else { const f = 1 - Math.exp(-dt * 9); it.a.position.lerp(it.slot, f); it.a.scale.lerp(new THREE.Vector3(SIZE, SIZE, SIZE), f); it.a.rotation.x *= 1 - f; it.a.rotation.y *= 1 - f; const hop = Math.max(0, .12 * Math.sin(Math.min(1, it.t / .35) * Math.PI)); it.tip.position.z = hop; } it.tip.rotation.set(-.18, wob * 1.2, wob * .5); if (it.sh) it.sh.material.opacity = Math.min(1, it.t / .5); }
      // A new acorn every few seconds while the hand is there and has room for it.
      if (here && held.length + falling.length < SLOTS.length) { wait += real; if (wait >= every) { wait -= every; drop(); } }
      // Each acorn hangs at the top for a moment, then drops under real gravity (speed plays the fall slower or faster than life). Pixels per metre come from the visitor's own
      // palm (about 8 cm across), so the fall looks right at their distance. The path since the last frame is checked, so a fast
      // acorn can't pass through the hand between frames.
      const perMetre = THREE.MathUtils.clamp(size0, 70, 190) / palm;
      for (let i = falling.length - 1; i >= 0; i--) { const it = falling[i], from = it.y; it.age += real; it.tau += real; it.y0 ??= it.y; it.a.scale.setScalar(it.s * Math.min(1, it.age / .22));
        if (it.tau < 0) { it.a.position.set(it.x0, it.y0, 900); it.a.rotation.set(0, 0, it.turn + Math.sin(it.age * 9) * .16); continue; }
        if (it.g == null) it.g = gravity * speed * speed * perMetre; it.y = it.y0 - .5 * it.g * it.tau * it.tau; it.a.position.set(it.x0, it.y, 900); it.a.rotation.z = it.turn + it.tau * it.spin * 6;
        const dx = it.x0 - pos.x, reach = size0 * .62 + it.s * .25, lo = pos.y - size0 * .25, hi = pos.y + size0 * .35;
        if (here && vis > .6 && Math.abs(dx) < reach && from >= lo && it.y <= hi && held.length < SLOTS.length) { falling.splice(i, 1); it.mats.forEach(m => { m.opacity = 1; }); it.a.position.y = pos.y + size0 * .1; const sc = it.s / rig.scale.x; scene.remove(it.a); rig.worldToLocal(it.a.position); it.a.position.z = .5; it.a.scale.setScalar(sc); it.turn = it.a.rotation.z; settle(it); if (navigator.userActivation?.hasBeenActive) try { navigator.vibrate?.(25); } catch {} onCatch?.(held.length); continue; }
        // Missed: fade out over the last stretch, still falling.
        const down = (H - it.y) / room(); if (down > .7) { it.mats.forEach(m => { m.transparent = true; m.opacity = Math.max(0, 1 - (down - .7) / .3); }); if (!it.missed) { it.missed = true; onMiss?.(); } } if (down > 1.05) { forget(it); falling.splice(i, 1); } } }
    renderer.render(scene, cam); }
  raf = requestAnimationFrame(frame); onReady?.();
  return { placed: false, finish() {}, put() { if (placed) return; manual = true; tp.set(W / 2, H - (floor?.() ?? H * .7) * .62, 0); tq.setFromEuler(new THREE.Euler(-.35, 0, 0)); tsize = W * .3; put(performance.now());
      // Without a hand, dragging on the picture moves the acorns instead.
      const area = canvas.parentElement, f = area.querySelector('.frame'); if (f) f.style.touchAction = 'none'; move = e => { if (e.target.closest?.('.player, .back') || (e.pointerType === 'mouse' && !e.buttons)) return; const r = canvas.getBoundingClientRect(); tp.set(THREE.MathUtils.clamp((e.clientX - r.left) * W / r.width, W * .1, W * .9), H - THREE.MathUtils.clamp((e.clientY - r.top) * H / r.height, 60, room() - 30), 0); }; moveOn = area; area.addEventListener('pointerdown', move); area.addEventListener('pointermove', move); },
    get state() { return { placed, manual, x: pos.x, y: pos.y, size: size0, vis, w: W, h: H, held: held.length, falling: falling.map(f => ({ x: f.a.position.x, y: H - f.y, age: f.age, tau: f.tau, o: f.mats[0].opacity })) }; },
    stop() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); if (moveOn) { moveOn.removeEventListener('pointerdown', move); moveOn.removeEventListener('pointermove', move); } falling.forEach(forget); held.forEach(h => h.mats.forEach(m => m.dispose())); renderer.dispose(); } };
}
