const { haversineKm } = require('./geo');

const DEFAULTS = {
  distancePenaltyCapKm: 80,
  transportCostFactor: 1.2,
  distanceThresholdKm: 15
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeDistance(distanceKm, capKm = DEFAULTS.distancePenaltyCapKm) {
  return clamp(distanceKm / capKm, 0, 1);
}

function estimateHeatDemandKw(greenhouse) {
  const temperatureGap = Math.max(greenhouse.idealTemperatureC - greenhouse.currentTemperatureC, 0);
  const baseLoad = greenhouse.avgElectricConsumptionKw;
  return temperatureGap * baseLoad * 0.35;
}

function computePairFeatures(datacenter, greenhouse, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };

  const distanceKm = haversineKm(
    datacenter.latitude,
    datacenter.longitude,
    greenhouse.latitude,
    greenhouse.longitude
  );

  const heatOutput = datacenter.avgElectricConsumptionKw / datacenter.pue;
  const heatDemand = estimateHeatDemandKw(greenhouse);
  const heatMatchRatio = heatDemand > 0 ? heatOutput / heatDemand : 0;

  const heatLossFactorRaw = distanceKm * 0.02;
  const heatLossFactor = clamp(heatLossFactorRaw, 0, 0.95);
  const usableHeat = heatOutput * (1 - heatLossFactor);

  const renewableEnergyScore = datacenter.renewableEnergyPercentage / 100;
  const carbonSavingEstimation = renewableEnergyScore * heatOutput;
  const transportCost = distanceKm * cfg.transportCostFactor;

  return {
    datacenterId: datacenter.id,
    greenhouseId: greenhouse.id,
    distanceKm,
    heatOutput,
    heatDemand,
    heatMatchRatio,
    heatLossFactor,
    usableHeat,
    renewableEnergyScore,
    carbonSavingEstimation,
    transportCost,
    distancePenalty: normalizeDistance(distanceKm, cfg.distancePenaltyCapKm)
  };
}

function ruleBasedLabel(features, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };

  const isGood =
    features.usableHeat >= features.heatDemand &&
    features.distanceKm < cfg.distanceThresholdKm &&
    features.carbonSavingEstimation > 0;

  return isGood ? 1 : 0;
}

function minMaxNormalize(value, min, max) {
  if (max <= min) return 0;
  return clamp((value - min) / (max - min), 0, 1);
}

function computeFinalScore(features, ranges) {
  const heatMatchScore = clamp(features.heatMatchRatio / 1.5, 0, 1);
  const usableHeatScore = minMaxNormalize(features.usableHeat, ranges.minUsableHeat, ranges.maxUsableHeat);
  const carbonSavingScore = minMaxNormalize(
    features.carbonSavingEstimation,
    ranges.minCarbonSaving,
    ranges.maxCarbonSaving
  );

  const score =
    heatMatchScore * 0.35 +
    usableHeatScore * 0.25 +
    features.renewableEnergyScore * 0.15 +
    carbonSavingScore * 0.15 -
    features.distancePenalty * 0.1;

  return clamp(score, 0, 1);
}

module.exports = {
  computePairFeatures,
  ruleBasedLabel,
  estimateHeatDemandKw,
  computeFinalScore,
  minMaxNormalize,
  clamp,
  DEFAULTS
};
