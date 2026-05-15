/**
 * ═══════════════════════════════════════════════════════════════
 *  ImpactVerse — Point & Click Target Simulator
 *  Main simulation engine
 * ═══════════════════════════════════════════════════════════════
 */

import * as THREE from 'three';
import { GlobeController } from './controls.js';
import { calculateScore, MATERIALS, TIPS } from './physics.js';

/* ╔═══════════════════════════════════════════════════════════╗
   ║  1. UTILITIES & WEBGL                                    ║
   ╚═══════════════════════════════════════════════════════════╝ */

function throttle(fn, delay) {
  let last = 0;
  return (...args) => { const n = Date.now(); if (n - last < delay) return; last = n; fn(...args); };
}

(function checkWebGL() {
  try {
    const c = document.createElement('canvas');
    if (!(c.getContext('webgl') || c.getContext('experimental-webgl'))) throw 0;
  } catch {
    document.body.innerHTML = `<div style="position:fixed;inset:0;display:flex;align-items:center;
      justify-content:center;background:#000;color:#fff;font-family:sans-serif;text-align:center;padding:2rem">
      <div><h2>WebGL Not Supported</h2><p>Please use Chrome, Firefox, Safari, or Edge.</p></div></div>`;
    throw new Error('WebGL not supported');
  }
})();

/* ╔═══════════════════════════════════════════════════════════╗
   ║  2. SCENE SETUP                                          ║
   ╚═══════════════════════════════════════════════════════════╝ */

const scene = new THREE.Scene();
const clock = new THREE.Clock();

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 1.5, 4);

const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('canvas'),
  antialias: true,
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

/* ╔═══════════════════════════════════════════════════════════╗
   ║  3. STARFIELD                                            ║
   ╚═══════════════════════════════════════════════════════════╝ */

const starGeo = new THREE.BufferGeometry();
const STAR_COUNT = 2500;
const sPos = new Float32Array(STAR_COUNT * 3);
const sSiz = new Float32Array(STAR_COUNT);
const sCol = new Float32Array(STAR_COUNT * 3);

for (let i = 0; i < STAR_COUNT; i++) {
  const i3 = i * 3;
  const r = 60 + Math.random() * 80;
  const th = Math.random() * Math.PI * 2;
  const ph = Math.acos(Math.random() * 2 - 1);
  sPos[i3] = r * Math.sin(ph) * Math.cos(th);
  sPos[i3+1] = r * Math.sin(ph) * Math.sin(th);
  sPos[i3+2] = r * Math.cos(ph);
  sSiz[i] = Math.random() > 0.95 ? 2.5 + Math.random() * 1.5 :
            Math.random() > 0.8  ? 1.0 + Math.random() * 1.0 : 0.4 + Math.random() * 0.5;
  const cr = Math.random();
  if (cr > 0.9)      { sCol[i3]=1; sCol[i3+1]=0.85+Math.random()*0.15; sCol[i3+2]=0.6+Math.random()*0.2; }
  else if (cr > 0.7) { sCol[i3]=0.8+Math.random()*0.2; sCol[i3+1]=0.9+Math.random()*0.1; sCol[i3+2]=1; }
  else               { sCol[i3]=1; sCol[i3+1]=1; sCol[i3+2]=1; }
}
starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
starGeo.setAttribute('size', new THREE.BufferAttribute(sSiz, 1));
starGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));

const starMat = new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: `
    attribute float size; attribute vec3 color;
    varying vec3 vC; varying float vS;
    void main(){
      vC=color; vS=size;
      vec4 mv=modelViewMatrix*vec4(position,1.0);
      gl_PointSize=size*(300.0/-mv.z);
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: `
    uniform float time; varying vec3 vC; varying float vS;
    void main(){
      float d=length(gl_PointCoord-vec2(0.5));
      if(d>0.5) discard;
      float a=pow(1.0-smoothstep(0.0,0.5,d),1.5);
      float tw=sin(time*2.0+gl_FragCoord.x*0.1+gl_FragCoord.y*0.1)*0.15+0.85;
      float core=1.0-smoothstep(0.0,0.2,d);
      float br=mix(1.0,1.5,core*(vS/4.0));
      gl_FragColor=vec4(vC*br*tw,a);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
scene.add(new THREE.Points(starGeo, starMat));

/* ╔═══════════════════════════════════════════════════════════╗
   ║  4. PLANET + ATMOSPHERE                                  ║
   ╚═══════════════════════════════════════════════════════════╝ */

const PLANET_RADIUS = 1.0;

const planetGeo = new THREE.SphereGeometry(PLANET_RADIUS, 64, 64);
const tl = new THREE.TextureLoader();
const planetMat = new THREE.MeshStandardMaterial({
  color: 0x2244cc, roughness: 0.85, metalness: 0.05,
});

tl.load('https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg',
  t => { planetMat.map = t; planetMat.color.setHex(0xffffff); planetMat.needsUpdate = true; });
tl.load('https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_normal_2048.jpg',
  t => { planetMat.normalMap = t; planetMat.normalScale.set(0.8, 0.8); planetMat.needsUpdate = true; });
tl.load('https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_specular_2048.jpg',
  t => { planetMat.roughnessMap = t; planetMat.roughness = 0.65; planetMat.needsUpdate = true; });

const planet = new THREE.Mesh(planetGeo, planetMat);
scene.add(planet);

// Atmosphere glow
const atmosGeo = new THREE.SphereGeometry(PLANET_RADIUS * 1.04, 48, 48);
const atmosMat = new THREE.ShaderMaterial({
  uniforms: {
    glowColor: { value: new THREE.Color(0x4488ff) },
    viewVector: { value: camera.position },
  },
  vertexShader: `
    uniform vec3 viewVector;
    varying float intensity;
    void main() {
      vec3 vNormal = normalize(normalMatrix * normal);
      vec3 vNormel = normalize(normalMatrix * viewVector);
      intensity = pow(0.65 - dot(vNormal, vNormel), 3.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 glowColor; varying float intensity;
    void main() { gl_FragColor = vec4(glowColor, 1.0) * intensity; }`,
  side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
});
scene.add(new THREE.Mesh(atmosGeo, atmosMat));

/* ╔═══════════════════════════════════════════════════════════╗
   ║  5. LIGHTING & CONTROLS                                  ║
   ╚═══════════════════════════════════════════════════════════╝ */

const sunLight = new THREE.DirectionalLight(0xffffff, 2.5);
sunLight.position.set(5, 3, 5);
scene.add(sunLight);

// Adding a fill light so the back half of the globe isn't pitch black
const fillLight = new THREE.DirectionalLight(0xaaccff, 1.5);
fillLight.position.set(-5, 0, -5);
scene.add(fillLight);

scene.add(new THREE.AmbientLight(0x446688, 0.6));
scene.add(new THREE.HemisphereLight(0x446688, 0x111122, 0.5));

const globe = new GlobeController(camera, renderer.domElement);

/* ╔═══════════════════════════════════════════════════════════╗
   ║  6. RAYCASTING TARGET SELECTION                          ║
   ╚═══════════════════════════════════════════════════════════╝ */

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let targetLocalPoint = null;
let targetMarker = null;

// Waiting for the user to click so my raycast can pinpoint the target
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.touches === undefined) return;
  isRotating = false;

  const rect = renderer.domElement.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;

  mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObject(planet);

  if (intersects.length > 0) {
    const hit = intersects[0];
    
    // I need to convert the exact spot clicked into the planet's local space so my target marker will correctly rotate alongside the globe
    targetLocalPoint = planet.worldToLocal(hit.point.clone());
    const localNormal = hit.face.normal.clone();

    // Spawning my target reticle mesh the first time if it isn't made yet
    if (!targetMarker) {
      targetMarker = new THREE.Group();

      // Large glowing neon base ring
      const ringGeo = new THREE.RingGeometry(0.03, 0.07, 32);
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xff0055, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const ring = new THREE.Mesh(ringGeo, glowMat);
      targetMarker.add(ring);

      // Vertical light beacon spike pushing high into space so it is never hidden
      const spikeGeo = new THREE.CylinderGeometry(0.002, 0.03, 0.6, 8);
      spikeGeo.translate(0, 0.3, 0); // anchor to bottom
      const spikeMat = new THREE.MeshBasicMaterial({ color: 0xff0055, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.rotation.x = Math.PI / 2; // point outwards along Z
      targetMarker.add(spike);
      
      planet.add(targetMarker);
    }
    
    // Offsetting my marker slightly to float above the surface so it doesn't clip into the sphere topography
    targetMarker.position.copy(targetLocalPoint).multiplyScalar(1.015);
    targetMarker.lookAt(targetLocalPoint.clone().multiplyScalar(1.025)); // look straight out

    // Enable UI
    launchBtn.disabled = false;
    launchBtn.classList.add('ready');
    document.getElementById('statusDot').className = 'status-dot ready';
    document.getElementById('statusMsg').textContent = 'Target Acquired. Ready to launch.';
  }
});

/* ╔═══════════════════════════════════════════════════════════╗
   ║  7. PRECISION METEOROID LAUNCH                           ║
   ╚═══════════════════════════════════════════════════════════╝ */

const activeMeteoroids = [];

function launchMeteoroid({ diameter, velocity, angle, materialKey }) {
  const mat = MATERIALS[materialKey];
  const visualSize = 0.03 + (diameter / 500) * 0.15;

  // First, I grab the absolute 3D world position of exactly where my local target marker is currently rotated to at this very moment
  const worldTargetPoint = planet.localToWorld(targetLocalPoint.clone());
  const worldTargetNormal = worldTargetPoint.clone().normalize();

  // ── Spawn position math ──
  const distOut = 4.5;
  const up = new THREE.Vector3(0, 1, 0);
  if (Math.abs(worldTargetNormal.y) > 0.99) up.set(1, 0, 0); // avoid degeneracy
  
  // Create an axis tangent to the planet surface at impact
  const tangentAxis = new THREE.Vector3().crossVectors(worldTargetNormal, up).normalize();

  // By default my approach is straight down, but I apply an angle based on the slider value so it can graze the hit zone
  const approachDir = worldTargetNormal.clone();
  approachDir.applyAxisAngle(tangentAxis, (angle * Math.PI) / 180);

  // Finally deciding where to spawn the meteor. I push it exactly 4.5 units away from the target along my custom approach angle vector
  const spawnPos = worldTargetPoint.clone().add(approachDir.clone().multiplyScalar(distOut));

  // Setting speed scaling scalar for visuals
  const speed = 0.4 + (velocity / 70) * 2.5;

  // ── Geometry ──
  let geo = new THREE.DodecahedronGeometry(visualSize, 1);
  const posGeo = geo.attributes.position;
  for (let i = 0; i < posGeo.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(posGeo, i);
    v.add(new THREE.Vector3((Math.random()-0.5)*visualSize*0.5, (Math.random()-0.5)*visualSize*0.5, (Math.random()-0.5)*visualSize*0.5));
    posGeo.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();

  const color = new THREE.Color(mat.color);
  let meshMat = new THREE.MeshStandardMaterial({
    color: materialKey==='iron'?0x666666 : materialKey==='ice'?0xccffff : 0x887766,
    roughness: materialKey==='iron'?0.3:0.9, metalness: materialKey==='iron'?0.9:0.0,
    transparent: materialKey==='ice', opacity: materialKey==='ice'?0.8:1,
    flatShading: true
  });

  const mesh = new THREE.Mesh(geo, meshMat);
  mesh.position.copy(spawnPos);
  mesh.rotation.set(Math.random()*3, Math.random()*3, Math.random()*3);
  mesh.userData.rotSpeed = new THREE.Vector3((Math.random()-0.5)*5, (Math.random()-0.5)*5, (Math.random()-0.5)*5);
  scene.add(mesh);

  // ── Glow ──
  if (!window._glowTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.2, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
    window._glowTex = new THREE.CanvasTexture(canvas);
  }
  const spriteMat = new THREE.SpriteMaterial({ map: window._glowTex, color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Sprite(spriteMat);
  glow.scale.setScalar(visualSize * 15);
  mesh.add(glow);

  // ── Trail ──
  const MAX_TRAIL = 60;
  const trailGeo = new THREE.BufferGeometry();
  const trailPositions = new Float32Array(MAX_TRAIL * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setDrawRange(0, 0);
  const trailMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending });
  const trail = new THREE.Line(trailGeo, trailMat);
  scene.add(trail);

  // Generating the baseline velocity vector. 
  // It won't be perfect since the planet is rotating, but my physics loop will fix that path mid-air
  // But homing logic will ensure it hits perfectly even if planet rotates
  const vel = worldTargetPoint.clone().sub(spawnPos).normalize().multiplyScalar(speed);

  activeMeteoroids.push({
    mesh, glow, trail, trailPositions, trailIndex: 0,
    velocity: vel, speed, diameter, materialKey,
    hasHit: false, alive: true, age: 0,
    targetLocalPoint: targetLocalPoint.clone() // remembers its specific target
  });
}

/* ╔═══════════════════════════════════════════════════════════╗
   ║  8. PHYSICS & HOMING UPDATE                              ║
   ╚═══════════════════════════════════════════════════════════╝ */

const GRAVITY_STRENGTH = 0.6;

function updatePhysics(dt) {
  for (const m of activeMeteoroids) {
    if (!m.alive || m.hasHit) continue;
    m.age += dt;

    const pos = m.mesh.position;
    
    // Tracking where the target has rotated to in the world space so I can aim for it
    const currentTargetWorld = planet.localToWorld(m.targetLocalPoint.clone());
    
    // ── Gravity (visual curve) ──
    const toCenter = new THREE.Vector3().sub(pos);
    const dist = toCenter.length();
    if (dist > 0.01) {
      const gravAccel = GRAVITY_STRENGTH / (dist * dist);
      m.velocity.addScaledVector(toCenter.normalize(), gravAccel * dt);
    }

    // ── My Active Homing Math ──
    // This part is crucial! I use this to guarantee the meteor hits the exact coordinate I selected, 
    // even though the Earth is spinning beneath it!
    const currentToTarget = currentTargetWorld.clone().sub(pos);
    const requiredSpeed = m.velocity.length();
    const desiredVel = currentToTarget.normalize().multiplyScalar(requiredSpeed);
    // As the asteroid gets artificially closer, I exponentially crank up the homing strength so it forces an exact intersection
    const homingStrength = Math.max(1.0, 5.0 / Math.max(0.1, currentToTarget.length()));
    m.velocity.lerp(desiredVel, homingStrength * dt);

    // Apply motion
    pos.addScaledVector(m.velocity, dt);
    
    // Apply rotation
    m.mesh.rotation.x += m.mesh.userData.rotSpeed.x * dt;
    m.mesh.rotation.y += m.mesh.userData.rotSpeed.y * dt;
    m.mesh.rotation.z += m.mesh.userData.rotSpeed.z * dt;

    // Trail
    const tp = m.trailPositions;
    const ti = m.trailIndex % (tp.length / 3);
    tp[ti*3]=pos.x; tp[ti*3+1]=pos.y; tp[ti*3+2]=pos.z;
    m.trailIndex++;
    m.trail.geometry.attributes.position.needsUpdate = true;
    m.trail.geometry.setDrawRange(0, Math.min(m.trailIndex, tp.length / 3));

    // Entry Heat
    const planetDist = pos.length();
    if (planetDist < PLANET_RADIUS * 2.5) {
      const closeness = 1 - (planetDist - PLANET_RADIUS) / (PLANET_RADIUS * 1.5);
      const glowScale = THREE.MathUtils.lerp(0.5, 4.0, Math.max(0, closeness));
      m.glow.material.opacity = THREE.MathUtils.lerp(0.3, 1.0, Math.max(0, closeness));
      m.glow.scale.setScalar(m.mesh.geometry.parameters.radius * 6 * glowScale);
      m.trail.material.opacity = Math.min(1.0, closeness * 2);
    }

    // Collision Check (Sphere hit)
    const hitRadius = PLANET_RADIUS + m.mesh.geometry.parameters.radius * 0.5;
    if (planetDist <= hitRadius) {
      triggerImpact(m, currentTargetWorld);
    }

    if (planetDist > 20 || m.age > 30) removeMeteroid(m);
  }
}

function removeMeteroid(m) {
  m.alive = false;
  scene.remove(m.mesh); scene.remove(m.trail);
  m.mesh.geometry.dispose(); m.mesh.material.dispose();
  m.glow.material.dispose();
  m.trail.geometry.dispose(); m.trail.material.dispose();
}

/* ╔═══════════════════════════════════════════════════════════╗
   ║  9. IMPACT AND CRATERS                                   ║
   ╚═══════════════════════════════════════════════════════════╝ */

const craters = [];

function triggerImpact(m, impactPointWorld) {
  m.hasHit = true;

  // Normal at impact point
  const normal = impactPointWorld.clone().normalize();
  
  createCrater(impactPointWorld, normal, m.diameter);
  createImpactEffect(impactPointWorld, normal, m.materialKey);
  
  triggerScreenFlash();

  // I clear the target marker from my planet mesh only once the impact physically completes
  if (targetMarker && targetLocalPoint && targetLocalPoint.distanceTo(m.targetLocalPoint) < 0.01) {
    planet.remove(targetMarker);
    targetMarker = null;
    targetLocalPoint = null;
    document.getElementById('statusDot').className = 'status-dot warning';
    document.getElementById('statusMsg').textContent = 'Click on planet to select target';
  }

  // Scoring
  const result = calculateScore({ diameter: m.diameter, velocity: m.speed * 25, materialKey: m.materialKey });
  updateScore(result);

  setTimeout(() => removeMeteroid(m), 50);
}

function createCrater(position, normal, diameter) {
  const craterRadius = 0.02 + (diameter / 500) * 0.12;

  // Dark mark
  const craterGeo = new THREE.CircleGeometry(craterRadius, 24);
  const craterMat = new THREE.MeshBasicMaterial({ color: 0x1a0a00, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const crater = new THREE.Mesh(craterGeo, craterMat);
  
  // Hot edge
  const ringGeo = new THREE.RingGeometry(craterRadius * 0.8, craterRadius * 1.1, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);

  // Position relative to planet
  const localPos = planet.worldToLocal(position.clone());
  const localNorm = localPos.clone().normalize();
  
  crater.position.copy(localPos).multiplyScalar(1.002);
  crater.lookAt(localPos.clone().multiplyScalar(2));
  planet.add(crater); craters.push(crater);

  ring.position.copy(localPos).multiplyScalar(1.003);
  ring.lookAt(localPos.clone().multiplyScalar(2));
  planet.add(ring); craters.push(ring);

  const fade = () => { if (ringMat.opacity > 0.05) { ringMat.opacity -= 0.01; requestAnimationFrame(fade); } else ringMat.opacity = 0; };
  setTimeout(fade, 800);
}

/* ╔═══════════════════════════════════════════════════════════╗
   ║  10. IMPACT VFX                                          ║
   ╚═══════════════════════════════════════════════════════════╝ */

const impactEffects = [];

function createImpactEffect(position, normal, materialKey) {
  const color = new THREE.Color(MATERIALS[materialKey].color);
  
  const ringGeo = new THREE.RingGeometry(0.01, 0.05, 32);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.copy(position.clone().multiplyScalar(1.01));
  ring.lookAt(position.clone().multiplyScalar(2));
  scene.add(ring);

  const debrisCount = 25;
  const debrisGeo = new THREE.BufferGeometry();
  const debrisPos = new Float32Array(debrisCount * 3);
  const debrisVel = [];
  for (let i=0; i<debrisCount; i++) {
    debrisPos[i*3]=position.x; debrisPos[i*3+1]=position.y; debrisPos[i*3+2]=position.z;
    const dir = normal.clone().add(new THREE.Vector3((Math.random()-0.5)*2, (Math.random()-0.5)*2, (Math.random()-0.5)*2)).normalize();
    debrisVel.push(dir.multiplyScalar(0.5 + Math.random() * 2.0));
  }
  debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPos, 3));
  const debrisMat = new THREE.PointsMaterial({ color, size: 0.03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const debris = new THREE.Points(debrisGeo, debrisMat);
  scene.add(debris);

  const flash = new THREE.PointLight(color, 8, 4);
  flash.position.copy(position);
  scene.add(flash);

  impactEffects.push({ ring, ringMat, debris, debrisMat, debrisPos, debrisVel, debrisGeo, flash, age: 0, duration: 1.2 });
}

function updateImpactEffects(dt) {
  for (let i = impactEffects.length - 1; i >= 0; i--) {
    const fx = impactEffects[i];
    fx.age += dt;
    const t = fx.age / fx.duration;
    if (t >= 1) {
      scene.remove(fx.ring); fx.ring.geometry.dispose(); fx.ringMat.dispose();
      scene.remove(fx.debris); fx.debrisGeo.dispose(); fx.debrisMat.dispose();
      scene.remove(fx.flash);
      impactEffects.splice(i, 1);
      continue;
    }
    fx.ring.scale.setScalar(1 + t * 12);
    fx.ringMat.opacity = 1 - t;
    const dp = fx.debrisPos;
    for (let j=0; j<fx.debrisVel.length; j++) {
      dp[j*3] += fx.debrisVel[j].x * dt; dp[j*3+1] += fx.debrisVel[j].y * dt; dp[j*3+2] += fx.debrisVel[j].z * dt;
    }
    fx.debrisGeo.attributes.position.needsUpdate = true;
    fx.debrisMat.opacity = 1 - t;
    fx.flash.intensity = 8 * (1 - t);
  }
}

function triggerScreenFlash() {
  const el = document.createElement('div'); el.className = 'impact-flash';
  document.body.appendChild(el); setTimeout(() => el.remove(), 600);
}

/* ╔═══════════════════════════════════════════════════════════╗
   ║  11. UI WIRING                                           ║
   ╚═══════════════════════════════════════════════════════════╝ */

let totalImpacts = 0, cumulativeScore = 0;

const sizeSlider = document.getElementById('sizeSlider'), speedSlider = document.getElementById('speedSlider');
const angleSlider = document.getElementById('angleSlider'), launchBtn = document.getElementById('launchBtn');
const flightHud = document.getElementById('flightHud');
const materialSelect = document.getElementById('materialSelect');

sizeSlider.addEventListener('input', () => document.getElementById('sizeValue').textContent = sizeSlider.value + ' m');
speedSlider.addEventListener('input', () => document.getElementById('speedValue').textContent = speedSlider.value + ' km/s');
angleSlider.addEventListener('input', () => document.getElementById('angleValue').innerHTML = angleSlider.value + '&deg;');

launchBtn.addEventListener('click', () => {
  if (!targetLocalPoint) return; // Prevent launch without target

  const params = {
    diameter: parseFloat(sizeSlider.value), velocity: parseFloat(speedSlider.value),
    angle: parseFloat(angleSlider.value), materialKey: materialSelect.value,
  };

  launchBtn.disabled = true; launchBtn.textContent = 'Tracking...';
  launchBtn.classList.remove('ready');
  flightHud.style.display = 'block';

  launchMeteoroid(params);

  setTimeout(() => {
    launchBtn.textContent = 'Launch Meteoroid';
    flightHud.style.display = 'none';
  }, 4000);
});

document.getElementById('resetCameraBtn').addEventListener('click', () => globe.resetCamera());

document.getElementById('resetBtn').addEventListener('click', () => {
  craters.forEach(c => { planet.remove(c); c.geometry.dispose(); c.material.dispose(); });
  craters.length = 0;
  activeMeteoroids.forEach(m => { if (m.alive) removeMeteroid(m); });
  activeMeteoroids.length = 0;
  impactEffects.forEach(fx => { scene.remove(fx.ring); scene.remove(fx.debris); scene.remove(fx.flash); });
  impactEffects.length = 0;
  
  if (targetMarker) { planet.remove(targetMarker); targetMarker = null; targetLocalPoint = null; }

  totalImpacts = 0; cumulativeScore = 0;
  document.getElementById('totalImpacts').textContent = '0';
  document.getElementById('totalScore').textContent = '0 pts';
  document.getElementById('resultsPanel').style.display = 'none';
  document.getElementById('impactReport').style.display = 'none';
  document.getElementById('statusDot').className = 'status-dot warning';
  document.getElementById('statusMsg').textContent = 'Click on planet to select target';
  launchBtn.disabled = true;
  launchBtn.classList.remove('ready');
});

function updateScore(result) {
  totalImpacts++; cumulativeScore += result.score;
  document.getElementById('totalImpacts').textContent = totalImpacts;
  document.getElementById('totalScore').textContent = cumulativeScore.toLocaleString() + ' pts';

  document.getElementById('resultsPanel').style.display = 'block';
  const impactReport = document.getElementById('impactReport');
  impactReport.style.display = 'block';
  
  const energyStr = result.megatons < 1 ? (result.megatons * 1000).toFixed(1) + ' KT' : result.megatons.toFixed(1) + ' MT';
  
  document.getElementById('impactDesc').innerHTML = `
    <strong>+${result.score.toLocaleString()} pts</strong><br>
    ${result.description}<br>
    <span style="color:var(--text-muted);font-size:0.7rem;margin-top:4px;display:block;">
      Energy: ${energyStr} | Crater: ${result.craterSize}m
    </span>
  `;
}

/* ╔═══════════════════════════════════════════════════════════╗
   ║  12. ANIMATION LOOP                                      ║
   ╚═══════════════════════════════════════════════════════════╝ */

let isRotating = true;
renderer.domElement.addEventListener('mousedown',  () => { isRotating = false; });
renderer.domElement.addEventListener('touchstart', () => { isRotating = false; }, { passive: true });
renderer.domElement.addEventListener('mouseup',    () => { setTimeout(() => { isRotating = true; }, 3000); });
renderer.domElement.addEventListener('touchend',   () => { setTimeout(() => { isRotating = true; }, 3000); });

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  starMat.uniforms.time.value += 0.01;
  const time = clock.getElapsedTime();
  if (isRotating) planet.rotation.y += 0.001;
  atmosMat.uniforms.viewVector.value.copy(camera.position);

  // Animating the glowing target beacon
  if (targetMarker) {
    const pulse = 1 + Math.sin(time * 8) * 0.25;
    targetMarker.children[0].scale.setScalar(pulse); 
    targetMarker.children[1].material.opacity = 0.3 + Math.sin(time * 12) * 0.4;
  }

  updatePhysics(dt);
  updateImpactEffects(dt);

  const flying = activeMeteoroids.find(m => m.alive && !m.hasHit);

  for (let i = activeMeteoroids.length - 1; i >= 0; i--) { if (!activeMeteoroids[i].alive) activeMeteoroids.splice(i, 1); }

  globe.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', throttle(() => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}, 150));
