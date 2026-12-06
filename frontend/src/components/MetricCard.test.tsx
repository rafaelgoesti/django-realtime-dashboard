/** @vitest-environment jsdom */

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Activity } from 'lucide-react';
import { MetricCard } from './MetricCard';

describe('MetricCard', () => {
  it('shows the metric label, value and supporting detail', () => {
    render(
      <MetricCard
        label="Usuários ativos"
        value={12}
        detail="Contas habilitadas"
        icon={Activity}
        accent="bg-sky-50 text-sky-600"
      />,
    );

    expect(screen.getByText('Usuários ativos')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Contas habilitadas')).toBeTruthy();
  });
});
