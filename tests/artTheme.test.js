import test from 'node:test';
import assert from 'node:assert/strict';
import { THEME_TILES, THEME_WORLDS } from '../src/data/theme.js';
import { renderIngredientSvg, renderKolaCrestSvg, renderObjectiveVectorIconSvg } from '../src/ui/tileArt.js';

test('six sacred tiles map strictly to traditional Nigerian ingredients without dish names', () => {
  const expected = {
    ruby: 'Kola Nut',
    sapphire: 'Bitter Kola',
    emerald: 'Groundnut',
    sunstone: 'Alligator Pepper',
    amethyst: 'Garden Egg',
    azure: 'African Pear (Ube)',
  };

  for (const [id, name] of Object.entries(expected)) {
    assert.equal(THEME_TILES[id]?.name, name);
    const svg = renderIngredientSvg(id, 24);
    assert.ok(svg.includes('<svg'), `Missing SVG for ${id}`);
    assert.ok(svg.includes('#241208'), `Missing uniform dark ink outline for ${id}`);
  }

  const allText = JSON.stringify({ tiles: THEME_TILES, worlds: THEME_WORLDS }).toLowerCase();
  for (const banned of ['jollof', 'suya', 'puff', 'plantain', 'zobo']) {
    assert.equal(allText.includes(banned), false, `Unexpected legacy dish reference: ${banned}`);
  }
});

test('kola crest and objective icons render crisp vector SVGs without symmetrical peace-sign paths', () => {
  const crest = renderKolaCrestSvg(64, true);
  assert.ok(crest.includes('class="title-crest"'));
  assert.ok(!crest.includes('M36 19v34'), 'Must not contain symmetrical vertical peace-sign cleft');

  const sampleObjectives = [
    { type: 'collection', crystalType: 'emerald' },
    { type: 'clear_corrupted' },
    { type: 'rescue_spirits' },
    { type: 'clear_obstacle', obstacleType: 'ice' },
    { type: 'score' },
  ];
  for (const obj of sampleObjectives) {
    const svg = renderObjectiveVectorIconSvg(obj, 22);
    assert.ok(svg.includes('width="22"'), `Expected 22px SVG icon for ${obj.type}`);
  }
});
