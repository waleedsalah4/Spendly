import { describe, expect, it } from '@jest/globals';

import {
  createDonutSlicePath,
  getBarGeometry,
  getDonutSegments,
  getShareSegments,
} from '@/domain/charts';

describe('getShareSegments', () => {
  it('returns each value as a share of the positive total', () => {
    expect(getShareSegments([50, 25, 25])).toEqual([
      { index: 0, value: 50, ratio: 0.5, percentage: 50 },
      { index: 1, value: 25, ratio: 0.25, percentage: 25 },
      { index: 2, value: 25, ratio: 0.25, percentage: 25 },
    ]);
  });

  it('keeps zero entries when another entry carries the total', () => {
    const segments = getShareSegments([0, 10]);

    expect(segments).toHaveLength(2);
    expect(segments[0]).toMatchObject({ index: 0, value: 0, ratio: 0, percentage: 0 });
    expect(segments[1]).toMatchObject({ index: 1, value: 10, ratio: 1, percentage: 100 });
  });

  it('returns an empty list when the total is zero', () => {
    expect(getShareSegments([])).toEqual([]);
    expect(getShareSegments([0, 0])).toEqual([]);
  });

  it('sanitises negative and non-finite values without reordering', () => {
    const segments = getShareSegments([-10, NaN, Infinity, 10]);

    expect(segments.map((segment) => segment.value)).toEqual([0, 0, 0, 10]);
    expect(segments.map((segment) => segment.index)).toEqual([0, 1, 2, 3]);
    expect(segments[3].ratio).toBe(1);
  });

  it('uses fractions without rounding the display percentage', () => {
    const segments = getShareSegments([1, 2]);

    expect(segments[0].ratio).toBeCloseTo(1 / 3);
    expect(segments[1].ratio).toBeCloseTo(2 / 3);
    expect(segments[0].percentage).toBeCloseTo(100 / 3);
    expect(segments[1].percentage).toBeCloseTo(200 / 3);
  });
});

describe('getDonutSegments', () => {
  it('starts at 12 o’clock and accumulates clockwise angles', () => {
    const segments = getDonutSegments([50, 25, 25]);

    expect(segments).toHaveLength(3);
    expect(segments[0]).toMatchObject({
      index: 0,
      startAngle: -90,
      endAngle: 90,
      sweepAngle: 180,
      isFullCircle: false,
    });
    expect(segments[1]).toMatchObject({ startAngle: 90, endAngle: 180, sweepAngle: 90 });
    expect(segments[2]).toMatchObject({ startAngle: 180, endAngle: 270, sweepAngle: 90 });
  });

  it('marks a single positive slice as a full circle', () => {
    const segments = getDonutSegments([42]);

    expect(segments).toEqual([
      expect.objectContaining({
        index: 0,
        value: 42,
        startAngle: -90,
        endAngle: 270,
        sweepAngle: 360,
        isFullCircle: true,
      }),
    ]);
  });

  it('filters zero slices but preserves the original index', () => {
    const segments = getDonutSegments([0, 10, 0]);

    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ index: 1, value: 10, isFullCircle: true });
  });

  it('returns an empty list for a zero total', () => {
    expect(getDonutSegments([])).toEqual([]);
    expect(getDonutSegments([0, 0])).toEqual([]);
  });

  it('accepts a custom start angle', () => {
    const segments = getDonutSegments([50, 50], 0);

    expect(segments[0]).toMatchObject({ startAngle: 0, endAngle: 180 });
    expect(segments[1]).toMatchObject({ startAngle: 180, endAngle: 360 });
  });

  it('closes the circle exactly after fractional shares', () => {
    const segments = getDonutSegments([1, 1, 1]);

    expect(segments[1].endAngle).toBeCloseTo(150);
    expect(segments[2].startAngle).toBeCloseTo(150);
    expect(segments[2].endAngle).toBe(270);
    expect(segments[2].sweepAngle).toBeCloseTo(120);
    expect(segments[2].isFullCircle).toBe(false);
  });
});

describe('createDonutSlicePath', () => {
  const options = { centerX: 50, centerY: 50, outerRadius: 40, innerRadius: 20 };

  it('draws a quarter donut slice from 12 o’clock to 3 o’clock', () => {
    const segment = getDonutSegments([25, 75])[0];

    expect(createDonutSlicePath(segment, options)).toBe(
      'M 50 10 A 40 40 0 0 1 90 50 L 70 50 A 20 20 0 0 0 50 30 Z',
    );
  });

  it('uses the large-arc flag for a slice over half the circle', () => {
    const segment = getDonutSegments([75, 25])[0];

    expect(createDonutSlicePath(segment, options)).toContain('A 40 40 0 1 1');
    expect(createDonutSlicePath(segment, options)).toContain('A 20 20 0 1 0');
  });

  it('draws a full ring with two outer and two inner half-arcs', () => {
    const segment = getDonutSegments([100])[0];

    expect(createDonutSlicePath(segment, options)).toBe(
      'M 50 10 A 40 40 0 1 1 50 90 A 40 40 0 1 1 50 10 Z ' +
        'M 50 30 A 20 20 0 1 0 50 70 A 20 20 0 1 0 50 30 Z',
    );
  });

  it('draws a pie slice when the inner radius is zero', () => {
    const segment = getDonutSegments([25, 75])[0];

    expect(createDonutSlicePath(segment, { ...options, innerRadius: 0 })).toBe(
      'M 50 10 A 40 40 0 0 1 90 50 L 50 50 Z',
    );
  });

  it('returns an empty path for missing geometry', () => {
    expect(createDonutSlicePath(getDonutSegments([100])[0], { ...options, outerRadius: 0 })).toBe(
      '',
    );
    expect(createDonutSlicePath({ ...getDonutSegments([100])[0], sweepAngle: 0 }, options)).toBe(
      '',
    );
  });
});

describe('getBarGeometry', () => {
  it('normalises values against the largest bar', () => {
    expect(getBarGeometry([0, 50, 100], { height: 100 })).toEqual({
      maxValue: 100,
      bars: [
        { index: 0, value: 0, ratio: 0, height: 0 },
        { index: 1, value: 50, ratio: 0.5, height: 50 },
        { index: 2, value: 100, ratio: 1, height: 100 },
      ],
    });
  });

  it('keeps small positive bars visible with the minimum height', () => {
    const geometry = getBarGeometry([1, 100], { height: 100, minHeight: 4 });

    expect(geometry.bars.map((bar) => bar.height)).toEqual([4, 100]);
    expect(geometry.bars[0].ratio).toBe(0.01);
  });

  it('rounds bar heights and keeps them inside the chart height', () => {
    const geometry = getBarGeometry([1, 3], { height: 10 });

    expect(geometry.bars.map((bar) => bar.height)).toEqual([3, 10]);
  });

  it('handles empty and all-zero input without inventing a maximum', () => {
    expect(getBarGeometry([], { height: 100 })).toEqual({ maxValue: 0, bars: [] });
    expect(getBarGeometry([0, 0], { height: 100 })).toEqual({
      maxValue: 0,
      bars: [
        { index: 0, value: 0, ratio: 0, height: 0 },
        { index: 1, value: 0, ratio: 0, height: 0 },
      ],
    });
  });

  it('sanitises invalid values and respects a zero chart height', () => {
    const sanitised = getBarGeometry([-10, NaN, Infinity, 10], { height: 100 });
    expect(sanitised.bars.map((bar) => bar.height)).toEqual([0, 0, 0, 100]);

    const flat = getBarGeometry([50, 100], { height: 0 });
    expect(flat.bars.map((bar) => bar.height)).toEqual([0, 0]);
  });
});
