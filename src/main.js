import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/space-mono/latin-400.css';
import './style.css';
import { openCabinet } from './cabinet.js';
import { setupThemeControls } from './theme-controls.js';
import dropSound from './assets/drop.mp3?url';
import drainSound from './assets/drain.mp3?url';

const PROGRESS_KEY = 'slam-a-winner:progress';
const INITIAL_JACKPOT = 150;
const BONUS_DROPS = 2;
const themeControls = setupThemeControls();

function savedCount(value, minimum) {
  return Number.isSafeInteger(value) && value >= minimum ? value : minimum;
}

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    const legacyJackpot = Number(localStorage.getItem('slam-a-winner:jackpot'));
    return {
      jackpot: savedCount(saved?.jackpot ?? legacyJackpot, INITIAL_JACKPOT),
      tickets: savedCount(saved?.tickets, 0),
      bonus: savedCount(saved?.bonus, 0),
    };
  } catch {
    return { jackpot: INITIAL_JACKPOT, tickets: 0, bonus: 0 };
  }
}

const canvas = document.querySelector('#playfield');
const dropButton = document.querySelector('#drop');
const soundButton = document.querySelector('#sound');
const zoom = document.querySelector('#zoom');
const loading = document.querySelector('#loading');
const stageState = document.querySelector('#stage-state');
const jackpotDisplay = document.querySelector('#jackpot');
const jackpotLegend = document.querySelector('#jackpot-legend');
const ticketsDisplay = document.querySelector('#tickets');
const lastWin = document.querySelector('#last-win');
const bonusDisplay = document.querySelector('#bonus');
const bonusRow = document.querySelector('#bonus-row');
const activeDisplay = document.querySelector('#active');
const feedback = document.querySelector('#feedback');
const dropAudio = new Audio(dropSound);
const drainAudio = new Audio(drainSound);
dropAudio.volume = .3;
drainAudio.volume = .3;

const progress = readProgress();
let sound = false;

function showProgress() {
  jackpotDisplay.value = progress.jackpot;
  jackpotLegend.textContent = progress.jackpot;
  ticketsDisplay.value = progress.tickets;
  bonusDisplay.value = progress.bonus;
  bonusRow.hidden = progress.bonus === 0;
}

function saveProgress() {
  showProgress();
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // The totals still work for this session.
  }
}

showProgress();

soundButton.addEventListener('click', () => {
  sound = !sound;
  soundButton.setAttribute('aria-pressed', String(sound));
  soundButton.textContent = sound ? 'Sound on' : 'Sound off';
  if (!sound) {
    dropAudio.pause();
    drainAudio.pause();
  }
});

function play(audio) {
  if (sound) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
}

function ballExited(prize, active, queueDrop) {
  activeDisplay.textContent = active;
  stageState.textContent = active ? 'In play' : 'Ready';
  if (prize === null) {
    lastWin.value = '0 tickets';
    feedback.textContent = 'Ball cleared without a payout.';
    return;
  }

  if (prize === 'bonus') {
    progress.bonus += BONUS_DROPS;
    for (let i = 0; i < BONUS_DROPS; i++) activeDisplay.textContent = queueDrop();
    stageState.textContent = 'In play';
    lastWin.value = `+${BONUS_DROPS} bonus drops`;
    feedback.textContent = `Bonus pocket. ${BONUS_DROPS} extra drops queued.`;
  } else {
    const tickets = prize === 'jackpot' ? progress.jackpot : prize;
    progress.tickets += tickets;
    if (prize === 'jackpot') progress.jackpot = INITIAL_JACKPOT;
    lastWin.value = `+${tickets} tickets`;
    feedback.textContent = prize === 'jackpot' ? `Jackpot! You won ${tickets} tickets.` :
      `Pocket ${prize}. You won ${tickets} tickets.`;
  }
  saveProgress();
  play(drainAudio);
}

async function start() {
  const cabinet = await openCabinet(canvas, {
    onBallExit(prize, active) {
      ballExited(prize, active, cabinet.drop);
    },
    onBallRelease() {
      feedback.textContent = 'Ball entering the drop tube.';
      play(dropAudio);
    },
  });
  await themeControls.attachCabinet(cabinet);
  const updateZoom = () => cabinet.setZoom(Number(zoom.value) / 100);
  const resize = new ResizeObserver(() => {
    cabinet.resize();
    updateZoom();
  });
  resize.observe(canvas);
  updateZoom();

  function drop() {
    activeDisplay.textContent = cabinet.drop();
    progress.jackpot += 1;
    saveProgress();
    stageState.textContent = 'In play';
    feedback.textContent = 'Belt moving toward the release point.';
  }

  zoom.addEventListener('input', updateZoom);
  dropButton.addEventListener('click', drop);
  canvas.addEventListener('click', drop);
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || event.altKey || event.metaKey || event.ctrlKey ||
        event.target.closest('button, input, textarea, select, a, summary, [contenteditable]')) return;
    event.preventDefault();
    if (!event.repeat) drop();
  });

  loading.hidden = true;
  canvas.dataset.ready = '';
  zoom.disabled = false;
  dropButton.disabled = false;
  stageState.textContent = 'Ready';
  feedback.textContent = 'Tap the cabinet, use Drop ball, or press Space.';
}

start().catch((error) => {
  console.error(error);
  stageState.textContent = 'Unavailable';
  loading.textContent = 'The 3D cabinet couldn’t load.';
  feedback.textContent = 'Check that WebGL is enabled, then reload the page.';
});
