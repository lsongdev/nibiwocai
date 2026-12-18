import { shuffle, formatTime, tiltAction } from './round.js';

const $ = id => document.getElementById(id);
const setup = $('setup'), round = $('round'), summary = $('summary');
const presets = new Set(['default', 'chengyu', 'richang', 'wangluo', 'gequ']);
let config, roundState, timer, wakeLock, busy = false, tiltArmed = true;
let orientation = null;

function stage(screen) {
  for (const section of [setup, round, summary]) section.hidden = section !== screen;
  document.querySelector('.app').classList.toggle('is-playing', screen === round);
}
const wordElement = $('word');
const wordStage = wordElement.parentElement;

// Size the current word to the actual stage, including long phrases and orientation changes.
function fitWord() {
  if (round.hidden || !wordElement.textContent) return;
  const width = wordStage.clientWidth;
  const height = wordStage.clientHeight;
  if (!width || !height) return;
  const bounds = wordStage.getBoundingClientRect();
  const text = document.createRange();
  text.selectNodeContents(wordElement);
  let min = 1, max = Math.ceil(height), size = min;
  while (min <= max) {
    const mid = Math.floor((min + max) / 2);
    wordElement.style.fontSize = mid + 'px';
    const ink = text.getBoundingClientRect();
    if (ink.left >= bounds.left + 4 && ink.right <= bounds.right - 4 &&
        ink.top >= bounds.top + 2 && ink.bottom <= bounds.bottom - 2 && wordElement.offsetHeight <= height - 8) {
      size = mid;
      min = mid + 1;
    } else max = mid - 1;
  }
  wordElement.style.fontSize = size + 'px';
}
if ('ResizeObserver' in window) new ResizeObserver(fitWord).observe(wordStage);
else window.addEventListener('resize', fitWord);
document.fonts?.ready.then(fitWord);

function renderWord() {
  const word = roundState.words[roundState.history.length];
  wordElement.textContent = word;
  wordElement.classList.toggle('compact-word', [...word].length <= 4);
  fitWord();
  $('correct-count').textContent = roundState.correct;
  $('skip-count').textContent = roundState.history.length - roundState.correct;
}
function tick() {
  if (!roundState) return;
  const remaining = Math.max(0, (roundState.deadline - Date.now()) / 1000);
  $('timer').textContent = formatTime(remaining);
  $('remaining').value = remaining;
  if (!remaining) finishRound('时间到！');
}
async function holdScreen(state) {
  if (!navigator.wakeLock || document.hidden || wakeLock && !wakeLock.released) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (roundState !== state) await lock.release();
    else wakeLock = lock;
  } catch { /* Screen wake lock is an enhancement. */ }
}
async function begin(event) {
  event?.preventDefault();
  if (busy || roundState) return;
  const select = new FormData(setup);
  const deck = select.get('deck');
  const seconds = Number(select.get('length'));
  if (!presets.has(deck) || ![60, 90, 120].includes(seconds)) return;
  config = { deck, seconds, motion: $('motion').checked };
  busy = true;
  $('start').disabled = $('again').disabled = true;
  const status = setup.hidden ? $('summary-status') : $('setup-status');
  status.textContent = '正在准备词库…';
  const tryMotion = config.motion && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'
    ? DeviceOrientationEvent.requestPermission().then(value => value === 'granted', () => false)
    : Promise.resolve(config.motion);
  try {
    const response = await fetch(`./data/${config.deck}.json`);
    if (!response.ok) throw new Error('Unable to load word list');
    const raw = await response.json();
    const words = Array.isArray(raw) && shuffle([...new Set(raw.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean))]);
    if (!words?.length) throw new Error('No words');
    const motion = await tryMotion;
    roundState = { words, history: [], correct: 0, deadline: Date.now() + config.seconds * 1000 };
    tiltArmed = true;
    orientation = null;
    $('motion-note').hidden = !motion;
    $('motion-note').textContent = '左倾跳过 · 右倾猜对';
    if (motion) window.addEventListener('deviceorientation', onTilt);
    $('remaining').max = config.seconds;
    stage(round);
    renderWord();
    tick();
    timer = setInterval(tick, 100);
    holdScreen(roundState);
  } catch { status.textContent = '词库没加载成功，请重试。'; }
  finally {
    if (roundState) status.textContent = '';
    $('start').disabled = $('again').disabled = false;
    busy = false;
  }
}
function record(correct) {
  if (!roundState) return;
  if (Date.now() >= roundState.deadline) return tick();
  const word = roundState.words[roundState.history.length];
  roundState.history.push({ word, correct });
  if (correct) roundState.correct++;
  if (roundState.history.length === roundState.words.length) finishRound('词库猜完了！');
  else renderWord();
}
function onTilt(event) {
  if (matchMedia('(orientation: portrait)').matches) { orientation = null; return; }
  const next = tiltAction(event.beta, event.gamma, screen.orientation?.angle ?? window.orientation ?? 0);
  if (!next || next === 'neutral') {
    if (next === 'neutral') tiltArmed = true;
    orientation = null;
    return;
  }
  if (!tiltArmed) return;
  if (orientation?.action !== next) { orientation = { action: next, since: performance.now() }; return; }
  if (performance.now() - orientation.since >= 120) {
    tiltArmed = false;
    record(next === 'correct');
  }
}
function finishRound(title) {
  if (!roundState) return;
  const { history, correct } = roundState;
  roundState = null;
  clearInterval(timer);
  window.removeEventListener('deviceorientation', onTilt);
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  $('summary-title').textContent = title;
  $('final-correct').textContent = correct;
  $('final-skip').textContent = history.length - correct;
  $('recap').replaceChildren(...history.map(({ word, correct }) => {
    const li = document.createElement('li'), status = document.createElement('span');
    status.textContent = correct ? '猜对' : '跳过';
    li.append(word, status);
    return li;
  }));
  stage(summary);
  $('summary-title').focus();
}

setup.addEventListener('submit', begin);
$('again').addEventListener('click', begin);
$('settings').addEventListener('click', () => { stage(setup); $('deck').focus(); });
$('finish').addEventListener('click', () => finishRound('本轮结束'));
$('skip').addEventListener('click', () => record(false));
$('correct').addEventListener('click', () => record(true));
$('motion-option').hidden = !('DeviceOrientationEvent' in window && navigator.maxTouchPoints);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && roundState) { tick(); if (roundState) holdScreen(roundState); }
});
document.addEventListener('keydown', event => {
  if (!roundState || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault(); record(event.key === 'ArrowRight');
  }
});
