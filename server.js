const fs = require('fs');
const path = require('path');
const http = require('http');
const { loadModel } = require('./src/modelIO');
const { rankDatacentersForGreenhouse } = require('./src/ranker');

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e7) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8'
  });
  res.end(JSON.stringify(payload, null, 2));
}

function loadDefaultModel() {
  const modelPath = process.env.MODEL_PATH || path.resolve(__dirname, 'data', 'model.trained.json');
  if (!fs.existsSync(modelPath)) {
    throw new Error(`Model file not found at ${modelPath}. Run npm run train first.`);
  }
  return { modelPath, model: loadModel(modelPath) };
}

function loadDefaultGreenhouse() {
  const greenhousePath = process.env.GREENHOUSE_PATH || path.resolve(__dirname, 'data', 'greenhouses.synthetic.json');
  if (!fs.existsSync(greenhousePath)) {
    throw new Error(`Greenhouse file not found at ${greenhousePath}. Run npm run train first.`);
  }

  const greenhouseIndex = Number(process.env.GREENHOUSE_INDEX || 0);
  const greenhouseList = JSON.parse(fs.readFileSync(greenhousePath, 'utf8'));
  const greenhouse = greenhouseList[greenhouseIndex] || greenhouseList[0];

  if (!greenhouse) {
    throw new Error(`No greenhouse available in ${greenhousePath}`);
  }

  return { greenhousePath, greenhouseIndex, greenhouse };
}

function buildRecommendation(model, greenhouse, body) {
  const datacenters = Array.isArray(body.datacenters) ? body.datacenters : [];
  const topK = Number.isFinite(body.topK) ? body.topK : 3;

  if (!datacenters.length) {
    return { error: 'datacenters array is required and cannot be empty', statusCode: 400 };
  }

  const ranked = rankDatacentersForGreenhouse({
    datacenters,
    greenhouse,
    model: model.model,
    ranges: model.model.ranges
  });

  const ranking = ranked.ranking.slice(0, topK);

  return {
    statusCode: 200,
    payload: {
      ranking,
      bestMatch: ranking.length
        ? {
            id: ranking[0].id,
            score: ranking[0].score,
            reason: ranked.bestMatch.reason
          }
        : null,
      consideredDatacenters: datacenters.map((d) => d.id)
    }
  };
}

function main() {
  const port = Number(process.env.PORT || 5167);
  const model = loadDefaultModel();
  // const greenhouse = loadDefaultGreenhouse();

  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      return sendJson(res, 200, { ok: true, modelPath: model.modelPath, greenhouse: greenhouse.greenhouse.id });
    }

    if (req.method === 'POST' && req.url === '/recommend') {
      try {
        const body = await readJsonBody(req);
        console.log("recommendation requested!!", body.datacenters);
        const result = buildRecommendation(model, body.greenhouses, body); //arrays of DC and GH
        console.log("model requested, response:", result);
        return sendJson(res, 200, { ok: true, ...result.payload });
      } catch (error) {
        throw new Error(`Failed to process recommendation request: ${error.message}`);
        return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
      }
    }

    return sendJson(res, 404, { ok: false, error: 'Not found' });
  });

  server.listen(port, () => {
    console.log(`Troglodyte ranking API listening on http://localhost:${port}`);
    console.log(`Loaded model: ${model.modelPath}`);
  });
}

main();
