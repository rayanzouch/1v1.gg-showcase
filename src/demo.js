'use strict';

const $ = id => document.getElementById(id);
const board = $('board');
const choices = document.querySelectorAll('[data-game]');
const instructions = {
  aim: 'Hit all 15 targets as fast as you can.',
  numbers: 'Find the numbers in order, from 1 to 20.',
  reaction: 'Wait for the screen to turn amber, then tap.',
};

let game = 'aim';
let seed = randomSeed();
let round;
let started;
let frame;
let signalAt;

function randomSeed() {
  return Math.floor(Math.random() * 1000000);
}

function button(label, className) {
  const element = document.createElement('button');
  element.className = className;
  element.textContent = label;
  return element;
}

function clock(elapsed) {
  const limit = Rounds.games[game].limit;
  const left = Math.max(0, limit - elapsed);
  $('time').textContent = (left / 1000).toFixed(1) + ' s';
  $('bar').style.transform = 'scaleX(' + left / limit + ')';
}

function panel(title, detail, action) {
  const box = document.createElement('div');
  box.className = 'intro';
  const heading = document.createElement('h2');
  heading.textContent = title;
  const note = document.createElement('p');
  note.textContent = detail;
  const play = button(action, 'start');
  play.onclick = start;
  box.append(heading, note, play);
  board.className = '';
  board.replaceChildren(box);
}

function reset() {
  cancelAnimationFrame(frame);
  round = null;
  for (const choice of choices) choice.setAttribute('aria-pressed', String(choice.dataset.game === game));
  $('seed').textContent = String(seed).padStart(6, '0');
  $('counter').textContent = 'Solo round';
  $('hint').textContent = 'Same seed, same challenge.';
  clock(0);
  panel(Rounds.games[game].name, instructions[game], 'Start round');
}

function finish() {
  cancelAnimationFrame(frame);
  const title = round.status === 'won'
    ? (game === 'reaction' ? round.time + ' ms' : (round.time / 1000).toFixed(2) + ' s')
    : (round.status === 'early' ? 'Too soon!' : 'Time’s up!');
  $('counter').textContent = Rounds.games[game].name;
  $('hint').textContent = 'Replay or shuffle for a new challenge.';
  panel(title, round.status === 'won' ? 'Round complete' : instructions[game], 'Play again');
  board.querySelector('button').focus({ preventScroll: true });
}

function updateBoard() {
  if (game === 'aim') {
    const { x, y } = round.targets[round.hits];
    const target = board.firstElementChild;
    target.style.left = x + '%';
    target.style.top = y + '%';
    $('counter').textContent = round.hits + ' / ' + Rounds.games.aim.total + ' targets';
  } else if (game === 'numbers') {
    $('counter').textContent = 'Find ' + (round.hits + 1);
  } else {
    $('counter').textContent = 'Reaction Time';
  }
}

function input(value, tile) {
  if (round?.status !== 'playing') return;
  const elapsed = performance.now() - started;
  const next = Rounds.step(round, elapsed, value);
  if (next === round) return;
  round = next;
  clock(elapsed);
  if (round.status !== 'playing') return finish();
  if (tile) tile.disabled = true;
  updateBoard();
}

function tick() {
  const elapsed = performance.now() - started;
  clock(elapsed);
  round = Rounds.step(round, elapsed);
  if (round.status !== 'playing') return finish();
  if (game === 'reaction' && signalAt === null && elapsed >= round.delay) {
    // Use the frame that presents the signal, even if a background tab delayed it.
    signalAt = elapsed;
    round = { ...round, delay: signalAt };
    const signal = board.firstElementChild;
    signal.textContent = 'Tap!';
    signal.classList.add('go');
  }
  frame = requestAnimationFrame(tick);
}

function start() {
  round = Rounds.create(game, seed);
  board.replaceChildren();
  board.className = game;
  $('hint').textContent = instructions[game];
  if (game === 'aim') {
    const target = button('', 'target');
    target.setAttribute('aria-label', 'Hit target');
    target.onclick = () => input('hit');
    board.append(target);
  } else if (game === 'numbers') {
    for (const number of round.cells) {
      const tile = button(number, 'tile');
      tile.onclick = () => input(number, tile);
      board.append(tile);
    }
  } else {
    signalAt = null;
    const signal = button('Wait…', 'signal');
    signal.onpointerdown = event => {
      if (event.isPrimary && event.button === 0) react();
    };
    signal.onclick = event => { if (event.detail === 0) react(); };
    board.append(signal);
    signal.focus({ preventScroll: true });
  }
  updateBoard();
  started = performance.now();
  tick();
}

function react() {
  // A tap before the cue is painted is always a false start.
  if (signalAt === null) round = { ...round, delay: Infinity };
  input('tap');
}

for (const choice of choices) {
  choice.onclick = () => { game = choice.dataset.game; reset(); };
}
$('shuffle').onclick = () => {
  const next = randomSeed();
  seed = next === seed ? (seed + 1) % 1000000 : next;
  reset();
};
$('reset').onclick = reset;
reset();
