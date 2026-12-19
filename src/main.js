import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FIREWORKS, randomFirework } from './catalog.js';
import { FireworkAudio } from './audio.js';
import { createWorld } from './world.js';
import { FireworkEngine } from './engine.js';

const canvas = document.getElementById('stage');
const gate = document.getElementById('gate');
const hud = document.getElementById('hud');
const catalogPanel = document.getElementById('catalog');
const catalogGrid = document.getElementById('catalogGrid');
const muteBtn = document.getElementById('muteBtn');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x05070d, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 800);
camera.position.set(0, 5.2, 128);

function syncCamera() {
  camera.lookAt(0, 70, -36);
}

const world = createWorld(scene);
const audio = new FireworkAudio();
const engine = new FireworkEngine({ scene, camera, audio, world });
engine.setPixelRatio(renderer.getPixelRatio());
syncCamera();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.18, 0.16, 0.7);
composer.addPass(bloom);
composer.addPass(new OutputPass());

FIREWORKS.forEach((item) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = `${item.id}. ${item.name}`;
  btn.addEventListener('click', () => fire(item));
  catalogGrid.appendChild(btn);
});

let started = false;
let muted = false;
let nextAuto = 0.5;
let last = performance.now();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const skyPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 50);

function skyHalfWidth() {
  return engine.halfWidth();
}

function fire(spec, x, z) {
  engine.launch(spec, x, z);
}

async function enter() {
  if (started) return;
  started = true;
  await audio.unlock();
  gate.classList.add('hidden');
  hud.classList.remove('hidden');
  fire(FIREWORKS.find((item) => item.name === '满堂红') || FIREWORKS[0], 0, -52);
  fire(randomFirework(), -skyHalfWidth() * 0.7, -50);
  fire(randomFirework(), skyHalfWidth() * 0.7, -54);
}

document.getElementById('enterBtn').addEventListener('click', enter);
document.getElementById('catalogBtn').addEventListener('click', () => catalogPanel.classList.toggle('hidden'));
document.getElementById('closeCatalog').addEventListener('click', () => catalogPanel.classList.add('hidden'));
muteBtn.addEventListener('click', () => {
  muted = !muted;
  audio.setMuted(muted);
  muteBtn.textContent = muted ? '静音' : '声音';
});

canvas.addEventListener('pointerdown', (event) => {
  if (!started) return;
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = new THREE.Vector3();
  raycaster.ray.intersectPlane(skyPlane, hit);
  fire(randomFirework(), hit.x, hit.z);
});

window.addEventListener('keydown', (event) => {
  if (!started) return;
  if (event.code === 'Space') {
    event.preventDefault();
    fire(randomFirework());
  } else if (event.key === 'm' || event.key === 'M') {
    muteBtn.click();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloom.setSize(window.innerWidth, window.innerHeight);
  engine.setPixelRatio(renderer.getPixelRatio());
  syncCamera();
});

let lastFrameAt = performance.now();

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  lastFrameAt = now;
  if (started) {
    nextAuto -= dt;
    if (nextAuto <= 0) {
      const z = -52 + (Math.random() - 0.5) * 10;
      const span = skyHalfWidth();
      fire(randomFirework(), (Math.random() - 0.5) * span * 2, z);
      if (Math.random() < 0.7) {
        fire(randomFirework(), (Math.random() - 0.5) * span * 2, z + (Math.random() - 0.5) * 6);
      }
      nextAuto = 0.46 + Math.random() * 0.34;
    }
  }
  engine.update(dt);
  world.update(dt);
  composer.render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
setInterval(() => {
  if (performance.now() - lastFrameAt > 90) frame(performance.now());
}, 32);
