# ImpactVerse: 3D Meteoroid Launch & Planet Impact Simulator

## Overview
An interactive, browser-based 3D educational simulator built dynamically with **Three.js**. I designed this project to allow users to launch meteoroids at a realistic Earth globe by directly pointing and clicking on target locations. It calculates impact effects such as kinetic energy and crater size based on custom scientific physics formulas.

## 1. Development Process
I constructed the project in four major phases:
1. **Engine Setup & Visuals:** Initially, I built the Three.js scene, integrated the camera controls (`GlobeController`), generated a procedural starfield texture, and implemented a custom `ShaderMaterial` to create the atmosphere glow around the Earth model.
2. **Procedural Physics:** I authored an independent `physics.js` module to calculate scientifically-grounded relationships between meteoroid diameter, approach speed, material density, and the resulting kinetic energy output.
3. **Raycaster Targeting:** I integrated `THREE.Raycaster` to capture specific global surface coordinates based on user mouse clicks. This allowed for precise interaction, translating 2D screen positions into actual 3D local-space coordinates on the rotating planet.
4. **UI/UX Polish:** Finally, I designed a dark, original glassmorphism interface isolated to the left side of the screen, ensuring the primary Three.js canvas remained the primary visual focus without heavy overlapping dashboards. 

## 2. Challenges Faced
1. **Precision Targeting on a Rotating Object:** The biggest challenge was hitting a target on a moving sphere. If I clicked on North America, the globe would rotate out of the way before the meteoroid arrived, causing it to miss visually.
2. **Raycasting Click Detection:** I experienced bugs where clicking the screen was hitting the invisible atmospheric halo surrounding the planet rather than the surface of the Earth itself, throwing off the target math.
3. **UI Syncing & Lag:** Having the UI span texts update dynamically every single frame caused severe performance stuttering.

## 3. Solutions
1. **Active-Homing Trajectory:** To solve the rotation issue, I converted my target raycast hit into the planet's *local space*. During the `updatePhysics()` loop, the meteoroid continually checks that point's converted world-space position and dynamically curves its flight path (`Vector3.lerp()`) to guarantee a perfect strike anywhere on the spinning globe.
2. **Mesh Filtering:** I solved the atmospheric raycaster blockage by explicitly passing only my `[planet]` Earth mesh into `raycaster.intersectObject()`, explicitly telling it to ignore the atmospheric layers.
3. **Optimized Loop Updates:** I restructured the application to only update the DOM `innerText` string specifically upon the `"triggerImpact"` frame, completely eliminating rendering stutter and keeping the app running at a crisp 60FPS.

## 4. Key Insights / Learnings
* **Three.js (Math):** I learned that working heavily in 3D requires deep mastery of coordinate spaces—specifically the differences between relative `Local Space` and absolute `World Space`, and how to translate vectors between them.
* **Interaction Design:** I learned the importance of visual guardrails. By actively disabling the Launch button until the user physically clicks a target (and turning a status light green), I naturally prevented the simulation from crashing or firing blanks without needing to show error popup boxes.
* **Performance Optimization:** Leaving dead meteoroid geometries drifting in the background memory crashed my browser. I learned how critical explicitly calling `.dispose()` on meshes and materials is in WebGL loops.

## 5. Resources Used
* **Libraries:** `three` (v0.160.0+), `vite` (bundler)
* **Textures:** Earth albedo mapping imported via mrdoob CDNs to keep my project lightweight, and procedurally generated radial gradient WebGL sprites instead of heavy `.png` assets.
* **Concepts:** Basic kinetic energy formulas (`0.5 * m * v^2`) mapped and scaled in my `physics.js` file.
* **Documentation:** Official [Three.js Documentation](https://threejs.org/docs/) (specifically Raycaster and Vector3 math handling).

## Final Submission Structure
This folder is fully prepared to run. To test locally:
```bash
npm install
npm run dev
```
