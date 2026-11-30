// Ti'at on the water (stop 2): camera-frame water check, then a three.js boat held in place with the phone's motion sensors.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
const LEN = 3.63, EYE = 1.6, DRAFT = .209, WATER = .42, HOLD = 900;

// Share of the lower frame that looks like water: blue, green or grey, not warm, not black or blown out, moving a little.
export function waterScore(px, prev, w, h) {
  let n = 0, wet = 0, moving = 0;
  for (let y = Math.floor(h * .4); y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2], l = (r + g + b) / 3; n++;
    const teal = b > r + 6 && b + g > 2 * r + 14, green = g > r + 8 && b > r - 4 && b > g * .72;
    if (l > 22 && l < 238 && (teal || green)) wet++;
    if (prev && Math.abs(l - (prev[i] + prev[i + 1] + prev[i + 2]) / 3) > 4) moving++;
  }
  return { wet: wet / n, moving: moving / n };
}

export async function startBoat(canvas, video, { onPlaced, level }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .05, 120); cam.position.y = EYE;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x5f7f8f, 2.2)); const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.position.set(3, 6, 2); scene.add(sun);
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), below = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const size = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);

  const rig = new THREE.Group(), hull = new THREE.Group(), mirror = new THREE.Group(); rig.add(hull, mirror); rig.visible = false; scene.add(rig);
  let dead = false, placed = false, finishing = false, raf, speed = 0, theta = 0, t = 0, heading = 0;
  const anchor = new THREE.Vector3(); let yaw0 = 0;
  const gltf = await new GLTFLoader().loadAsync('assets/tiat.glb');
  const box = new THREE.Box3().setFromObject(gltf.scene), k = LEN / (box.max.x - box.min.x);
  const fit = (g, planes, alpha) => { const o = g.clone(true); o.scale.multiplyScalar(k); o.position.y = -box.min.y * k - DRAFT; o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.metalness = 0; m.material.clippingPlanes = planes; if (alpha) { m.material.transparent = true; m.material.opacity = alpha; m.material.side = THREE.DoubleSide; m.material.color.multiplyScalar(.55); } } }); return o; };
  hull.add(fit(gltf.scene, [above])); mirror.add(fit(gltf.scene, [below], .28)); mirror.scale.y = -1;

  // Contact shadow, ripples at the hull and a V wake behind it. The bow of the model points along -x.
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, v: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=vec2(position.x,position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t,v;
      void main(){ vec2 q=vec2((p.x+1.5)/1.22,p.y/.24); float d=length(q); float a=0.;
      float shade=.42*smoothstep(1.35,.5,d); float ring=sin(d*13.-t*2.6)*.5+.5; a+=.34*ring*ring*smoothstep(2.4,1.05,d)*smoothstep(.8,1.05,d);
      float s=p.x+2.5; float edge=.1+max(s,0.)*.2; float e=abs(abs(p.y)-edge-.03*sin(s*5.-t*3.)); a+=v*.6*smoothstep(.13,0.,e)*smoothstep(0.,.5,s)*smoothstep(6.6,.8,s);
      float in_=smoothstep(edge,edge*.4,abs(p.y)); a+=v*.22*in_*(sin(s*9.-t*4.+sin(p.y*9.))*.5+.5)*smoothstep(1.6,2.6,s)*smoothstep(6.6,2.4,s);
      float fade=smoothstep(4.5,3.4,abs(p.x))*smoothstep(2.5,1.9,abs(p.y)); a*=fade; shade*=fade; float o=clamp(a+shade,0.,1.); if(o<.004)discard; gl_FragColor=vec4(mix(vec3(.03,.1,.13),vec3(.94,.98,1.),a/max(o,.001)),o); }` }));
  wake.rotation.x = -Math.PI / 2; wake.position.set(1.5, .004, 0); wake.scale.setScalar(LEN / 2.4); wake.position.x *= LEN / 2.4; rig.add(wake);

  // Phone orientation -> camera. Without sensors the camera looks slightly down and stays put.
  const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.2, 0, 0)), target = q0.clone(), eul = new THREE.Euler(), z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), qs = new THREE.Quaternion(), rad = THREE.MathUtils.degToRad;
  let sensor = false;
  const orient = e => { if (e.beta == null || e.gamma == null) return; sensor = true; eul.set(rad(e.beta), rad(e.alpha || 0), -rad(e.gamma), 'YXZ'); target.setFromEuler(eul).multiply(q1).multiply(qs.setFromAxisAngle(z, -rad(screen.orientation?.angle || 0))); };
  addEventListener('deviceorientation', orient); cam.quaternion.copy(q0);

  const dir = new THREE.Vector3();
  function put() { if (placed || dead) return; placed = true; cam.getWorldDirection(dir); yaw0 = Math.atan2(dir.x, dir.z);
    const v = new THREE.Vector3(0, .12, .5).unproject(cam).sub(cam.position).normalize(); const dist = THREE.MathUtils.clamp(v.y < -.05 ? EYE * Math.hypot(v.x, v.z) / -v.y : 9, 6, 9); anchor.set(Math.sin(yaw0) * dist, 0, Math.cos(yaw0) * dist); rig.visible = true; onPlaced?.(); }
  const grid = document.createElement('canvas'); grid.width = 48; grid.height = 64; const gx = grid.getContext('2d', { willReadFrequently: true });
  let prev, seen = 0, lastLook = 0;
  function look(now) { if (placed || now - lastLook < 120 || video.readyState < 2) return; const dt = lastLook ? now - lastLook : 0; lastLook = now; gx.drawImage(video, 0, 0, 48, 64); const px = gx.getImageData(0, 0, 48, 64).data, s = waterScore(px, prev, 48, 64); prev = px;
    cam.getWorldDirection(dir); const aimed = !sensor || dir.y < .05; seen = aimed && s.wet > WATER && s.moving > .02 ? Math.min(HOLD, seen + Math.min(dt, 250)) : Math.max(0, seen - Math.min(dt, 250)); level?.(seen / HOLD); if (seen >= HOLD) put(); }

  // Wide oval course: the boat always travels along its own heading, in view.
  const A = 2.2, B = .8; const course = a => { const f = A * Math.sin(a), r = B * (1 - Math.cos(a)) - B; return [anchor.x + Math.sin(yaw0) * f - Math.cos(yaw0) * r, anchor.z + Math.cos(yaw0) * f + Math.sin(yaw0) * r]; };
  let last = performance.now(), drop = 1;
  function frame(now) { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; cam.quaternion.slerp(target, 1 - Math.exp(-dt * 14)); look(now);
    if (placed) { speed += ((finishing ? 0 : .34) - speed) * (1 - Math.exp(-dt * .7)); const d = Math.hypot(A * Math.cos(theta), B * Math.sin(theta)); theta += speed * dt / Math.max(d, .5);
      const [x, zz] = course(theta), [x2, z2] = course(theta + .03), h = Math.atan2(x2 - x, z2 - zz); let turn = Math.atan2(Math.sin(h - heading), Math.cos(h - heading)); if (drop === 1) { heading = h; turn = 0; } heading += turn * (1 - Math.exp(-dt * 3));
      rig.position.set(x, 0, zz); rig.rotation.y = heading + Math.PI / 2; drop = Math.max(0, drop - dt * 1.1);
      const heave = Math.sin(t * 1.35) * .03 + Math.sin(t * 2.2 + 1) * .012, pitch = Math.sin(t * 1.1 + .6) * .028 + speed * .03, roll = Math.sin(t * .95) * .055 + Math.sin(t * 1.7) * .02 - turn * .25;
      const y = heave + (drop * drop) * .5; hull.position.y = y; hull.rotation.set(roll, 0, -pitch); mirror.position.y = -y; mirror.rotation.set(-roll, 0, pitch);
      wake.material.uniforms.t.value = t; wake.material.uniforms.v.value = Math.min(1, speed / .34) * (1 - drop); }
    renderer.render(scene, cam); }
  raf = requestAnimationFrame(frame);
  return { put, finish() { finishing = true; }, get placed() { return placed; }, get state() { return { x: rig.position.x, z: rig.position.z, speed, roll: hull.rotation.x, y: hull.position.y, heading }; },
    stop() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('deviceorientation', orient); renderer.dispose(); } };
}
// Camera frame plus boat, cropped to a 9:16 story.
export function snapshot(video, canvas) { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = '#2d5a6b'; x.fillRect(0, 0, 720, 1280);
  const cover = (s, w, h) => { if (!w || !h) return; const k = Math.max(720 / w, 1280 / h); x.drawImage(s, 360 - w * k / 2, 640 - h * k / 2, w * k, h * k); };
  // Both layers share the on-screen crop first so the boat stays where the user saw it.
  const sw = canvas.clientWidth, sh = canvas.clientHeight, m = document.createElement('canvas'); m.width = sw * 2; m.height = sh * 2; const y = m.getContext('2d'); const k = Math.max(m.width / (video.videoWidth || 1), m.height / (video.videoHeight || 1));
  if (video.videoWidth) y.drawImage(video, m.width / 2 - video.videoWidth * k / 2, m.height / 2 - video.videoHeight * k / 2, video.videoWidth * k, video.videoHeight * k); y.drawImage(canvas, 0, 0, m.width, m.height); cover(m, m.width, m.height); return c.toDataURL('image/jpeg', .82); }
