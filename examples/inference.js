const path = require('path');
const { loadModel } = require('../src/modelIO');
const { rankDatacentersForGreenhouse } = require('../src/ranker');
const fs = require('fs');

async function main() {
  const dataDir = path.resolve(__dirname, '..', 'data');
  const modelPath = path.join(dataDir, 'model.trained.json');

  if (!fs.existsSync(modelPath)) {
    console.error('Model not found:', modelPath);
    process.exit(1);
  }

  const model = loadModel(modelPath);

  // load some sample datacenters + greenhouse
  const dcs = JSON.parse(fs.readFileSync(path.join(dataDir, 'datacenters.synthetic.json'), 'utf8'));
  const ghs = JSON.parse(fs.readFileSync(path.join(dataDir, 'greenhouses.synthetic.json'), 'utf8'));

  // simulate user selecting many datacenters (e.g., 12)
  const many = dcs.slice(0, 12);
  const gh = ghs[0];

  // use engine that loads model for inference
  const { createRankingEngine } = require('../src');
  // create a lightweight engine object for inference-only using loaded model
  const engine = {
    recommend(input, opts = {}) {
      // call underlying ranker using loaded model
      return rankDatacentersForGreenhouse({ datacenters: input.datacenters, greenhouse: input.greenhouse, model, ranges: model.ranges });
    }
  };

  // But our createRankingEngine wrapper supports maxCandidates heuristic; demonstrate using it
  const realEngine = createRankingEngine();
  // call with many datacenters but request top 3 among the user's selection
  const result = realEngine.recommend({ datacenters: many, greenhouse: gh }, { topK: 3 });

  console.log('User-selected datacenters count:', many.length);
  console.log('Considered datacenters (user selection):', result.consideredDatacenters);
  console.log('Top 3 ranking among selection:');
  console.log(JSON.stringify(result, null, 2));
}

main();
