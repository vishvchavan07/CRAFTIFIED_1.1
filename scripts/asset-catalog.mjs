// Development metadata only. Never download assets into the storefront.
const providers = {
  polyhaven: {
    url: 'https://api.polyhaven.com/info/brown_planks_03',
    read: data => data.name,
  },
  ambientcg: {
    url: 'https://ambientcg.com/api/v2/full_json?type=Material&limit=1',
    read: data => data.foundAssets?.[0]?.assetId,
  }
};
for (const [name, provider] of Object.entries(providers)) {
  try {
    const response = await fetch(provider.url, {
      headers: {'User-Agent': 'CRAFTIFIED/1.0 (local development)', Accept: 'application/json'},
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const item = provider.read(await response.json());
    if (!item) throw Error('Missing material metadata');
    console.log(name, item);
  } catch (error) {
    console.error(name, error.cause?.message ?? error.message);
    process.exitCode = 1;
  }
}
