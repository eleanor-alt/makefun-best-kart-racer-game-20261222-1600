// Coral Cove Kart Clash — every tuning number, colour and racer identity in one place.
// The playfield is a fixed 1280x720 logical stage; the renderer scales it to the window.

export const STAGE = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 5;
export const ROAD_HALF = 118;          // half the asphalt width, in world units
export const WORLD = { width: 3000, height: 2200 };

export const PLAYER_TUNE = {
  accel: 430,
  brake: 620,
  reverseMax: 150,
  topSpeed: 505,
  boostSpeed: 690,
  offroadSpeed: 235,
  steerRate: 2.55,
  driftSteerRate: 3.35,
  grip: 7.5,
  driftGrip: 1.55,
  drag: 0.55,
};

export const AI_TUNE = {
  topSpeed: 468,
  accel: 390,
  steerRate: 2.7,
  grip: 6.5,
  lookAhead: 150,
};

export const ITEMS = [
  { id: 'comet',   name: 'Comet Boost',   icon: '☄', colour: '#ffb703', blurb: 'A burst of starfire speed' },
  { id: 'bubble',  name: 'Bubble Shield', icon: '◯', colour: '#4cc9f0', blurb: 'Blocks one hit, then pops' },
  { id: 'peel',    name: 'Slick Peel',    icon: '🍌', colour: '#ffe45e', blurb: 'Drop it behind you — spin city' },
  { id: 'firefly', name: 'Homing Firefly', icon: '✦', colour: '#b8f135', blurb: 'Chases the kart ahead of you' },
];

// Eight original racers: name, kart paint, helmet, and a whisper of personality for the AI.
export const RACERS = [
  { name: 'YOU · Pip',   short: 'PIP', paint: '#ff5964', trim: '#ffe74c', helmet: '#fff3b0', skill: 1.0,  aggression: 0.5 },
  { name: 'Marina',      short: 'MAR', paint: '#00b4d8', trim: '#caf0f8', helmet: '#ffffff', skill: 0.985, aggression: 0.65 },
  { name: 'Captain Brine', short: 'BRN', paint: '#386641', trim: '#f2e8cf', helmet: '#bc4749', skill: 0.975, aggression: 0.8 },
  { name: 'Solana',      short: 'SOL', paint: '#f77f00', trim: '#fcbf49', helmet: '#003049', skill: 0.99,  aggression: 0.55 },
  { name: 'Professor Kelp', short: 'KLP', paint: '#6a4c93', trim: '#b8f135', helmet: '#f1fa8c', skill: 0.965, aggression: 0.4 },
  { name: 'Ziggy',       short: 'ZIG', paint: '#ef476f', trim: '#118ab2', helmet: '#ffd166', skill: 0.995, aggression: 0.9 },
  { name: 'Old Man Tide', short: 'TID', paint: '#8d6e63', trim: '#d7ccc8', helmet: '#eceff1', skill: 0.95,  aggression: 0.3 },
  { name: 'Nova',        short: 'NOV', paint: '#3a0ca3', trim: '#4cc9f0', helmet: '#f72585', skill: 1.0,   aggression: 0.75 },
];

export const PALETTE = {
  deepWater: '#0b5e7a', shallowWater: '#159bb5', foam: '#e8fbff',
  sand: '#f4e2b8', sandDark: '#e8cf9a', grass: '#57a75a', grassDark: '#478f4c',
  asphalt: '#3c4450', asphaltLight: '#454f5c', curbRed: '#e63946', curbWhite: '#f8f9fa',
  dirt: '#b08968', ink: '#14213d', paper: '#fffdf5', gold: '#ffb703',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'coral-cove-kart-clash.best';
