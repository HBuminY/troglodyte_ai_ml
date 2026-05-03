# Troglodyte.AI Sustainable Datacenter Ranking Engine

This project generates deterministic synthetic data and trains a lightweight machine learning model to rank datacenters for greenhouse heat transfer and sustainability optimization.

## What this includes

- Deterministic synthetic dataset generation with fixed seed
- At least 1000 Datacenter-Greenhouse pairing rows for training
- Physics-aware feature engineering
- Lightweight Logistic Regression model
- Production-ready ranking API for Node.js backend usage

## Core formulas

- heat_output = avgElectricConsumptionKw / pue
- heat_loss = distance_km * 0.02
- usable_heat = heat_output * (1 - heat_loss)
- carbon_saving = renewable_energy_factor * heat_output

Label rule:

- label = 1 if:
  - usable_heat >= heat_demand
  - distance_km < 15
  - carbon_saving > 0
- else label = 0

## Scoring function

Final weighted score component:

- (heat_match_ratio * 0.35)
- + (usable_heat * 0.25)
- + (renewable_energy_score * 0.15)
- + (carbon_saving_estimation * 0.15)
- - (distance_penalty * 0.10)

Implementation note: usable_heat and carbon_saving_estimation are min-max normalized before combining, then blended with ML probability.

## Run

1. Install Node.js 18+.
2. From project root run:

```bash
npm run train
```

This command now also exports synthetic datasets into the `data/` folder.

Default training size is increased for deeper training:


## Local API

Start the inference-only API that loads the saved model:

```bash
npm run serve
```

Then call it with the example client:

```bash
npm run api:client
```

Endpoint:

- `GET /health`
- `POST /recommend`

Request body example:

```json
{
  "datacenters": [
    { "id": "dc_004", "latitude": 40.1, "longitude": 29.0, "avgElectricConsumptionKw": 12000, "pue": 1.3, "renewableEnergyPercentage": 60 },
    { "id": "dc_005", "latitude": 40.2, "longitude": 29.1, "avgElectricConsumptionKw": 10000, "pue": 1.4, "renewableEnergyPercentage": 55 }
  ],
  "topK": 3
}
```

The greenhouse is fixed on the server side and loaded from `data/greenhouses.synthetic.json` by default. You can override it with `GREENHOUSE_PATH` and `GREENHOUSE_INDEX`.
- datacenters: 80
- greenhouses: 40
- pairings: 3200 rows

You can override with environment variables:

```bash
TRAIN_SEED=42 TRAIN_DATACENTERS=90 TRAIN_GREENHOUSES=50 DISTANCE_THRESHOLD_KM=15 npm run train
```

Longer and stronger training mode (up to 5 minutes):

```bash
npm run train:strong
```

PowerShell override example:

```powershell
$env:MODEL_MAX_TRAINING_MS=300000
$env:MODEL_ITERATIONS=300000
npm run train:strong
```

The output includes `trainingStats` so you can see actual duration and completed iterations.

You will get JSON output like:

```json
{
  "trainingRows": 1500,
  "ranking": [
    { "id": "dc_001", "score": 0.91 },
    { "id": "dc_007", "score": 0.84 }
  ],
  "bestMatch": {
    "id": "dc_001",
    "score": 0.91,
    "reason": "Selected because it has high heat compatibility, low transport loss, and high renewable energy usage."
  }
}
```

## Backend usage

```js
const { createRankingEngine } = require('./src');

const engine = createRankingEngine({
  seed: 42,
  datacenterCount: 50,
  greenhouseCount: 30,
  distanceThresholdKm: 15
});

const result = engine.recommend({
  datacenters: yourTenDatacenters,
  greenhouse: yourSingleGreenhouse
});

console.log(result);
```

## Files

- src/dataGenerator.js: deterministic synthetic data generation
- src/featureEngineering.js: distance, heat, carbon, and scoring features
- src/logisticRegression.js: lightweight model implementation
- src/ranker.js: model training and final ranking logic
- src/index.js: backend-facing API
- scripts/train-and-rank.js: end-to-end example execution

## Exported datasets

After running training, these files are generated:

- data/datacenters.synthetic.json
- data/greenhouses.synthetic.json
- data/pairings.synthetic.json
- data/pairings.synthetic.csv
