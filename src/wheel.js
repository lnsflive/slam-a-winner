import { DEFAULT_THEME, THEMES, mix, textOn } from './theme.js';

// Centers and throat radii measured on Wheel.fbx, in wheel-local meters.
// The matching UV centers index the payout reference saved with the Blender project.
const pockets = [
  [-0.03040, -0.11560, 0.02771, 0.61604, 0.41384, 35],
  [0.09850, -0.06670, 0.02620, 0.61777, 0.58251, "bonus"],
  [0.08953, 0.07124, 0.02768, 0.45660, 0.63376, 6],
  [-0.04367, 0.10812, 0.02753, 0.35521, 0.49843, 150],
  [-0.11736, -0.00715, 0.02773, 0.45371, 0.36309, 15],
  [-0.23203, -0.22468, 0.02715, 0.65045, 0.13547, 4],
  [-0.12840, -0.29627, 0.02714, 0.77821, 0.22164, 20],
  [-0.00542, -0.32282, 0.02712, 0.86328, 0.34994, 35],
  [0.11839, -0.30026, 0.02712, 0.89276, 0.50107, "jackpot"],
  [0.22400, -0.23315, 0.02712, 0.86336, 0.65132, 12],
  [0.29486, -0.12950, 0.02711, 0.77685, 0.77826, 18],
  [0.32220, -0.00722, 0.02714, 0.64970, 0.86391, 7],
  [0.29943, 0.11540, 0.02521, 0.49983, 0.89261, 250],
  [0.23268, 0.22295, 0.02713, 0.34755, 0.86449, 4],
  [0.12899, 0.29488, 0.02709, 0.21938, 0.77841, 10],
  [0.00616, 0.32062, 0.02705, 0.13530, 0.64992, 25],
  [-0.11890, 0.29969, 0.02711, 0.10340, 0.49809, "jackpot"],
  [-0.22464, 0.23147, 0.02715, 0.13399, 0.34720, 4],
  [-0.29624, 0.12788, 0.02713, 0.22012, 0.21945, 30],
  [-0.32279, 0.00486, 0.02710, 0.34845, 0.13436, 8],
  [-0.30022, -0.11892, 0.02645, 0.49955, 0.10492, 70],
].map(([x, z, radius, u, v, prize]) => ({ x, z, radius, u, v, prize }));

// A little clearance below the wheel accounts for sideways travel after the ball clears the throat.
const PASSAGE_MARGIN = .008;

export function prizeAt(x, z) {
  return pockets.find((pocket) =>
    Math.hypot(x - pocket.x, z - pocket.z) <= pocket.radius + PASSAGE_MARGIN,
  )?.prize ?? null;
}

export const WHEEL_FACE_SIZE = 1024;
const SIZE = WHEEL_FACE_SIZE;
const CENTER_X = .498 * SIZE;
const CENTER_Y = .5 * SIZE;
const UV_METERS = 1.224 * SIZE;

export function makeWheelFace(colors = THEMES[DEFAULT_THEME].colors) {
  const background = mix(colors.stage, '#11162b', .35);
  const outerRing = mix(background, colors.accent, .21);
  const innerRing = mix(background, colors.cabinet, .52);
  const outerLabel = mix(colors.accent, '#ffffff', .60);
  const innerLabel = mix(colors.cabinet, '#ffffff', .63);
  const hub = mix(background, colors.cabinet, .28);
  const markings = pockets.map(({ u, v, radius, prize }) => {
    const x = u * SIZE;
    const y = v * SIZE;
    const dx = x - CENTER_X;
    const dy = y - CENTER_Y;
    const distance = Math.hypot(dx, dy);
    const inner = distance < 200;
    const color = prize === 'jackpot' ? colors.jackpot : prize === 'bonus' ? colors.bonus :
      inner ? innerLabel : outerLabel;
    const text = prize === 'jackpot' ? 'JP' : prize === 'bonus' ? '2×' : String(prize);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI + 90;
    const labelOffset = inner ? -65 : 67;
    const rim = radius * UV_METERS + 12;
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <circle r="${rim}" fill="${inner ? innerRing : outerRing}" stroke="${color}" stroke-width="9"/>
      <circle r="${rim - 8}" fill="${background}"/>
      <path d="M0 ${Math.sign(labelOffset) * (rim + 1)} V ${labelOffset}" stroke="${color}" stroke-width="3"/>
      <rect x="-47" y="${labelOffset - 23}" width="94" height="46" rx="12" fill="${color}"/>
      <text x="0" y="${labelOffset + 13}" fill="${textOn(color)}" font-family="Arial,sans-serif"
        font-size="38" font-weight="900" text-anchor="middle">${text}</text>
    </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
    <title>Slam-A-Winner wheel prizes</title>
    <desc>Numbered pockets award tickets. JP awards the jackpot. 2× awards two bonus drops.</desc>
    <rect width="1024" height="1024" fill="${background}"/>
    <g transform="translate(${CENTER_X} ${CENTER_Y})">
      <circle r="494" fill="${outerRing}" stroke="${colors.trim}" stroke-width="5"/>
      <circle r="272" fill="${innerRing}" stroke="${innerLabel}" stroke-opacity=".7" stroke-width="4"/>
      <circle r="466" fill="none" stroke="${outerLabel}" stroke-opacity=".72" stroke-width="5" stroke-dasharray="3 11"/>
      <circle r="389" fill="none" stroke="${colors.accent}" stroke-opacity=".44" stroke-width="11"/>
      <circle r="177" fill="none" stroke="${innerLabel}" stroke-opacity=".52" stroke-width="10"/>
      <circle r="63" fill="${hub}" stroke="${innerLabel}" stroke-width="4"/>
      <circle r="20" fill="${colors.jackpot}"/>
    </g>
    ${markings}
  </svg>`;
}
