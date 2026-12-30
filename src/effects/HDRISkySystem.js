import * as THREE from 'three';

const SKY_PRESETS = {
  MORNING: {
    zenith: '#1e40af',
    mid: '#60a5fa',
    horizon: '#fde68a',
    ground: '#334155',
    sunColor: '#fffbeb',
    sunGlow: '#fbbf24',
    sunX: 0.72,
    sunY: 0.36,
    fogColor: 0xfde68a,
    beamColor: 0xfef08a,
    beamOpacity: 0.11,
  },
  DAY: {
    zenith: '#0284c7',
    mid: '#38bdf8',
    horizon: '#e0f2fe',
    ground: '#1e293b',
    sunColor: '#ffffff',
    sunGlow: '#bae6fd',
    sunX: 0.62,
    sunY: 0.24,
    fogColor: 0xbae6fd,
    beamColor: 0xe0f2fe,
    beamOpacity: 0.07,
  },
  EVENING: {
    zenith: '#1e1b4b',
    mid: '#9d174d',
    horizon: '#fb923c',
    ground: '#18181b',
    sunColor: '#ffedd5',
    sunGlow: '#f97316',
    sunX: 0.28,
    sunY: 0.42,
    fogColor: 0xfb7185,
    beamColor: 0xfdba74,
    beamOpacity: 0.12,
  },
  NIGHT: {
    zenith: '#020617',
    mid: '#0f172a',
    horizon: '#1e293b',
    ground: '#090d16',
    sunColor: '#e2e8f0',
    sunGlow: '#38bdf8',
    sunX: 0.68,
    sunY: 0.28,
    fogColor: 0x0f172a,
    beamColor: 0x38bdf8,
    beamOpacity: 0.09,
  },
};

/**
 * Generates an equirectangular HDRI-style sky & PMREM environment map
 * plus volumetric light-shaft / ground-mist meshes.
 */
export class HDRISkySystem {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.currentSkyTex = null;
    this.currentEnvRT = null;

    // Volumetric Fog / God-Ray Light Shafts group (tracks camera/player)
    this.volumetricGroup = new THREE.Group();
    this.volumetricGroup.name = 'VolumetricFogAndBeams';
    this.scene.add(this.volumetricGroup);

    this.beamMeshes = [];
    this.mistPlanes = [];
    this._buildVolumetricLayers();
  }

  _buildVolumetricLayers() {
    // 1. Additive Volumetric Sunbeam / Stadium Light Cones
    const beamGeo = new THREE.ConeGeometry(28, 120, 24, 1, true);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(beamGeo, this.beamMat);
      cone.position.set((i - 1) * 45, 42, -55 - i * 25);
      cone.rotation.z = -0.28;
      cone.rotation.x = 0.22;
      this.volumetricGroup.add(cone);
      this.beamMeshes.push(cone);
    }

    // 2. Low-lying Volumetric Ground Mist Sheets
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 256;
    mistCanvas.height = 256;
    const mCtx = mistCanvas.getContext('2d');
    const grad = mCtx.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,0.45)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, 256, 256);
    this.mistTex = new THREE.CanvasTexture(mistCanvas);

    const mistGeo = new THREE.PlaneGeometry(180, 180);
    mistGeo.rotateX(-Math.PI / 2);
    this.mistMat = new THREE.MeshBasicMaterial({
      map: this.mistTex,
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });

    for (let i = 0; i < 2; i++) {
      const mist = new THREE.Mesh(mistGeo, this.mistMat);
      mist.position.set(0, 1.2 + i * 2.4, 0);
      this.volumetricGroup.add(mist);
      this.mistPlanes.push(mist);
    }
  }

  applyTimeOfDay(timeMode = 'DAY', weatherMode = 'CLEAR') {
    const preset = SKY_PRESETS[timeMode] || SKY_PRESETS.DAY;

    // 1. Paint Equirectangular HDRI Sky Texture (1024x512)
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
    skyGrad.addColorStop(0.0, preset.zenith);
    skyGrad.addColorStop(0.32, preset.mid);
    skyGrad.addColorStop(0.50, preset.horizon);
    skyGrad.addColorStop(0.53, preset.ground);
    skyGrad.addColorStop(1.0, preset.ground);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Sun / Moon bloom disc for crisp HDRI specular reflections on car clearcoat
    const sx = preset.sunX * 1024;
    const sy = preset.sunY * 512;
    const sunHalo = ctx.createRadialGradient(sx, sy, 6, sx, sy, 145);
    sunHalo.addColorStop(0.0, preset.sunColor);
    sunHalo.addColorStop(0.18, preset.sunGlow);
    sunHalo.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(sx, sy, 145, 0, Math.PI * 2);
    ctx.fill();

    // Soft atmospheric cloud wisps
    for (let i = 0; i < 36; i++) {
      const cx = Math.random() * 1024;
      const cy = 70 + Math.random() * 150;
      const rw = 60 + Math.random() * 130;
      const rh = 10 + Math.random() * 20;
      ctx.fillStyle =
        timeMode === 'NIGHT'
          ? 'rgba(148, 163, 184, 0.06)'
          : 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (timeMode === 'NIGHT') {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      for (let i = 0; i < 160; i++) {
        ctx.fillRect(Math.random() * 1024, Math.random() * 220, 1.5, 1.5);
      }
    }

    const skyTex = new THREE.CanvasTexture(canvas);
    skyTex.mapping = THREE.EquirectangularReflectionMapping;
    skyTex.colorSpace = THREE.SRGBColorSpace;

    const envRT = this.pmremGenerator.fromEquirectangular(skyTex);

    if (this.currentSkyTex) this.currentSkyTex.dispose();
    if (this.currentEnvRT) this.currentEnvRT.dispose();

    this.currentSkyTex = skyTex;
    this.currentEnvRT = envRT;

    this.scene.background = skyTex;
    this.scene.environment = envRT.texture;

    // 2. Tune Volumetric Beams & Ground Mist
    const isFoggy = weatherMode === 'FOG' || weatherMode === 'STORM' || weatherMode === 'RAIN';
    this.beamMat.color.setHex(preset.beamColor);
    this.beamMat.opacity = isFoggy ? preset.beamOpacity * 1.45 : preset.beamOpacity;
    this.mistMat.color.setHex(preset.fogColor);
    this.mistMat.opacity = weatherMode === 'FOG' ? 0.34 : isFoggy ? 0.22 : 0.08;
  }

  update(dt, targetPos) {
    if (targetPos) {
      this.volumetricGroup.position.set(targetPos.x, 0, targetPos.z);
    }
    this.mistPlanes.forEach((m, idx) => {
      m.rotation.y += dt * (idx === 0 ? 0.03 : -0.02);
    });
  }

  dispose() {
    if (this.currentSkyTex) this.currentSkyTex.dispose();
    if (this.currentEnvRT) this.currentEnvRT.dispose();
    if (this.mistTex) this.mistTex.dispose();
    if (this.beamMat) this.beamMat.dispose();
    if (this.mistMat) this.mistMat.dispose();
    this.beamMeshes.forEach((m) => m.geometry?.dispose());
    this.mistPlanes.forEach((m) => m.geometry?.dispose());
    this.pmremGenerator.dispose();
  }
}
