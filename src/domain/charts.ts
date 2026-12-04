/**
 * Pure chart geometry for milestone 4 (plan §5.7 / phase 4.2a).
 *
 * Values are unit-agnostic: callers pass minor units for money or counts for
 * days. The functions deliberately know nothing about React, SVG components, or
 * layout direction. Slice order is data order and stays geometric in both LTR
 * and RTL; only the surrounding RN legend and labels follow `useDirection()`.
 */

export interface ShareSegment {
  /** Position in the original values array, so callers can map colours/labels. */
  index: number;
  /** The sanitised, non-negative input value. */
  value: number;
  /** Share of the positive total, 0–1. Zero when the total is zero. */
  ratio: number;
  /** `ratio * 100`, unrounded. */
  percentage: number;
}

/** Ignore negative, NaN, and infinite input as empty slices. */
function toNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Proportional segments for a donut slice list or the month colour strip. A
 * zero total returns an empty list so callers can show their empty state
 * instead of a zero-width chart. Zero-valued entries keep their index but get
 * ratio 0 when another entry carries the total.
 */
export function getShareSegments(values: readonly number[]): ShareSegment[] {
  const normalized = values.map(toNonNegative);
  const total = normalized.reduce((sum, value) => sum + value, 0);

  if (total <= 0) return [];

  return normalized.map((value, index) => ({
    index,
    value,
    ratio: value / total,
    percentage: (value / total) * 100,
  }));
}

export interface DonutSegment extends ShareSegment {
  /** Degrees, with -90 at 12 o'clock and positive angles clockwise. */
  startAngle: number;
  endAngle: number;
  sweepAngle: number;
  /** True when this is the only non-zero slice; draw it as a full ring. */
  isFullCircle: boolean;
}

/**
 * Turn values into cumulative slices. The default starts at 12 o'clock. The
 * final slice ends exactly 360° after the start so accumulated floating-point
 * error cannot leave a hairline gap.
 */
export function getDonutSegments(values: readonly number[], startAngle = -90): DonutSegment[] {
  const shares = getShareSegments(values).filter((segment) => segment.value > 0);
  if (shares.length === 0) return [];

  const endOfCircle = startAngle + 360;
  let cursor = startAngle;

  return shares.map((share, index) => {
    const isLast = index === shares.length - 1;
    const endAngle = isLast ? endOfCircle : cursor + share.ratio * 360;
    const segment: DonutSegment = {
      ...share,
      startAngle: cursor,
      endAngle,
      sweepAngle: endAngle - cursor,
      isFullCircle: shares.length === 1,
    };
    cursor = endAngle;
    return segment;
  });
}

export interface DonutPathOptions {
  centerX: number;
  centerY: number;
  outerRadius: number;
  innerRadius: number;
}

interface Point {
  x: number;
  y: number;
}

function polarPoint(centerX: number, centerY: number, radius: number, angleDegrees: number): Point {
  const radians = (angleDegrees * Math.PI) / 180;
  return {
    x: centerX + radius * Math.cos(radians),
    y: centerY + radius * Math.sin(radians),
  };
}

/** Keep generated path strings stable and readable. */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function point(value: Point): string {
  return `${round(value.x)} ${round(value.y)}`;
}

/**
 * SVG path for one donut slice. A full 360° slice is emitted as two outer and
 * two inner half-arcs (opposite winding) because an arc from a point to itself
 * draws nothing. With `innerRadius` 0 the result is a pie slice.
 */
export function createDonutSlicePath(segment: DonutSegment, options: DonutPathOptions): string {
  const outerRadius = Math.max(0, options.outerRadius);
  if (segment.sweepAngle <= 0 || outerRadius <= 0) return '';

  const innerRadius = Math.min(Math.max(0, options.innerRadius), outerRadius);
  const { centerX, centerY } = options;

  if (segment.sweepAngle >= 359.999) {
    const topOuter = point({ x: centerX, y: centerY - outerRadius });
    const bottomOuter = point({ x: centerX, y: centerY + outerRadius });
    let path =
      `M ${topOuter} A ${outerRadius} ${outerRadius} 0 1 1 ${bottomOuter} ` +
      `A ${outerRadius} ${outerRadius} 0 1 1 ${topOuter} Z`;

    if (innerRadius > 0) {
      const topInner = point({ x: centerX, y: centerY - innerRadius });
      const bottomInner = point({ x: centerX, y: centerY + innerRadius });
      path +=
        ` M ${topInner} A ${innerRadius} ${innerRadius} 0 1 0 ${bottomInner} ` +
        `A ${innerRadius} ${innerRadius} 0 1 0 ${topInner} Z`;
    }

    return path;
  }

  const largeArc = segment.sweepAngle > 180 ? 1 : 0;
  const outerStart = point(polarPoint(centerX, centerY, outerRadius, segment.startAngle));
  const outerEnd = point(polarPoint(centerX, centerY, outerRadius, segment.endAngle));

  if (innerRadius <= 0) {
    return `M ${outerStart} A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd} L ${round(
      centerX,
    )} ${round(centerY)} Z`;
  }

  const innerEnd = point(polarPoint(centerX, centerY, innerRadius, segment.endAngle));
  const innerStart = point(polarPoint(centerX, centerY, innerRadius, segment.startAngle));

  return (
    `M ${outerStart} A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd} ` +
    `L ${innerEnd} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart} Z`
  );
}

export interface BarGeometry {
  index: number;
  value: number;
  /** Value relative to the largest bar, 0–1. */
  ratio: number;
  /** Pixel height, rounded and never above the chart height. */
  height: number;
}

export interface BarChartGeometry {
  /** Largest sanitised value, so the UI can label the axis. */
  maxValue: number;
  bars: BarGeometry[];
}

export interface BarGeometryOptions {
  /** Plot height in pixels. */
  height: number;
  /** Minimum visible height for a positive value; defaults to 0. */
  minHeight?: number;
}

/**
 * Normalise values into bar heights for the day chart. All-zero input produces
 * zero-height bars, which lets the UI keep its empty state. A positive value
 * can use `minHeight` so a very small day is still visible.
 */
export function getBarGeometry(
  values: readonly number[],
  options: BarGeometryOptions,
): BarChartGeometry {
  const height = Math.max(0, options.height);
  const minHeight = Math.min(Math.max(0, options.minHeight ?? 0), height);
  const normalized = values.map(toNonNegative);
  const maxValue = normalized.reduce((max, value) => Math.max(max, value), 0);

  const bars = normalized.map((value, index) => {
    const ratio = maxValue > 0 ? value / maxValue : 0;
    const rawHeight = Math.round(ratio * height);
    const barHeight = value > 0 ? Math.min(height, Math.max(minHeight, rawHeight)) : 0;

    return { index, value, ratio, height: barHeight };
  });

  return { maxValue, bars };
}
