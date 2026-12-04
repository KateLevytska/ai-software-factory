import { describe, it, expect } from 'vitest';
import { planFirstStep } from './plan-first-step.util';
import { planNextStep } from './plan-next-step.util';
import type { CompressionStep, PhotoSettings } from '@shared/models/photo.model';

const SETTINGS: PhotoSettings = {
  outputFormat: 'image/webp',
  maxSidePx: 1920,
  targetBytes: 204_800,
  quality: { start: 1, floor: 0.75, step: 0.05 },
  downscaleStep: 0.85,
  minScale: 0.1,
};

describe('planNextStep', () => {
  it('lowers the quality to the floor, then makes the picture smaller at the floor', () => {
    const qualities: number[] = [];
    let step: CompressionStep = planFirstStep(1920, 1080, SETTINGS);
    for (let next = planNextStep(step, SETTINGS); next && next.scale === 1;) {
      qualities.push(next.quality);
      step = next;
      next = planNextStep(step, SETTINGS);
    }
    expect(qualities).toEqual([0.95, 0.9, 0.85, 0.8, 0.75]);
    expect(planNextStep(step, SETTINGS)).toEqual({ quality: 0.75, scale: 0.85 });
  });

  it('stops when the picture may not get smaller', () => {
    expect(planNextStep({ quality: 0.75, scale: 0.11 }, SETTINGS)).toBeNull();
  });
});
