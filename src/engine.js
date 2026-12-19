import * as THREE from 'three';
import {
  bowtiePoints,
  butterflyPoints,
  cloudPoints,
  crescentPoints,
  crossPoints,
  doubleHeartPoints,
  fishShapePoints,
  flowerPoints,
  heartPoints,
  knotPoints,
  lanternPoints,
  maplePoints,
  plumPoints,
  polygonPoints,
  smileyPoints,
  snowflakePoints,
  spiralPoints,
  starPoints,
  sunPoints,
  wavePoints,
  yuanbaoPoints
} from './shapes.js';

const MAX_SPARKS = 22000;
const MAX_SMOKE = 4200;
const TRAIL = 7;
const FLAG_TRAIL = 1;
const FLAG_STROBE = 2;
const FLAG_GLITTER = 4;
const FLAG_SPLIT = 8;

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function pickColor(colors) {
  return colors[(Math.random() * colors.length) | 0];
}

function sphereDir() {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
}

function sphereDirEven(i, n) {
  const y = n <= 1 ? 0 : 1 - (i / (n - 1)) * 2;
  const radius = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = i * 2.399963229728653;
  return [Math.cos(theta) * radius, y, Math.sin(theta) * radius];
}

export class FireworkEngine {
  constructor({ scene, camera, audio, world }) {
    this.scene = scene;
    this.camera = camera;
    this.audio = audio;
    this.world = world;
    this.time = 0;
    this.rockets = [];
    this.emitters = [];
    this.pending = [];
    this.flashSprites = [];

    this.px = new Float32Array(MAX_SPARKS);
    this.py = new Float32Array(MAX_SPARKS);
    this.pz = new Float32Array(MAX_SPARKS);
    this.vx = new Float32Array(MAX_SPARKS);
    this.vy = new Float32Array(MAX_SPARKS);
    this.vz = new Float32Array(MAX_SPARKS);
    this.cr = new Float32Array(MAX_SPARKS);
    this.cg = new Float32Array(MAX_SPARKS);
    this.cb = new Float32Array(MAX_SPARKS);
    this.tr = new Float32Array(MAX_SPARKS);
    this.tg = new Float32Array(MAX_SPARKS);
    this.tb = new Float32Array(MAX_SPARKS);
    this.life = new Float32Array(MAX_SPARKS);
    this.maxLife = new Float32Array(MAX_SPARKS);
    this.size = new Float32Array(MAX_SPARKS);
    this.drag = new Float32Array(MAX_SPARKS);
    this.gravity = new Float32Array(MAX_SPARKS);
    this.flags = new Uint8Array(MAX_SPARKS);
    this.hist = new Float32Array(MAX_SPARKS * TRAIL * 3);
    this.free = [];
    this.alive = [];
    this.alivePos = new Int32Array(MAX_SPARKS);
    this.alivePos.fill(-1);
    for (let i = MAX_SPARKS - 1; i >= 0; i -= 1) this.free.push(i);

    this.sx = new Float32Array(MAX_SMOKE);
    this.sy = new Float32Array(MAX_SMOKE);
    this.sz = new Float32Array(MAX_SMOKE);
    this.svx = new Float32Array(MAX_SMOKE);
    this.svy = new Float32Array(MAX_SMOKE);
    this.svz = new Float32Array(MAX_SMOKE);
    this.slife = new Float32Array(MAX_SMOKE);
    this.smax = new Float32Array(MAX_SMOKE);
    this.ssize = new Float32Array(MAX_SMOKE);
    this.sr = new Float32Array(MAX_SMOKE);
    this.sg = new Float32Array(MAX_SMOKE);
    this.sb = new Float32Array(MAX_SMOKE);
    this.smokeFree = [];
    for (let i = MAX_SMOKE - 1; i >= 0; i -= 1) this.smokeFree.push(i);

    this.sparkPos = new Float32Array(MAX_SPARKS * 3);
    this.sparkCol = new Float32Array(MAX_SPARKS * 3);
    this.sparkSize = new Float32Array(MAX_SPARKS);
    this.sparkLife = new Float32Array(MAX_SPARKS);
    this.smokePos = new Float32Array(MAX_SMOKE * 3);
    this.smokeCol = new Float32Array(MAX_SMOKE * 3);
    this.smokeSize = new Float32Array(MAX_SMOKE);
    this.smokeLife = new Float32Array(MAX_SMOKE);
    this.trailPos = new Float32Array(MAX_SPARKS * (TRAIL - 1) * 2 * 3);
    this.trailCol = new Float32Array(MAX_SPARKS * (TRAIL - 1) * 2 * 3);

    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(this.sparkCol, 3));
    this.sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(this.sparkSize, 1));
    this.sparkGeo.setAttribute('aLife', new THREE.BufferAttribute(this.sparkLife, 1));
    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSize;
        attribute float aLife;
        attribute vec3 aColor;
        varying vec3 vColor;
        varying float vLife;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          vLife = aLife;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (248.0 / max(10.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vLife;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          float core = exp(-d * d * 46.0);
          float glow = exp(-d * d * 12.0);
          float alpha = (core * 1.35 + glow * 0.28) * vLife;
          vec3 col = vColor * (core * 1.25 + glow * 0.35);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.sparks = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);

    this.smokeGeo = new THREE.BufferGeometry();
    this.smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePos, 3));
    this.smokeGeo.setAttribute('aColor', new THREE.BufferAttribute(this.smokeCol, 3));
    this.smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(this.smokeSize, 1));
    this.smokeGeo.setAttribute('aLife', new THREE.BufferAttribute(this.smokeLife, 1));
    this.smokeMat = new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: `
        attribute float aSize;
        attribute float aLife;
        attribute vec3 aColor;
        varying float vLife;
        varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vLife = aLife;
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (260.0 / max(8.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vLife;
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.48) discard;
          float a = smoothstep(0.48, 0.0, d) * vLife * 0.26;
          gl_FragColor = vec4(vColor, a);
        }
      `
    });
    this.smoke = new THREE.Points(this.smokeGeo, this.smokeMat);
    this.smoke.frustumCulled = false;
    scene.add(this.smoke);

    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3));
    this.trailGeo.setAttribute('color', new THREE.BufferAttribute(this.trailCol, 3));
    this.trails = new THREE.LineSegments(
      this.trailGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.trails.frustumCulled = false;
    scene.add(this.trails);
  }

  setPixelRatio(value) {
    this.sparkMat.uniforms.uPixelRatio.value = value;
    this.smokeMat.uniforms.uPixelRatio.value = value;
  }

  launch(spec, x, z = rand(-58, -46)) {
    if (x == null) x = rand(-this.halfWidth(), this.halfWidth());
    const mode = spec.launch || 'shell';
    spec = this.enlarge(spec);
    if (mode === 'crackers') {
      this.burstCrackers(spec, x, z);
      return;
    }
    if (mode === 'candle') {
      this.emitters.push({ spec, x, z, y: 0.6, age: 0, duration: 2.2, kind: 'candle', next: 0 });
      this.audio.playLaunch({ duration: 0.4, distance: this.distance(x, 8, z) });
      return;
    }
    if (mode === 'cake') {
      const shots = spec.shots || 8;
      for (let i = 0; i < shots; i += 1) {
        this.pending.push({
          t: this.time + i * 0.16,
          spec: { ...spec, launch: 'shell', family: i % 2 ? 'peony' : 'chrysanthemum', count: 180 },
          x: x + rand(-28, 28),
          z: z + rand(-6, 6)
        });
      }
      return;
    }
    if (mode === 'meteor') {
      for (let i = 0; i < 10; i += 1) {
        this.pending.push({
          t: this.time + i * 0.08,
          spec: { ...spec, launch: 'comet' },
          x: x + rand(-48, 48),
          z: z + rand(-8, 4)
        });
      }
      return;
    }
    if (this.rockets.length > 14) return;
    this.spawnRocket(spec, x, z, mode);
  }

  spawnRocket(spec, x, z, mode) {
    const base = this.burstHeight();
    const height = mode === 'mine' ? base * 0.42 : mode === 'comet' ? base * 1.02 : base * rand(0.92, 1.08);
    const rocket = {
      spec,
      mode,
      x,
      y: 0.4,
      z,
      vx: mode === 'monkey' || mode === 'tourbillion' ? rand(-6, 6) : rand(-1.6, 1.6),
      vy: mode === 'mine' ? rand(26, 32) : rand(52, 64),
      vz: rand(-0.8, 0.8),
      targetY: height,
      age: 0,
      alive: true
    };
    this.rockets.push(rocket);
    this.audio.playLaunch({
      duration: mode === 'mine' ? 0.42 : 0.72,
      distance: this.distance(x, 10, z),
      whistle: mode === 'monkey' || mode === 'tourbillion'
    });
  }

  viewDist() {
    return 184;
  }

  halfWidth() {
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    return Math.tan(hFov / 2) * this.viewDist() * 0.78;
  }

  halfHeight() {
    return Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.viewDist();
  }

  burstHeight() {
    return 34 + this.halfHeight() * 0.78;
  }

  sizeScale() {
    const span = Math.min(this.halfWidth() * 2, this.halfHeight() * 1.7);
    return THREE.MathUtils.clamp(span / 78, 2.55, 3.8);
  }

  enlarge(spec) {
    if (spec._big) return spec;
    const scale = this.sizeScale();
    return {
      ...spec,
      _big: true,
      speed: spec.speed * scale,
      count: Math.round(spec.count * 1.22),
      size: spec.size * 1.62
    };
  }

  burstCrackers(spec, x, z) {
    const shots = spec.shots || 32;
    for (let i = 0; i < shots; i += 1) {
      this.pending.push({
        t: this.time + i * 0.045,
        kind: 'cracker',
        x: x + rand(-1.4, 1.4),
        y: 0.4,
        z: z + rand(-0.6, 0.6),
        spec
      });
    }
  }

  explode(spec, x, y, z) {
    spec = this.enlarge(spec);
    const color = spec.colors[0];
    this.world.setFlash(0.16 + spec.boom * 0.08, color);
    this.spawnFlash(x, y, z, color, 1.8 + spec.boom * 0.8);
    this.audio.playBurst({
      size: spec.boom,
      crackle: spec.crackle,
      distance: this.distance(x, y, z),
      kind: spec.family
    });

    const family = spec.family;
    if (family === 'heart') this.burstShape(spec, x, y, z, heartPoints(spec.count));
    else if (family === 'star') this.burstShape(spec, x, y, z, starPoints(spec.count));
    else if (family === 'smiley') this.burstShape(spec, x, y, z, smileyPoints(spec.count));
    else if (family === 'snowflake') this.burstShape(spec, x, y, z, snowflakePoints(spec.count));
    else if (family === 'butterfly') this.burstShape(spec, x, y, z, butterflyPoints(spec.count));
    else if (family === 'diamond') this.burstShape(spec, x, y, z, polygonPoints(spec.count, 4));
    else if (family === 'hexagon') this.burstShape(spec, x, y, z, polygonPoints(spec.count, 6));
    else if (family === 'spiral') this.burstShape(spec, x, y, z, spiralPoints(spec.count));
    else if (family === 'wave') this.burstShape(spec, x, y, z, wavePoints(spec.count));
    else if (family === 'eight_star') this.burstShape(spec, x, y, z, starPoints(spec.count, 8));
    else if (family === 'crescent') this.burstShape(spec, x, y, z, crescentPoints(spec.count));
    else if (family === 'lantern') this.burstShape(spec, x, y, z, lanternPoints(spec.count));
    else if (family === 'bowtie') this.burstShape(spec, x, y, z, bowtiePoints(spec.count));
    else if (family === 'plum') this.burstShape(spec, x, y, z, plumPoints(spec.count));
    else if (family === 'maple') this.burstShape(spec, x, y, z, maplePoints(spec.count));
    else if (family === 'fish_shape') this.burstShape(spec, x, y, z, fishShapePoints(spec.count));
    else if (family === 'cloud') this.burstShape(spec, x, y, z, cloudPoints(spec.count));
    else if (family === 'yuanbao') this.burstShape(spec, x, y, z, yuanbaoPoints(spec.count));
    else if (family === 'knot') this.burstShape(spec, x, y, z, knotPoints(spec.count));
    else if (family === 'sun') this.burstShape(spec, x, y, z, sunPoints(spec.count));
    else if (family === 'flower') this.burstShape(spec, x, y, z, flowerPoints(spec.count));
    else if (family === 'double_heart') this.burstShape(spec, x, y, z, doubleHeartPoints(spec.count));
    else if (family === 'cross') this.burstShape(spec, x, y, z, crossPoints(spec.count));
    else if (family === 'triangle') this.burstShape(spec, x, y, z, polygonPoints(spec.count, 3));
    else if (family === 'pentagon') this.burstShape(spec, x, y, z, polygonPoints(spec.count, 5));
    else if (family === 'ring') this.burstRing(spec, x, y, z, 1);
    else if (family === 'double_ring') {
      this.burstRing(spec, x, y, z, 1);
      this.burstRing({ ...spec, colors: spec.colors.slice().reverse() }, x, y, z, 0.62);
    } else if (family === 'triple_ring') {
      this.burstRing(spec, x, y, z, 1);
      this.burstRing(spec, x, y, z, 0.7);
      this.burstRing(spec, x, y, z, 0.42);
    } else if (family === 'saturn') {
      this.burstSphere(spec, x, y, z, spec.count * 0.55, spec.speed * 0.55);
      this.burstRing(spec, x, y, z, 1.05);
    } else if (family === 'palm') this.burstPalm(spec, x, y, z);
    else if (family === 'fan') this.burstFan(spec, x, y, z);
    else if (family === 'pistil' || spec.pistil) {
      this.burstSphere({ ...spec, colors: spec.innerColors || spec.colors, count: spec.count * 0.38, speed: spec.speed * 0.55 }, x, y, z);
      this.burstSphereEven(spec, x, y, z, spec.count * 0.7, spec.speed);
    } else if (family === 'triple') {
      this.burstSphereEven({ ...spec, colors: spec.colors, count: spec.count * 0.28, speed: spec.speed * 0.42 }, x, y, z);
      this.burstSphereEven({ ...spec, count: spec.count * 0.32, speed: spec.speed * 0.7 }, x, y, z);
      this.burstSphereEven(spec, x, y, z, spec.count * 0.4, spec.speed);
    } else if (family === 'mine') this.burstMine(spec, x, y, z);
    else if (family === 'rain' || family === 'time_rain') this.burstRain(spec, x, y, z);
    else if (family === 'horsetail') this.burstHorsetail(spec, x, y, z);
    else if (family === 'spinner' || family === 'tourbillion') this.burstSpinner(spec, x, y, z);
    else if (family === 'dahlia') this.burstDahlia(spec, x, y, z);
    else if (family === 'spider') this.burstSpider(spec, x, y, z);
    else if (family === 'falling_leaves' || family === 'bees') this.burstDrift(spec, x, y, z);
    else if (family === 'diadem') this.burstDiadem(spec, x, y, z);
    else if (family === 'willow_rain' || family === 'curtain') this.burstCurtain(spec, x, y, z);
    else if (family === 'fish') this.burstFish(spec, x, y, z);
    else if (family === 'ring_pistil') {
      this.burstSphere({ ...spec, colors: spec.innerColors || spec.colors, count: spec.count * 0.4, speed: spec.speed * 0.5 }, x, y, z);
      this.burstRing(spec, x, y, z, 1);
    } else if (family === 'crossette_ring') {
      this.burstRing({ ...spec, split: 1 }, x, y, z, 1);
    } else if (family === 'multibreak') {
      this.burstSphere(spec, x, y, z, spec.count * 0.55, spec.speed);
      const pieces = spec.pieces || 5;
      for (let i = 0; i < pieces; i += 1) {
        const a = (i / pieces) * Math.PI * 2;
        this.pending.push({
          t: this.time + 0.28 + i * 0.05,
          kind: 'airburst',
          spec: { ...spec, family: 'peony', boom: spec.boom * 0.55, count: 90, speed: spec.speed * 0.62, _big: true },
          x: x + Math.cos(a) * 7,
          y: y + rand(-2, 4),
          z: z + Math.sin(a) * 5
        });
      }
    } else if (family === 'willow' || family === 'kamuro' || family === 'brocade' || family === 'strobe_willow' || family === 'ghost') {
      this.burstSphereEven(spec, x, y, z, spec.count, spec.speed, 0.86, 1.04);
    } else if (family === 'chrysanthemum' || family === 'shell' || family === 'pistil') {
      this.burstSphereEven(spec, x, y, z, spec.count, spec.speed, 0.9, 1.06);
    } else if (family === 'peony') {
      this.burstSphere(spec, x, y, z, spec.count, spec.speed);
    } else this.burstSphere(spec, x, y, z, spec.count, spec.speed);
  }

  burstSphere(spec, x, y, z, count = spec.count, speed = spec.speed) {
    for (let i = 0; i < count; i += 1) {
      const dir = sphereDir();
      const spd = speed * rand(0.72, 1.08);
      this.spawnSpark(spec, x, y, z, dir[0] * spd, dir[1] * spd, dir[2] * spd);
    }
  }

  burstSphereEven(spec, x, y, z, count = spec.count, speed = spec.speed, minSpd = 0.9, maxSpd = 1.06) {
    const n = Math.max(1, Math.floor(count));
    for (let i = 0; i < n; i += 1) {
      const dir = sphereDirEven(i, n);
      const spd = speed * rand(minSpd, maxSpd);
      this.spawnSpark(spec, x, y, z, dir[0] * spd, dir[1] * spd, dir[2] * spd);
    }
  }

  burstLinger(spec, x, y, z) {
    const linger = {
      ...spec,
      trail: spec.strobe ? 0 : 1,
      glitter: 1,
      strobe: spec.strobe ? 1 : 0,
      life: Math.max(spec.life, 2.6),
      drag: 0.55,
      gravity: 3.4,
      size: spec.size * 0.82
    };
    const count = Math.floor(spec.count * 0.28);
    for (let i = 0; i < count; i += 1) {
      const dir = sphereDir();
      const spd = spec.speed * rand(0.18, 0.62);
      this.spawnSpark(linger, x, y, z, dir[0] * spd, dir[1] * spd, dir[2] * spd);
    }
  }

  burstRing(spec, x, y, z, scale) {
    const tilt = rand(0, Math.PI);
    const count = Math.floor(spec.count * 0.7);
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const spd = spec.speed * scale * rand(0.94, 1.04);
      const vx = Math.cos(a) * spd;
      const vy = Math.sin(a) * spd * Math.cos(tilt);
      const vz = Math.sin(a) * spd * Math.sin(tilt);
      this.spawnSpark(spec, x, y, z, vx, vy, vz);
    }
  }

  burstPalm(spec, x, y, z) {
    const arms = spec.arms || 16;
    const perArm = 14;
    for (let a = 0; a < arms; a += 1) {
      const yaw = (a / arms) * Math.PI * 2 + rand(-0.05, 0.05);
      const pitch = rand(0.42, 1.05);
      for (let k = 0; k < perArm; k += 1) {
        const t = k / (perArm - 1);
        const spd = spec.speed * (0.62 + t * 0.46) * rand(0.94, 1.04);
        this.spawnSpark(
          spec,
          x,
          y,
          z,
          Math.cos(yaw) * Math.cos(pitch) * spd,
          Math.sin(pitch) * spd * (0.92 + t * 0.12),
          Math.sin(yaw) * Math.cos(pitch) * spd
        );
      }
    }
  }

  burstFan(spec, x, y, z) {
    for (let i = 0; i < spec.count; i += 1) {
      const a = rand(-0.9, 0.9);
      const spd = spec.speed * rand(0.7, 1.05);
      this.spawnSpark(spec, x, y, z, Math.sin(a) * spd, Math.cos(a) * spd * 0.85, rand(-1.2, 1.2));
    }
  }

  burstMine(spec, x, y, z) {
    for (let i = 0; i < spec.count; i += 1) {
      const a = rand(0, Math.PI * 2);
      const pitch = rand(0.55, 1.25);
      const spd = spec.speed * rand(0.7, 1.1);
      this.spawnSpark(
        spec,
        x,
        y,
        z,
        Math.cos(a) * Math.cos(pitch) * spd,
        Math.sin(pitch) * spd,
        Math.sin(a) * Math.cos(pitch) * spd
      );
    }
  }

  burstRain(spec, x, y, z) {
    for (let i = 0; i < spec.count; i += 1) {
      this.spawnSpark(spec, x + rand(-8, 8), y + rand(-2, 3), z + rand(-6, 6), rand(-1, 1), rand(-1, 1), rand(-1, 1));
    }
  }

  burstHorsetail(spec, x, y, z) {
    for (let i = 0; i < spec.count; i += 1) {
      const dir = sphereDir();
      const spd = spec.speed * rand(0.4, 0.9);
      this.spawnSpark(spec, x, y, z, dir[0] * spd, Math.abs(dir[1]) * spd * 0.4, dir[2] * spd);
    }
  }

  burstSpinner(spec, x, y, z) {
    for (let i = 0; i < spec.count; i += 1) {
      const a = (i / spec.count) * Math.PI * 8;
      const spd = spec.speed * (0.4 + (i / spec.count) * 0.7);
      this.spawnSpark(spec, x, y, z, Math.cos(a) * spd, rand(-1, 2), Math.sin(a) * spd);
    }
  }

  burstDahlia(spec, x, y, z) {
    const rays = 18;
    const per = Math.max(5, Math.floor(spec.count / rays));
    for (let a = 0; a < rays; a += 1) {
      const yaw = (a / rays) * Math.PI * 2 + rand(-0.05, 0.05);
      const pitch = rand(-0.35, 0.55);
      for (let k = 0; k < per; k += 1) {
        const spd = spec.speed * rand(0.78, 1.08);
        this.spawnSpark(
          spec,
          x,
          y,
          z,
          Math.cos(yaw) * Math.cos(pitch) * spd,
          Math.sin(pitch) * spd,
          Math.sin(yaw) * Math.cos(pitch) * spd
        );
      }
    }
  }

  burstSpider(spec, x, y, z) {
    const rays = 28;
    const per = Math.max(4, Math.floor(spec.count / rays));
    for (let a = 0; a < rays; a += 1) {
      const dir = sphereDirEven(a, rays);
      for (let k = 0; k < per; k += 1) {
        const spd = spec.speed * rand(0.92, 1.12);
        this.spawnSpark(spec, x, y, z, dir[0] * spd, dir[1] * spd, dir[2] * spd);
      }
    }
  }

  burstDrift(spec, x, y, z) {
    for (let i = 0; i < spec.count; i += 1) {
      this.spawnSpark(
        spec,
        x + rand(-3, 3),
        y + rand(-2, 2),
        z + rand(-3, 3),
        rand(-spec.speed, spec.speed),
        rand(-spec.speed * 0.35, spec.speed * 0.55),
        rand(-spec.speed, spec.speed)
      );
    }
  }

  burstDiadem(spec, x, y, z) {
    this.burstSphere(spec, x, y, z, spec.count * 0.72, spec.speed * 0.82);
    this.burstRing({ ...spec, colors: spec.innerColors || spec.colors }, x, y + 2.4, z, 0.78);
  }

  burstCurtain(spec, x, y, z) {
    const wide = spec.family === 'curtain' ? 16 : 11;
    for (let i = 0; i < spec.count; i += 1) {
      this.spawnSpark(
        spec,
        x + rand(-wide, wide),
        y + rand(-1, 4),
        z + rand(-4, 4),
        rand(-1.2, 1.2),
        rand(-2.4, 0.4),
        rand(-1.1, 1.1)
      );
    }
  }

  burstFish(spec, x, y, z) {
    for (let i = 0; i < spec.count; i += 1) {
      const a = rand(0, Math.PI * 2);
      const spd = spec.speed * rand(0.55, 1.05);
      const side = i % 2 === 0 ? 1 : -1;
      this.spawnSpark(
        spec,
        x,
        y,
        z,
        Math.cos(a) * spd,
        Math.sin(a * 2) * spd * 0.25 + side * 1.4,
        Math.sin(a) * spd
      );
    }
  }

  burstShape(spec, x, y, z, points) {
    const basis = this.cameraBasis();
    const scale = spec.speed * 0.98;
    for (let i = 0; i < points.length; i += 1) {
      const [px, py] = points[i];
      const jitter = 0.04;
      this.spawnSpark(
        spec,
        x,
        y,
        z,
        (basis.rx * px + basis.ux * py + rand(-jitter, jitter)) * scale,
        (basis.ry * px + basis.uy * py + rand(-jitter, jitter)) * scale,
        (basis.rz * px + basis.uz * py + rand(-jitter, jitter)) * scale
      );
    }
  }

  cameraBasis() {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    return { rx: right.x, ry: right.y, rz: right.z, ux: up.x, uy: up.y, uz: up.z };
  }

  spawnSpark(spec, x, y, z, vx, vy, vz) {
    if (!this.free.length) return;
    const i = this.free.pop();
    this.alivePos[i] = this.alive.length;
    this.alive.push(i);
    const color = pickColor(spec.colors);
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.cr[i] = color[0];
    this.cg[i] = color[1];
    this.cb[i] = color[2];
    if (spec.changeTo) {
      this.tr[i] = spec.changeTo[1][0];
      this.tg[i] = spec.changeTo[1][1];
      this.tb[i] = spec.changeTo[1][2];
    } else {
      this.tr[i] = color[0] * 0.45;
      this.tg[i] = color[1] * 0.28;
      this.tb[i] = color[2] * 0.12;
    }
    this.maxLife[i] = spec.life * rand(0.82, 1.12);
    this.life[i] = this.maxLife[i];
    this.size[i] = spec.size * rand(0.8, 1.2);
    this.drag[i] = spec.drag;
    this.gravity[i] = spec.gravity;
    this.flags[i] = (spec.trail ? FLAG_TRAIL : 0) | (spec.strobe ? FLAG_STROBE : 0) | (spec.glitter ? FLAG_GLITTER : 0) | (spec.split ? FLAG_SPLIT : 0);
    for (let t = 0; t < TRAIL; t += 1) {
      const h = (i * TRAIL + t) * 3;
      this.hist[h] = x;
      this.hist[h + 1] = y;
      this.hist[h + 2] = z;
    }
  }

  spawnSmoke(x, y, z, color = [0.28, 0.24, 0.26]) {
    if (!this.smokeFree.length) return;
    const i = this.smokeFree.pop();
    this.sx[i] = x;
    this.sy[i] = y;
    this.sz[i] = z;
    this.svx[i] = rand(-0.7, 0.7);
    this.svy[i] = rand(0.15, 0.85);
    this.svz[i] = rand(-0.55, 0.55);
    this.smax[i] = rand(3.4, 5.8);
    this.slife[i] = this.smax[i];
    this.ssize[i] = rand(8, 16);
    this.sr[i] = 0.16 + color[0] * 0.42;
    this.sg[i] = 0.14 + color[1] * 0.34;
    this.sb[i] = 0.16 + color[2] * 0.42;
  }

  spawnSmokeBurst(x, y, z, count, color) {
    for (let i = 0; i < count; i += 1) {
      this.spawnSmoke(x + rand(-2.4, 2.4), y + rand(-2.2, 2.2), z + rand(-2.2, 2.2), color);
    }
  }

  spawnFlash(x, y, z, color, size) {
    this.spawnSpark(
      {
        colors: [[1, 0.96, 0.85], color],
        life: 0.18,
        size,
        drag: 2.4,
        gravity: 0,
        trail: 0
      },
      x,
      y,
      z,
      0,
      0,
      0
    );
  }

  distance(x, y, z) {
    const dx = x - this.camera.position.x;
    const dy = y - this.camera.position.y;
    const dz = z - this.camera.position.z;
    return Math.hypot(dx, dy, dz);
  }

  update(dt) {
    this.time += dt;
    this.updatePending();
    this.updateRockets(dt);
    this.updateEmitters(dt);
    this.updateSparks(dt);
    this.syncBuffers();
  }

  updatePending() {
    for (let i = this.pending.length - 1; i >= 0; i -= 1) {
      const item = this.pending[i];
      if (item.t > this.time) continue;
      this.pending.splice(i, 1);
      if (item.kind === 'cracker') {
        this.world.setFlash(0.18, [1, 0.7, 0.3]);
        for (let k = 0; k < 7; k += 1) {
          this.spawnSpark(item.spec, item.x, item.y, item.z, rand(-3, 3), rand(1, 5), rand(-3, 3));
        }
      } else if (item.kind === 'airburst') {
        this.explode(item.spec, item.x, item.y, item.z);
      } else {
        this.launch(item.spec, item.x, item.z);
      }
    }
  }

  updateRockets(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i -= 1) {
      const r = this.rockets[i];
      r.age += dt;
      if (r.mode === 'monkey' || r.mode === 'tourbillion') {
        const spin = r.mode === 'tourbillion' ? 12 : 18;
        r.vx += Math.sin(r.age * spin) * 18 * dt;
        r.vz += Math.cos(r.age * (spin - 3)) * 16 * dt;
      }
      r.vy -= 6.5 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      this.spawnSpark(
        { colors: [[1, 0.9, 0.55], [1, 0.72, 0.28]], life: 0.62, size: 3.1, drag: 0.7, gravity: 1.4, trail: 1 },
        r.x,
        r.y,
        r.z,
        rand(-0.35, 0.35),
        rand(-2.4, -0.4),
        rand(-0.35, 0.35)
      );
      this.spawnSpark(
        { colors: [[1, 0.78, 0.32]], life: 0.38, size: 2.2, drag: 1.1, gravity: 2.2, trail: 1 },
        r.x,
        r.y,
        r.z,
        rand(-0.8, 0.8),
        rand(-1.6, 0.1),
        rand(-0.8, 0.8)
      );
      if (r.y >= r.targetY || r.vy <= 2) {
        if (r.mode === 'double_kick') {
          this.audio.playDoubleKick({ distance: this.distance(r.x, r.y, r.z) });
          this.explode({ ...r.spec, family: 'peony', boom: 0.7 }, r.x, r.y, r.z);
          this.explode(r.spec, r.x + rand(-1, 1), r.y + 8, r.z);
        } else if (r.mode === 'comet') {
          this.explode({ ...r.spec, count: 50, speed: 8, boom: 0.4 }, r.x, r.y, r.z);
        } else {
          this.explode(r.spec, r.x, r.y, r.z);
        }
        this.rockets.splice(i, 1);
      }
    }
  }

  updateEmitters(dt) {
    for (let i = this.emitters.length - 1; i >= 0; i -= 1) {
      const e = this.emitters[i];
      e.age += dt;
      if (e.kind === 'fountain') {
        for (let k = 0; k < 8; k += 1) {
          this.spawnSpark(e.spec, e.x, e.y, e.z, rand(-2.2, 2.2), rand(14, 20), rand(-2.2, 2.2));
        }
      } else if (e.kind === 'waterfall') {
        for (let k = 0; k < 10; k += 1) {
          this.spawnSpark(e.spec, e.x + rand(-7, 7), e.y, e.z + rand(-1, 1), rand(-0.4, 0.4), rand(-0.4, 0.2), rand(-0.3, 0.3));
        }
      } else if (e.kind === 'candle' && e.age >= e.next) {
        e.next += 0.22;
        this.explode({ ...e.spec, family: 'peony', count: 40, speed: 8, boom: 0.35, life: 1.1 }, e.x, this.burstHeight() * (0.45 + e.age * 0.18), e.z);
      }
      if (e.age >= e.duration) this.emitters.splice(i, 1);
    }
  }

  releaseSpark(i) {
    if (this.alivePos[i] < 0) return;
    this.life[i] = 0;
    const pos = this.alivePos[i];
    const last = this.alive.pop();
    if (last !== i) {
      this.alive[pos] = last;
      this.alivePos[last] = pos;
    }
    this.alivePos[i] = -1;
    this.free.push(i);
  }

  updateSparks(dt) {
    const wind = Math.sin(this.time * 0.35) * 0.35;
    for (let a = this.alive.length - 1; a >= 0; a -= 1) {
      const i = this.alive[a];
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.releaseSpark(i);
        continue;
      }
      if (this.flags[i] & FLAG_SPLIT && this.life[i] < this.maxLife[i] - 0.38) {
        this.flags[i] &= ~FLAG_SPLIT;
        const spd = 7;
        for (let s = 0; s < 4; s += 1) {
          const ang = (s / 4) * Math.PI * 2;
          this.spawnSpark(
            {
              colors: [[this.cr[i], this.cg[i], this.cb[i]]],
              life: 0.9,
              size: this.size[i],
              drag: 1.3,
              gravity: 6.4,
              trail: 1
            },
            this.px[i],
            this.py[i],
            this.pz[i],
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            rand(-1, 1)
          );
        }
        this.releaseSpark(i);
        continue;
      }
      const damp = Math.exp(-this.drag[i] * dt);
      this.vx[i] = this.vx[i] * damp + wind * dt;
      this.vy[i] = this.vy[i] * damp - this.gravity[i] * dt;
      this.vz[i] *= damp;
      if (this.flags[i] & FLAG_TRAIL) {
        for (let t = TRAIL - 1; t > 0; t -= 1) {
          const dst = (i * TRAIL + t) * 3;
          const src = (i * TRAIL + t - 1) * 3;
          this.hist[dst] = this.hist[src];
          this.hist[dst + 1] = this.hist[src + 1];
          this.hist[dst + 2] = this.hist[src + 2];
        }
        const h0 = i * TRAIL * 3;
        this.hist[h0] = this.px[i];
        this.hist[h0 + 1] = this.py[i];
        this.hist[h0 + 2] = this.pz[i];
      }
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
    }
  }

  updateSmoke(dt) {
    for (let i = 0; i < MAX_SMOKE; i += 1) {
      if (this.slife[i] <= 0) continue;
      this.slife[i] -= dt;
      if (this.slife[i] <= 0) {
        this.smokeFree.push(i);
        continue;
      }
      this.sx[i] += this.svx[i] * dt;
      this.sy[i] += this.svy[i] * dt;
      this.sz[i] += this.svz[i] * dt;
      this.ssize[i] += dt * 3.6;
    }
  }

  syncBuffers() {
    let sparkN = 0;
    let trailV = 0;
    for (let a = 0; a < this.alive.length; a += 1) {
      const i = this.alive[a];
      const age = 1 - this.life[i] / this.maxLife[i];
      let fade = this.life[i] / this.maxLife[i];
      if (this.flags[i] & FLAG_STROBE) fade *= Math.sin(this.time * 28 + i) > 0 ? 1 : 0.08;
      if (this.flags[i] & FLAG_GLITTER) fade *= 0.45 + 0.55 * Math.abs(Math.sin(this.time * 22 + i * 0.7));
      const heat = Math.min(1, age * 6);
      const cool = Math.max(0, (age - 0.45) / 0.55);
      const r = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, this.cr[i], heat), this.tr[i], cool);
      const g = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.95, this.cg[i], heat), this.tg[i], cool);
      const b = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.8, this.cb[i], heat), this.tb[i], cool);
      this.sparkPos[sparkN * 3] = this.px[i];
      this.sparkPos[sparkN * 3 + 1] = this.py[i];
      this.sparkPos[sparkN * 3 + 2] = this.pz[i];
      this.sparkCol[sparkN * 3] = r;
      this.sparkCol[sparkN * 3 + 1] = g;
      this.sparkCol[sparkN * 3 + 2] = b;
      this.sparkSize[sparkN] = this.size[i] * (0.7 + fade * 0.6);
      this.sparkLife[sparkN] = Math.max(0.05, fade);
      sparkN += 1;

      if (this.flags[i] & FLAG_TRAIL) {
        for (let t = 0; t < TRAIL - 1; t += 1) {
          const a = (i * TRAIL + t) * 3;
          const bidx = (i * TRAIL + t + 1) * 3;
          const fadeA = fade * (1 - t / TRAIL) * 0.85;
          const fadeB = fade * (1 - (t + 1) / TRAIL) * 0.85;
          this.trailPos[trailV * 3] = this.hist[a];
          this.trailPos[trailV * 3 + 1] = this.hist[a + 1];
          this.trailPos[trailV * 3 + 2] = this.hist[a + 2];
          this.trailCol[trailV * 3] = r * fadeA;
          this.trailCol[trailV * 3 + 1] = g * fadeA;
          this.trailCol[trailV * 3 + 2] = b * fadeA;
          trailV += 1;
          this.trailPos[trailV * 3] = this.hist[bidx];
          this.trailPos[trailV * 3 + 1] = this.hist[bidx + 1];
          this.trailPos[trailV * 3 + 2] = this.hist[bidx + 2];
          this.trailCol[trailV * 3] = r * fadeB;
          this.trailCol[trailV * 3 + 1] = g * fadeB;
          this.trailCol[trailV * 3 + 2] = b * fadeB;
          trailV += 1;
        }
      }
    }
    this.sparkGeo.setDrawRange(0, sparkN);
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkGeo.attributes.aColor.needsUpdate = true;
    this.sparkGeo.attributes.aSize.needsUpdate = true;
    this.sparkGeo.attributes.aLife.needsUpdate = true;
    this.trailGeo.setDrawRange(0, trailV);
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailGeo.attributes.color.needsUpdate = true;

    this.smokeGeo.setDrawRange(0, 0);
  }
}
