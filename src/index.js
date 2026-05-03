const { trainRankingModel, rankDatacentersForGreenhouse } = require('./ranker');
const { haversineKm } = require('./geo');

function createRankingEngine(trainOptions = {}) {
  const { model, ranges, trainingRows, trainingStats } = trainRankingModel(trainOptions);

  return {
    trainingRows,
    trainingStats,
    recommend(input, options = {}) {
      // Default: return top 3 among user-selected datacenters
      const topK = Number.isFinite(options.topK) ? options.topK : 3;

      const datacenters = input.datacenters || [];

      // If empty list, return empty
      if (!datacenters.length) {
        return { ranking: [], bestMatch: null, consideredDatacenters: [] };
      }

      // Rank all provided datacenters (no prefilter)
      const result = rankDatacentersForGreenhouse({ datacenters, greenhouse: input.greenhouse, model, ranges });

      // Return only topK from the ranked list
      const sliced = result.ranking.slice(0, topK);
      const best = sliced.length ? sliced[0] : null;

      return {
        ranking: sliced,
        bestMatch: best ? { id: best.id, score: best.score, reason: result.bestMatch.reason } : null,
        consideredDatacenters: datacenters.map((d) => d.id)
      };
    }
  };
}

module.exports = {
  createRankingEngine
};
