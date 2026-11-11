const firmId = '70000001096466053'; // Ali_Pdr_service
const key = 'gYu1s9N1wP';

async function checkServices() {
  // Try 2GIS goods/catalog endpoints
  const endpoints = [
    `https://catalog.api.2gis.com/3.0/items/byid?id=${firmId}&key=${key}`,
    `https://api.goods.2gis.com/2.0/items?org_id=${firmId}&key=${key}`,
    `https://catalog.api.2gis.com/2.0/catalog/branch/get?id=${firmId}&key=${key}`,
    `https://catalog.api.2gis.ru/3.0/items/byid?id=${firmId}&key=${key}`,
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, {
        headers: { 'Origin': 'https://2gis.kz', 'User-Agent': 'Mozilla/5.0' }
      });
      console.log(`Endpoint: ${ep} -> Status: ${res.status}`);
      if (res.ok) {
        const d = await res.json();
        console.log('Result sample:', JSON.stringify(d).slice(0, 300));
      }
    } catch (e) {
      console.log(`Endpoint: ${ep} -> Error: ${e.message}`);
    }
  }
}

checkServices().catch(console.error);
