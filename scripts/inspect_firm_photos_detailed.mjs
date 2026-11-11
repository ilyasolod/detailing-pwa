const KEY = 'gYu1s9N1wP';

const STUDIOS = [
  { slug: 'ali-pdr-service', firmId: '70000001096466053', name: 'Ali PDR Service' },
  { slug: 'argymaq-detailing', firmId: '70000001118088439', name: 'ARGYMAQ DETAILING' },
  { slug: 'auto-spa', firmId: '70000001038031192', name: 'Auto Spa' },
  { slug: 'bay-detailing-studio', firmId: '70000001104415473', name: 'Bay Detailing Studio' },
  { slug: 'bop-detailing', firmId: '70000001089689376', name: 'Bop Detailing' },
  { slug: 'boston-detailing', firmId: '70000001103813592', name: 'Boston Detailing' },
  { slug: 'byd-rus-detailing', firmId: '70000001104886372', name: 'Byd Rus Detailing' },
  { slug: 'car-flow-detailing', firmId: '70000001116313769', name: 'Car Flow Detailing' },
  { slug: 'car-wash-department', firmId: '70000001047934282', name: 'Car Wash Department' },
  { slug: 'carlion', firmId: '70000001097840324', name: 'Carlion Detailing' },
  { slug: 'ceramic-of-car', firmId: '70000001046043003', name: 'Ceramic of Car' },
  { slug: 'comfort-lab', firmId: '70000001115361539', name: 'Comfort Lab' },
  { slug: 'cullinan-detailing-studio', firmId: '70000001083266618', name: 'Cullinan Detailing' },
  { slug: 'detail-masters', firmId: '70000001086834229', name: 'Detail Masters' },
  { slug: 'detailing-centre-california', firmId: '70000001102010141', name: 'California Detailing' },
  { slug: 'dos-auto-detailing', firmId: '70000001100847914', name: 'Dos Auto Detailing' },
  { slug: 'garage-detailing', firmId: '70000001113419685', name: 'Garage Detailing' },
  { slug: 'graf-detailing', firmId: '70000001018828465', name: 'Graf Detailing' }
];

async function inspectAll() {
  const summary = [];

  for (const s of STUDIOS) {
    const url = `https://api.photo.2gis.com/3.0/objects/${s.firmId}/albums/all/media?key=${KEY}&page_size=100`;
    try {
      const res = await fetch(url, {
        headers: { 'Origin': 'https://2gis.kz', 'User-Agent': 'Mozilla/5.0' }
      });
      const data = await res.json();
      const items = data.items || [];

      // Filter photos only
      const photos = items.filter(it => it.media_type === 'photo' && it.photo?.url);
      const ownerPhotos = photos.filter(it => it.copyright?.code === '2gis_owner');
      const landscapeOwnerPhotos = ownerPhotos.filter(it => (it.photo.width || 0) > (it.photo.height || 0));
      const landscapeAllPhotos = photos.filter(it => (it.photo.width || 0) > (it.photo.height || 0));

      summary.push({
        slug: s.slug,
        name: s.name,
        total: items.length,
        photos: photos.length,
        ownerPhotos: ownerPhotos.length,
        landscapeOwnerPhotos: landscapeOwnerPhotos.length,
        landscapeAllPhotos: landscapeAllPhotos.length,
        candidateUrls: (landscapeOwnerPhotos.length >= 4 ? landscapeOwnerPhotos : landscapeAllPhotos).map(it => ({
          url: it.photo.url,
          w: it.photo.width,
          h: it.photo.height,
          code: it.copyright?.code,
          title: it.copyright?.title
        }))
      });

      console.log(`[${s.slug}] Total: ${items.length} | Owner: ${ownerPhotos.length} | Landscape Owner: ${landscapeOwnerPhotos.length} | Landscape All: ${landscapeAllPhotos.length}`);
    } catch (err) {
      console.error(`[${s.slug}] Error:`, err.message);
    }
  }

  import('fs').then(fs => {
    fs.writeFileSync('scratch/photos_detailed_summary.json', JSON.stringify(summary, null, 2));
    console.log('Saved summary to scratch/photos_detailed_summary.json');
  });
}

inspectAll().catch(console.error);
