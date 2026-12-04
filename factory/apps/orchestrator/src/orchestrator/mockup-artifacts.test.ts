import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArtifactType } from '../../../../packages/contracts/src/index.ts';
import { listApprovedArtifacts, listMockupArtifacts, toMockupFile } from './mockup-artifacts.ts';
import type { AgentResult } from '../runtime/provider.ts';

const designResult = (mockups: { name: string; path: string }[]): AgentResult =>
  ({
    screenDesign: { file: 'docs/design/screens/hotels.md', screens: ['hotels'], mockups },
    artifacts: [{ type: ArtifactType.Design, path: 'docs/design/screens/hotels.md' }],
  }) as unknown as AgentResult;

test('a mockup the preview serves is its file under frontend/public', () => {
  assert.equal(toMockupFile('/mockups/hotels.html'), 'frontend/public/mockups/hotels.html');
});

test('the approved mockups of a design result are artifacts of their own, the prototype entry aside', () => {
  const result = designResult([
    { name: 'hotels', path: '/mockups/hotels.html' },
    { name: 'components', path: '/mockups/components.html' },
    { name: 'index', path: '/mockups/index.html' },
  ]);
  assert.deepEqual(listMockupArtifacts(result), [
    { type: ArtifactType.Mockups, path: 'frontend/public/mockups/hotels.html' },
    { type: ArtifactType.Mockups, path: 'frontend/public/mockups/components.html' },
  ]);
});

test('an approved result versions the artifacts it reports and then its mockups', () => {
  const result = designResult([{ name: 'hotels', path: '/mockups/hotels.html' }]);
  assert.deepEqual(
    listApprovedArtifacts(result).map(ref => `${ref.type} ${ref.path}`),
    ['design docs/design/screens/hotels.md', 'mockups frontend/public/mockups/hotels.html']
  );
});

test('a result without a screen design adds no mockup', () => {
  const result = { artifacts: [] } as unknown as AgentResult;
  assert.deepEqual(listApprovedArtifacts(result), []);
});
