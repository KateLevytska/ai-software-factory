// API models generated from the contract (api-models.mjs): every enum member is a valid name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateModels } from './api-models.mjs';

test("an enum of numbers gets members a TypeScript enum may have (run-10: `1 = '1'` broke the build)", () => {
  const models = generateModels({
    components: {
      schemas: {
        RoomsBucket: { type: 'string', enum: ['1', '2', '3+', '3'] },
        HotelView: { type: 'string', enum: ['sea-view', 'city-view'] },
      },
    },
  });
  assert.match(models, /N1 = '1',\n {2}N2 = '2',\n {2}N3Plus = '3\+',\n {2}N3 = '3',/);
  assert.match(models, /SeaView = 'sea-view',/);
  assert.doesNotMatch(models, /^\s+\d/m, 'no member starts with a digit');
});
