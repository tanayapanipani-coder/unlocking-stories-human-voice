// Stop 3: a kelp-covered rock growing out of the corner of the camera view, with clownfish sheltering behind the anemone.
// One draw call for the rock, one per fish, one for the water. The water is its own layer, so its color never touches the models.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
const GREEN = [.11, .52, .42], BLUE = [.06, .25, .56];
// Where each fish rests and the way it comes in, in the rock's own units (x right, y up, z towards the viewer).
// size is its length; face is where it looks while it hovers.
const FISH = [
  { rest: [-.31, -.43, .17], face: [-.8, .05, .6], size: .25, at: 1.6, time: 9, from: [-1.7, .35, .55], via: [-.85, .12, .4] },
  { rest: [.05, -.43, .16], face: [-.9, .1, .35], size: .22, at: 3.6, time: 10, from: [-1.8, -.05, .7], via: [-.8, -.22, .55] },
  { rest: [-.15, -.375, .05], face: [-.6, 0, .8], size: .20, at: 6, time: 10, from: [-1.6, .7, .3], via: [-.7, .3, .3] },
  { rest: [-.41, -.545, .09], face: [-.95, .1, .3], size: .18, at: 8.5, time: 9.5, from: [-1.8, .1, .6], via: [-1, -.2, .45] }];
export const FILES = ['assets/reef.glb?v=35', 'assets/fish.glb?v=35'];
export const preload = () => Promise.all(FILES.map(f => fetch(f))).catch(() => {});

export async function startReef(canvas, { floor, shift = 45 }) {
  const load = new GLTFLoader(), [reefFile, fishFile] = await Promise.all(FILES.map(f => load.loadAsync(f)));
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); let dpr = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(dpr);
  renderer.autoClear = false; const back = new THREE.Scene(), scene = new THREE.Scene(), FOV = 24, DIST = 6, cam = new THREE.PerspectiveCamera(FOV, 1, .5, 30); cam.position.z = DIST;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x77808a, 2.1)); const sun = new THREE.DirectionalLight(0xfff6e6, 2.2); sun.position.set(-1.5, 3, 4); scene.add(sun);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .35 : 1, time = { value: 0 };

  // Water: a see-through layer between the camera picture and the models.
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: time, tint: { value: new THREE.Vector3(...GREEN) }, asp: { value: .5 }, seen: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 p;uniform float t,asp,seen;uniform vec3 tint;
      void main(){ vec2 q=vec2(p.x*asp,p.y); float d=1.-p.y; vec3 c=tint*(1.22-.62*d);
      float a=q.x*24.+q.y*11., b=q.y*27.-q.x*10.; float w=sin(a+t*.5+sin(b*.7+t*.4)*1.3)+sin(b+t*.42+sin(a*.6-t*.3)*1.4); float glint=pow(max(0.,1.-abs(w)*.8),6.)*smoothstep(.75,.0,d)*.11;
      float r=q.x-q.y*.35+.2; float ray=(sin(r*13.+t*.22)*.5+.5)*(sin(r*29.-t*.16)*.5+.5)*smoothstep(1.,.15,d)*.13;
      c+=(glint+ray)*mix(vec3(1.),tint*2.2,.35); gl_FragColor=vec4(c,(.5+.26*d+glint*.5)*seen); }` })); water.frustumCulled = false; back.add(water);

  // Drifting specks give the water depth.
  const N = 36, sp = new Float32Array(N * 3), rnd = new Float32Array(N); for (let i = 0; i < N; i++) { sp.set([Math.random() * 2 - 1, Math.random() * 2 - 1, 0], i * 3); rnd[i] = Math.random(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('r', new THREE.BufferAttribute(rnd, 1));
  const specks = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: time, s: { value: 1 } }, vertexShader: 'attribute float r;uniform float t,s;varying float o;void main(){float y=fract(position.y*.5+.5+t*(.008+r*.012))*2.-1.;gl_Position=vec4(position.x+sin(t*.3+r*40.)*.04,y,0.,1.);gl_PointSize=s*(2.+r*3.5);o=.12+.22*r;}', fragmentShader: 'varying float o;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,o*smoothstep(.5,.1,d));}' })); specks.frustumCulled = false; specks.renderOrder = 1; back.add(specks);

  // Rock: only vertices marked as kelp or tentacle move, by the weights baked into the model.
  const cut = { value: new THREE.Vector2(0, 1) }; const rock = new THREE.Group(); scene.add(rock); const reef = reefFile.scene; rock.add(reef);
  reef.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false; m.material.metalness = 0; m.material.metalnessMap = null; m.material.side = THREE.DoubleSide;
    m.material.onBeforeCompile = s => { s.uniforms.t = time; s.uniforms.k = { value: calm }; s.vertexShader = 'attribute float _kelp;attribute float _anem;uniform float t,k;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wk=_kelp*_kelp*.55+_kelp*.45; vec3 q0=position; float sw=sin(t*.62-q0.y*1.35+q0.x*.8); float s2=sin(t*1.07-q0.y*2.6+q0.x*2.1+1.3);
      transformed.x+=k*wk*(.105*sw+.03*s2); transformed.z+=k*wk*(.05*sin(t*.5-q0.y*1.6+.9)+.02*s2); transformed.y-=k*wk*.03*abs(sw);
      transformed.x+=k*_anem*.016*sin(t*1.25+q0.y*16.+q0.x*9.); transformed.y+=k*_anem*.010*sin(t*1.0+q0.x*17.);`);
      // Beside the story panel the rock dissolves into the water instead of ending in a cut edge.
      s.uniforms.cut = cut; s.fragmentShader = 'uniform vec2 cut;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(smoothstep(cut.x-cut.y,cut.x,gl_FragCoord.y)<fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))+.001) discard;'); }; });

  // Fish: one small mesh each, tails bent in the shader.
  let src; fishFile.scene.traverse(m => { if (m.isMesh) src = m; }); src.geometry.applyMatrix4(src.matrixWorld); src.geometry.computeBoundingBox(); const fb = src.geometry.boundingBox, len = fb.max.z - fb.min.z;
  const V = a => new THREE.Vector3(...a), up = new THREE.Vector3(0, 1, 0), look = new THREE.Matrix4(), tq = new THREE.Quaternion(), tmp = new THREE.Vector3(), ahead = new THREE.Vector3();
  const school = FISH.map((f, i) => { const mat = src.material.clone(), beat = { value: 0 }, bend = { value: 1 }; mat.metalness = 0; mat.metalnessMap = null; mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = s => { s.uniforms.beat = beat; s.uniforms.bend = bend; s.vertexShader = 'uniform float beat,bend;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float tl=smoothstep(.45,-.95,position.z/${(len / 1.9).toFixed(4)}); transformed.x+=bend*.20*tl*tl*sin(beat+position.z*1.5); float fin=smoothstep(.16,.33,abs(position.x)); transformed.z+=bend*.05*fin*sin(beat*.8+1.2);`); }; mat.customProgramCacheKey = () => 'fish';
    const g = new THREE.Group(), o = new THREE.Mesh(src.geometry, mat); o.scale.setScalar(f.size / len); o.frustumCulled = false; g.add(o); g.visible = false; rock.add(g);
    const rest = V(f.rest), path = new THREE.CatmullRomCurve3([V(f.from), V(f.via), V(f.via).lerp(rest, .62).add(new THREE.Vector3(-.03, .05, .04)), rest], false, 'centripetal'); return { f, g, beat, bend, rest, path, face: V(f.face).normalize(), ph: i * 1.9 }; });

  const px = { k: 1 }; let W = 1, H = 1, home = new THREE.Vector3(), S = 1;
  const size = () => { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); const ppu = H / (2 * DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2))), fl = Math.min(floor?.() || H, H); px.k = ppu;
    // Fit the rock to the visible part of the camera view, its base behind the story panel and its right side past the edge.
    S = Math.min(.92 * fl / (1.9 * ppu), .9 * W / (1.36 * ppu) * 1.08); rock.scale.setScalar(S); home.set((W / 2) / ppu - .50 * S, (H / 2 - fl) / ppu + .95 * S - 30 / ppu, 0); water.material.uniforms.asp.value = W / H; specks.material.uniforms.s.value = dpr; cut.value.set((H - fl + 4) * dpr, 34 * dpr); };
  size(); addEventListener('resize', size);

  const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2, out = x => 1 - (1 - x) ** 3, clamp = THREE.MathUtils.clamp;
  let calls = 0, tris = 0, dead = false, raf, last = performance.now(), T = 0, slow = 0, frames = 0;
  function frame(now) { if (dead) return; raf = requestAnimationFrame(frame); const real = Math.min(1, Math.max(0, now - last) / 1000); last = now; T += real; time.value = T;
    // Drop resolution once if this phone can't keep up.
    if (dpr > 1 && T > 2) { slow = slow * .95 + real * .05; if (++frames > 60 && slow > .034) { dpr = 1; renderer.setPixelRatio(1); size(); } }
    const u = water.material.uniforms; u.seen.value = out(clamp(T / 1.8, 0, 1)); const p = clamp(T / shift, 0, 1), e = p * p * (3 - 2 * p); u.tint.value.set(GREEN[0] + (BLUE[0] - GREEN[0]) * e, GREEN[1] + (BLUE[1] - GREEN[1]) * e, GREEN[2] + (BLUE[2] - GREEN[2]) * e);
    const r = 1 - out(clamp((T - .2) / 2.4, 0, 1)); rock.position.set(home.x + r * 1.1 * S, home.y - r * 1.0 * S, 0); rock.rotation.set(0, -.06, -r * .22);
    for (const s of school) { const a = (T - s.f.at) / s.f.time; s.g.visible = a > 0; if (a <= 0) continue; const c = clamp(a, 0, 1), k = ease(Math.pow(c, .85)), settle = clamp((a - .82) / .3, 0, 1), st = settle * settle * (3 - 2 * settle);
      s.path.getPointAt(Math.min(k, 1), tmp); s.path.getPointAt(Math.min(k + .03, 1), ahead); const pace = 1 - st, sway = Math.sin(T * .62 - s.rest.y * 1.35 + s.rest.x * .8);
      const dir = ahead.sub(tmp); if (dir.lengthSq() < 1e-6) dir.copy(s.face); dir.y *= .45; dir.normalize().lerp(s.face, st); dir.x += .10 * st * Math.sin(T * .35 + s.ph); dir.y += .05 * Math.sin(T * .5 + s.ph); dir.normalize();
      // Hovering: a slow bob, carried slightly by the same swell that moves the kelp.
      tmp.y += (.012 + .006 * pace) * Math.sin(T * .9 + s.ph) * calm; tmp.x += st * (.016 * sway + .006 * Math.sin(T * .55 + s.ph * 2)) * calm; tmp.z += st * .008 * Math.sin(T * .43 + s.ph) * calm; s.g.position.copy(tmp);
      look.lookAt(dir, new THREE.Vector3(), up); tq.setFromRotationMatrix(look); if (!s.on) { s.g.quaternion.copy(tq); s.on = true; } else s.g.quaternion.slerp(tq, 1 - Math.exp(-real * 2.6)); s.beat.value += real * (4.2 + 5.5 * pace); s.bend.value = (.45 + .55 * pace) * calm; }
    // Water first, then the models on top of it, so the water color can never tint them.
    renderer.clear(); renderer.render(back, cam); renderer.info.autoReset = false; renderer.render(scene, cam); calls = renderer.info.render.calls; tris = renderer.info.render.triangles; renderer.info.reset(); renderer.info.autoReset = true; }
  raf = requestAnimationFrame(frame);
  return { placed: false, finish() {}, get state() { return { T, tint: water.material.uniforms.tint.value.toArray(), calls, tris, dpr, rock: rock.position.toArray(), S, fish: school.map(s => { const v = s.g.getWorldPosition(new THREE.Vector3()).project(cam); return { vis: s.g.visible, x: Math.round((v.x + 1) / 2 * W), y: Math.round((1 - v.y) / 2 * H) }; }) }; },
    stop() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); [back, scene].forEach(sc => sc.traverse(o => { o.geometry?.dispose(); if (o.material) { for (const k of ['map', 'normalMap', 'roughnessMap']) o.material[k]?.dispose?.(); o.material.dispose(); } })); renderer.dispose(); } };
}
