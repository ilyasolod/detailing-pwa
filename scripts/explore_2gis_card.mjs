const firmId = '70000001096466053'; // Ali_Pdr_service
const key = 'gYu1s9N1wP';

async function main() {
  // 1. Albums
  try {
    const res = await fetch(`https://api.photo.2gis.com/3.0/objects/${firmId}/albums?key=${key}`, {
      headers: { 'Origin': 'https://2gis.kz', 'User-Agent': 'Mozilla/5.0' }
    });
    console.log('Albums status:', res.status);
    const data = await res.json();
    console.log('Albums:', JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Albums error:', err.message);
  }

  // 2. Photos with more fields
  try {
    const res = await fetch(`https://api.photo.2gis.com/3.0/objects/${firmId}/albums/all/media?key=${key}&page_size=50`, {
      headers: { 'Origin': 'https://2gis.kz', 'User-Agent': 'Mozilla/5.0' }
    });
    const data = await res.json();
    console.log(`Total photos in /albums/all: ${(data.items || []).length}`);
    if (data.items && data.items.length > 0) {
      data.items.slice(0, 10).forEach((it, i) => {
        console.log(`Photo [${i}]: type=${it.media_type}, code=${it.copyright?.code}, title="${it.copyright?.title}", owner=${it.owner?.name}, dims=${it.photo?.width}x${it.photo?.height}`);
      });
    }
  } catch (err) {
    console.error('Photos error:', err.message);
  }
}

main().catch(console.error);
