import { describe, it, expect } from 'vitest';
import { planFirstStep } from './plan-first-step.util';
import type { PhotoSettings } from '@shared/models/photo.model';

const SETTINGS: PhotoSettings = {
  outputFormat: 'image/webp',
  maxSidePx: 1920,
  targetBytes: 204_800,
  quality: { start: 1, floor: 0.75, step: 0.05 },
  downscaleStep: 0.85,
  minScale: 0.1,
};

describe('planFirstStep', () => {
  it('starts at the best quality and fits the longest side', () => {
    expect(planFirstStep(3840, 2160, SETTINGS)).toEqual({ quality: 1, scale: 0.5 });
    expect(planFirstStep(800, 600, SETTINGS)).toEqual({ quality: 1, scale: 1 });
  });
});
