const { createSeededRng } = require('./random');
const { generateDatacenters, generateGreenhouses } = require('./dataGenerator');

function buildRequestSample({ seed = 2026 } = {}) {
  const rng = createSeededRng(seed);
  const datacenters = generateDatacenters(10, rng);
  const greenhouse = generateGreenhouses(1, rng)[0];

  return {
    datacenters,
    greenhouse
  };
}

module.exports = {
  buildRequestSample
};
