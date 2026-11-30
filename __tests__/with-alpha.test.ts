import { describe, expect, it } from '@jest/globals';

import { withAlpha } from '@/lib/theme/with-alpha';

describe('withAlpha', () => {
  it('appends a hex alpha channel', () => {
    expect(withAlpha('#118B70', 0.12)).toBe('#118B701f');
    expect(withAlpha('#FFFFFF', 1)).toBe('#FFFFFFff');
    expect(withAlpha('#000000', 0)).toBe('#00000000');
  });

  it('clamps out-of-range alpha values', () => {
    expect(withAlpha('#118B70', -1)).toBe('#118B7000');
    expect(withAlpha('#118B70', 2)).toBe('#118B70ff');
  });
});
