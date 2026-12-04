import { describe, it, expect } from 'vitest';
import { countSvgPaths, findDominantColours, readSvgColours } from './logo-colours.util';

/** RGBA pixels: [red, green, blue, alpha] repeated `count` times each. */
const paint = (...areas: readonly [readonly number[], number][]): Uint8ClampedArray =>
  Uint8ClampedArray.from(
    areas.flatMap(([pixel, count]) => Array.from({ length: count }, () => pixel).flat())
  );

describe('readSvgColours', () => {
  it('takes the colours an SVG logo paints with, the most used first, without white, black and repeats', () => {
    const svg = `<svg><path fill="#5B3DF5"/><path fill="#5b3df5"/><rect style="fill:#f5a3c7"/>
      <path fill="#fff"/><path stroke="#000000"/><stop stop-color="#5c3ef4"/></svg>`;
    expect(readSvgColours(svg)).toEqual(['#5b3df5', '#f5a3c7']);
  });
});

describe('findDominantColours', () => {
  it('counts the pixels of each colour, leaving out the background and transparent ones', () => {
    const pixels = paint(
      [[255, 255, 255, 255], 500],
      [[0, 0, 0, 0], 300],
      [[91, 61, 245, 255], 120],
      [[93, 60, 244, 255], 30],
      [[245, 163, 199, 255], 50]
    );
    expect(findDominantColours(pixels)).toEqual(['#5b3df5', '#f5a3c7']);
  });

  it('gives one colour for a one-colour logo', () => {
    expect(
      findDominantColours(paint([[10, 120, 90, 255], 40], [[255, 255, 255, 255], 40]))
    ).toEqual(['#0a785a']);
  });
});

describe('countSvgPaths', () => {
  it('counts the shapes of a traced picture', () => {
    expect(countSvgPaths('<svg><path d="M0"/><path d="M1"/><rect/></svg>')).toBe(2);
  });
});
