import { describe, expect, it } from 'vitest';
import { buildActivitySeries } from './activity.utils';

describe('buildActivitySeries', () => {
  it('always returns the seven days expected by the dashboard chart', () => {
    const series = buildActivitySeries([]);

    expect(series).toHaveLength(7);
    expect(series.every((point) => point.count === 0)).toBe(true);
  });

  it('counts activities that happened today', () => {
    const today = new Date();
    const series = buildActivitySeries([
      {
        id: 1,
        action: 'login',
        description: 'Acesso',
        metadata: {},
        created_at: today.toISOString(),
      },
    ]);

    expect(series.at(-1)?.count).toBe(1);
  });
});
