import * as THREE from 'three';

function makeSky() {
  const uniforms = {
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(1, 0.72, 0.4) }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform float uFlash;
      uniform vec3 uFlashColor;
      void main() {
        float h = normalize(vPos).y;
        vec3 zenith = vec3(0.008, 0.012, 0.038);
        vec3 horizon = vec3(0.07, 0.055, 0.08);
        vec3 ground = vec3(0.01, 0.014, 0.02);
        vec3 col = mix(horizon, zenith, smoothstep(-0.02, 0.55, h));
        col = mix(ground, col, smoothstep(-0.18, 0.02, h));
        col += uFlashColor * uFlash * (0.08 + 0.16 * smoothstep(-0.1, 0.4, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 24), material);
  return { mesh, uniforms };
}

function makeStars() {
  const count = 5200;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const milky = i > count * 0.72;
    const theta = milky ? Math.random() * Math.PI * 2 : Math.random() * Math.PI * 2;
    const phi = milky
      ? Math.PI * 0.42 + (Math.random() - 0.5) * 0.38
      : Math.acos(THREE.MathUtils.randFloat(0.02, 0.98));
    const r = 380;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const mag = Math.pow(Math.random(), 2.4);
    sizes[i] = milky ? 0.7 + mag * 1.1 : 0.8 + mag * 2.6;
    const warm = Math.random();
    colors[i * 3] = warm > 0.82 ? 1.0 : 0.78 + Math.random() * 0.2;
    colors[i * 3 + 1] = 0.82 + Math.random() * 0.16;
    colors[i * 3 + 2] = warm > 0.82 ? 0.72 : 0.95 + Math.random() * 0.05;
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      void main() {
        vColor = aColor;
        vTwinkle = 0.72 + 0.28 * sin(uTime * (1.3 + aPhase) + aPhase * 4.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * vTwinkle;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.05, d) * vTwinkle;
        gl_FragColor = vec4(vColor * a, a);
      }
    `
  });
  return new THREE.Points(geometry, material);
}

const WINDOW_TEXTURES = {};

function windowTexture(warm, tall) {
  const key = `${warm ? 1 : 0}-${tall ? 1 : 0}`;
  if (!WINDOW_TEXTURES[key]) {
    WINDOW_TEXTURES[key] = makeWindowTexture(tall ? 7 : 5, tall ? 16 : 10, warm);
  }
  return WINDOW_TEXTURES[key];
}

function makeWindowTexture(cols, rows, warm) {
  const canvas = document.createElement('canvas');
  canvas.width = cols * 8;
  canvas.height = rows * 8;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (Math.random() < 0.28) continue;
      const lit = Math.random();
      ctx.fillStyle = lit > 0.82
        ? (warm ? '#9fd4ff' : '#ffe7a8')
        : lit > 0.45
          ? (warm ? '#f0c27a' : '#d7ecff')
          : '#6f87a8';
      ctx.fillRect(x * 8 + 2, y * 8 + 2, 4, 4);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

function terrainHeight(x, z) {
  return 0.45
    + Math.sin(x * 0.038) * 1.35
    + Math.sin(x * 0.097 + 1.4) * 0.7
    + Math.sin(z * 0.07 + x * 0.02) * 0.4;
}

function addBlock(group, x, y, z, w, h, d, warm) {
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ map: windowTexture(warm, h > 9) })
  );
  body.position.set(x, y + h * 0.5, z);
  group.add(body);
  return body;
}

function addBeijingBuilding(group, spec, blinkers) {
  const { x, z, w, h, d, warm, kind } = spec;
  const y = terrainHeight(x, z);
  if (kind === 'slab') {
    addBlock(group, x, y, z, w * 1.35, h * 0.72, d * 0.85, warm);
    return;
  }
  if (kind === 'podium') {
    addBlock(group, x, y, z, w * 1.4, h * 0.28, d * 1.2, false);
    addBlock(group, x, y + h * 0.28, z, w * 0.72, h * 0.72, d * 0.72, warm);
    return;
  }
  if (kind === 'zun') {
    addBlock(group, x, y, z, w * 0.72, h * 0.38, d * 0.72, warm);
    addBlock(group, x, y + h * 0.38, z, w * 0.9, h * 0.34, d * 0.9, warm);
    addBlock(group, x, y + h * 0.72, z, w * 0.62, h * 0.28, d * 0.62, true);
    return;
  }
  if (kind === 'step') {
    addBlock(group, x, y, z, w, h * 0.55, d, warm);
    addBlock(group, x, y + h * 0.55, z, w * 0.7, h * 0.45, d * 0.7, warm);
    return;
  }
  if (kind === 'low') {
    addBlock(group, x, y, z, w * 1.2, Math.max(2.2, h * 0.38), d, false);
    return;
  }
  addBlock(group, x, y, z, w, h, d, warm);
  if (kind === 'tower' && h > 14) {
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.14, h * 0.18, 6),
      new THREE.MeshBasicMaterial({ color: 0x1a2433 })
    );
    mast.position.set(x, y + h + h * 0.09, z);
    group.add(mast);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4d4d })
    );
    lamp.position.set(x, y + h + h * 0.2, z);
    group.add(lamp);
    blinkers.push(lamp);
  }
}

function makeTerrain(period) {
  const geo = new THREE.PlaneGeometry(period + 24, 230, 72, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getY(i);
    pos.setZ(i, terrainHeight(x, z));
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x171e28 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0, 16);
  return mesh;
}

export function createWorld(scene) {
  scene.fog = new THREE.FogExp2(0x070910, 0.0032);

  const sky = makeSky();
  scene.add(sky.mesh);
  const stars = makeStars();
  scene.add(stars);

  const period = 260;
  const city = new THREE.Group();
  const blinkers = [];
  const kinds = ['tower', 'slab', 'podium', 'zun', 'step', 'low', 'tower', 'slab'];
  for (const copy of [-period, 0, period]) {
    city.add(makeTerrain(period));
    city.children[city.children.length - 1].position.x = copy;
    let x = -period * 0.5 + 4;
    let i = 0;
    while (x < period * 0.5 - 4) {
      const kind = kinds[i % kinds.length];
      const w = kind === 'slab' ? 5.4 + (i % 3) : kind === 'low' ? 4.2 : 3.2 + (i % 4) * 0.45;
      const h = kind === 'low' ? 3.2 + (i % 3) : kind === 'slab' ? 6.5 + (i % 5) : 8 + ((i * 7) % 13);
      const z = -42 - (i % 4) * 2.8;
      addBeijingBuilding(city, {
        x: x + copy,
        z,
        w,
        h: kind === 'zun' ? 16 + (i % 5) : h,
        d: 3.2 + (i % 3) * 0.4,
        warm: i % 2 === 0,
        kind
      }, blinkers);
      x += w + 1.1 + (i % 3) * 0.35;
      i += 1;
    }
  }
  scene.add(city);

  let flash = 0;
  let time = 0;
  return {
    setFlash(amount, color) {
      flash = Math.max(flash, amount * 0.38);
      if (color) sky.uniforms.uFlashColor.value.setRGB(color[0], color[1], color[2]);
    },
    update(dt) {
      time += dt;
      flash *= Math.pow(0.08, dt);
      sky.uniforms.uFlash.value = flash;
      stars.material.uniforms.uTime.value = time;
      city.position.x += dt * 3.6;
      if (city.position.x > period) city.position.x -= period;
      blinkers.forEach((lamp, index) => {
        lamp.visible = Math.sin(time * 3.2 + index) > -0.15;
      });
    }
  };
}
