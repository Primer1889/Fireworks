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
        vec3 horizon = vec3(0.045, 0.038, 0.062);
        vec3 ground = vec3(0.012, 0.011, 0.014);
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

function addHouse(group, x, z, w, h, d, windowColor) {
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ color: 0x2c261c })
  );
  body.position.set(x, h * 0.5, z);
  group.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.42, 4),
    new THREE.MeshBasicMaterial({ color: 0x120e0c })
  );
  roof.position.set(x, h + h * 0.16, z);
  roof.rotation.y = Math.PI * 0.25;
  group.add(roof);

  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.2, h * 0.22),
    new THREE.MeshBasicMaterial({ color: windowColor, toneMapped: true })
  );
  win.position.set(x, h * 0.48, z + d * 0.51);
  group.add(win);
}

function addTree(group, x, z, scale) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 1.6 * scale, 6),
    new THREE.MeshBasicMaterial({ color: 0x090807 })
  );
  trunk.position.set(x, 0.8 * scale, z);
  group.add(trunk);
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.5 * scale, 3.4 * scale, 7),
    new THREE.MeshBasicMaterial({ color: 0x070b08 })
  );
  crown.position.set(x, 2.8 * scale, z);
  group.add(crown);
}

export function createWorld(scene) {
  scene.fog = new THREE.FogExp2(0x070910, 0.0032);

  const sky = makeSky();
  scene.add(sky.mesh);
  const stars = makeStars();
  scene.add(stars);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(220, 48),
    new THREE.MeshBasicMaterial({ color: 0x1a1c14 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const hills = new THREE.Mesh(
    new THREE.SphereGeometry(70, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: 0x0a0c10 })
  );
  hills.scale.set(3.1, 0.12, 0.7);
  hills.position.set(0, -10, -190);
  scene.add(hills);

  const village = new THREE.Group();
  const houses = [
    [-58, -78, 3.6, 1.8, 2.6, 0xb89258],
    [-38, -80, 3.2, 1.6, 2.4, 0xb0864e],
    [-18, -77, 3.8, 1.9, 2.7, 0xc09a60],
    [4, -79, 3.4, 1.7, 2.5, 0xb89258],
    [24, -76, 3.7, 1.85, 2.6, 0xc4a46a],
    [44, -81, 3.1, 1.55, 2.3, 0xb0864e],
    [-74, -84, 2.8, 1.45, 2.2, 0xb89258],
    [70, -83, 2.9, 1.5, 2.25, 0xb0864e]
  ];
  houses.forEach(([x, z, w, h, d, color]) => addHouse(village, x, z, w, h, d, color));
  addTree(village, -64, -74, 0.55);
  addTree(village, -26, -73, 0.5);
  addTree(village, 16, -72, 0.52);
  addTree(village, 54, -75, 0.58);
  addTree(village, -2, -82, 0.6);
  scene.add(village);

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
    }
  };
}
