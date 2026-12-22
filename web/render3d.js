'use strict';
/* STREET CLASH 3D - Three.js renderer / HUD / input / screens.
   Fighters are REAL free 3D model assets (GLB, skinned, textured) with
   retargeted animation clips - see README for sources and licences.
   Game logic lives in game.js (createMatch/stepMatch/cpuInput). */
const params = new URLSearchParams(location.search);
const SNAP = params.get('snap') === '1';
const wx = x => (x - 480) / 55;          // logic x -> world x
const wy = y => (FG_GROUND - y) / 72;   // logic y (feet line) -> world height
let CHARACTERS = DEFAULT_CHARACTERS;

/* ================= THREE setup ================= */
const renderer = new THREE.WebGLRenderer({ antialias:true, preserveDrawingBuffer:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
document.getElementById('gl').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1526);
scene.fog = new THREE.Fog(0x0d1526, 22, 60);
const camera = new THREE.PerspectiveCamera(35, innerWidth/innerHeight, 0.1, 220);
camera.position.set(0, 1.5, 5.4);

/* image-based lighting from a tiny emissive room scene (reflections on PBR materials) */
{
  const envScene = new THREE.Scene();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mk = (color, intensity, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color:new THREE.Color(color).multiplyScalar(intensity) }));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); envScene.add(m);
  };
  mk(0xbfd4ff, 3, 0, 8, 0, 10, 1, 10);        // sky light
  mk(0xff9a4d, 3.2, 9, 3, -4, 1, 5, 6);       // warm neon side
  mk(0x57c8ff, 2.8, -9, 3, -4, 1, 5, 6);     // cool neon side
  mk(0x30364a, 1.4, 0, 2, -10, 14, 6, 1);     // back wall
  mk(0x14161c, 1, 0, -2, 0, 12, 1, 12);       // floor bounce
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
}

scene.add(new THREE.HemisphereLight(0x8fb4e8, 0x1a1410, 0.34));
const fillLight = new THREE.DirectionalLight(0xcfe0ff, 0.18); fillLight.position.set(0, 3, 12); scene.add(fillLight);
const moonLight = new THREE.DirectionalLight(0xdfe9ff, 0.95);
moonLight.position.set(-6, 12, 6);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.left = -10; moonLight.shadow.camera.right = 10;
moonLight.shadow.camera.top = 10; moonLight.shadow.camera.bottom = -4;
moonLight.shadow.bias = -0.0004;
moonLight.shadow.normalBias = 0.02;
scene.add(moonLight);
const rimLight = new THREE.DirectionalLight(0xff9a4d, 0.85);
rimLight.position.set(6, 4, -8);
scene.add(rimLight);
const rimLight2 = new THREE.DirectionalLight(0x6fb7ff, 0.55);
rimLight2.position.set(-7, 3.5, -7);
scene.add(rimLight2);

addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ================= textures ================= */
function canvasTex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
function facadeTexture(base, winColor, litRatio, seed){
  let s = seed || 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for(let i = 0; i < 40; i++) g.fillRect(rnd()*w, rnd()*h, rnd()*30, rnd()*8);
    const cols = 7, rows = 15, cw = w/cols, ch = h/rows;
    for(let x = 0; x < cols; x++) for(let y = 0; y < rows; y++){
      const lit = rnd() < litRatio;
      g.fillStyle = lit ? winColor : 'rgba(10,14,24,0.9)';
      g.globalAlpha = lit ? 0.55 + rnd()*0.45 : 1;
      g.fillRect(x*cw + 5, y*ch + 6, cw - 10, ch - 12);
    }
    g.globalAlpha = 1;
  });
}
function neonTexture(text, color){
  return canvasTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '900 italic 74px "Segoe UI", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 26;
    g.fillStyle = color;
    g.fillText(text, w/2, h/2);
    g.shadowBlur = 8; g.fillStyle = '#ffffff';
    g.globalAlpha = 0.85; g.fillText(text, w/2, h/2);
  });
}
function labelTexture(text, bg, fg){
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, 0, w, 26);
    g.font = '900 44px "Segoe UI", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = fg;
    const words = text.split(' ');
    words.forEach((word, i) => g.fillText(word, w/2, h/2 + (i - (words.length-1)/2) * 52));
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 6; g.strokeRect(8, 8, w-16, h-16);
  });
}
const glowTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
function photoTex(url, srgb){
  const t = new THREE.TextureLoader().load(url);
  if(srgb) t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* ================= stage ================= */
const stage = new THREE.Group(); scene.add(stage);
{
  // photo-textured ground (ambientCG Concrete049, CC0: colour + normal + roughness)
  const gCol = photoTex('assets/tex/ground_color.jpg', true); gCol.repeat.set(10, 6);
  const gNor = photoTex('assets/tex/ground_normal.jpg', false); gNor.repeat.set(10, 6);
  const gRgh = photoTex('assets/tex/ground_rough.jpg', false); gRgh.repeat.set(10, 6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 55),
    new THREE.MeshStandardMaterial({ map:gCol, normalMap:gNor, roughnessMap:gRgh, color:0x3a4048, roughness:1.0, metalness:0.08, envMapIntensity:0.3 }));
  ground.rotation.x = -Math.PI/2; ground.position.z = -7; ground.receiveShadow = true;
  stage.add(ground);
  // fight strip: same concrete, tighter tiling, glossier (damp street sheen)
  const sCol = photoTex('assets/tex/ground_color.jpg', true); sCol.repeat.set(5, 1.4);
  const sNor = photoTex('assets/tex/ground_normal.jpg', false); sNor.repeat.set(5, 1.4);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(32, 7),
    new THREE.MeshStandardMaterial({ map:sCol, normalMap:sNor, color:0x454c57, roughness:0.45, metalness:0.25, envMapIntensity:0.5 }));
  strip.rotation.x = -Math.PI/2; strip.position.set(0, 0.006, 0.7); strip.receiveShadow = true;
  stage.add(strip);
  // puddles (env reflection)
  const pudMat = new THREE.MeshStandardMaterial({ color:0x11161f, roughness:0.05, metalness:0.9, envMapIntensity:1.6 });
  for(const [px, pz, ps] of [[-3.4, 1.9, 1.5], [2.8, 2.3, 1.1], [5.6, 1.2, 0.8], [-6.2, 2.6, 0.9]]){
    const pud = new THREE.Mesh(new THREE.CircleGeometry(ps, 22), pudMat);
    pud.rotation.x = -Math.PI/2; pud.position.set(px, 0.012, pz); pud.receiveShadow = true;
    stage.add(pud);
  }
  // brick texture for near buildings (ambientCG Bricks097, CC0)
  const wCol = photoTex('assets/tex/wall_color.jpg', true);
  const wNor = photoTex('assets/tex/wall_normal.jpg', false);
  const brickMat = new THREE.MeshStandardMaterial({ map:wCol, normalMap:wNor, color:0x6d7178, roughness:0.9, metalness:0.05, envMapIntensity:0.22 });
  const facades = [
    facadeTexture('#1b2338', '#ffd98a', 0.5, 11), facadeTexture('#232030', '#9fd0ff', 0.42, 23),
    facadeTexture('#1a2a33', '#ffb37a', 0.55, 37), facadeTexture('#262038', '#ff9fd0', 0.4, 51)
  ];
  const bpos = [[-13.5,7,-13],[-9,9.5,-14.5],[-4.8,6,-12.5],[0.5,11,-15],[5.6,7.5,-13],[10,10,-14.5],[14.5,6.5,-12.5],
                [-16,8,-7],[16.5,9,-7],[-19,11,-2],[19.5,10,-2]];
  bpos.forEach((p, i) => {
    const hgt = p[1];
    const grp = new THREE.Group();
    const baseH = Math.min(2.6, hgt * 0.4);
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, baseH, 3.4), brickMat);
    base.position.y = baseH/2; base.castShadow = true; grp.add(base);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(4.4, hgt - baseH, 3.4),
      new THREE.MeshStandardMaterial({ map:facades[i % facades.length], roughness:0.85, metalness:0.1, envMapIntensity:0.2 }));
    upper.position.y = baseH + (hgt - baseH)/2; grp.add(upper);
    // rooftop box + water tank silhouette on some buildings
    if(i % 3 === 0){
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.4),
        new THREE.MeshStandardMaterial({ color:0x232833, roughness:0.8 }));
      roof.position.set(0.8, hgt + 0.35, 0); grp.add(roof);
    }
    if(i % 4 === 1){
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 10),
        new THREE.MeshStandardMaterial({ color:0x2c3038, roughness:0.7, metalness:0.3 }));
      tank.position.set(-1.0, hgt + 0.65, 0); grp.add(tank);
    }
    grp.position.set(p[0], 0, p[2]);
    stage.add(grp);
  });
  // neon signs
  const signs = [['CLASH', '#ff5347', -6.4, 4.6, -10.6], ['\u9eba', '#ffb52e', 3.4, 5.4, -11.2],
                 ['NEON', '#57c8ff', 8.6, 3.8, -11.4], ['\u9152\u5834', '#7dff9a', -11.6, 5.2, -9.2]];
  for(const [txt, col, x, y, z] of signs){
    const s = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85),
      new THREE.MeshBasicMaterial({ map:neonTexture(txt, col), transparent:true, side:THREE.DoubleSide }));
    s.position.set(x, y, z); stage.add(s);
    const pl = new THREE.PointLight(new THREE.Color(col), 0.55, 9);
    pl.position.set(x, y, z + 1.2); stage.add(pl);
  }
  // street lamps
  const lampMat = new THREE.MeshStandardMaterial({ color:0x2b303c, roughness:0.5, metalness:0.7 });
  for(const lx of [-7.5, -2.5, 2.5, 7.5]){
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.4, 8), lampMat);
    pole.position.set(lx, 1.7, -2.6); pole.castShadow = true; stage.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshBasicMaterial({ color:0xffd9a0 }));
    bulb.position.set(lx, 3.45, -2.6); stage.add(bulb);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, color:0xffc37a, transparent:true, opacity:0.55, depthWrite:false }));
    spr.scale.set(1.6, 1.6, 1); spr.position.copy(bulb.position); stage.add(spr);
  }
  const lampLight = new THREE.PointLight(0xffc37a, 0.5, 16); lampLight.position.set(0, 3.6, -1.5); stage.add(lampLight);
  // props: crates, barrels, vending machine, hanging lanterns, overhead wires
  const crateMat = new THREE.MeshStandardMaterial({ color:0x6b4a2a, roughness:0.85 });
  const crateMat2 = new THREE.MeshStandardMaterial({ color:0x44586e, roughness:0.7, metalness:0.3 });
  [[-8.6, -1.9, 0.62, crateMat], [-8.0, -1.9, 0.5, crateMat2], [-8.3, -1.9, 0.45, crateMat], [8.8, -1.8, 0.58, crateMat2], [9.4, -1.8, 0.44, crateMat]].forEach(([x, z, s, m]) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), m);
    c.position.set(x, s/2, z); c.rotation.y = x * 0.35; c.castShadow = true; c.receiveShadow = true; stage.add(c);
  });
  const barrelMat = new THREE.MeshStandardMaterial({ color:0x39536b, roughness:0.45, metalness:0.65, envMapIntensity:0.8 });
  const barrelMat2 = new THREE.MeshStandardMaterial({ color:0x6e3535, roughness:0.5, metalness:0.6, envMapIntensity:0.8 });
  [[-9.6, -1.4, barrelMat], [9.9, -1.2, barrelMat2], [-9.0, -1.1, barrelMat2]].forEach(([x, z, m]) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 14), m);
    b.position.set(x, 0.44, z); b.castShadow = true; b.receiveShadow = true; stage.add(b);
  });
  const vend = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.9, 0.7),
    new THREE.MeshStandardMaterial({ color:0x27324a, roughness:0.35, metalness:0.5, envMapIntensity:0.9 }));
  vend.position.set(7.6, 0.95, -2.2); vend.castShadow = true; stage.add(vend);
  const vendFace = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.15),
    new THREE.MeshBasicMaterial({ map:labelTexture('DRINK SHOP', '#bfe9ff', '#0a2a44') }));
  vendFace.position.set(7.6, 1.2, -1.84); stage.add(vendFace);
  const vendLight = new THREE.PointLight(0x9fd8ff, 0.5, 5); vendLight.position.set(7.6, 1.4, -1.2); stage.add(vendLight);
  // hanging lantern string across the back
  const wireMat = new THREE.LineBasicMaterial({ color:0x0c0e14 });
  const wirePts = [];
  for(let i = 0; i <= 24; i++){ const t = i/24; wirePts.push(new THREE.Vector3(-11 + 22*t, 5.6 - Math.sin(t*Math.PI)*0.7, -6.5)); }
  stage.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePts), wireMat));
  const lantCols = [0xff5347, 0xffb52e, 0xff9fd0, 0x7dff9a];
  for(let i = 0; i < 9; i++){
    const t = (i + 0.5) / 9;
    const lx = -11 + 22*t, ly = 5.6 - Math.sin(t*Math.PI)*0.7 - 0.28;
    const lant = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshBasicMaterial({ color:lantCols[i % 4] }));
    lant.scale.y = 0.82; lant.position.set(lx, ly, -6.5); stage.add(lant);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, color:lantCols[i % 4], transparent:true, opacity:0.35, depthWrite:false }));
    spr.scale.set(0.8, 0.8, 1); spr.position.copy(lant.position); stage.add(spr);
  }
  // moon + stars
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32), new THREE.MeshBasicMaterial({ color:0xf4ecd8 }));
  moon.position.set(-11, 10.5, -26); stage.add(moon);
  const starGeo = new THREE.BufferGeometry();
  const sp = [];
  for(let i = 0; i < 260; i++) sp.push((Math.random()-0.5)*90, 6 + Math.random()*22, -24 - Math.random()*18);
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stage.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color:0xaac4ee, size:0.09 })));
  // corner pillars (stage edges)
  for(const sx of [-1, 1]){
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.32),
      new THREE.MeshStandardMaterial({ color:0x1c2230, roughness:0.4, metalness:0.6, emissive:0x2244aa, emissiveIntensity:0.7 }));
    pil.position.set(sx * 8.55, 1.7, -0.4); stage.add(pil);
  }
}

/* ================= procedural fallback model (only if a GLB fails to load) ================= */
function stdMat(color, roughness, metalness){
  return new THREE.MeshStandardMaterial({ color:new THREE.Color(color), roughness:roughness ?? 0.6, metalness:metalness ?? 0.05 });
}
function part(geo, mat, x, y, z){
  const ms = new THREE.Mesh(geo, mat);
  ms.position.set(x || 0, y || 0, z || 0);
  ms.castShadow = true;
  return ms;
}
function buildModel(def){
  const M = { outfit:stdMat(def.color, 0.5, 0.15), pants:stdMat(def.pants || '#26314d', 0.65, 0.05),
    skin:stdMat(def.skin || '#e8b08a', 0.5, 0), hair:stdMat(def.hair || '#20242c', 0.85, 0),
    accent:stdMat(def.accent || '#ffd83d', 0.4, 0.25), dark:stdMat('#14161c', 0.75, 0.1), belt:stdMat('#191b21', 0.55, 0.3) };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); hips.position.y = 0.97; body.add(hips);
  hips.add(part(new THREE.BoxGeometry(0.43, 0.22, 0.27), M.pants, 0, 0, 0));
  const torso = new THREE.Group(); torso.position.y = 0.07; hips.add(torso);
  const chest = part(new THREE.CylinderGeometry(0.208, 0.152, 0.5, 12), M.outfit, 0, 0.3, 0);
  chest.scale.z = 0.8; torso.add(chest);
  torso.add(part(new THREE.BoxGeometry(0.52, 0.16, 0.27), M.outfit, 0, 0.47, 0));
  torso.add(part(new THREE.BoxGeometry(0.44, 0.075, 0.28), M.belt, 0, 0.03, 0));
  torso.add(part(new THREE.BoxGeometry(0.46, 0.09, 0.29), M.accent, 0, 0.38, 0));
  const head = new THREE.Group(); head.position.y = 0.58; torso.add(head);
  head.add(part(new THREE.CylinderGeometry(0.048, 0.052, 0.09, 8), M.skin, 0, 0.0, 0));
  head.add(part(new THREE.SphereGeometry(0.098, 18, 14), M.skin, 0, 0.1, 0));
  const hair = part(new THREE.SphereGeometry(0.104, 18, 14), M.hair, 0, 0.122, -0.013);
  hair.scale.set(1, 0.82, 1); head.add(hair);
  head.add(part(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 14, 1, true), M.accent, 0, 0.148, 0));
  function arm(side){
    const sh = new THREE.Group(); sh.position.set(0.275 * side, 0.46, 0); torso.add(sh);
    sh.add(part(new THREE.SphereGeometry(0.09, 12, 10), M.outfit, 0, 0, 0));
    sh.add(part(new THREE.CylinderGeometry(0.084, 0.075, 0.17, 10), M.outfit, 0, -0.08, 0));
    sh.add(part(new THREE.CylinderGeometry(0.062, 0.056, 0.26, 10), M.skin, 0, -0.21, 0));
    const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
    el.add(part(new THREE.CylinderGeometry(0.057, 0.05, 0.25, 10), M.skin, 0, -0.12, 0));
    el.add(part(new THREE.SphereGeometry(0.078, 12, 10), M.accent, 0, -0.28, 0));
    return { sh, el };
  }
  function leg(side){
    const hip = new THREE.Group(); hip.position.set(0.118 * side, -0.03, 0); hips.add(hip);
    hip.add(part(new THREE.CylinderGeometry(0.092, 0.076, 0.43, 10), M.pants, 0, -0.21, 0));
    const knee = new THREE.Group(); knee.position.y = -0.44; hip.add(knee);
    knee.add(part(new THREE.CylinderGeometry(0.07, 0.059, 0.4, 10), M.pants, 0, -0.2, 0));
    knee.add(part(new THREE.BoxGeometry(0.108, 0.065, 0.27), M.dark, 0, -0.42, 0.055));
    return { hip, knee };
  }
  const aN = arm(-1), aF = arm(1), lN = leg(-1), lF = leg(1);
  scene.add(root);
  return { def, root, body, hips, torso, head, shN:aN.sh, elN:aN.el, shF:aF.sh, elF:aF.el,
           hipN:lN.hip, kneeN:lN.knee, hipF:lF.hip, kneeF:lF.knee, mats:M, isModel:false,
           pose:null, walkPhase:0, anim:null, gltf:null, modelGroup:null, animKey:'' };
}
const POSE_KEYS = ['rootY','rootPitch','rootRoll','hipsY','torsoX','torsoY','torsoZ','headX','headZ',
  'nSX','nSZ','nEX','fSX','fSZ','fEX','nHX','nKX','fHX','fKX','fwd'];
function stancePose(){
  return { rootY:0, rootPitch:0.06, rootRoll:0, hipsY:1, torsoX:0.10, torsoY:-0.22, torsoZ:0, headX:-0.04, headZ:0,
    nSX:-0.95, nSZ:0.18, nEX:-0.85, fSX:-0.62, fSZ:-0.22, fEX:-1.25,
    nHX:-0.22, nKX:0.28, fHX:0.26, fKX:0.34, fwd:0 };
}
function atkExt(f){
  if(!f.attack) return 0;
  const a = f.attack.def, t = f.stateTime;
  if(t < a.startup) return (t / a.startup) * 0.55;
  if(t < a.startup + (a.active || 0)) return 1;
  return Math.max(0, 1 - (t - a.startup - (a.active || 0)) / Math.max(1, a.recovery));
}
function computePose(f, time){
  const p = stancePose();
  const t = f.stateTime || 0;
  const st = f.state;
  const bob = Math.sin(time * 2.3) * 0.016;
  if(st === 'idle' || st === 'win'){ p.rootY = bob; }
  if(st === 'walk'){
    const sw = Math.sin(f._walkPhase || 0) * 0.55;
    p.nHX = sw; p.fHX = -sw; p.nKX = Math.max(0, -sw) * 0.9 + 0.15; p.fKX = Math.max(0, sw) * 0.9 + 0.15;
    p.rootY = Math.abs(Math.cos(f._walkPhase || 0)) * 0.03;
  }
  if(st === 'jump'){ p.nHX = -0.75; p.nKX = 1.25; p.fHX = 0.45; p.fKX = 1.5; p.nSX = -1.5; p.fSX = -0.3; p.rootPitch = -0.06; }
  if(f.crouching || (f.attack && f.attack.crouch)){
    p.hipsY = 0.62; p.nHX = -1.15; p.nKX = 1.7; p.fHX = -0.5; p.fKX = 1.9; p.torsoX = 0.34;
  }
  if(st === 'light' && f.attack){
    const e = atkExt(f);
    if(f.attack.crouch){ p.nHX = -1.5; p.nKX = 0.25; p.hipsY = 0.62; p.torsoX = 0.3; }
    else { p.nSX = -0.95 - 0.62 * e; p.nEX = -0.85 + 0.8 * e; p.torsoY = -0.22 - 0.28 * e; }
  }
  if(st === 'medium' && f.attack){
    const e = atkExt(f);
    if(f.attack.crouch){ p.fHX = -1.35; p.fKX = 0.3; p.hipsY = 0.6; p.torsoX = 0.36; }
    else { p.fSX = -0.62 - 0.95 * e; p.fEX = -1.25 + 1.2 * e; p.torsoY = -0.22 + 0.55 * e; p.torsoX = 0.1 + 0.12 * e; }
  }
  if(st === 'heavy' && f.attack){
    const e = atkExt(f);
    if(f.attack.crouch){ p.nHX = -1.75; p.nKX = 0.12; p.hipsY = 0.66; p.torsoX = 0.28; p.fHX = 0.5; p.fKX = 1.6; }
    else {
      p.nHX = -0.2 - 1.55 * e; p.nKX = 0.3 - 0.22 * e; p.fHX = 0.35 + 0.35 * e; p.fKX = 0.4;
      p.torsoX = 0.1 - 0.22 * e; p.torsoY = -0.22 + 0.4 * e; p.nSX = -0.4; p.fSX = -1.6; p.fEX = -0.4;
      p.rootY = 0.05 * e;
    }
  }
  if(st === 'special' || st === 'super'){
    const a = f.attack ? f.attack.def : { startup:14 };
    const charge = f.stateTime < a.startup ? f.stateTime / a.startup : 0;
    const blast = f.stateTime >= a.startup ? Math.max(0, 1 - (f.stateTime - a.startup) / 12) : 0;
    p.hipsY = 1 - 0.18 * charge;
    p.nSX = -0.3 - 1.25 * blast + 0.5 * charge; p.fSX = -0.3 - 1.25 * blast + 0.5 * charge;
    p.nEX = -0.2 * blast - 1.1 * charge; p.fEX = -0.2 * blast - 1.1 * charge;
    p.torsoX = 0.12 + 0.25 * charge - 0.1 * blast;
    if(st === 'super'){ p.rootPitch = 0.12 * charge; p.nSZ = 0.5 * charge; p.fSZ = -0.5 * charge; }
  }
  if(st === 'impact'){
    const e = atkExt(f);
    p.torsoX = 0.34; p.rootPitch = 0.16; p.nSX = -1.5; p.nEX = -0.15; p.fSX = -0.4; p.fEX = -1.4;
    p.nHX = -0.5 - 0.3 * e; p.fHX = 0.5; p.fwd = 0.34 * e; p.hipsY = 0.9;
  }
  if(st === 'reversal'){
    const sp = Math.min(1, t / 8);
    p.torsoY = -0.22 + sp * 2.4; p.fSX = -1.6; p.fEX = -0.1; p.nSX = -0.5; p.hipsY = 0.85;
  }
  if(st === 'parry'){
    p.nSX = -1.15; p.nSZ = -0.55; p.nEX = -0.5; p.fSX = -1.15; p.fSZ = 0.55; p.fEX = -0.5;
    p.hipsY = 0.88; p.torsoX = 0.2;
    if(f.parrySuccess > 0){ p.rootY = 0.02; p.torsoX = 0.05; }
  }
  if(st === 'rush'){
    const sw = Math.sin(time * 26) * 0.7;
    p.rootPitch = 0.3; p.torsoX = 0.3; p.nHX = sw; p.fHX = -sw; p.nKX = Math.max(0, -sw); p.fKX = Math.max(0, sw);
    p.nSX = -0.2; p.fSX = -0.2; p.nEX = -1.5; p.fEX = -1.5;
  }
  if(st === 'throw'){
    const e = t < 8 ? t / 8 : Math.max(0, 1 - (t - 8) / 14);
    p.nSX = -0.95 - 0.6 * e; p.nEX = -0.3 * e; p.fSX = -0.95 - 0.6 * e; p.fEX = -0.3 * e; p.torsoY = -0.22 + 0.3 * e;
  }
  if(st === 'hit' || st === 'thrown'){
    const d = Math.max(0, 1 - t / 12);
    p.torsoX = 0.1 - 0.42 * d; p.headX = -0.4 * d; p.rootPitch = -0.14 * d;
    p.nSX = -0.4 - 0.5 * d; p.fSX = -0.2 - 0.6 * d; p.nEX = -0.4; p.fEX = -0.5;
    if(st === 'thrown'){ p.nHX = -0.6; p.fHX = 0.6; p.nKX = 0.7; p.fKX = 0.7; }
  }
  if(st === 'block'){ p.nSX = -1.1; p.nEX = -0.55; p.fSX = -0.95; p.fEX = -0.75; p.torsoX = 0.16; p.rootPitch = -0.05; p.hipsY = 0.94; }
  if(st === 'wallsplat'){ p.rootRoll = 0.12; p.nSX = -2.6; p.fSX = -2.7; p.nEX = -0.3; p.fEX = -0.3; p.hipsY = 0.94; p.torsoX = -0.1; }
  if(st === 'down' || st === 'ko'){
    const pr = Math.min(1, t / 9);
    p.rootPitch = -1.5 * pr; p.hipsY = 1 - 0.55 * pr; p.rootY = 0.16 * pr;
    p.nSX = -2.4; p.fSX = -2.2; p.nEX = -0.4; p.fEX = -0.6; p.nHX = -0.3; p.fHX = 0.35; p.headX = 0.3;
  }
  if(st === 'getup'){ const pr = Math.min(1, t / 14); p.hipsY = 0.55 + 0.45 * pr; p.rootPitch = -1.5 * (1 - pr) * 0.4; p.nHX = -1.0 * (1 - pr); p.nKX = 1.6 * (1 - pr); }
  if(st === 'win'){ p.nSX = -2.95; p.nEX = -0.15; p.fSX = -0.5; p.fEX = -1.6; p.rootY = Math.abs(Math.sin(time * 5)) * 0.05; p.torsoY = 0; }
  return p;
}
function applyProceduralPose(view, f, time, rate){
  const target = computePose(f, time);
  if(!view.pose){ view.pose = target; }
  const cur = view.pose;
  const r = rate || 0.5;
  for(const k of POSE_KEYS) cur[k] += (target[k] - cur[k]) * r;
  const v = view;
  v.root.position.y = wy(f.y) + cur.rootY;
  v.body.rotation.x = cur.rootPitch;
  v.body.rotation.z = cur.rootRoll;
  v.hips.position.y = 0.97 * cur.hipsY;
  v.torso.rotation.set(cur.torsoX, cur.torsoY, cur.torsoZ);
  v.head.rotation.set(cur.headX, 0, cur.headZ);
  v.shN.rotation.set(cur.nSX, 0, cur.nSZ); v.elN.rotation.x = cur.nEX;
  v.shF.rotation.set(cur.fSX, 0, cur.fSZ); v.elF.rotation.x = cur.fEX;
  v.hipN.rotation.x = cur.nHX; v.kneeN.rotation.x = cur.nKX;
  v.hipF.rotation.x = cur.fHX; v.kneeF.rotation.x = cur.fKX;
  v._fwd = cur.fwd;
}

/* ================= real model assets: loading + retargeting ================= */
const NEED_CLIPS = ['Fight Idle','Idle','Walk','Walk Backward','Run','Crouch','Jump','Punch','Punch Combo',
  'Front Kick','Roundhouse Kick','Kick','Throw','Push','Block','Hit Front','Hit Back','Knock Down',
  'Death Backward','Get Up From Belly','Cheering'];
const CLIP_FILES = { man:'assets/models/mannequin-man.glb', woman:'assets/models/mannequin-woman.glb',
  combat:'assets/models/combat-clips.glb', action:'assets/models/action-clips.glb' };
const gltfLoader = new THREE.GLTFLoader();
function loadGLB(url){ return new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej)); }
const clipSourceCache = {};   // key -> gltf
const clipsByBody = {};       // body url -> { clipName: AnimationClip }
async function getClipSource(key){
  if(!clipSourceCache[key]) clipSourceCache[key] = await loadGLB(CLIP_FILES[key]);
  return clipSourceCache[key];
}
function firstSkinned(obj){
  let found = null;
  obj.traverse(o => { if(!found && o.isSkinnedMesh) found = o; });
  return found;
}
/* Fast retarget: all assets share the Mixamo-style skeleton and T-pose, so
   clips transfer by copying tracks per bone name. Bone names are matched by
   their core name (the 'mixamorig' prefix is stripped), because the clip
   libraries (combat/action) use plain names ('Hips') while the body models
   use prefixed names ('mixamorig:Hips'). The hips position track is
   converted through world space: the source hips offset from its rest pose
   (in world units) is re-expressed in the target hips' local frame, because
   the Mixamo body models (Michelle/Soldier) store the hips height on the
   local Z axis under a rotated, 0.01-scaled root node, while the clip
   libraries store it on the local Y axis in metres. */
function fastRetarget(bodyScene, srcScene, clip){
  const sanitize = THREE.PropertyBinding.sanitizeNodeName;
  const core = n => sanitize(n).replace(/^mixamorig/i, '').toLowerCase();
  const targetByCore = {};
  const targetRest = {}, sourceRest = {};
  let hipsT = null, hipsS = null;
  bodyScene.traverse(o => { if(o.isBone){ targetByCore[core(o.name)] = o; targetRest[core(o.name)] = o.quaternion.clone(); if(core(o.name) === 'hips') hipsT = o; } });
  srcScene.traverse(o => { if(o.isBone){ sourceRest[core(o.name)] = o.quaternion.clone(); if(core(o.name) === 'hips') hipsS = o; } });
  let conv = null;
  if(hipsT && hipsS && hipsT.parent && hipsS.parent){
    hipsS.updateWorldMatrix(true, false);
    hipsT.updateWorldMatrix(true, false);
    const qS = new THREE.Quaternion(), qT = new THREE.Quaternion();
    const sS = new THREE.Vector3(), sT = new THREE.Vector3();
    hipsS.parent.getWorldQuaternion(qS); hipsS.parent.getWorldScale(sS);
    hipsT.parent.getWorldQuaternion(qT); hipsT.parent.getWorldScale(sT);
    conv = { qS, sS: sS.y, qTi: qT.invert(), sT: sT.y,
             rS: hipsS.position.clone(), rT: hipsT.position.clone() };
  }
  const tracks = [];
  const tmp = new THREE.Vector3();
  for(const tr of clip.tracks){
    const dot = tr.name.lastIndexOf('.');
    if(dot < 0) continue;
    const boneName = tr.name.slice(0, dot), prop = tr.name.slice(dot + 1);
    const tgt = targetByCore[core(boneName)];
    if(!tgt) continue;
    const outName = sanitize(tgt.name) + '.' + prop;
    if(prop === 'position'){
      if(core(boneName) !== 'hips' || !conv) continue;
      const vals = new Float32Array(tr.values);
      for(let i = 0; i < vals.length; i += 3){
        tmp.set(vals[i], vals[i + 1], vals[i + 2])
           .sub(conv.rS).multiplyScalar(conv.sS).applyQuaternion(conv.qS)
           .applyQuaternion(conv.qTi).divideScalar(conv.sT).add(conv.rT);
        vals[i] = tmp.x; vals[i + 1] = tmp.y; vals[i + 2] = tmp.z;
      }
      tracks.push(new THREE.VectorKeyframeTrack(outName, tr.times, vals));
    } else if(prop === 'quaternion'){
      const vals = new Float32Array(tr.values);
      /* Rest-pose delta: the clip libraries use the mannequin convention
         (identity bone rests), while the Mixamo body models carry baked
         axis-conversion rotations in their bone rests. Copying quaternions
         verbatim therefore twists Mixamo bodies into a leaning T-pose.
         Premultiplying by (targetRest x sourceRest^-1) re-expresses the
         track in the target's rest frame; for mannequin targets the factor
         is ~identity, so same-rig transfers are unchanged. */
      const rT = targetRest[core(boneName)], rS = sourceRest[core(boneName)];
      if(rT && rS){
        const m = rT.clone().multiply(rS.clone().invert());
        const q = new THREE.Quaternion();
        for(let i = 0; i < vals.length; i += 4){
          q.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]).premultiply(m);
          vals[i] = q.x; vals[i + 1] = q.y; vals[i + 2] = q.z; vals[i + 3] = q.w;
        }
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(outName, tr.times, vals));
    } else if(prop === 'scale'){
      tracks.push(new THREE.VectorKeyframeTrack(outName, tr.times, new Float32Array(tr.values)));
    }
  }
  if(!tracks.length) return null;
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}
const boneCore = n => THREE.PropertyBinding.sanitizeNodeName(n).replace(/^mixamorig/i, '').toLowerCase();
/* World-frame conversion of the source clip's hips position track into the
   target hips' local frame (see fastRetarget comment). Returns a renamed
   VectorKeyframeTrack or null. */
function convertHipsTrack(bodyScene, srcScene, clip){
  let hipsT = null, hipsS = null, hipsTrack = null;
  bodyScene.traverse(o => { if(o.isBone && boneCore(o.name) === 'hips') hipsT = o; });
  srcScene.traverse(o => { if(o.isBone && boneCore(o.name) === 'hips') hipsS = o; });
  for(const tr of clip.tracks){
    const dot = tr.name.lastIndexOf('.');
    if(dot < 0) continue;
    if(tr.name.slice(dot + 1) === 'position' && boneCore(tr.name.slice(0, dot)) === 'hips') hipsTrack = tr;
  }
  if(!hipsT || !hipsS || !hipsTrack || !hipsT.parent || !hipsS.parent) return null;
  hipsS.updateWorldMatrix(true, false);
  hipsT.updateWorldMatrix(true, false);
  const qS = new THREE.Quaternion(), qT = new THREE.Quaternion();
  const sS = new THREE.Vector3(), sT = new THREE.Vector3();
  hipsS.parent.getWorldQuaternion(qS); hipsS.parent.getWorldScale(sS);
  hipsT.parent.getWorldQuaternion(qT); hipsT.parent.getWorldScale(sT);
  const qTi = qT.invert(), rS = hipsS.position, rT = hipsT.position;
  const vals = new Float32Array(hipsTrack.values);
  const tmp = new THREE.Vector3();
  for(let i = 0; i < vals.length; i += 3){
    tmp.set(vals[i], vals[i + 1], vals[i + 2])
       .sub(rS).multiplyScalar(sS.y).applyQuaternion(qS)
       .applyQuaternion(qTi).divideScalar(sT.y).add(rT);
    vals[i] = tmp.x; vals[i + 1] = tmp.y; vals[i + 2] = tmp.z;
  }
  return new THREE.VectorKeyframeTrack(
    THREE.PropertyBinding.sanitizeNodeName(hipsT.name) + '.position', hipsTrack.times, vals);
}
/* Primary retarget: THREE.SkeletonUtils.retargetClip bakes the clip in
   world space, which handles the Mixamo bodies' baked axis-conversion bone
   rests correctly (the per-bone delta in fastRetarget cannot). Its hip
   position track is replaced by convertHipsTrack (verified against the
   working Soldier control). Falls back to fastRetarget on any failure. */
function retargetWithUtils(bodyScene, srcScene, clip){
  try {
    if(!THREE.SkeletonUtils) return null;
    const tgtMesh = firstSkinned(bodyScene), srcMesh = firstSkinned(srcScene);
    if(!tgtMesh || !srcMesh) return null;
    const srcByCore = {};
    srcScene.traverse(o => { if(o.isBone) srcByCore[boneCore(o.name)] = o.name; });
    const names = {};
    let hipSrc = null;
    bodyScene.traverse(o => {
      if(!o.isBone) return;
      const s = srcByCore[boneCore(o.name)];
      if(s && s !== o.name) names[o.name] = s;
      if(boneCore(o.name) === 'hips') hipSrc = (s || o.name);
    });
    const baked = THREE.SkeletonUtils.retargetClip(tgtMesh, srcMesh, clip,
      { fps: 30, names, hip: hipSrc, preservePosition: true, preserveMatrix: true });
    if(!baked || !baked.tracks.length) return null;
    const sanitize = THREE.PropertyBinding.sanitizeNodeName;
    const tracks = [];
    for(const tr of baked.tracks){
      const m = /^\.bones\[(.+)\]\.(quaternion|position)$/.exec(tr.name);
      if(!m) continue;
      if(m[2] === 'position') continue;   // replaced below
      tracks.push(new THREE.QuaternionKeyframeTrack(sanitize(m[1]) + '.quaternion', tr.times, tr.values));
    }
    if(!tracks.length) return null;
    const hipTr = convertHipsTrack(bodyScene, srcScene, clip);
    if(hipTr) tracks.push(hipTr);
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  } catch(e){
    console.warn('retargetClip failed for', clip.name, e);
    return null;
  }
}
/* World-space retarget: sample the source clip on a CLONE of the source
   scene, record every bone's world orientation, then apply the source's
   world-space delta-from-rest to the target skeleton's world rest and
   solve the target local rotations top-down. This is the correct transfer
   when the rigs' LOCAL bone conventions differ: the clip libraries use
   identity rests with bones along +X, while the Mixamo body exports bake
   axis conversions into their rests (Michelle: hips -90deg about X,
   shoulders heavily rotated, bones along +Y; Soldier: yet another set).
   fastRetarget's per-bone local premultiply (targetRest x sourceRest^-1)
   cannot express that frame change, which is what produced the zombie
   arms (Michelle) and the raised arm (Soldier). For mannequin targets
   (same rig as the sources) the world transfer reduces to the source pose
   itself, matching the working control case. Falls back to fastRetarget
   on any failure. */
function collectBones(rootObj){
  const mesh = firstSkinned(rootObj);
  const map = {};
  if(mesh && mesh.skeleton && mesh.skeleton.bones.length){
    for(const b of mesh.skeleton.bones) map[boneCore(b.name)] = b;
  }
  if(!Object.keys(map).length) rootObj.traverse(o => { if(o.isBone) map[boneCore(o.name)] = o; });
  return map;
}
function boneDepth(o){ let d = 0; for(let p = o.parent; p; p = p.parent) d++; return d; }
/* Facing direction of a skeleton at rest, in its own scene frame:
   forward = right x up, with right = LeftArm - RightArm joint positions
   and up = Head - Hips. Mannequin and Michelle face +Z; Soldier faces
   -Z (his whole rig is rotated 180deg about Y relative to the others,
   which is also why his Left bones sit at negative X). Returns the
   signed angle about Y from +Z, or 0 when it cannot be determined. */
function skeletonYaw(sceneObj){
  const bones = collectBones(sceneObj);
  const need = ['hips', 'head', 'leftarm', 'rightarm'];
  if(need.some(k => !bones[k])) return 0;
  sceneObj.updateMatrixWorld(true);
  const P = k => bones[k].getWorldPosition(new THREE.Vector3());
  const right = P('leftarm').sub(P('rightarm'));
  const up = P('head').sub(P('hips'));
  const fwd = new THREE.Vector3().crossVectors(right, up);
  fwd.y = 0;
  if(fwd.lengthSq() < 1e-8) return 0;
  fwd.normalize();
  return Math.atan2(fwd.x, fwd.z);
}
/* Sampled world orientations of a source clip, cached per clip object:
   the samples do not depend on the target body, so the (comparatively
   expensive) clone+mixer sampling runs once per clip, not once per body. */
const worldSampleCache = new Map();
function sampleClipWorld(srcScene, clip){
  if(worldSampleCache.has(clip)) return worldSampleCache.get(clip);
  let out = null;
  try {
    if(!THREE.SkeletonUtils) return null;
    const srcClone = THREE.SkeletonUtils.clone(srcScene);
    const srcBones = collectBones(srcClone);
    const cores = Object.keys(srcBones);
    if(!cores.length) return null;
    srcClone.updateMatrixWorld(true);
    const restW = {};
    for(const c of cores) restW[c] = srcBones[c].getWorldQuaternion(new THREE.Quaternion());
    const mixer = new THREE.AnimationMixer(srcClone);
    const act = mixer.clipAction(clip);
    if(!act) return null;
    act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play();
    const dur = clip.duration || 0;
    const n = Math.max(2, Math.round(dur * 30) + 1);
    const times = new Float32Array(n);
    const samples = {};
    for(const c of cores) samples[c] = [];
    for(let i = 0; i < n; i++){
      const t = n === 1 ? 0 : dur * i / (n - 1);
      times[i] = t;
      mixer.setTime(t);
      srcClone.updateMatrixWorld(true);
      for(const c of cores) samples[c].push(srcBones[c].getWorldQuaternion(new THREE.Quaternion()));
    }
    mixer.stopAllAction();
    out = { times, samples, restW };
  } catch(e){
    console.warn('sampleClipWorld failed for', clip.name, e);
    out = null;
  }
  worldSampleCache.set(clip, out);
  return out;
}
function retargetWorld(bodyScene, srcScene, clip){
  try {
    const sampled = sampleClipWorld(srcScene, clip);
    if(!sampled) return null;
    const tgtBones = collectBones(bodyScene);
    const cores = Object.keys(sampled.samples).filter(c => tgtBones[c]);
    if(!cores.length) return null;
    /* Frame correction: if the target rig faces a different way in its
       scene than the source rig (Soldier: 180deg about Y), conjugate the
       world delta by that Y rotation, otherwise left/right motions land
       mirrored (e.g. Hit Front raises an arm instead of dropping it). */
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0),
      skeletonYaw(bodyScene) - skeletonYaw(srcScene));
    const yawQi = yawQ.clone().invert();
    bodyScene.updateMatrixWorld(true);
    const srcRestW = sampled.restW, worldSamples = sampled.samples, times = sampled.times;
    const n = times.length;
    const tgtRestW = {};
    for(const c of cores) tgtRestW[c] = tgtBones[c].getWorldQuaternion(new THREE.Quaternion());
    const ordered = cores.slice().sort((a, b) => boneDepth(tgtBones[a]) - boneDepth(tgtBones[b]));
    const sanitize = THREE.PropertyBinding.sanitizeNodeName;
    const tracks = [], trackWorld = {};
    const tmpD = new THREE.Quaternion(), tmpW = new THREE.Quaternion(), tmpP = new THREE.Quaternion();
    for(const c of ordered){
      const bone = tgtBones[c];
      const parent = bone.parent;
      const parentCore = (parent && parent.isBone && tgtBones[boneCore(parent.name)] === parent && cores.includes(boneCore(parent.name))) ? boneCore(parent.name) : null;
      const parentConst = parentCore ? null : (parent ? parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion());
      const vals = new Float32Array(n * 4);
      const desArr = [];
      for(let i = 0; i < n; i++){
        tmpD.copy(worldSamples[c][i]).multiply(tmpW.copy(srcRestW[c]).invert());
        tmpD.premultiply(yawQ).multiply(yawQi);
        tmpW.copy(tmpD).multiply(tgtRestW[c]);
        desArr.push(tmpW.clone());
        const parentW = parentCore ? trackWorld[parentCore][i] : parentConst;
        tmpP.copy(parentW).invert().multiply(tmpW);
        vals[i * 4] = tmpP.x; vals[i * 4 + 1] = tmpP.y; vals[i * 4 + 2] = tmpP.z; vals[i * 4 + 3] = tmpP.w;
      }
      trackWorld[c] = desArr;
      tracks.push(new THREE.QuaternionKeyframeTrack(sanitize(bone.name) + '.quaternion', times, vals));
    }
    if(!tracks.length) return null;
    const hipTr = convertHipsTrack(bodyScene, srcScene, clip);
    if(hipTr) tracks.push(hipTr);
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  } catch(e){
    console.warn('retargetWorld failed for', clip.name, e);
    return null;
  }
}
function buildClipsForBody(bodyScene, bodyUrl, clipset){
  if(clipsByBody[bodyUrl]) return clipsByBody[bodyUrl];
  const target = firstSkinned(bodyScene);
  const clips = {};
  clipsByBody[bodyUrl] = clips;
  if(!target) return clips;
  const sourceKeys = [clipset, 'combat', 'action'];
  for(const key of sourceKeys){
    const src = clipSourceCache[key];
    if(!src) continue;
    for(const clip of src.animations || []){
      if(!NEED_CLIPS.includes(clip.name) || clips[clip.name]) continue;
      if(src.scene === bodyScene){ clips[clip.name] = clip; continue; }
      /* NOTE: THREE.SkeletonUtils.retargetClip was tried and rejected for
         Michelle: it collapses her skeleton (all skinning matrices converge
         to one point) because her bind frame sits under a rotated,
         0.01-scaled root. retargetWorld (sampled world-space delta
         transfer) handles Michelle and the mannequins correctly (verified
         against the mannequin control case). Soldier's bone frames differ
         from both, and the world transfer leaves one arm wrong on some
         clips (Hit Front: arm straight up, where the mannequin control
         shows arms down); retargetClip was previously verified against
         Soldier, so he tries it first. fastRetarget is the last fallback. */
      const rc = retargetWorld(bodyScene, src.scene, clip) || fastRetarget(bodyScene, src.scene, clip);
      clips[clip.name] = rc || clip;
    }
  }
  return clips;
}
function applyTint(view, def){
  if(!view.gltf) return;
  const tint = new THREE.Color(def.tint || '#ffffff');
  const isMannequin = (def.body || '').includes('mannequin');
  view.gltf.traverse(o => {
    if(!o.isMesh) return;
    o.castShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m, i) => {
      if(!m) return;
      if(isMannequin && !m.map){
        m.color.copy(new THREE.Color(i === 0 ? (def.color || '#888888') : (def.pants || '#333333')));
        m.roughness = 0.35; m.metalness = 0.55; m.envMapIntensity = 1.0;
      } else {
        if(m.color) m.color.copy(tint);
        if('envMapIntensity' in m) m.envMapIntensity = 0.4;
      }
    });
  });
}
async function loadModelForView(view, def){
  if(!def.body) return;
  try {
    const gltf = await loadGLB(def.body);
    const obj = gltf.scene;
    /* Normalise by the skeleton, not by Box3: Box3 measures raw geometry,
       whose axes/units differ per export (Michelle's geometry is in metres
       along Y under a +90deg-rotated, 0.01-scaled root, so Box3 reported a
       height of ~0.01 and the model was scaled x178 and flew off-screen).
       Bone world positions are consistent across all four models. */
    obj.updateMatrixWorld(true);
    let minY = Infinity, maxY = -Infinity;
    obj.traverse(o => {
      if(!o.isBone) return;
      const v = new THREE.Vector3();
      o.getWorldPosition(v);
      if(v.y < minY) minY = v.y;
      if(v.y > maxY) maxY = v.y;
    });
    const boneSpan = (isFinite(minY) && maxY > minY) ? (maxY - minY) : 1.6;
    const h = Math.max(0.01, boneSpan * 1.13);   // + head above head bone / sole below ankle
    const sc = 1.78 / h;
    const grp = new THREE.Group();
    grp.scale.setScalar(sc);
    /* Normalise facing to +Z like the other rigs: Soldier's rig faces -Z
       in its own scene, so without this he turns his back to the opponent
       (the view code rotates the root assuming a +Z-facing model). */
    grp.rotation.y = -skeletonYaw(obj);
    obj.position.y = -minY + 0.04;
    grp.add(obj);
    const clips = buildClipsForBody(obj, def.body, def.clipset || 'man');
    view.body.visible = false;
    view.root.add(grp);
    view.gltf = obj;
    view.modelGroup = grp;
    view.isModel = true;
    applyTint(view, def);
    const mixer = new THREE.AnimationMixer(obj);
    const actions = {};
    for(const name in clips){
      const a = mixer.clipAction(clips[name]);
      if(a) actions[name] = a;
    }
    view.anim = { mixer, actions, current:null, currentName:'' };
  } catch(e){
    console.warn('model load failed for', def.id, e);
  }
}

/* ================= animation controller (real clips) ================= */
const LOOP_CLIPS = { 'Fight Idle':1, 'Idle':1, 'Walk':1, 'Walk Backward':1, 'Run':1, 'Crouch':1, 'Block':1, 'Cheering':1 };
function desiredClip(f){
  const st = f.state;
  if(st === 'ko') return { name:'Death Backward', dur:1.15 };
  if(st === 'down') return { name:'Knock Down', dur:0.6 };
  if(st === 'getup') return { name:'Get Up From Belly', dur:0.5 };
  if(st === 'win') return { name:'Cheering', loop:true };
  if(st === 'wallsplat') return { name:'Hit Back', dur:0.4 };
  if(st === 'thrown') return { name:'Hit Back', dur:0.45 };
  if(st === 'hit') return { name:'Hit Front', dur:Math.max(0.2, (f.hitFrames || 13) / 60) };
  if(st === 'block') return { name:'Block', loop:true };
  if(st === 'parry') return { name:'Block', loop:true };
  if(st === 'rush') return { name:'Run', loop:true };
  if(st === 'jump') return { name:'Jump', dur:0.62 };
  if(f.attack){
    const k = f.attack.kind, total = Math.max(0.2, (f.attack.total || 24) / 60);
    if(k === 'light') return { name: f.attack.air ? 'Front Kick' : 'Punch', dur:total };
    if(k === 'medium') return { name: f.attack.air ? 'Front Kick' : (f.attack.crouch ? 'Front Kick' : 'Punch Combo'), dur:total };
    if(k === 'heavy') return { name: f.attack.crouch ? 'Kick' : 'Roundhouse Kick', dur:total };
    if(k === 'special') return { name:'Throw', dur:total };
    if(k === 'super') return { name:'Punch Combo', dur:total };
    if(k === 'impact') return { name:'Front Kick', dur:total };
    if(k === 'reversal') return { name:'Punch', dur:total };
    if(k === 'throw') return { name:'Push', dur:total };
  }
  if(st === 'throw') return { name:'Push', dur:0.4 };
  if(f.crouching) return { name:'Crouch', loop:true };
  if(st === 'walk'){
    const fwd = (f.vx || 0) * (f.facing || 1) > 0;
    return { name: fwd ? 'Walk' : 'Walk Backward', loop:true };
  }
  return { name:'Fight Idle', loop:true };
}
function playClip(view, want){
  const ctl = view.anim; if(!ctl) return;
  let name = want.name;
  let action = ctl.actions[name];
  if(!action){ name = 'Fight Idle'; action = ctl.actions[name]; }
  if(!action) return;
  const key = name + '|' + (want.loop ? 'L' : '1');
  if(view.animKey === key && action.isRunning()) return;
  if(view.animKey === key && !want.loop && action.enabled && action.time > 0) return; // one-shot already played for this state instance
  const clipDur = action.getClip().duration || 1;
  let ts = 1;
  if(!want.loop && want.dur) ts = Math.max(0.45, Math.min(3.0, clipDur / want.dur));
  if(want.loop && (name === 'Walk' || name === 'Walk Backward')) ts = 1.25;
  if(want.loop && name === 'Run') ts = 1.15;
  const prev = ctl.current;
  action.reset(); action.enabled = true;
  action.setLoop(want.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
  action.clampWhenFinished = !want.loop;
  action.timeScale = ts;
  action.fadeIn(0.1); action.play();
  if(prev && prev !== action) prev.fadeOut(0.1);
  ctl.current = action; ctl.currentName = name;
  view.animKey = key;
}
function animKeyFor(f){
  return [f.state, f.attack ? f.attack.kind : '', f.attack && f.attack.crouch ? 'c' : '', f.attack && f.attack.air ? 'a' : ''].join('|');
}
function updateModelAnim(view, f, dt){
  if(!view.anim) return;
  const want = desiredClip(f);
  const key = animKeyFor(f) + '>' + want.name;
  if(key !== view._wantKey){ view._wantKey = key; view.animKey = ''; }
  playClip(view, want);
  view.anim.mixer.update(dt);
}

/* ================= effects ================= */
const PMAX = 700;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size:0.085, vertexColors:true, transparent:true, opacity:0.95, blending:THREE.AdditiveBlending, depthWrite:false }));
points.frustumCulled = false;
scene.add(points);
const pPool = [];
for(let i = 0; i < PMAX; i++){ pPool.push({ life:0, x:0, y:-99, z:0, vx:0, vy:0, vz:0, r:1, g:1, b:1 }); pPos[i*3+1] = -99; }
let pCursor = 0;
function burst(x, y, z, colorHex, n, speed, up){
  const c = new THREE.Color(colorHex);
  for(let i = 0; i < n; i++){
    const p = pPool[pCursor]; pCursor = (pCursor + 1) % PMAX;
    p.life = 14 + Math.random() * 12;
    p.x = x; p.y = y; p.z = z;
    const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * (speed || 3);
    p.vx = Math.cos(a) * s * 0.03; p.vz = Math.sin(a) * s * 0.02; p.vy = (Math.random() * 0.8 + (up || 0)) * s * 0.03;
    p.r = c.r; p.g = c.g; p.b = c.b;
  }
}
function stepParticles(){
  for(let i = 0; i < PMAX; i++){
    const p = pPool[i];
    if(p.life > 0){ p.life--; p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy -= 0.004; if(p.life <= 0) p.y = -99; }
    pPos[i*3] = p.x; pPos[i*3+1] = p.y; pPos[i*3+2] = p.z;
    const fade = Math.max(0, Math.min(1, p.life / 10));
    pCol[i*3] = p.r * fade; pCol[i*3+1] = p.g * fade; pCol[i*3+2] = p.b * fade;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}
const projLight = new THREE.PointLight(0x66aaff, 0, 7); scene.add(projLight);
function makeProjView(){
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), new THREE.MeshBasicMaterial({ color:0xbfe3ff }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, color:0x66baff, transparent:true, opacity:0.9, depthWrite:false }));
  glow.scale.set(1.15, 1.15, 1);
  g.add(core); g.add(glow); g.visible = false;
  scene.add(g);
  return { g, core, glow };
}
const projViews = [makeProjView(), makeProjView(), makeProjView(), makeProjView()];
function makeAura(){
  const shell = new THREE.Sprite(new THREE.SpriteMaterial({ map:glowTex, color:0x51ff7a, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
  shell.scale.set(3.3, 3.7, 1); shell.position.y = 0.95; shell.visible = false;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12, -0.9, 1.8, 0.6, 1.9),
    new THREE.MeshBasicMaterial({ color:0x5ec8ff, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide }));
  shield.position.set(0, 1.0, 0.34); shield.visible = false;
  return { shell, shield };
}

/* ================= app state ================= */
const $ = id => document.getElementById(id);
let screen = 'title'; // title | select | fight
let mode = 'cpu';
let sel = [0, 1], selCursor = 0;
let match = null, paused = false, frozen = false;
let views = [];
let timeSec = 0, lastSuperName = '', frameDt = 0.016;
const keys = {};
const touchState = emptyInput();

function buildViews(){
  views = CHARACTERS.map(def => {
    const v = buildModel(def);
    v.aura = makeAura();
    v.root.add(v.aura.shell); v.root.add(v.aura.shield);
    v.root.visible = false;
    return v;
  });
}
function setActivePair(i, j){
  views.forEach((v, k) => { v.root.visible = (k === i || k === j); });
}
function startMatch(){
  match = createMatch([CHARACTERS[sel[0]], CHARACTERS[sel[1]]], mode);
  screen = 'fight'; paused = false;
  setActivePair(sel[0], sel[1]);
  $('hud').classList.remove('hidden');
  $('titleScr').classList.add('hidden');
  $('selectScr').classList.add('hidden');
  $('endScr').classList.add('hidden');
  $('name1').textContent = CHARACTERS[sel[0]].name;
  $('name2').textContent = CHARACTERS[sel[1]].name;
  $('note1').textContent = CHARACTERS[sel[0]].note || '';
  $('note2').textContent = CHARACTERS[sel[1]].note || '';
  $('port1').src = CHARACTERS[sel[0]].portrait || '';
  $('port2').src = CHARACTERS[sel[1]].portrait || '';
  buildGaugeDom();
}
function buildGaugeDom(){
  for(const id of ['drv1','drv2']){ const el = $(id); el.innerHTML = ''; for(let i = 0; i < 6; i++){ const s = document.createElement('div'); s.className = 'dseg'; s.innerHTML = '<div class="dfill"></div>'; el.appendChild(s); } }
  for(const id of ['sup1','sup2']){ const el = $(id); el.innerHTML = ''; for(let i = 0; i < 3; i++){ const s = document.createElement('div'); s.className = 'sseg'; s.innerHTML = '<div class="sfill"></div>'; el.appendChild(s); } }
  for(const id of ['pips1','pips2']){ const el = $(id); el.innerHTML = '<div class="pip"></div><div class="pip"></div>'; }
}
function showScreen(name){
  screen = name;
  $('titleScr').classList.toggle('hidden', name !== 'title');
  $('selectScr').classList.toggle('hidden', name !== 'select');
  $('hud').classList.toggle('hidden', name !== 'fight');
  $('endScr').classList.add('hidden');
  if(name === 'select') renderSelCards();
  if(name !== 'fight') setActivePair(sel[0], sel[1]);
}
function renderSelCards(){
  $('modeLabel').textContent = mode === 'cpu' ? 'VS CPU' : 'VS 2P';
  const wrap = $('selCards'); wrap.innerHTML = '';
  CHARACTERS.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'card' + (sel[0] === i ? ' sel1' : '') + (sel[1] === i ? ' sel2' : '');
    d.innerHTML = (c.portrait ? '<img class="cimg" src="' + c.portrait + '" alt="">' : '') +
      '<div class="cname">' + c.name + '</div><div class="cnote">' + (c.note || '') + '</div>' +
      '<div class="ctag">' + (sel[0] === i ? '1P' : (sel[1] === i ? (mode === 'cpu' ? 'CPU' : '2P') : '\u3000')) + '</div>';
    d.addEventListener('click', () => {
      if(mode === 'cpu' || selCursor === 0){ sel[0] = i; if(mode === 'versus') selCursor = 1; }
      else { sel[1] = i; }
      setActivePair(sel[0], sel[1]);
      renderSelCards();
    });
    wrap.appendChild(d);
  });
}

/* ================= input ================= */
addEventListener('keydown', e => {
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  const k = e.key.toLowerCase();
  keys[k] = true;
  if(screen === 'title' && (e.key === 'Enter' || e.key === ' ')){ showScreen('select'); }
  else if(screen === 'select'){
    if(k === 'm'){ mode = mode === 'cpu' ? 'versus' : 'cpu'; renderSelCards(); }
    if(selCursor === 0){
      if(k === 'a' || e.key === 'ArrowLeft') sel[0] = (sel[0] + CHARACTERS.length - 1) % CHARACTERS.length;
      if(k === 'd' || e.key === 'ArrowRight') sel[0] = (sel[0] + 1) % CHARACTERS.length;
    } else {
      if(e.key === 'ArrowLeft') sel[1] = (sel[1] + CHARACTERS.length - 1) % CHARACTERS.length;
      if(e.key === 'ArrowRight') sel[1] = (sel[1] + 1) % CHARACTERS.length;
    }
    setActivePair(sel[0], sel[1]);
    renderSelCards();
    if(e.key === 'Enter'){ if(mode === 'cpu' || selCursor === 1) startMatch(); else selCursor = 1; }
  }
  else if(screen === 'fight'){
    if(match && match.phase === 'matchEnd'){
      if(e.key === 'Enter') showScreen('select');
      if(k === 'r') startMatch();
    } else if(e.key === 'Escape' || k === 'p'){ paused = !paused; $('pauseScr').classList.toggle('hidden', !paused); }
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
document.addEventListener('pointerdown', () => {
  if(screen === 'title') showScreen('select');
});
function keyInputP1(){
  const i = emptyInput();
  i.left = !!keys['a']; i.right = !!keys['d']; i.jump = !!keys['w']; i.crouch = !!keys['s'];
  i.light = !!keys['f']; i.medium = !!keys['g']; i.heavy = !!keys['h'];
  i.special = !!keys['j']; i.super = !!keys['k']; i.parry = !!keys['l'];
  i.impact = !!keys['u']; i.rush = !!keys['i']; i.reversal = !!keys['o']; i.throwIn = !!keys['t'];
  return i;
}
function keyInputP2(){
  const i = emptyInput();
  i.left = !!keys['arrowleft']; i.right = !!keys['arrowright']; i.jump = !!keys['arrowup']; i.crouch = !!keys['arrowdown'];
  i.light = !!keys[','] || !!keys['numpad1']; i.medium = !!keys['.'] || !!keys['numpad2']; i.heavy = !!keys['/'] || !!keys['numpad3'];
  i.special = !!keys['m']; i.super = !!keys['n']; i.parry = !!keys['b'];
  i.impact = !!keys['v']; i.rush = !!keys['c']; i.reversal = !!keys['x']; i.guard = !!keys['0'];
  return i;
}
function padInput(idx){
  const i = emptyInput();
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && pads[idx];
  if(!gp) return i;
  const b = n => !!(gp.buttons[n] && gp.buttons[n].pressed);
  const ax = gp.axes[0] || 0;
  i.left = b(14) || ax < -0.4; i.right = b(15) || ax > 0.4;
  i.jump = b(12); i.crouch = b(13) || (gp.axes[1] || 0) > 0.5;
  i.light = b(2); i.medium = b(3); i.heavy = b(1); i.special = b(0);
  i.super = b(5); i.parry = b(4); i.impact = b(7); i.rush = b(6);
  return i;
}
function mergeInto(dst, src){ for(const k in dst) dst[k] = dst[k] || src[k]; return dst; }
document.querySelectorAll('[data-tk]').forEach(btn => {
  const k = btn.getAttribute('data-tk');
  const on = e => { e.preventDefault(); touchState[k] = true; };
  const off = e => { e.preventDefault(); touchState[k] = false; };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
});

/* ================= effects from logic events ================= */
function handleEvents(){
  if(!match) return;
  for(const e of match.events){
    const X = wx(e.x), Y = (FG_GROUND - e.y) / 72 + 0.25;
    switch(e.type){
      case 'hit': burst(X, Y, 0.25, '#ffd34d', 16, 3.4, 0.4); break;
      case 'guard': burst(X, Y, 0.25, '#9fd8ff', 10, 2.4, 0.2); break;
      case 'parry': burst(X, Y, 0.3, '#5ec8ff', 20, 3, 0.3); break;
      case 'armor': burst(X, Y, 0.25, '#ffb52e', 10, 2.4, 0.2); break;
      case 'impact': burst(X, Y, 0.25, '#51ff7a', 18, 3.2, 0.3); break;
      case 'wall': burst(X, Y, 0.2, '#ffe9a8', 22, 3.6, 0.2); break;
      case 'throw': burst(X, 0.25, 0.25, '#9aa3b8', 14, 2.2, 0.9); break;
      case 'ko': burst(X, Y, 0.25, '#ff5347', 30, 4.2, 0.5); break;
      case 'special': burst(X, Y, 0.2, '#7ac8ff', 8, 1.6, 0); break;
      case 'superfire': burst(X, Y, 0.2, '#ffb52e', 16, 2.4, 0); break;
      case 'super': lastSuperName = e.by ? e.by.def.name : ''; burst(X, 1.2, 0.2, '#ffd76e', 26, 3.4, 0.4); break;
      case 'rush': burst(X, 0.7, 0.1, '#51ff7a', 10, 1.8, 0.2); break;
      case 'reversal': burst(X, Y, 0.25, '#ffffff', 14, 3, 0.3); break;
    }
  }
}
function syncProjectiles(){
  projViews.forEach((pv, i) => {
    const p = match && match.projectiles[i];
    if(!p){ pv.g.visible = false; return; }
    pv.g.visible = true;
    const X = wx(p.x), Y = (FG_GROUND - p.y) / 72;
    pv.g.position.set(X, Y, 0);
    const isSuper = p.kind === 'super';
    const col = isSuper ? 0xffa02e : new THREE.Color(p.owner.def.accent || '#7ac8ff');
    pv.core.material.color.set(isSuper ? 0xffe9b0 : 0xbfe3ff);
    pv.glow.material.color.set(col);
    const s = isSuper ? 2.3 : 1.25;
    pv.core.scale.setScalar(s); pv.glow.scale.set(1.15 * s, 1.15 * s, 1);
    if(isSuper) projLight.color.set(0xffa02e); else projLight.color.set(0x66baff);
    projLight.intensity = 1.1; projLight.position.set(X, Y, 1.2);
    if((match.time + i) % 2 === 0) burst(X, Y, 0, isSuper ? '#ffb52e' : '#7ac8ff', 1, 0.5, 0);
  });
  if(!match || !match.projectiles.length) projLight.intensity = 0;
}
function syncAura(view, f){
  const au = view.aura; if(!au) return;
  let op = 0, col = 0x51ff7a;
  if(f.state === 'impact'){ col = 0x51ff7a; op = 0.65; }
  else if(f.state === 'rush'){ col = 0x51ff7a; op = 0.4; }
  else if(f.state === 'super' && f.attack && f.stateTime < f.attack.def.startup){ col = 0xffc93e; op = 0.62 + 0.25 * Math.sin(timeSec * 30); }
  else if(f.state === 'reversal'){ col = 0xffffff; op = 0.4; }
  else if(f.burnout){ col = 0xff4444; op = 0.1 + 0.05 * Math.sin(timeSec * 9); }
  au.shell.material.color.set(col);
  au.shell.material.opacity = Math.max(0, op);
  au.shell.visible = op > 0.01;
  let sop = 0;
  if(f.state === 'parry') sop = f.parrySuccess > 0 ? 0.65 : 0.22;
  au.shield.material.opacity = sop;
  au.shield.visible = sop > 0.01;
}

/* ================= HUD ================= */
function setFill(el, pct){ if(el) el.style.width = Math.max(0, Math.min(100, pct)) + '%'; }
function updateHUD(){
  if(!match) return;
  const [a, b] = match.fighters;
  setFill($('hp1'), a.hp / a.maxHp * 100); setFill($('hpw1'), a.whiteHp / a.maxHp * 100);
  setFill($('hp2'), b.hp / b.maxHp * 100); setFill($('hpw2'), b.whiteHp / b.maxHp * 100);
  $('timer').textContent = Math.max(0, Math.ceil(match.timerFrames / 60));
  for(const [f, drvId, supId, burnId, pipsId] of [[a,'drv1','sup1','burn1','pips1'],[b,'drv2','sup2','burn2','pips2']]){
    const drv = $(drvId);
    drv.classList.toggle('burnout', f.burnout);
    [...drv.children].forEach((seg, i) => setFill(seg.firstChild, f.drive - i * 100));
    [...$(supId).children].forEach((seg, i) => setFill(seg.firstChild, f.superMeter - i * 100));
    $(burnId).style.display = f.burnout ? 'inline' : 'none';
    const w = match.wins[f === a ? 0 : 1];
    [...$(pipsId).children].forEach((pip, i) => pip.classList.toggle('on', i < w));
  }
  const ann = $('announce');
  const show = match.message || '';
  ann.textContent = show;
  ann.classList.toggle('show', !!show);
  const sub = $('subannounce');
  if(match.phase === 'matchEnd'){
    sub.textContent = match.fighters[match.matchWinner].def.name + ' WINS';
    sub.classList.add('show');
    $('endText').textContent = match.fighters[match.matchWinner].def.name + ' WINS';
    $('endScr').classList.remove('hidden');
  } else sub.classList.remove('show');
  document.body.classList.toggle('cinema', match.cinema > 0);
  $('superText').textContent = (lastSuperName ? lastSuperName + ' \u2014 ' : '') + 'SUPER ART';
}

/* ================= camera + per-frame sync ================= */
function syncFighterView(view, f, dt){
  let fwd = 0;
  if(view.isModel && view.anim){
    if(f.state === 'impact' && f.attack) fwd = 0.3 * atkExt(f);
    if(f.state === 'rush') fwd = 0.12;
    view.root.position.x = wx(f.x) + fwd * f.facing;
    view.root.position.y = wy(f.y);
    view.root.position.z = 0;
    view.root.rotation.y = f.facing * Math.PI / 2;
    view._fwd = fwd;
    updateModelAnim(view, f, dt);
  } else {
    view.root.position.x = wx(f.x) + (view._fwd || 0) * f.facing;
    view.root.position.z = 0;
    view.root.rotation.y = f.facing * Math.PI / 2;
    applyProceduralPose(view, f, timeSec, 0.55);
    view.root.position.x = wx(f.x) + (view._fwd || 0) * f.facing;
  }
  syncAura(view, f);
}
function fightCamera(){
  const [a, b] = match.fighters;
  const mid = (wx(a.x) + wx(b.x)) / 2;
  const sep = Math.abs(wx(a.x) - wx(b.x));
  let tx = mid * 0.85, ty = 1.38, tz = Math.max(3.8, Math.min(6.0, 3.8 + sep * 0.28));
  let lx = mid, ly = 0.98;
  if(match.cinema > 0){
    const att = a.state === 'super' ? a : (b.state === 'super' ? b : null);
    if(att){ tx = wx(att.x) - att.facing * 0.6; ty = 1.35; tz = 4.8; lx = wx(att.x) + att.facing * 0.5; ly = 1.1; }
  }
  const sh = match.shake || 0;
  const ox = sh ? (Math.random() - 0.5) * sh * 0.02 : 0;
  const oy = sh ? (Math.random() - 0.5) * sh * 0.016 : 0;
  camera.position.x += (tx + ox - camera.position.x) * 0.14;
  camera.position.y += (ty + oy - camera.position.y) * 0.14;
  camera.position.z += (tz - camera.position.z) * 0.1;
  camera.lookAt(lx, ly, 0);
}
const previewStub = idx => ({ def:CHARACTERS[idx], state:'idle', stateTime:Math.floor(timeSec * 60), attack:null,
  crouching:false, vx:0, facing:1, x:480, y:FG_GROUND, hitFrames:0, parrySuccess:0, _walkPhase:0 });
function previewScene(kind){
  const v0 = views[sel[0]], v1 = views[sel[1]];
  if(!v0 || !v1) return;
  if(kind === 'title'){
    const ang = timeSec * 0.16;
    camera.position.set(Math.sin(ang) * 6.8, 2.0, Math.cos(ang) * 6.8);
    camera.lookAt(0, 1.05, 0);
    v0.root.position.set(-1.35, 0, 0.2); v1.root.position.set(1.35, 0, 0.2);
    v0.root.rotation.y = Math.atan2(camera.position.x + 1.35, camera.position.z - 0.2);
    v1.root.rotation.y = Math.atan2(camera.position.x - 1.35, camera.position.z - 0.2);
  } else {
    camera.position.set(0, 1.55, 7.6);
    camera.lookAt(0, 1.0, 0);
    v0.root.position.set(-3.6, 0, 0); v1.root.position.set(3.6, 0, 0);
    v0.root.rotation.y = Math.PI / 2 - 0.5;
    v1.root.rotation.y = -Math.PI / 2 + 0.5;
  }
  for(const [v, idx] of [[v0, sel[0]], [v1, sel[1]]]){
    const stub = previewStub(idx);
    if(v.isModel && v.anim) updateModelAnim(v, stub, frameDt);
    else applyProceduralPose(v, stub, timeSec, 0.2);
    v.root.position.y = 0;
  }
}

/* ================= shot setup (verification) ================= */
function setupShotPose(kind){
  const pair = (params.get('pair') || '0,1').split(',').map(Number);
  sel = [pair[0] || 0, pair[1] != null ? pair[1] : 1]; mode = 'cpu';
  startMatch();
  for(let i = 0; i < 95 && match.phase === 'intro'; i++) stepMatch(match, emptyInput(), emptyInput());
  const [A, B] = match.fighters;
  const E = emptyInput();
  const step = (i1, i2, n) => { for(let k = 0; k < (n || 1); k++){ stepMatch(match, i1 || E, i2 || E); handleEvents(); } };
  if(kind === 'heavy'){
    A.x = 400; B.x = 478;
    step({ heavy:true }, E); step(E, E, 13);
  } else if(kind === 'hit'){
    A.x = 400; B.x = 472;
    step({ medium:true }, E);
    for(let k = 0; k < 30 && B.state !== 'hit'; k++) step(E, E);
    step(E, E, 2);
  } else if(kind === 'impact'){
    A.x = 400; B.x = 492;
    step({ impact:true }, E); step(E, E, 11);
  } else if(kind === 'parry'){
    A.x = 400; B.x = 472;
    step(E, { parry:true }, 4);
    step({ medium:true }, { parry:true }); step(E, { parry:true }, 10);
  } else if(kind === 'super'){
    A.x = 360; B.x = 640; A.superMeter = 300;
    step({ super:true }, E); step(E, E, 10);
  } else if(kind === 'ko'){
    A.x = 400; B.x = 470; B.hp = 4;
    step({ light:true }, E); step(E, E, 26);
  } else if(kind === 'idle'){
    A.x = 420; B.x = 545;
    step(E, E, 30);
  } else {
    A.x = 420; B.x = 560;
    step({ special:true }, E); step(E, { left:true }, 26);
  }
  frozen = true;
  updateHUD();
}
function snapSetPose(view, frac){
  if(view && view.isModel && view.anim && view.anim.current){
    const a = view.anim.current;
    a.time = (a.getClip().duration || 1) * frac;
    /* Advance past the 0.1s cross-fade: with update(0.001) the new action's
       weight is ~0.01 and the snap shows the PREVIOUS clip's pose instead
       (this hid the Death Backward end pose in KO shots). One-shot clips
       clamp at their end pose, so overshooting the fraction is safe. */
    view.anim.mixer.update(0.15);
  }
}

/* ================= main loop ================= */
let lastTs = 0, acc = 0, frameNo = 0;
function loop(ts){
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts; timeSec += dt; frameNo++; frameDt = dt;
  if(screen === 'fight' && match){
    if(!paused && !frozen){
      acc += dt;
      const stepLen = 1 / 60;
      let n = 0;
      while(acc >= stepLen && n < 4){
        acc -= stepLen; n++;
        if(match.slowmo > 0){ match.slowmo--; if(frameNo % 2 === 1) continue; }
        const in1 = mergeInto(mergeInto(keyInputP1(), touchState), padInput(0));
        const in2 = mode === 'cpu' ? cpuInput(match, 1) : mergeInto(keyInputP2(), padInput(1));
        stepMatch(match, in1, in2);
        handleEvents();
      }
    }
    syncFighterView(views[sel[0]], match.fighters[0], dt);
    syncFighterView(views[sel[1]], match.fighters[1], dt);
    syncProjectiles();
    fightCamera();
    updateHUD();
  } else {
    previewScene(screen);
    projViews.forEach(pv => pv.g.visible = false);
    projLight.intensity = 0;
  }
  stepParticles();
  renderer.render(scene, camera);
}

/* ================= boot ================= */
let booted = false;
function boot(){
  if(booted) return; booted = true;
  $('loadScr').classList.add('hidden');
  const scr = params.get('screen');
  if(params.get('autostart') || scr === 'fight'){
    setupShotPose(params.get('pose') || 'fight');
  } else if(scr === 'select'){
    showScreen('select');
  } else {
    showScreen('title');
  }
  if(SNAP){
    timeSec = 1.25;
    if(screen === 'fight' && match){
      syncFighterView(views[sel[0]], match.fighters[0], 0.016);
      syncFighterView(views[sel[1]], match.fighters[1], 0.016);
      const pose = params.get('pose') || 'fight';
      const fracA = pose === 'ko' ? 0.85 : 0.55, fracB = pose === 'ko' ? 0.9 : 0.35;
      snapSetPose(views[sel[0]], fracA);
      snapSetPose(views[sel[1]], fracB);
      syncProjectiles();
      for(let i = 0; i < 90; i++) fightCamera();
      stepParticles(); stepParticles();
      updateHUD();
    } else {
      previewScene(screen);
      for(const v of [views[sel[0]], views[sel[1]]]) snapSetPose(v, 0.3);
    }
    renderer.render(scene, camera);
    const img = $('snapimg');
    img.src = renderer.domElement.toDataURL('image/png');
    img.style.display = 'block';
    document.title = 'SNAPREADY';
  }
  requestAnimationFrame(loop);
  window.__fg = { get match(){ return match; }, THREE, scene };
}
async function init(){
  try {
    const j = await fetch('characters.json').then(r => r.ok ? r.json() : null);
    if(j && j.characters && j.characters.length >= 2) CHARACTERS = j.characters;
  } catch(e){ /* keep defaults */ }
  buildViews();
  setActivePair(sel[0], sel[1]);
  try {
    $('loadMsg').textContent = 'LOADING ANIMATIONS...';
    await Promise.all([getClipSource('man'), getClipSource('woman'), getClipSource('combat'), getClipSource('action')]);
    $('loadMsg').textContent = 'LOADING MODELS...';
    await Promise.all(views.map(v => loadModelForView(v, v.def)));
  } catch(e){ console.warn('asset loading failed, using fallback models', e); }
  boot();
}
init();
