const fs = require('fs');
const path = require('path');

async function main() {
  const dataDir = path.resolve(__dirname, '..', 'data');
  const datacenters = JSON.parse(fs.readFileSync(path.join(dataDir, 'datacenters.synthetic.json'), 'utf8'));

  const selectedIds = ['dc_004', 'dc_005', 'dc_006', 'dc_007', 'dc_008'];
  const selected = datacenters.filter((dc) => selectedIds.includes(dc.id));

  const response = await fetch('http://localhost:3000/recommend', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      datacenters: selected,
      topK: 3
    })
  });

  const json = await response.json();
  console.log(JSON.stringify(json, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
