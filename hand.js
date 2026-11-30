// Stop 1: finds a hand in the camera picture (MediaPipe, on the device) and rests three acorns on the palm.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
const BASE = new URL('./vendor/mediapipe/', import.meta.url).href, HOLD = 450, LOST = 700;
let tracker;
// Loaded once and kept. Called early from the "You've reached" popup so the camera screen is ready sooner.
export function preload() {
  return tracker ??= (async () => { const { HandLandmarker } = await import('./vendor/mediapipe/vision_bundle.mjs');
    return HandLandmarker.createFromOptions({ wasmLoaderPath: BASE + 'wasm/vision_wasm_internal.js', wasmBinaryPath: BASE + 'wasm/vision_wasm_internal.wasm' }, { baseOptions: { modelAssetPath: BASE + 'hand_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .5, minTrackingConfidence: .5 }); })().catch(e => { tracker = null; throw e; });
}
export async function startHand(canvas, video, { onReady, onPlaced, onSeen, level, floor }) {
  let [hands, gltf] = await Promise.all([preload(), new GLTFLoader().loadAsync('assets/acorn.glb')]);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 1, 0, -4000, 4000); let W = 1, H = 1;
  const size = () => { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; renderer.setSize(W, H, false); cam.right = W; cam.top = H; cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a7a60, 2.4)); const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.position.set(.4, 1, 1.2); scene.add(sun);
  const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3()), dim = box.getSize(new THREE.Vector3()), k = 1 / Math.max(dim.x, dim.y, dim.z);
  // Units inside the rig are palm widths. Each acorn lies on its side, tips turned different ways.
  const rig = new THREE.Group(); rig.visible = false; scene.add(rig);
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sx = sc.getContext('2d'), g = sx.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(30,15,5,.6)'); g.addColorStop(1, 'rgba(30,15,5,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 64, 64); const shadowTex = new THREE.CanvasTexture(sc);
  const acorns = [[-.25, -.14, .5], [.25, -.1, -.6], [.01, .25, 2.5]].map(([x, y, turn], i) => {
    const o = gltf.scene.clone(true); o.traverse(m => { if (m.isMesh) m.material.metalness = 0; }); const s = .5; o.scale.setScalar(s * k); o.position.copy(c).multiplyScalar(-s * k);
    const tip = new THREE.Group(); tip.add(o); const a = new THREE.Group(); a.add(tip); a.position.set(x, y, .2); a.rotation.z = turn; rig.add(a);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(.56, .5), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); sh.position.set(x, y, .01); sh.renderOrder = -1; rig.add(sh); return { a, tip, sh, i };
  });
  let dead = false, raf, placed = false, since = 0, born = 0, lastSeen = -1e9, lastRun = 0, last = performance.now(), prev = last, vis = 0, seenState = null, stamp = -1, manual = false, size0 = 100, wob = 0;
  const pos = new THREE.Vector3(), tp = new THREE.Vector3(), q = new THREE.Quaternion(), tq = new THREE.Quaternion(), m4 = new THREE.Matrix4(), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(); let tsize = 100;
  const put = now => { placed = true; born = now; pos.copy(tp); q.copy(tq); size0 = tsize; onPlaced?.(); };
  function read(now) {
    if (manual || now - lastRun < 40 || !hands || video.readyState < 2 || !video.videoWidth || !video.videoHeight || video.currentTime === stamp) return; const gap = Math.min(300, now - lastRun); lastRun = now; stamp = video.currentTime;
    let r; try { r = hands.detectForVideo(video, now); } catch { hands = null; tracker?.then(t => { try { t.close(); } catch {} }).catch(() => {}); tracker = null; preload().then(t => { if (!dead) hands = t; }).catch(() => {}); return; } // a failed tracker can't be reused: start a new one
    const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(W / vw, H / vh), X = l => l.x * vw * s + (W - vw * s) / 2, Y = l => H - (l.y * vh * s + (H - vh * s) / 2);
    // Only a palm the person can see counts: on screen and above the story panel. With two, keep the nearest to the last one.
    // The middle of the palm sits between the knuckles and the wrist.
    const mid = [5, 9, 13, 17], at = (l, f) => mid.reduce((t, j) => t + f(l[j]), 0) / 4 * .64 + f(l[0]) * .36, low = H - (floor?.() ?? H); let best = -1, score = Infinity; (r.landmarks || []).forEach((l, i) => { const x = at(l, X), y = at(l, Y); if (x < W * .06 || x > W * .94 || y > H || y < low) return; const d = placed ? Math.hypot(x - tp.x, y - tp.y) : Math.hypot(x - W / 2, y - (H + low) / 2); if (d < score) { score = d; best = i; } });
    const p = r.landmarks?.[best], w = r.worldLandmarks?.[best]; if (!p || !w) { since = Math.max(0, since - gap); if (!placed) level?.(since / HOLD); return; }
    lastSeen = now; tp.set(at(p, X), at(p, Y), 0); const d = (a, b) => Math.hypot(X(p[a]) - X(p[b]), Y(p[a]) - Y(p[b])); tsize = Math.max(d(5, 17), d(0, 9) * .78);
    u.set(w[17].x - w[5].x, -(w[17].y - w[5].y), -(w[17].z - w[5].z)); v.set(w[9].x - w[0].x, -(w[9].y - w[0].y), -(w[9].z - w[0].z)).normalize(); n.crossVectors(u, v).normalize(); if (n.z < 0) n.negate(); u.crossVectors(v, n).normalize(); m4.makeBasis(u, v, n); tq.setFromRotationMatrix(m4);
    if (!placed) { since += gap; level?.(Math.min(1, since / HOLD)); if (since >= HOLD) put(now); }
  }
  const bounce = t => t < .55 ? 1 - (t / .55) ** 2 : t < .85 ? .16 * (1 - ((t - .7) / .15) ** 2) : t < 1 ? .04 * (1 - ((t - .925) / .075) ** 2) : 0;
  function frame(now) { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; read(now);
    if (placed) { const here = manual || now - lastSeen < LOST; if (here !== seenState) { seenState = here; onSeen?.(here); } const e = 1 - Math.exp(-dt * 16), ox = pos.x; pos.lerp(tp, e); q.slerp(tq, 1 - Math.exp(-dt * 11)); size0 += (tsize - size0) * e; vis += ((here ? 1 : 0) - vis) * (1 - Math.exp(-dt * 10));
      wob += (THREE.MathUtils.clamp((pos.x - ox) / Math.max(size0, 1) * 6, -.5, .5) - wob) * (1 - Math.exp(-dt * 7));
      rig.visible = vis > .02; rig.position.copy(pos); rig.quaternion.copy(q); rig.scale.setScalar(Math.max(.001, size0 * vis));
      for (const { a, tip, sh, i } of acorns) { const t = THREE.MathUtils.clamp(((now - born) / 1000 - i * .18) / .8, 0, 1), h = bounce(t); a.visible = sh.visible = t > 0; a.position.z = .2 + h * 1.6; tip.rotation.set(-.18, wob * 1.2, wob * .5); sh.material.opacity = 1 - Math.min(.8, h); sh.scale.setScalar(1 + h * .5); } }
    renderer.render(scene, cam); }
  raf = requestAnimationFrame(frame); onReady?.();
  return { placed: false, finish() {}, put() { if (placed) return; manual = true; tp.set(W / 2, H - (floor?.() ?? H * .7) * .62, 0); tq.setFromEuler(new THREE.Euler(-.35, 0, 0)); tsize = W * .34; put(performance.now()); },
    get state() { return { placed, x: pos.x, y: pos.y, size: size0, vis, w: W, h: H }; },
    stop() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); renderer.dispose(); } };
}
