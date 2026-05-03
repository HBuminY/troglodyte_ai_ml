const path = require('path');
const fs = require('fs');
const { loadModel } = require('../src/modelIO');
const { rankDatacentersForGreenhouse } = require('../src/ranker');

function main() {
  const dataDir = path.resolve(__dirname, '..', 'data');
  const datacentersPath = path.join(dataDir, 'datacenters.synthetic.json');
  const greenhousesPath = path.join(dataDir, 'greenhouses.synthetic.json');
  const modelPath = path.join(dataDir, 'model.trained.json');

  if (!fs.existsSync(datacentersPath) || !fs.existsSync(greenhousesPath) || !fs.existsSync(modelPath)) {
    console.error('Missing data/model files. Run scripts/train-and-rank.js first to generate datasets and model.');
    process.exit(1);
  }

  const allDcs = JSON.parse(fs.readFileSync(datacentersPath, 'utf8'));
  const ghs = JSON.parse(fs.readFileSync(greenhousesPath, 'utf8'));
  const model = loadModel(modelPath);

  // User-selected IDs (example from user)
  const selectedIds = ['dc_004','dc_005','dc_006','dc_007','dc_008'];

  const selected = allDcs.filter((d) => selectedIds.includes(d.id));
  if (selected.length === 0) {
    console.error('No matching datacenters found for IDs:', selectedIds);
    process.exit(1);
  }

  const gh = ghs[0];

  const result = rankDatacentersForGreenhouse({ datacenters: selected, greenhouse: gh, model, ranges: model.ranges });

  console.log(JSON.stringify({ selectedIds, result }, null, 2));
}

main();
