const fs = require('fs');

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i];
  return s;
}

function saveModel(filePath, model, ranges) {
  const payload = {
    weights: model.weights,
    bias: model.bias,
    ranges,
    trainingStats: model.trainingStats || null
  };

  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n');
  return filePath;
}

function loadModel(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const json = JSON.parse(raw);

  const weightArr = json.weights || [];
  const bias = json.bias || 0;

  return {
    weights: weightArr,
    bias,
    ranges: json.ranges,
    trainingStats: json.trainingStats,
    predictProbaRow(row) {
      const z = dot(weightArr, row) + bias;
      return Math.max(0, Math.min(1, sigmoid(z)));
    }
  };
}

module.exports = {
  saveModel,
  loadModel
};
