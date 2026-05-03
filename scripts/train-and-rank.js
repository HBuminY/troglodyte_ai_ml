const fs = require('fs');
const path = require('path');
const { createRankingEngine } = require('../src');
const { buildRequestSample } = require('../src/sampleData');
const { buildTrainingDataset } = require('../src/dataGenerator');

function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function ensureDataDir() {
  const dataDir = path.resolve(__dirname, '..', 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  return dataDir;
}

function exportDatasets(dataDir, dataset) {
  const datacentersPath = path.join(dataDir, 'datacenters.synthetic.json');
  const greenhousesPath = path.join(dataDir, 'greenhouses.synthetic.json');
  const pairingsJsonPath = path.join(dataDir, 'pairings.synthetic.json');
  const pairingsCsvPath = path.join(dataDir, 'pairings.synthetic.csv');

  fs.writeFileSync(datacentersPath, `${JSON.stringify(dataset.datacenters, null, 2)}\n`);
  fs.writeFileSync(greenhousesPath, `${JSON.stringify(dataset.greenhouses, null, 2)}\n`);

  const compactRows = dataset.rows.map((row) => ({
    datacenter_id: row.datacenter.id,
    greenhouse_id: row.greenhouse.id,
    distance_km: Number(row.features.distanceKm.toFixed(4)),
    heat_output_estimation: Number(row.features.heatOutput.toFixed(4)),
    heat_demand_estimation: Number(row.features.heatDemand.toFixed(4)),
    heat_match_ratio: Number(row.features.heatMatchRatio.toFixed(4)),
    heat_loss_factor: Number(row.features.heatLossFactor.toFixed(4)),
    usable_heat: Number(row.features.usableHeat.toFixed(4)),
    renewable_energy_score: Number(row.features.renewableEnergyScore.toFixed(4)),
    carbon_saving_estimation: Number(row.features.carbonSavingEstimation.toFixed(4)),
    transport_cost: Number(row.features.transportCost.toFixed(4)),
    label: row.label
  }));

  fs.writeFileSync(pairingsJsonPath, `${JSON.stringify(compactRows, null, 2)}\n`);

  const header = Object.keys(compactRows[0]).join(',');
  const lines = compactRows.map((row) => Object.values(row).join(','));
  fs.writeFileSync(pairingsCsvPath, `${header}\n${lines.join('\n')}\n`);

  return {
    datacentersPath,
    greenhousesPath,
    pairingsJsonPath,
    pairingsCsvPath
  };
}

function main() {
  const isStrongMode = process.argv.includes('--strong');
  const trainSeed = toNumber(process.env.TRAIN_SEED, 42);
  const trainDatacenters = toNumber(process.env.TRAIN_DATACENTERS, isStrongMode ? 120 : 80);
  const trainGreenhouses = toNumber(process.env.TRAIN_GREENHOUSES, isStrongMode ? 60 : 40);
  const distanceThresholdKm = toNumber(process.env.DISTANCE_THRESHOLD_KM, 15);
  const requestSeed = toNumber(process.env.REQUEST_SEED, 2026);
  const modelIterations = toNumber(process.env.MODEL_ITERATIONS, isStrongMode ? 250000 : 3000);
  const modelLearningRate = toNumber(process.env.MODEL_LEARNING_RATE, 0.08);
  const modelL2 = toNumber(process.env.MODEL_L2, 0.0003);
  const modelMaxTrainingMs = toNumber(process.env.MODEL_MAX_TRAINING_MS, isStrongMode ? 300000 : 0);

  const dataset = buildTrainingDataset({
    seed: trainSeed,
    datacenterCount: trainDatacenters,
    greenhouseCount: trainGreenhouses,
    distanceThresholdKm
  });

  const dataDir = ensureDataDir();
  const exported = exportDatasets(dataDir, dataset);

  // Train model (explicit) and get model + ranges + stats
  const { trainRankingModel, rankDatacentersForGreenhouse } = require('../src/ranker');

  const trained = trainRankingModel({
    seed: trainSeed,
    datacenterCount: trainDatacenters,
    greenhouseCount: trainGreenhouses,
    distanceThresholdKm,
    modelIterations,
    modelLearningRate,
    modelL2,
    modelMaxTrainingMs
  });

  // save trained model for inference-only usage
  const { saveModel } = require('../src/modelIO');
  const modelPath = path.join(dataDir, 'model.trained.json');
  saveModel(modelPath, trained.model, trained.ranges);

  const request = buildRequestSample({ seed: requestSeed });
  const result = rankDatacentersForGreenhouse({
    datacenters: request.datacenters,
    greenhouse: request.greenhouse,
    model: trained.model,
    ranges: trained.ranges
  });

  const payload = {
    trainingConfig: {
      strongMode: isStrongMode,
      seed: trainSeed,
      datacenterCount: trainDatacenters,
      greenhouseCount: trainGreenhouses,
      distanceThresholdKm,
      modelIterations,
      modelLearningRate,
      modelL2,
      modelMaxTrainingMs
    },
    trainingRows: trained.trainingRows,
    trainingStats: trained.trainingStats,
    datasets: {
      datacenters: exported.datacentersPath,
      greenhouses: exported.greenhousesPath,
      pairingsJson: exported.pairingsJsonPath,
      pairingsCsv: exported.pairingsCsvPath,
      model: modelPath
    },
    ranking: result.ranking,
    bestMatch: result.bestMatch
  };

  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

main();
