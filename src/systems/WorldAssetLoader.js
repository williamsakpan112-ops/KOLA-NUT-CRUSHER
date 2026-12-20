/**
 * Kola Nut Crush — World Craft Backdrop Loader
 * Ensures every world backdrop texture is baked in unified flat printmaking style
 * without external image downloads or painted photo files.
 */

import { bakeWorldBackdrop } from './ArtBackdropFactory.js';

export function ensureWorldPortraitLoaded(scene, textureKey, onReady) {
  if (!scene?.textures || !textureKey) return false;
  if (!scene.textures.exists(textureKey)) {
    bakeWorldBackdrop(scene, textureKey);
  }
  const exists = scene.textures.exists(textureKey);
  if (exists) {
    onReady?.(textureKey);
  }
  return exists;
}
