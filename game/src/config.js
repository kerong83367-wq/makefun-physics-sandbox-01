// Gravity Workshop — config.js
// One job: every tunable number, tool definition and challenge the game uses,
// so the rest of the code never hard-codes a size, a price or a goal.

export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 640,
  gapLeft: 520, // the bridge gap: no ground between gapLeft and gapRight
  gapRight: 760,
  gravity: 0.42, // px per frame^2 at 60 fps
  airDrag: 0.999,
  // Constraint solver passes per step. A tall welded tower is ~12
  // constraint hops high; the ground's support only climbs a few hops
  // per pass, so too few passes let the top free-fall, stretch the
  // welds, and yank the base through the floor. 12 passes hold it.
  constraintIterations: 12,
  maxParticles: 600,
};

export const TOOLS = [
  { id: 'move', key: 'v', label: 'Move', hint: 'Drag parts around', cost: 0 },
  { id: 'ball', key: '1', label: 'Ball', hint: 'Bouncy steel ball', cost: 1 },
  { id: 'block', key: '2', label: 'Block', hint: 'Wooden block', cost: 2 },
  { id: 'plank', key: '3', label: 'Plank', hint: 'Drag to set length', cost: 2 },
  { id: 'spring', key: '4', label: 'Spring', hint: 'Drag between two points', cost: 2 },
  { id: 'rope', key: '5', label: 'Rope', hint: 'Drag from an anchor', cost: 1 },
  { id: 'wheel', key: '6', label: 'Wheel', hint: 'Heavy rolling wheel', cost: 3 },
  { id: 'rocket', key: '7', label: 'Rocket', hint: 'Fires upward, lifts builds', cost: 4 },
  { id: 'erase', key: '8', label: 'Eraser', hint: 'Click a part to remove it', cost: 0 },
];

export const PART_STYLE = {
  ball: { radius: 16, mass: 1.0, bounce: 0.55, color: '#e8b23a', edge: '#8a6414' },
  wheel: { radius: 24, mass: 2.4, bounce: 0.25, color: '#3d4450', edge: '#161a20' },
  block: { size: 44, mass: 1.6, bounce: 0.15, color: '#c98f4e', edge: '#7d5426' },
  plank: { width: 10, mass: 0.9, bounce: 0.1, color: '#b07a3e', edge: '#6e4a1f' },
  spring: { mass: 0.4, bounce: 0.0, color: '#4aa3df', edge: '#1d5f8f' },
  rope: { mass: 0.35, bounce: 0.0, color: '#d8c49a', edge: '#8a744a' },
  rocket: { size: 34, mass: 1.2, bounce: 0.1, color: '#d84a4a', edge: '#7d1f1f', thrust: 1.4 },
};

export const CHALLENGES = [
  {
    id: 'tower',
    title: 'Sky Tower',
    text: 'Build a tower that reaches the star line and holds for 3 s',
    targetY: 530,
  },
  {
    id: 'bridge',
    title: 'Gap Bridge',
    text: 'Span the gap and roll a ball across to the green zone',
    zone: { x0: 760, x1: 1280, y0: 560 },
  },
  {
    id: 'ring',
    title: 'Ring Shot',
    text: 'Launch a ball through the floating ring',
    ring: { x: 640, y: 300, r: 42 },
  },
];

export const PRESETS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'catapult', label: 'Catapult' },
  { id: 'rocketcar', label: 'Rocket Car' },
];
