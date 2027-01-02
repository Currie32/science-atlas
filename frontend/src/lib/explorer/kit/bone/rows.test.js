import { describe, it, expect } from 'vitest';
import sources from '../../../../knowledge/sources.json';
import femur from './rows/femur.js';
import l3 from './rows/l3.js';

describe('bone rows', () => {
  it.each([femur, l3])('every number of $id has a unit, lies in its range and names its source or says it is an estimate', row => {
    for (const [key, x] of Object.entries(row.numbers)) {
      expect(['mm', 'deg'], key).toContain(x.unit);
      expect(x.v, key).toBeGreaterThanOrEqual(x.range[0]);
      expect(x.v, key).toBeLessThanOrEqual(x.range[1]);
      if (x.estimate) expect(x.source, key).toBeUndefined();
      else expect(sources[x.source], `${key}: ${x.source}`).toBeTruthy();
    }
  });
});
