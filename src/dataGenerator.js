const { createSeededRng, randomBetween, randomIntBetween } = require('./random');
const { computePairFeatures, ruleBasedLabel } = require('./featureEngineering');

const COOLING_TYPES = ['air', 'liquid', 'evaporative', 'hybrid'];
const ENERGY_SOURCES = ['electric', 'biomass', 'geothermal', 'solar-assist'];

function generateDatacenters(count, rng) {
  const datacenters = [];

  for (let i = 0; i < count; i += 1) {
    const avgElectricConsumptionKw = randomBetween(rng, 4500, 45000);
    const pue = randomBetween(rng, 1.1, 1.8);

    datacenters.push({
      id: `dc_${String(i + 1).padStart(3, '0')}`,
      name: `Datacenter ${i + 1}`,
      latitude: randomBetween(rng, 36.5, 43.8),
      longitude: randomBetween(rng, 26.0, 44.5),
      avgElectricConsumptionKw,
      pue,
      coolingType: COOLING_TYPES[randomIntBetween(rng, 0, COOLING_TYPES.length - 1)],
      avgCoolingEnergyKw: avgElectricConsumptionKw * randomBetween(rng, 0.2, 0.5),
      avgNetworkUsageTbps: randomBetween(rng, 2, 80),
      renewableEnergyPercentage: randomBetween(rng, 10, 98),
      carbonFootprintMt: randomBetween(rng, 0.1, 4.5)
    });
  }

  return datacenters;
}

function generateGreenhouses(count, rng) {
  const greenhouses = [];

  for (let i = 0; i < count; i += 1) {
    const idealTemperatureC = randomBetween(rng, 20, 26);
    const currentTemperatureC = randomBetween(rng, 8, 24);
    const avgElectricConsumptionKw = randomBetween(rng, 120, 1800);

    greenhouses.push({
      id: `gh_${String(i + 1).padStart(3, '0')}`,
      name: `Greenhouse ${i + 1}`,
      latitude: randomBetween(rng, 36.2, 43.9),
      longitude: randomBetween(rng, 25.7, 44.9),
      idealTemperatureC,
      currentTemperatureC,
      heatSupportFromDatacenterJoules: randomBetween(rng, 1e8, 8e10),
      heatingEnergySource: ENERGY_SOURCES[randomIntBetween(rng, 0, ENERGY_SOURCES.length - 1)],
      avgElectricConsumptionKw,
      waterUsageLitersPerDay: randomBetween(rng, 2500, 45000),
      co2EnrichmentTargetPpm: randomBetween(rng, 600, 1200),
      carbonFootprintMt: randomBetween(rng, 0.02, 1.4)
    });
  }

  return greenhouses;
}

function buildTrainingDataset({
  seed = 42,
  datacenterCount = 50,
  greenhouseCount = 30,
  distanceThresholdKm = 15
} = {}) {
  const rng = createSeededRng(seed);
  const datacenters = generateDatacenters(datacenterCount, rng);
  const greenhouses = generateGreenhouses(greenhouseCount, rng);

  const rows = [];

  for (const datacenter of datacenters) {
    for (const greenhouse of greenhouses) {
      const features = computePairFeatures(datacenter, greenhouse, { distanceThresholdKm });
      const label = ruleBasedLabel(features, { distanceThresholdKm });

      rows.push({
        datacenter,
        greenhouse,
        features,
        label
      });
    }
  }

  if (rows.length < 1000) {
    throw new Error(`Generated rows (${rows.length}) must be at least 1000.`);
  }

  return {
    datacenters,
    greenhouses,
    rows
  };
}

module.exports = {
  buildTrainingDataset,
  generateDatacenters,
  generateGreenhouses
};
