'use strict';

// Pure rules shared by the browser demo and Node's test runner.
// A fresh generator per round makes replay independent of other players' inputs.
const Rounds = (() => {
  const games = {
    aim: { name: 'Aim Duel', limit: 20000, total: 15 },
    numbers: { name: 'Number Rush', limit: 25000, total: 20 },
    reaction: { name: 'Reaction Time', limit: 8000, total: 1 },
  };

  function generator(seed) {
    return function integer(min, max) {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return min + Math.floor(unit * (max - min + 1));
    };
  }

  function targets(random) {
    const positions = [];
    let last = { x: -40, y: -40 };
    for (let i = 0; i < games.aim.total; i++) {
      let x, y;
      do {
        x = random(2, 88);
        y = random(12, 88);
      } while (Math.hypot(x - last.x, y - last.y) < 23);
      last = { x, y };
      positions.push(last);
    }
    return positions;
  }

  function numbers(random) {
    const cells = Array.from({ length: games.numbers.total }, (_, i) => i + 1);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = random(0, i);
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    return cells;
  }

  function create(game, seed) {
    if (!Object.hasOwn(games, game)) throw new RangeError('Unknown game');
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError('Expected an unsigned 32-bit seed');
    }
    const random = generator(seed);
    const round = { game, seed, hits: 0, status: 'playing', time: null };
    if (game === 'aim') round.targets = targets(random);
    if (game === 'numbers') round.cells = numbers(random);
    if (game === 'reaction') round.delay = random(1300, 4700);
    return round;
  }

  // Time is supplied by the caller so the rules need no browser or wall clock.
  // An input arriving after the deadline loses even if the timer has not repainted.
  function step(round, elapsed, action = null) {
    if (round.status !== 'playing') return round;
    if (!Number.isFinite(elapsed) || elapsed < 0) throw new RangeError('Invalid time');
    const { limit, total } = games[round.game];
    if (elapsed >= limit) return { ...round, status: 'timeout' };
    if (action === null) return round;

    if (round.game === 'reaction') {
      if (action !== 'tap') return round;
      if (elapsed < round.delay) return { ...round, status: 'early' };
      return { ...round, status: 'won', hits: 1, time: Math.max(1, Math.round(elapsed - round.delay)) };
    }
    if (round.game === 'numbers' && action !== round.hits + 1) return round;
    if (round.game === 'aim' && action !== 'hit') return round;
    const hits = round.hits + 1;
    return hits === total
      ? { ...round, hits, status: 'won', time: Math.round(elapsed) }
      : { ...round, hits };
  }

  return { games, create, step };
})();

if (typeof module !== 'undefined') module.exports = Rounds;
