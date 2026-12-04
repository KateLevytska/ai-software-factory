import { ArtifactType } from '../../../../packages/contracts/src/index.ts';
import type { AgentResult, ArtifactRef } from '../runtime/provider.ts';

/** Where the Product preview serves the product's public files from, in the repository. */
const PUBLIC_ROOT = 'frontend/public';
/** The prototype's entry lists the screens; it is no screen's template. */
const PROTOTYPE_ENTRY = '/mockups/index.html';

/** A mockup the preview serves (/mockups/hotels.html) as its file in the repository. */
export const toMockupFile = (servedPath: string): string => `${PUBLIC_ROOT}${servedPath}`;

/**
 * The mockups a design result approves are artifacts of their own (owner, 24.11): the frontend
 * takes their markup as the product's (DEF-DS-07), so every role that builds or checks a screen
 * reads them, not only the description of the screen.
 */
export function listMockupArtifacts(result: AgentResult): ArtifactRef[] {
  return (result.screenDesign?.mockups ?? [])
    .filter(mockup => mockup.path !== PROTOTYPE_ENTRY)
    .map(mockup => ({ type: ArtifactType.Mockups, path: toMockupFile(mockup.path) }));
}

/** Every artifact an approved result versions: the ones it reports and the mockups it approves. */
export const listApprovedArtifacts = (result: AgentResult): ArtifactRef[] => [
  ...(result.artifacts ?? []),
  ...listMockupArtifacts(result),
];
