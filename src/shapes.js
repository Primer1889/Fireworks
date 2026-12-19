export function heartPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([x / 17, y / 17]);
  }
  return pts;
}

export function starPoints(count, spikes = 5) {
  const pts = [];
  const verts = [];
  for (let i = 0; i < spikes * 2; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / spikes;
    const r = i % 2 === 0 ? 1 : 0.42;
    verts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i < count; i += 1) {
    const f = (i / count) * verts.length;
    const i0 = Math.floor(f) % verts.length;
    const i1 = (i0 + 1) % verts.length;
    const t = f - Math.floor(f);
    pts.push([
      verts[i0][0] + (verts[i1][0] - verts[i0][0]) * t,
      verts[i0][1] + (verts[i1][1] - verts[i0][1]) * t
    ]);
  }
  return pts;
}

export function polygonPoints(count, sides) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const f = (i / count) * sides;
    const i0 = Math.floor(f) % sides;
    const i1 = (i0 + 1) % sides;
    const t = f - Math.floor(f);
    const a0 = -Math.PI / 2 + (i0 * Math.PI * 2) / sides;
    const a1 = -Math.PI / 2 + (i1 * Math.PI * 2) / sides;
    pts.push([
      Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * t,
      Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * t
    ]);
  }
  return pts;
}

export function smileyPoints(count) {
  const pts = [];
  const face = Math.floor(count * 0.62);
  const eyes = Math.floor(count * 0.16);
  const smile = count - face - eyes;
  for (let i = 0; i < face; i += 1) {
    const a = (i / face) * Math.PI * 2;
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  for (let i = 0; i < eyes; i += 1) {
    const side = i < eyes / 2 ? -0.32 : 0.32;
    const a = ((i % Math.ceil(eyes / 2)) / Math.ceil(eyes / 2)) * Math.PI * 2;
    pts.push([side + Math.cos(a) * 0.1, 0.28 + Math.sin(a) * 0.1]);
  }
  for (let i = 0; i < smile; i += 1) {
    const t = i / Math.max(1, smile - 1);
    const a = Math.PI * 0.15 + t * Math.PI * 0.7;
    pts.push([Math.cos(a) * 0.48, -0.12 - Math.sin(a) * 0.38]);
  }
  return pts;
}

export function snowflakePoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const arm = i % 6;
    const t = ((i / count) * 6) % 1;
    const a = (arm * Math.PI) / 3;
    const r = t;
    const branch = t > 0.45 && t < 0.8 ? (t - 0.45) * 0.7 : 0;
    const side = i % 2 === 0 ? 1 : -1;
    pts.push([
      Math.cos(a) * r + Math.cos(a + side * 0.9) * branch,
      Math.sin(a) * r + Math.sin(a + side * 0.9) * branch
    ]);
  }
  return pts;
}

export function butterflyPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * Math.PI * 2;
    const r = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) + Math.sin(t / 12) ** 5;
    pts.push([(Math.sin(t) * r) / 4.2, (Math.cos(t) * r) / 4.2]);
  }
  return pts;
}

export function spiralPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    const a = t * Math.PI * 6;
    const r = 0.15 + t * 0.85;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

export function wavePoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    pts.push([(t - 0.5) * 2, Math.sin(t * Math.PI * 3) * 0.45]);
  }
  return pts;
}

export function crescentPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / Math.max(1, count - 1);
    const a = -Math.PI * 0.72 + t * Math.PI * 1.44;
    const outer = i % 2 === 0;
    const r = outer ? 1 : 0.62;
    const x = Math.cos(a) * r + (outer ? 0 : 0.28);
    pts.push([x, Math.sin(a) * r]);
  }
  return pts;
}

export function lanternPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    if (t < 0.18) {
      const u = t / 0.18;
      pts.push([(u - 0.5) * 0.7, 0.92]);
    } else if (t < 0.82) {
      const a = ((t - 0.18) / 0.64) * Math.PI * 2;
      const belly = 0.72 + Math.sin(a) * 0.08;
      pts.push([Math.cos(a) * belly, Math.sin(a) * 0.78]);
    } else {
      const u = (t - 0.82) / 0.18;
      pts.push([(u - 0.5) * 0.55, -0.92]);
    }
  }
  return pts;
}

export function bowtiePoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const side = i < count / 2 ? -1 : 1;
    const t = ((i % Math.ceil(count / 2)) / Math.ceil(count / 2)) * Math.PI * 2;
    const r = 0.42 + Math.cos(t) * 0.18;
    pts.push([side * (0.38 + Math.cos(t) * r), Math.sin(t) * 0.72]);
  }
  return pts;
}

function outline(count, pointAt) {
  const pts = [];
  for (let i = 0; i < count; i += 1) pts.push(pointAt(i / count, i));
  return pts;
}

export function plumPoints(count) {
  return outline(count, (t) => {
    const a = t * Math.PI * 2;
    const r = 0.42 + 0.38 * Math.abs(Math.cos(2.5 * a));
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

export function maplePoints(count) {
  return outline(count, (t) => {
    const a = t * Math.PI * 2 - Math.PI / 2;
    const r = 0.38 + 0.34 * Math.cos(5 * a) + 0.12 * Math.cos(10 * a);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

export function fishShapePoints(count) {
  return outline(count, (t) => {
    const a = t * Math.PI * 2;
    const x = Math.cos(a) * 0.95;
    const y = Math.sin(a) * 0.42 * (0.55 + 0.45 * Math.cos(a));
    if (t > 0.42 && t < 0.58) return [-0.95 - (t - 0.42) * 1.4, (t - 0.5) * 2.2];
    return [x, y];
  });
}

export function cloudPoints(count) {
  return outline(count, (t) => {
    const a = t * Math.PI * 2;
    const r = 0.55 + 0.18 * Math.sin(3 * a) + 0.1 * Math.sin(5 * a);
    return [Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.72];
  });
}

export function yuanbaoPoints(count) {
  return outline(count, (t) => {
    const a = t * Math.PI * 2;
    const x = Math.cos(a) * 0.95;
    const y = Math.sin(a) * 0.38 + Math.abs(Math.cos(a)) * 0.18;
    return [x, y];
  });
}

export function knotPoints(count) {
  return outline(count, (t) => {
    const a = t * Math.PI * 4;
    const r = 0.28 + 0.42 * Math.abs(Math.sin(a * 0.5));
    return [Math.cos(a) * r, Math.sin(a * 0.5) * 0.85];
  });
}

export function sunPoints(count) {
  return outline(count, (t, i) => {
    const a = t * Math.PI * 2;
    const ray = i % 2 === 0;
    const r = ray ? 1 : 0.58;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

export function flowerPoints(count) {
  return outline(count, (t) => {
    const a = t * Math.PI * 2;
    const r = 0.38 + 0.42 * Math.abs(Math.sin(3 * a));
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

export function doubleHeartPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const scale = i < count / 2 ? 1 : 0.55;
    const ox = i < count / 2 ? -0.18 : 0.28;
    pts.push([x / 17 * scale + ox, y / 17 * scale]);
  }
  return pts;
}

export function crossPoints(count) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    if (t < 0.5) pts.push([(t / 0.5 - 0.5) * 1.8, 0]);
    else pts.push([0, ((t - 0.5) / 0.5 - 0.5) * 1.8]);
  }
  return pts;
}
