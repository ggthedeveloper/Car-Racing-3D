import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.14 },
    uBrightness: { value: 0.01 },
    uTint: { value: new THREE.Vector3(1.02, 1.0, 0.98) },
    uVignette: { value: 0.34 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uBrightness;
    uniform vec3 uTint;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle temperature tint & brightness
      col = col * uTint + vec3(uBrightness);

      // Contrast pivot around 0.5
      col = (col - 0.5) * uContrast + 0.5;

      // Saturation adjustment
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Soft cinematic lens vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      col *= 1.0 - dist * uVignette;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

const GRADE_PRESETS = {
  MORNING: { contrast: 1.07, saturation: 1.16, brightness: 0.015, tint: [1.05, 1.01, 0.93], vignette: 0.30 },
  DAY: { contrast: 1.08, saturation: 1.12, brightness: 0.005, tint: [1.01, 1.01, 0.99], vignette: 0.26 },
  EVENING: { contrast: 1.11, saturation: 1.22, brightness: 0.0, tint: [1.08, 0.98, 0.92], vignette: 0.38 },
  NIGHT: { contrast: 1.12, saturation: 1.18, brightness: 0.01, tint: [0.94, 0.99, 1.08], vignette: 0.42 },
};

/**
 * Post-processing pipeline providing Depth of Field (BokehPass) and
 * Color Grading (ShaderPass) on top of the Three.js scene.
 */
export class PostProcessingPipeline {
  constructor(renderer, scene, camera, width, height, options = {}) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.composer.setSize(width, height);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // Depth of Field pass (subtle cinematic bokeh focused on the vehicle)
    this.bokehPass = new BokehPass(scene, camera, {
      focus: options.focus ?? 6.5,
      aperture: options.aperture ?? 0.00018,
      maxblur: options.maxblur ?? 0.004,
    });
    this.bokehPass.enabled = options.enableDof !== false;
    this.composer.addPass(this.bokehPass);

    // Color Grading pass
    this.colorGradingPass = new ShaderPass(ColorGradingShader);
    this.colorGradingPass.enabled = true;
    this.composer.addPass(this.colorGradingPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.setColorGrade('DAY');
  }

  setColorGrade(timeMode = 'DAY', weatherMode = 'CLEAR') {
    const preset = GRADE_PRESETS[timeMode] || GRADE_PRESETS.DAY;
    const u = this.colorGradingPass.uniforms;
    u.uContrast.value = weatherMode === 'STORM' ? preset.contrast + 0.04 : preset.contrast;
    u.uSaturation.value = weatherMode === 'FOG' ? preset.saturation * 0.85 : preset.saturation;
    u.uBrightness.value = preset.brightness;
    u.uTint.value.set(preset.tint[0], preset.tint[1], preset.tint[2]);
    u.uVignette.value = preset.vignette;
  }

  setFocusDistance(distance, isRacing = true) {
    if (!this.bokehPass?.uniforms?.focus) return;
    this.bokehPass.uniforms.focus.value = Math.max(2.0, distance);
    // Stronger bokeh in garage showroom, subtle distance-blur while racing
    this.bokehPass.uniforms.aperture.value = isRacing ? 0.00009 : 0.00024;
    this.bokehPass.uniforms.maxblur.value = isRacing ? 0.0028 : 0.0055;
  }

  setSize(width, height) {
    this.composer.setSize(width, height);
  }

  render() {
    this.composer.render();
  }

  dispose() {
    this.bokehPass?.dispose?.();
    this.composer.dispose();
  }
}
