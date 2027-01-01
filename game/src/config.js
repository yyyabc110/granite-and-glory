// Sheet geometry and tuning for Granite & Glory. One unit is one canvas pixel;
// the sheet is compressed from a real 45.7 m rink so a draw fits on screen.
export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 36, right: 1244, top: 86, bottom: 656,
  hackX: 158, hogX: 742, backX: 1196,
  houseX: 1032, houseY: 371,
  rings: [148, 98, 49, 17], // 12ft, 8ft, 4ft, button
};

export const STONE_R = 17;
export const FRICTION = 54;        // px/s^2 of deceleration on clean ice
export const SWEPT_FRICTION = 0.72; // sweeping cuts friction to about half
export const CURL = 10;             // peak sideways acceleration from rotation
export const SWEPT_CURL = 0.35;     // sweeping also holds the line straighter
export const RESTITUTION = 0.92;    // stone-on-stone bounce
export const MIN_SPEED = 235;       // softest delivery (a guard)
export const MAX_SPEED = 585;       // hardest delivery (a peel)
export const DRAW_SPEED = 307;      // weight that stops on the button, unswept

export const ENDS = 4;
export const STONES_PER_END = 8;

export const TEAMS = [
  { name: 'CRIMSON', short: 'CRI', handle: '#d7263d', handleDark: '#8f1626', you: true },
  { name: 'AZURE', short: 'AZU', handle: '#1d7fd1', handleDark: '#0f4d84', you: false },
];
