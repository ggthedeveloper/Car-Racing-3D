import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

/**
 * Generates procedural Roughness, Ambient Occlusion, and Displacement maps
 * for the racing asphalt surface.
 */
export function createRoadPBRMaps() {
  // 1. Roughness Map (tire grooves are smoother/glossier than rough aggregate shoulders)
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(512, 512);
  rCtx.fillStyle = '#dcdcdc'; // Rough asphalt base (~0.86)
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle aggregate speckle
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 185 + Math.floor(Math.random() * 65);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Polished tire-wear tracks (lower roughness = glossier)
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(92, 0, 86, 512);
  rCtx.fillRect(334, 0, 86, 512);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  // 2. Ambient Occlusion Map (darkens gutter/curb edges for grounded depth)
  const { canvas: aoCanvas, ctx: aoCtx } = makeCanvas(256, 256);
  const aoGrad = aoCtx.createLinearGradient(0, 0, 256, 0);
  aoGrad.addColorStop(0.0, '#787878');
  aoGrad.addColorStop(0.08, '#ebebeb');
  aoGrad.addColorStop(0.5, '#ffffff');
  aoGrad.addColorStop(0.92, '#ebebeb');
  aoGrad.addColorStop(1.0, '#787878');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 256, 256);

  const aoMap = new THREE.CanvasTexture(aoCanvas);
  aoMap.wrapS = THREE.ClampToEdgeWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;

  // 3. Displacement / Micro-relief Map (crown camber + aggregate micro-height)
  const { canvas: dCanvas, ctx: dCtx } = makeCanvas(256, 256);
  const crownGrad = dCtx.createLinearGradient(0, 0, 256, 0);
  crownGrad.addColorStop(0.0, '#3a3a3a');
  crownGrad.addColorStop(0.5, '#b8b8b8'); // Slight road center crown
  crownGrad.addColorStop(1.0, '#3a3a3a');
  dCtx.fillStyle = crownGrad;
  dCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 90 + Math.floor(Math.random() * 120);
    dCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    dCtx.fillRect(x, y, 2, 2);
  }

  const displacementMap = new THREE.CanvasTexture(dCanvas);
  displacementMap.wrapS = THREE.ClampToEdgeWrapping;
  displacementMap.wrapT = THREE.RepeatWrapping;

  return { roughnessMap, aoMap, displacementMap };
}

/**
 * Generates procedural Displacement, Roughness, and Ambient Occlusion maps
 * for surrounding terrain hills and trackside ground.
 */
export function createTerrainPBRMaps() {
  const { canvas: dCanvas, ctx: dCtx } = makeCanvas(256, 256);
  dCtx.fillStyle = '#505050';
  dCtx.fillRect(0, 0, 256, 256);

  // Rolling organic height mounds for displacement
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 18 + Math.random() * 44;
    const g = dCtx.createRadialGradient(x, y, 2, x, y, r);
    const peak = 140 + Math.floor(Math.random() * 110);
    g.addColorStop(0, `rgba(${peak},${peak},${peak},0.45)`);
    g.addColorStop(1, 'rgba(80,80,80,0)');
    dCtx.fillStyle = g;
    dCtx.beginPath();
    dCtx.arc(x, y, r, 0, Math.PI * 2);
    dCtx.fill();
  }

  const displacementMap = new THREE.CanvasTexture(dCanvas);
  displacementMap.wrapS = THREE.RepeatWrapping;
  displacementMap.wrapT = THREE.RepeatWrapping;
  displacementMap.repeat.set(8, 8);

  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(256, 256);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 180 + Math.floor(Math.random() * 75);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(12, 12);

  const { canvas: aoCanvas, ctx: aoCtx } = makeCanvas(256, 256);
  aoCtx.fillStyle = '#dcdcdc';
  aoCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 16 + Math.random() * 32;
    const g = aoCtx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(130,130,130,0.45)');
    g.addColorStop(1, 'rgba(220,220,220,0)');
    aoCtx.fillStyle = g;
    aoCtx.beginPath();
    aoCtx.arc(x, y, r, 0, Math.PI * 2);
    aoCtx.fill();
  }
  const aoMap = new THREE.CanvasTexture(aoCanvas);
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.repeat.set(8, 8);

  return { displacementMap, roughnessMap, aoMap };
}

/**
 * Generates radial brushed roughness + AO maps for the showroom floor.
 */
export function createShowroomFloorMaps() {
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(512, 512);
  const grad = rCtx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0.0, '#2a2a2a'); // Mirror-like center
  grad.addColorStop(0.55, '#555555');
  grad.addColorStop(1.0, '#a8a8a8');
  rCtx.fillStyle = grad;
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle concentric brushed rings
  rCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (let r = 24; r < 252; r += 8) {
    rCtx.beginPath();
    rCtx.arc(256, 256, r, 0, Math.PI * 2);
    rCtx.stroke();
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);

  const { canvas: aoCanvas, ctx: aoCtx } = makeCanvas(512, 512);
  const aoGrad = aoCtx.createRadialGradient(256, 256, 15, 256, 256, 256);
  aoGrad.addColorStop(0.0, '#444444'); // Contact shadow under vehicle
  aoGrad.addColorStop(0.28, '#959595');
  aoGrad.addColorStop(0.75, '#f2f2f2');
  aoGrad.addColorStop(1.0, '#8a8a8a');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 512, 512);
  const aoMap = new THREE.CanvasTexture(aoCanvas);

  return { roughnessMap, aoMap };
}

/**
 * Generates woven carbon-fiber roughness & clearcoat micro-flake maps for CarBuilder.
 */
export function createCarPBRMaps() {
  // Subtle metallic flake clearcoat roughness variation
  const { canvas: ccCanvas, ctx: ccCtx } = makeCanvas(128, 128);
  ccCtx.fillStyle = '#181818';
  ccCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    const v = 10 + Math.floor(Math.random() * 28);
    ccCtx.fillStyle = `rgb(${v},${v},${v})`;
    ccCtx.fillRect(Math.random() * 128, Math.random() * 128, 1, 1);
  }
  const clearcoatRoughnessMap = new THREE.CanvasTexture(ccCanvas);
  clearcoatRoughnessMap.wrapS = THREE.RepeatWrapping;
  clearcoatRoughnessMap.wrapT = THREE.RepeatWrapping;
  clearcoatRoughnessMap.repeat.set(6, 6);

  // Carbon weave roughness map
  const { canvas: cbCanvas, ctx: cbCtx } = makeCanvas(64, 64);
  cbCtx.fillStyle = '#555555';
  cbCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      cbCtx.fillStyle = (x + y) % 16 === 0 ? '#787878' : '#383838';
      cbCtx.fillRect(x, y, 4, 4);
      cbCtx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const carbonRoughnessMap = new THREE.CanvasTexture(cbCanvas);
  carbonRoughnessMap.wrapS = THREE.RepeatWrapping;
  carbonRoughnessMap.wrapT = THREE.RepeatWrapping;
  carbonRoughnessMap.repeat.set(10, 10);

  return { clearcoatRoughnessMap, carbonRoughnessMap };
}
