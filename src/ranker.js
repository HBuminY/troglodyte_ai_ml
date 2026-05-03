const { buildTrainingDataset } = require('./dataGenerator');
const { LogisticRegression } = require('./logisticRegression');
const { computePairFeatures, computeFinalScore, minMaxNormalize, clamp } = require('./featureEngineering');

function buildFeatureVector(features, ranges) {
  const heatMatchScore = clamp(features.heatMatchRatio / 1.5, 0, 1);
  const usableHeatScore = minMaxNormalize(features.usableHeat, ranges.minUsableHeat, ranges.maxUsableHeat);
  const carbonSavingScore = minMaxNormalize(
    features.carbonSavingEstimation,
    ranges.minCarbonSaving,
    ranges.maxCarbonSaving
  );

  return [
    heatMatchScore,
    usableHeatScore,
    features.renewableEnergyScore,
    carbonSavingScore,
    features.distancePenalty
  ];
}

function computeRanges(allFeatures) {
  let minUsableHeat = Infinity;
  let maxUsableHeat = -Infinity;
  let minCarbonSaving = Infinity;
  let maxCarbonSaving = -Infinity;

  for (const f of allFeatures) {
    minUsableHeat = Math.min(minUsableHeat, f.usableHeat);
    maxUsableHeat = Math.max(maxUsableHeat, f.usableHeat);
    minCarbonSaving = Math.min(minCarbonSaving, f.carbonSavingEstimation);
    maxCarbonSaving = Math.max(maxCarbonSaving, f.carbonSavingEstimation);
  }

  return {
    minUsableHeat,
    maxUsableHeat,
    minCarbonSaving,
    maxCarbonSaving
  };
}

function trainRankingModel(opts = {}) {
  const dataset = buildTrainingDataset(opts);
  const ranges = computeRanges(dataset.rows.map((r) => r.features));

  const X = dataset.rows.map((row) => buildFeatureVector(row.features, ranges));
  const y = dataset.rows.map((row) => row.label);

  const model = new LogisticRegression({
    learningRate: opts.modelLearningRate || 0.08,
    iterations: opts.modelIterations || 3000,
    l2: opts.modelL2 || 0.0003,
    maxTrainingMs: opts.modelMaxTrainingMs || 0
  });

  const trainingStats = model.fit(X, y);

  return {
    model,
    ranges,
    trainingRows: dataset.rows.length,
    trainingStats
  };
}

function explainTop(features) {
  const reasons = [];

  if (features.heatMatchRatio >= 1) reasons.push('high heat compatibility');
  if (features.heatLossFactor <= 0.25) reasons.push('low transport loss');
  if (features.renewableEnergyScore >= 0.6) reasons.push('high renewable energy usage');
  if (features.carbonSavingEstimation > 0) reasons.push('positive carbon saving potential');

  if (reasons.length === 0) {
    return 'Selected because it provides the best overall sustainability balance under current constraints.';
  }

  return `Selected because it has ${reasons.join(', ')}.`;
}

function rankDatacentersForGreenhouse({ datacenters, greenhouse, model, ranges }) {
  const allFeatures = datacenters.map((dc) => computePairFeatures(dc, greenhouse));
  const localRanges = computeRanges(allFeatures);
  const mergedRanges = {
    minUsableHeat: Math.min(ranges.minUsableHeat, localRanges.minUsableHeat),
    maxUsableHeat: Math.max(ranges.maxUsableHeat, localRanges.maxUsableHeat),
    minCarbonSaving: Math.min(ranges.minCarbonSaving, localRanges.minCarbonSaving),
    maxCarbonSaving: Math.max(ranges.maxCarbonSaving, localRanges.maxCarbonSaving)
  };

  const scored = datacenters.map((dc, idx) => {
    const features = allFeatures[idx];
    const weightedScore = computeFinalScore(features, mergedRanges);
    const mlScore = model.predictProbaRow(buildFeatureVector(features, mergedRanges));
    const finalScore = clamp(weightedScore * 0.6 + mlScore * 0.4, 0, 1);

    return {
      id: dc.id,
      score: Number(finalScore.toFixed(4)),
      _features: features
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const best = scored[0];

  return {
    ranking: scored.map((item) => ({ id: item.id, score: item.score })),
    bestMatch: {
      id: best.id,
      score: best.score,
      reason: explainTop(best._features)
    }
  };
}

module.exports = {
  trainRankingModel,
  rankDatacentersForGreenhouse
};
