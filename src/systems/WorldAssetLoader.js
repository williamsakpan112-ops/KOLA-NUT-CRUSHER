/**
 * Crystal Frontier — Lazy World Asset Loader
 * PreloadScene eagerly loads only the starter world (Emerald Valley) so cold
 * boot downloads minimal image data on mobile connections. Worlds 2–5 are
 * fetched lazily via Vite dynamic imports and cached in Phaser's TextureManager.
 */

import { ASSET_KEYS } from '../data/config.js';

const WORLD_ASSET_IMPORTERS = {
  [ASSET_KEYS.MOUNTAINS_PORTRAIT]: () =>
    import('../assets/images/kano_old_city_portrait.webp'),
  [ASSET_KEYS.RUINS_PORTRAIT]: () =>
    import('../assets/images/benin_walls_portrait.webp'),
  [ASSET_KEYS.SUNKEN_PORTRAIT]: () =>
    import('../assets/images/niger_delta_portrait.webp'),
  [ASSET_KEYS.SKYBOUND_PORTRAIT]: () =>
    import('../assets/images/abuja_skyline_portrait.webp'),
};

const inFlightLoads = new Map();

/**
 * Ensures a world portrait texture exists in Phaser's cache.
 * Calls `onReady(textureKey)` once available (immediately if already cached).
 * Safely swallows network errors so the gradient fallback remains visible.
 */
export function ensureWorldPortraitLoaded(scene, textureKey, onReady) {
  if (!scene || !textureKey) return;
  if (scene.textures.exists(textureKey)) {
    onReady?.(textureKey);
    return;
  }

  const importer = WORLD_ASSET_IMPORTERS[textureKey];
  if (!importer) return;

  const existing = inFlightLoads.get(textureKey);
  if (existing) {
    existing.then((ok) => {
      if (ok && scene.scene?.isActive?.() && scene.textures.exists(textureKey)) {
        onReady?.(textureKey);
      }
    });
    return;
  }

  const loadPromise = importer()
    .then((mod) => {
      const url = mod?.default;
      if (!url || !scene.textures) return false;
      if (scene.textures.exists(textureKey)) return true;

      return new Promise((resolve) => {
        const loader = scene.load;
        if (!loader) {
          resolve(false);
          return;
        }
        const handleDone = (key) => {
          if (key === textureKey) {
            loader.off('loaderror', handleErr);
            resolve(true);
          }
        };
        const handleErr = (file) => {
          if (file?.key === textureKey) {
            loader.off(`filecomplete-image-${textureKey}`, handleDone);
            resolve(false);
          }
        };
        loader.once(`filecomplete-image-${textureKey}`, handleDone);
        loader.on('loaderror', handleErr);
        loader.image(textureKey, url);
        if (!loader.isLoading()) {
          loader.start();
        }
      });
    })
    .catch(() => false)
    .finally(() => {
      inFlightLoads.delete(textureKey);
    });

  inFlightLoads.set(textureKey, loadPromise);
  loadPromise.then((ok) => {
    if (ok && scene.scene?.isActive?.() && scene.textures.exists(textureKey)) {
      onReady?.(textureKey);
    }
  });
}
