// GlobeController — My OrbitControls wrapper for ImpactVerse.
// I built this file to provide damped rotation, zoom limits, and a smooth camera focus reset button.

import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import * as THREE from 'three';

export class GlobeController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.controls = new OrbitControls(camera, domElement);

    // Initializing my base controls
    this.controls.enabled = true;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = false; // I disabled panning for cleaner UX because I only want the user rotating

    // Applying damping to make the rotation feel smooth and cinematic
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.rotateSpeed = 0.5;
    this.controls.zoomSpeed = 0.8;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 15;
    this.tween = null;

    // Storing my default camera position here so I can reset to it later
    this._defaultPosition = camera.position.clone();
    this._defaultTarget = new THREE.Vector3(0, 0, 0);
  }

  update() {
    this.controls.update();
  }

  // I wrote this lerping function to smoothly fly the camera back to its default start position when you hit reset
  resetCamera(duration = 800) {
    if (this.tween) { cancelAnimationFrame(this.tween); this.tween = null; }
    const startPos = this.camera.position.clone();
    const startTarget = this.controls.target.clone();
    const startTime = performance.now();

    const animate = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
      this.camera.position.lerpVectors(startPos, this._defaultPosition, ease);
      this.controls.target.lerpVectors(startTarget, this._defaultTarget, ease);
      this.controls.update();
      if (t < 1) this.tween = requestAnimationFrame(animate);
      else this.tween = null;
    };
    this.tween = requestAnimationFrame(animate);
  }

  dispose() {
    if (this.tween) cancelAnimationFrame(this.tween);
    try { this.controls.dispose(); } catch (e) { /* ignore */ }
  }
}
