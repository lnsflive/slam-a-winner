import { COLOR_ROLES, EFFECT_ROLES, THEMES, accentOnDark, mix, resolveTheme, textOn } from './theme.js';
import { makeWheelFace } from './wheel.js';

const STORAGE_KEY = 'slam-a-winner:theme';
const SAVED_PREFIX = 'slam-a-winner:custom-theme:';

function savedKey(name) {
  return SAVED_PREFIX + name.toLowerCase();
}

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function readSavedThemes() {
  const themes = new Map();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(SAVED_PREFIX)) continue;
      const entry = readStorage(key);
      if (typeof entry?.name === 'string' && entry.name.trim() && savedKey(entry.name) === key) {
        themes.set(key, { name: entry.name, theme: resolveTheme(entry.theme) });
      }
    }
  } catch {
    // Theme editing still works for this visit when storage is unavailable.
  }
  return themes;
}

function applyInterface(colors) {
  const darkPage = textOn(colors.page) === '#ffffff';
  const panel = mix(colors.page, '#ffffff', darkPage ? .065 : .58);
  const ink = textOn(panel);
  const stage = mix(colors.stage, '#060a14', .27);
  const stageTint = textOn(colors.cabinet) === '#ffffff' ? colors.cabinet : colors.canopy;
  const scorePanel = mix(stage, stageTint, .37);
  const surface = {
    page: colors.page,
    panel,
    ink,
    'page-ink': textOn(colors.page),
    muted: mix(ink, panel, .28),
    rule: mix(colors.page, ink, darkPage ? .22 : .18),
    hover: mix(panel, ink, .09),
    stage,
    'stage-glow': mix(stage, colors.accent, .29),
    'stage-wash': mix(stage, stageTint, .54),
    'score-panel': scorePanel,
    'score-text': textOn(scorePanel),
    'score-muted': mix(textOn(scorePanel), scorePanel, .21),
    'score-rule': mix(scorePanel, textOn(scorePanel), .28),
    'score-accent': textOn(scorePanel) === '#ffffff' ? accentOnDark(colors.jackpot) : '#000000',
    'control-accent': darkPage ? accentOnDark(colors.accent) : mix(colors.accent, '#101325', .43),
    'primary': colors.jackpot,
    'primary-text': textOn(colors.jackpot),
    'primary-hover': mix(colors.jackpot, textOn(colors.jackpot), .10),
    'stage-label': mix(stage, stageTint, .18),
  };
  for (const [name, value] of Object.entries(surface)) {
    document.documentElement.style.setProperty(`--${name}`, value);
  }
  document.documentElement.style.colorScheme = darkPage ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = colors.page;
}

export function setupThemeControls() {
  const presets = document.querySelector('#theme-preset');
  const editor = document.querySelector('#theme-colors');
  const effectControls = document.querySelector('#theme-effects');
  const reset = document.querySelector('#theme-reset');
  const prizeMap = document.querySelector('#prize-map');
  const saveForm = document.querySelector('#save-theme');
  const themeName = document.querySelector('#theme-name');
  const saveStatus = document.querySelector('#theme-save-status');
  const savedThemes = readSavedThemes();
  const stored = readStorage(STORAGE_KEY);

  let activeKey = savedThemes.has(stored?.savedKey) ? stored.savedKey : null;
  let selected = savedThemes.get(activeKey)?.theme ?? resolveTheme(stored);
  let cabinet;
  let applied;
  let requested;

  const builtInOptions = document.createElement('optgroup');
  builtInOptions.label = 'Presets';
  presets.append(builtInOptions);
  for (const [id, { name }] of Object.entries(THEMES)) {
    builtInOptions.append(new Option(name, id));
  }
  const savedOptions = document.createElement('optgroup');
  savedOptions.label = 'My themes';
  presets.append(savedOptions);

  function syncSavedOptions() {
    savedOptions.replaceChildren(...[...savedThemes].map(([key, entry]) => new Option(entry.name, key)));
    savedOptions.hidden = savedThemes.size === 0;
  }

  const inputs = Object.entries(COLOR_ROLES).map(([role, label]) => {
    const field = document.createElement('label');
    field.className = 'theme-color';
    const input = document.createElement('input');
    input.type = 'color';
    input.name = role;
    field.append(label, input);
    editor.append(field);
    input.addEventListener('input', () => {
      editTheme({ ...selected, colors: { ...selected.colors, [role]: input.value } });
    });
    return input;
  });

  const toggles = Object.entries(EFFECT_ROLES).map(([role, label]) => {
    const field = document.createElement('label');
    field.className = 'theme-effect';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = role;
    field.append(input, label);
    effectControls.append(field);
    input.addEventListener('change', () => {
      editTheme({ ...selected, effects: { ...selected.effects, [role]: input.checked } });
    });
    return input;
  });

  function redraw() {
    const theme = selected;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(makeWheelFace(theme.colors))}`;
    requested = image.decode().then(() => {
      if (selected !== theme) return;
      applied = { colors: theme.colors, effects: theme.effects, image };
      applyInterface(theme.colors);
      prizeMap.src = image.src;
      cabinet?.setTheme(theme.colors, image, theme.effects);
      document.documentElement.dataset.theme = theme.preset;
    });
    requested.catch((error) => console.error('Could not update the wheel artwork.', error));
  }

  function syncControls() {
    presets.value = activeKey ?? selected.preset;
    for (const input of inputs) input.value = selected.colors[input.name];
    for (const toggle of toggles) toggle.checked = selected.effects[toggle.name];
    reset.hidden = activeKey !== null;
    const defaults = THEMES[selected.preset];
    reset.disabled = inputs.every((input) => input.value === defaults.colors[input.name]) &&
      toggles.every((toggle) => toggle.checked === defaults.effects[toggle.name]);
  }

  function selectTheme(theme, key = null) {
    selected = resolveTheme(theme);
    activeKey = key;
    syncControls();
    redraw();
    return writeStorage(STORAGE_KEY, { ...selected, savedKey: activeKey });
  }

  function editTheme(theme) {
    let saved = true;
    if (activeKey !== null) {
      const entry = { ...savedThemes.get(activeKey), theme: resolveTheme(theme) };
      savedThemes.set(activeKey, entry);
      saved = writeStorage(activeKey, entry);
    }
    if (!selectTheme(theme, activeKey) || !saved) {
      saveStatus.textContent = 'Theme applied for this visit. Browser storage is unavailable.';
    }
  }

  presets.addEventListener('change', () => {
    const key = presets.value;
    const entry = savedThemes.get(key);
    saveStatus.textContent = '';
    if (entry) {
      const theme = resolveTheme(readStorage(key)?.theme ?? entry.theme);
      savedThemes.set(key, { ...entry, theme });
      selectTheme(theme, key);
    } else {
      selectTheme({ preset: key });
    }
  });
  reset.addEventListener('click', () => {
    saveStatus.textContent = '';
    selectTheme({ preset: selected.preset });
  });
  themeName.addEventListener('input', () => themeName.setCustomValidity(''));
  saveForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = themeName.value.trim();
    const key = savedKey(name);
    if (!name || savedThemes.has(key) || readStorage(key)) {
      themeName.setCustomValidity(name ? 'A saved theme already has this name.' : 'Enter a theme name.');
      themeName.reportValidity();
      return;
    }

    const entry = { name, theme: selected };
    savedThemes.set(key, entry);
    syncSavedOptions();
    const saved = writeStorage(key, entry);
    const selectionSaved = selectTheme(entry.theme, key);
    saveForm.reset();
    saveStatus.textContent = saved && selectionSaved ? `Saved “${name}”.` :
      `“${name}” is available for this visit. Browser storage is unavailable.`;
  });

  syncSavedOptions();
  syncControls();
  redraw();
  return {
    async attachCabinet(game) {
      // A new selection can arrive while the cabinet is loading.
      let pending;
      do {
        pending = requested;
        await pending;
      } while (pending !== requested);
      cabinet = game;
      cabinet.setTheme(applied.colors, applied.image, applied.effects);
    },
  };
}
