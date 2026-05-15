// ImpactVerse — My Physics & Scoring Engine
// I built this separate file to keep my math logic organized for calculating kinetic energy and scoring.

// ── My Material Definitions ──────────────────────────────────
export const MATERIALS = {
  iron: { name: 'Iron',  density: 8000, color: '#ff6b6b', multiplier: 3.0,
          desc: 'Dense metallic meteoroid. I gave it maximum kinetic energy transfer on impact.' },
  rock: { name: 'Rock',  density: 3000, color: '#feca57', multiplier: 2.0,
          desc: 'Stony meteoroid. This is the most common type found entering Earth\'s atmosphere.' },
  ice:  { name: 'Ice',   density: 1000, color: '#6bb6ff', multiplier: 1.0,
          desc: 'Icy body, like a comet fragment. It tends to break apart in the atmosphere.' },
};

// ── My Score Calculation Script ─────────────────────────────────────
// I made this function to calculate an impact score based on the launch parameters I select in the UI.
export function calculateScore({ diameter, velocity, materialKey }) {
  const mat = MATERIALS[materialKey] || MATERIALS.rock;

  // I'm using a logarithmic scale here for the size factor so putting in huge sizes doesn't break my scoring system
  const sizeFactor = Math.log2(diameter + 1) * 10;

  // Creating a speed multiplier. I square the velocity because kinetic energy scales with v-squared!
  const speedFactor = (velocity / 10) ** 2;

  // Calculating my raw score
  const rawScore = sizeFactor * speedFactor * mat.multiplier;
  const score = Math.round(rawScore);

  // Here is where I run my simplified physics math for the UI display
  const radius = diameter / 2;
  const volume = (4 / 3) * Math.PI * radius ** 3;
  const mass = volume * mat.density;
  
  // Kinetic energy is 1/2 m v^2
  const kineticEnergy = 0.5 * mass * (velocity * 1000) ** 2;
  
  // Converting Joules to Megatons for the UI
  const megatons = kineticEnergy / 4.184e15;
  
  // Estimating a crater size based on the energy output
  const craterSize = Math.round(Math.pow(kineticEnergy / 1e15, 0.25) * 10);

  // Generating a text description depending on how big the impact was
  const description = getImpactDescription(score, mat.name, diameter, velocity);

  return { score, megatons, craterSize, mass, kineticEnergy, description };
}

// ── Educational Helper Function ──────────────────────────────
// Helper function I wrote to return fun educational facts based on the score threshold
function getImpactDescription(score, material, diameter, velocity) {
  if (score < 50) {
    return `Low-density ${material.toLowerCase()} fragment burned up mostly in the atmosphere due to low speed. Minor scorch mark.`;
  } else if (score < 200) {
    return `The ${diameter}m ${material.toLowerCase()} meteoroid created a notable crater. Moderate velocity = moderate explosive energy.`;
  } else if (score < 500) {
    return `Significant impact! Dense ${material.toLowerCase()} body at ${velocity} km/s released enormous kinetic energy. Regional devastation.`;
  } else if (score < 1000) {
    return `Major impact event! High-speed ${material.toLowerCase()} translates to a massive shockwave flattening structures for miles.`;
  } else {
    return `Catastrophic impact! This massive ${diameter}m, high-speed ${material.toLowerCase()} meteoroid generated maximum possible kinetic energy. Global extinction event.`;
  }
}

// ── Educational Tips Array ──────────────────────────────────────
// This populates the UI rotating tips
export const TIPS = [
  { icon: '🌍', text: 'Gravity bends the meteoroid\'s path toward the planet center.' },
  { icon: '💨', text: 'Higher speed = more kinetic energy = bigger explosion on impact.' },
  { icon: '🪨', text: 'Iron meteoroids are 8× denser than ice, causing far more damage.' },
  { icon: '📐', text: 'Launch angle determines whether the meteoroid hits or flies past.' },
  { icon: '☄️', text: 'Most real meteoroids enter at 11–72 km/s relative to Earth.' },
  { icon: '🔥', text: 'Atmospheric friction creates a glowing trail as the meteoroid approaches.' },
  { icon: '💥', text: 'Impact energy is converted to heat, light, sound, and seismic waves.' },
  { icon: '🕳️', text: 'The Chicxulub crater (dinosaur extinction) was caused by a ~10km asteroid.' },
];
