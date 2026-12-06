export const THEMES = {
  midway: {
    name: 'Midway',
    colors: {
      cabinet: '#dcc6a5', deck: '#24505a', trim: '#da4933', canopy: '#203844',
      canopyEdge: '#da4933', hardware: '#bf8b44', accent: '#4a8b99', stage: '#13212c',
      page: '#f5ecdd', jackpot: '#ffd16b', bonus: '#8edbd0',
    },
    effects: { edgeGlow: false, ballGlow: false },
  },
  original: {
    name: 'Original',
    colors: {
      cabinet: '#773297', deck: '#f2be38', trim: '#f2be38', canopy: '#673cb8',
      canopyEdge: '#282039', hardware: '#f2be38', accent: '#20bacc', stage: '#0b1020',
      page: '#f5f1ec', jackpot: '#d7f96c', bonus: '#ffd66e',
    },
    effects: { edgeGlow: false, ballGlow: false },
  },
  neon: {
    name: 'Neon arcade',
    colors: {
      cabinet: '#5d3397', deck: '#28676f', trim: '#28dfef', canopy: '#234797',
      canopyEdge: '#28dfef', hardware: '#eeb73b', accent: '#20bacc', stage: '#0b1020',
      page: '#f5f1ec', jackpot: '#d7f96c', bonus: '#ffd66e',
    },
    effects: { edgeGlow: true, ballGlow: true },
  },
  lightcycle: {
    name: 'Lightcycle',
    colors: {
      cabinet: '#0c1825', deck: '#112733', trim: '#46edff', canopy: '#102637',
      canopyEdge: '#46edff', hardware: '#46edff', accent: '#00cfe9', stage: '#050d19',
      page: '#101925', jackpot: '#a4f9ff', bonus: '#ff9d54',
    },
    effects: { edgeGlow: true, ballGlow: false },
  },
  sunset: {
    name: 'Sunset',
    colors: {
      cabinet: '#8b264d', deck: '#bc556c', trim: '#ffb15c', canopy: '#c44460',
      canopyEdge: '#542137', hardware: '#ffb15c', accent: '#ff6981', stage: '#281022',
      page: '#fff1ec', jackpot: '#fff08a', bonus: '#ec9fff',
    },
    effects: { edgeGlow: false, ballGlow: false },
  },
  mint: {
    name: 'Mint and copper',
    colors: {
      cabinet: '#214944', deck: '#379c83', trim: '#e6a877', canopy: '#396d68',
      canopyEdge: '#1d3936', hardware: '#e6a877', accent: '#44d8ab', stage: '#0b1b20',
      page: '#edf3e9', jackpot: '#e0f689', bonus: '#ff9c70',
    },
    effects: { edgeGlow: false, ballGlow: false },
  },
};

export const DEFAULT_THEME = 'neon';
export const COLOR_ROLES = {
  cabinet: 'Cabinet',
  deck: 'Board face',
  trim: 'Board edge',
  canopy: 'Canopy face',
  canopyEdge: 'Canopy edge',
  hardware: 'Hardware',
  accent: 'Accent',
  stage: 'Stage',
  page: 'Page',
  jackpot: 'Jackpot',
  bonus: 'Bonus',
};

export const EFFECT_ROLES = {
  edgeGlow: 'Edge glow',
  ballGlow: 'Ball glow',
};

const hexColor = /^#[0-9a-f]{6}$/i;

export function resolveTheme(saved) {
  const preset = typeof saved?.preset === 'string' && Object.hasOwn(THEMES, saved.preset) ?
    saved.preset : DEFAULT_THEME;
  const { colors: defaults, effects: defaultEffects } = THEMES[preset];
  const colors = { ...defaults };
  const effects = { ...defaultEffects };
  for (const role of Object.keys(colors)) {
    const value = saved?.colors?.[role];
    if (typeof value === 'string' && hexColor.test(value)) colors[role] = value.toLowerCase();
  }
  // Older palettes used Trim for the hardware and shared the Accent with the board face.
  if (saved?.colors && typeof saved.colors === 'object' && !Object.hasOwn(saved.colors, 'hardware')) {
    if (typeof saved.colors.trim === 'string' && hexColor.test(saved.colors.trim)) {
      colors.hardware = saved.colors.trim.toLowerCase();
      if (preset === 'neon' && colors.trim === '#eeb73b') colors.trim = defaults.trim;
    }
    if (colors.accent !== defaults.accent) colors.deck = mix(colors.stage, colors.accent, .78);
  }

  for (const role of Object.keys(effects)) {
    const value = saved?.effects?.[role];
    if (typeof value === 'boolean') effects[role] = value;
  }
  return { preset, colors, effects };
}

function channels(hex) {
  return [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
}

export function mix(from, to, amount) {
  const target = channels(to);
  return '#' + channels(from).map((value, i) =>
    Math.round(value + (target[i] - value) * amount).toString(16).padStart(2, '0'),
  ).join('');
}

function luminance(hex) {
  const [r, g, b] = channels(hex).map((channel) => {
    const value = channel / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

export function textOn(background) {
  return luminance(background) > .179 ? '#000000' : '#ffffff';
}

export function accentOnDark(hex) {
  return luminance(hex) >= .27 ? hex : mix(hex, '#ffffff', .62);
}
