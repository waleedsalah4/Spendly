import { describe, expect, it } from '@jest/globals';

import { setRangeEnd, setRangeStart } from '@/domain/range';

const NOVEMBER = { start: '2026-11-01', end: '2026-11-30' };

describe('setRangeStart', () => {
  it('keeps a later end date', () => {
    expect(setRangeStart(NOVEMBER, '2026-11-10')).toEqual({
      start: '2026-11-10',
      end: '2026-11-30',
    });
  });

  it('moves the end forward when the new start passes it', () => {
    expect(setRangeStart(NOVEMBER, '2026-12-05')).toEqual({
      start: '2026-12-05',
      end: '2026-12-05',
    });
  });
});

describe('setRangeEnd', () => {
  it('keeps an earlier start date', () => {
    expect(setRangeEnd(NOVEMBER, '2026-11-20')).toEqual({
      start: '2026-11-01',
      end: '2026-11-20',
    });
  });

  it('moves the start back when the new end precedes it', () => {
    expect(setRangeEnd(NOVEMBER, '2026-10-05')).toEqual({
      start: '2026-10-05',
      end: '2026-10-05',
    });
  });
});
