import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TrafficManager } from '../ai/TrafficManager.js';
import { AIRacer } from '../ai/AIRacer.js';
import { CAR_DEFINITIONS } from '../vehicles/CarDefinitions.js';

function makeCircularTrackData(radius = 100, count = 100) {
  const samples = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const x = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    const tx = -Math.sin(theta);
    const tz = Math.cos(theta);
    const tangent = new THREE.Vector3(tx, 0, tz).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
    samples.push({
      index: i,
      position: new THREE.Vector3(x, 0, z),
      tangent,
      right,
      normal: new THREE.Vector3(0, 1, 0),
      distance: (i / count) * 2 * Math.PI * radius,
    });
  }
  return {
    roadWidth: 16,
    samples,
    getClosestSample(pos) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < samples.length; i++) {
        const d = samples[i].position.distanceToSquared(pos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return { index: bestIdx, sample: samples[bestIdx], distanceSq: bestDist };
    },
  };
}

describe('TrafficManager & AIRacer realistic movement', () => {
  it('advances traffic cars smoothly at cruising speed instead of jumping one sample per frame', () => {
    const scene = new THREE.Scene();
    const tm = new TrafficManager(scene);
    const trackData = makeCircularTrackData(100, 100); // ~6.28 m between samples
    tm.spawnTraffic(trackData, 4);

    const car = tm.trafficCars[0];
    const startPos = car.position.clone();
    // 1 frame at 60 FPS (dt = 1/60s) at ~20-27 m/s should move < 0.6 m, NOT 6.28 m
    tm.update(1 / 60, trackData, new THREE.Vector3(999, 0, 999));
    const moved = startPos.distanceTo(car.position);
    expect(moved).toBeGreaterThan(0.15);
    expect(moved).toBeLessThan(0.7);
  });

  it('keeps AIRacer steering cleanly without spinning when facing away from target', () => {
    const trackData = makeCircularTrackData(100, 100);
    const racer = new AIRacer('ai_0', 'Viper', CAR_DEFINITIONS[0], 1.0, 'NORMAL');
    racer.launchTimer = 1.0;
    const s0 = trackData.samples[0];
    const reversedYaw = Math.atan2(-s0.tangent.x, -s0.tangent.z);
    racer.physics.reset(s0.position.clone(), reversedYaw);

    for (let i = 0; i < 100; i++) {
      racer.update(0.02, trackData, [], [], true);
    }
    expect(Number.isFinite(racer.physics.position.x)).toBe(true);
    expect(racer.physics.forward.dot(s0.tangent)).toBeGreaterThan(0.2);
  });
});
