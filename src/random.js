function createSeededRng(seed) {
  let state = seed >>> 0;

  return function random() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function randomBetween(rng, min, max) {
  return min + (max - min) * rng();
}

function randomIntBetween(rng, min, max) {
  return Math.floor(randomBetween(rng, min, max + 1));
}

module.exports = {
  createSeededRng,
  randomBetween,
  randomIntBetween
};
