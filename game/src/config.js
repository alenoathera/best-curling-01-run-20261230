export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const HUD_TOP_H = 76;
export const HUD_BOTTOM_Y = 648;
export const HUD_BOTTOM_H = CANVAS_H - HUD_BOTTOM_Y;

export const SHEET = {
  left: 46,
  right: 1234,
  top: 140,
  bottom: 580,
  centerY: 360,
  halfH: 220,
  nearBackX: 74,
  hackX: 110,
  nearHogX: 340,
  farHogX: 685,
  teeX: 995,
  houseR12: 185,
  houseR8: 123,
  houseR4: 62,
  buttonR: 21,
  backLineX: 1180,
};

export const STONE_RADIUS = 16;
export const STONES_PER_TEAM = 8;

export const TEAMS = {
  RED: 0,
  GOLD: 1,
};

export const TEAM_META = [
  {
    id: 0,
    name: 'CRIMSON',
    short: 'RED',
    primary: '#dc2626',
    light: '#f87171',
    dark: '#7f1d1d',
    rim: '#b91c1c',
    handle: '#ef4444',
    text: '#fecaca',
  },
  {
    id: 1,
    name: 'FJORD GOLD',
    short: 'GOLD',
    primary: '#eab308',
    light: '#fde047',
    dark: '#854d0e',
    rim: '#ca8a04',
    handle: '#facc15',
    text: '#fef08a',
  },
];

export const PHYSICS = {
  dt: 1 / 60,
  baseDecel: 180,
  biteDecel: 48,
  biteSpeedScale: 125,
  curlAccel: 16.5,
  sweepFrictionFactor: 0.71,
  sweepCurlFactor: 0.50,
  restitution: 0.91,
  stopSpeed: 3.5,
  minSpeed: 420,
  maxSpeed: 960,
  defaultSpeed: 572,
  maxAimAngle: 0.27,
  spinRate: 4.8,
};

export const WEIGHT_ZONES = [
  { label: 'GUARD', min: 420, max: 525, color: '#38bdf8' },
  { label: 'DRAW', min: 525, max: 675, color: '#22c55e' },
  { label: 'TAKE-OUT', min: 675, max: 960, color: '#f97316' },
];

export const COLORS = {
  arenaBg: '#0e1724',
  timberDark: '#2c1d13',
  timberMid: '#4a3222',
  timberLight: '#6b4a33',
  iceBase: '#e8f3fa',
  iceEdge: '#cde2f0',
  iceLineBlue: '#1d4ed8',
  iceLineRed: '#dc2626',
  houseOuter: '#1e5cb3',
  houseMid: '#f8fafc',
  houseInner: '#d92d20',
  houseButton: '#ffffff',
  hudBg: 'rgba(11, 18, 29, 0.94)',
  hudBorder: 'rgba(148, 163, 184, 0.26)',
};
