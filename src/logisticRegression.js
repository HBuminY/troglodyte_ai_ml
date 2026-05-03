const { clamp } = require('./featureEngineering');

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += a[i] * b[i];
  }
  return sum;
}

class LogisticRegression {
  constructor({ learningRate = 0.05, iterations = 2500, l2 = 0.0001, maxTrainingMs = 0 } = {}) {
    this.learningRate = learningRate;
    this.iterations = iterations;
    this.l2 = l2;
    this.maxTrainingMs = maxTrainingMs;
    this.weights = null;
    this.bias = 0;
    this.trainingStats = null;
  }

  fit(X, y) {
    if (!X.length) throw new Error('X cannot be empty');

    const featureCount = X[0].length;
    this.weights = new Array(featureCount).fill(0);
    this.bias = 0;
    const startedAt = Date.now();
    let iterationsCompleted = 0;
    let stoppedByTime = false;

    for (let iter = 0; iter < this.iterations; iter += 1) {
      if (this.maxTrainingMs > 0 && Date.now() - startedAt >= this.maxTrainingMs) {
        stoppedByTime = true;
        break;
      }

      const dw = new Array(featureCount).fill(0);
      let db = 0;

      for (let i = 0; i < X.length; i += 1) {
        const z = dot(this.weights, X[i]) + this.bias;
        const prediction = sigmoid(z);
        const error = prediction - y[i];

        for (let j = 0; j < featureCount; j += 1) {
          dw[j] += error * X[i][j];
        }

        db += error;
      }

      for (let j = 0; j < featureCount; j += 1) {
        const grad = dw[j] / X.length + this.l2 * this.weights[j];
        this.weights[j] -= this.learningRate * grad;
      }

      this.bias -= this.learningRate * (db / X.length);
      iterationsCompleted += 1;
    }

    this.trainingStats = {
      iterationsRequested: this.iterations,
      iterationsCompleted,
      stoppedByTime,
      durationMs: Date.now() - startedAt,
      learningRate: this.learningRate,
      l2: this.l2,
      maxTrainingMs: this.maxTrainingMs
    };

    return this.trainingStats;
  }

  predictProbaRow(row) {
    const z = dot(this.weights, row) + this.bias;
    return clamp(sigmoid(z), 0, 1);
  }

  predictProba(X) {
    return X.map((row) => this.predictProbaRow(row));
  }

  predict(X, threshold = 0.5) {
    return this.predictProba(X).map((p) => (p >= threshold ? 1 : 0));
  }
}

module.exports = {
  LogisticRegression
};
