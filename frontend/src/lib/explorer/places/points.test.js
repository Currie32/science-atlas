// The committed points (neuron.points.json, neuronCell.points.json) are exactly what the generators give. The places read the files when
// they register, so that importing places/index.js grows no cell (step perf-3). After an intended change of a cell, rewrite them with:
// UPDATE_SNAPSHOT=1 npx vitest run src/lib/explorer/places/points.test.js
/* global process */
import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { computePoints as neuronPoints } from './neuron.js';
import { computePoints as neuronCellPoints } from './neuronCell.js';

const check = (name, computed) => {
  const file = new URL(`./${name}.points.json`, import.meta.url);
  if (process.env.UPDATE_SNAPSHOT) writeFileSync(file, JSON.stringify(computed, null, 1) + '\n');
  expect(JSON.parse(readFileSync(file, 'utf8'))).toStrictEqual(computed);
};

describe('the points committed for registration', () => {
  it('neuron.points.json says what neuron.js computes', () => check('neuron', neuronPoints()));
  it('neuronCell.points.json says what neuronCell.js computes', { timeout: 120000 }, () => check('neuronCell', neuronCellPoints()));
});
