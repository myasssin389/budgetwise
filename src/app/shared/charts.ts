import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);
Chart.defaults.font.family = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

export const CHART_COLORS = {
  income: '#168b7b',
  expenses: '#a8dcd3',
  savings: '#168b7b',
  tooltip: '#123f3a',
  /** Housing, Food & groceries, Transport, Lifestyle, Other. */
  categories: ['#087e75', '#43b8a7', '#8c9bea', '#f1b45e', '#c9d9d5']
};

/** "$0", "$25", "$1.5k", "$6k" — the axis format used throughout the mockups. */
export function moneyTick(value: string | number) {
  const amount = Number(value);
  if (Math.abs(amount) < 1000) return `$${amount}`;
  const thousands = amount / 1000;
  return `$${thousands % 1 ? +thousands.toFixed(2) : thousands}k`;
}

export interface BarScale {
  max: number;
  step: number;
}

/** Axis that tops out just above the data with four rounded ticks: 5800 -> 0–6000 by 1500, 1500 -> 0–1600 by 400. */
export function niceScale(maxValue: number): BarScale {
  // Never smaller than 0–100, so an empty chart still has a readable axis.
  const raw = Math.max(maxValue, 100) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const nice = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find(step => normalized <= step) ?? 10;
  const step = nice * magnitude;
  return { step, max: step * 4 };
}

export interface BarOptions {
  legend?: boolean;
  fontSize?: number;
}

/** Shared bar-chart options: no x grid, soft y grid, currency ticks, dark-teal tooltip. */
export function barOptions(dark: boolean, scale: BarScale, { legend = false, fontSize = 11 }: BarOptions = {}) {
  const tick = dark ? '#9db3ad' : '#718581';
  const font = { size: fontSize };
  return {
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: legend,
        align: 'end' as const,
        labels: { color: dark ? '#c5d8d3' : '#657a75', boxWidth: 9, boxHeight: 9, padding: 16, font }
      },
      tooltip: { backgroundColor: dark ? '#214e46' : CHART_COLORS.tooltip, padding: 12, displayColors: false }
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: tick, font } },
      y: {
        min: 0,
        max: scale.max,
        ticks: { stepSize: scale.step, color: tick, callback: moneyTick, font },
        grid: { color: dark ? '#244840' : '#e3ece9' },
        border: { display: false }
      }
    }
  };
}

export const BAR_DATASET_STYLE = { borderRadius: 4, barPercentage: .58, categoryPercentage: .7 };

/** Doughnut options for the dashboard's category breakdown. */
export function doughnutOptions() {
  return {
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: { display: false },
      tooltip: { backgroundColor: CHART_COLORS.tooltip, padding: 12, callbacks: { label: (ctx: any) => ` $${ctx.raw}` } }
    }
  };
}
