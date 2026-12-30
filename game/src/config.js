// Shared constants for Hammer & House: sheet geometry, physics tuning and palette.
// The logical playfield is 1280x720; the renderer scales it to the window.

export const VIEW = { width: 1280, height: 720 };

// The sheet seen from above. Stones travel left to right, hack to house.
export const SHEET = {
  left: 64,
  right: 1216,
  top: 178,
  bottom: 542,
  centerY: 360,
  hackX: 158,
  releaseX: 196,
  hogX: 692, // far hog line: a stone must fully cross it
  teeX: 1018, // centre of the house
  backX: 1148, // back line: stones fully past it are removed
  houseR: 118, // outer (12-foot) ring radius
  ring8R: 79,
  ring4R: 40,
  buttonR: 15,
  stoneR: 16,
};

export const PHYSICS = {
  friction: 54, // px/s^2 of sliding deceleration on unswept ice
  sweptFriction: 36, // sweeping warms the ice and lets the stone run farther
  curl: 5.4, // lateral acceleration from rotation at draw weight
  sweptCurlScale: 0.45, // sweeping also holds the stone straighter
  restitution: 0.94, // stone-on-stone bounciness
  stopSpeed: 4, // below this a stone is at rest
  spinRate: 0.9, // radians of handle rotation per second at delivery
};

export const DELIVERY = {
  minSpeed: 150,
  maxSpeed: 575,
  maxAimDeg: 7.5,
  chargeSeconds: 1.7, // hold time from lightest to heaviest weight
};

export const MATCH = {
  stonesPerTeam: 8,
  defaultEnds: 8,
  guardRuleStones: 5, // five-rock rule: guards are protected early in the end
};

export const TEAMS = [
  { id: 0, name: 'YOU', club: 'Aurora', handle: '#14b8a6', handleDark: '#0f766e', glow: '#5eead4' },
  { id: 1, name: 'RIVAL', club: 'Ember', handle: '#f97316', handleDark: '#c2410c', glow: '#fdba74' },
];

export const DIFFICULTIES = [
  { id: 'club', label: 'Club Night', aimErrorDeg: 0.85, weightError: 0.045, sweepSkill: 0.45 },
  { id: 'pro', label: 'Bonspiel Pro', aimErrorDeg: 0.42, weightError: 0.024, sweepSkill: 0.75 },
  { id: 'champ', label: 'Champion', aimErrorDeg: 0.18, weightError: 0.011, sweepSkill: 0.95 },
];

export const PALETTE = {
  deck: '#2b2118',
  deckEdge: '#171008',
  ice: '#eaf4f8',
  iceShade: '#d7e9f2',
  line: '#7fb3c8',
  hogLine: '#d64545',
  ringOuter: '#1d4e6b',
  ringMid: '#f4f8fa',
  ringInner: '#d64545',
  board: '#4a3520',
  panel: '#10222e',
  panelEdge: '#2dd4bf',
  ink: '#f2f7f9',
  inkDim: '#a8c3cf',
  gold: '#f5c542',
};
