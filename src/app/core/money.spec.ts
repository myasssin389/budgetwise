import { addMonths, money, monthCompactLabel, monthLabel, monthNameLabel, monthRangeLabel, monthsBetween, parseDate, percent, shortMonthLabel, signedMoney, spanLabel, toISODate } from './money';

describe('money helpers', () => {
  it('formats amounts with and without cents', () => {
    expect(money(1500)).toBe('$1,500.00');
    expect(money(3240.5, false)).toBe('$3,241');
    expect(money(-86.4)).toBe('$86.40');
    expect(money(1.005)).toBe('$1.01');
  });

  it('signs amounts with a real minus sign', () => {
    expect(signedMoney(4800)).toBe('+$4,800.00');
    expect(signedMoney(-86.4)).toBe('\u2212$86.40');
    expect(signedMoney(0)).toBe('$0.00');
  });

  it('formats percentages', () => {
    expect(percent(1400, 3240, 1)).toBe('43.2%');
    expect(percent(1200, 5800, 1)).toBe('20.7%');
    expect(percent(0, 0)).toBe('0%');
  });

  it('round-trips ISO dates through local Date objects', () => {
    expect(toISODate(parseDate('2025-05-01'))).toBe('2025-05-01');
    expect(parseDate('2025-05-01').getMonth()).toBe(4);
    expect(toISODate(new Date(2025, 11, 31))).toBe('2025-12-31');
  });

  it('shifts months across year boundaries', () => {
    expect(addMonths('2025-01', -1)).toBe('2024-12');
    expect(addMonths('2024-12', 1)).toBe('2025-01');
    expect(addMonths('2025-05', 12)).toBe('2026-05');
    expect(monthsBetween('2025-03', '2025-05')).toEqual(['2025-03', '2025-04', '2025-05']);
    expect(monthsBetween('2024-11', '2025-02')).toEqual(['2024-11', '2024-12', '2025-01', '2025-02']);
  });

  it('labels months the way the mockups do', () => {
    expect(monthNameLabel('2025-04')).toBe('April');
    expect(monthLabel('2025-05')).toBe('May 2025');
    expect(shortMonthLabel('2025-05')).toBe('May');
    expect(monthCompactLabel('2025-05')).toBe('May 1\u201331, 2025');
    expect(monthCompactLabel('2025-02')).toBe('Feb 1\u201328, 2025');
    expect(monthRangeLabel('2025-05')).toBe('May 1 \u2013 May 31');
    expect(spanLabel('2024-12', '2025-05')).toBe('Dec 2024 \u2013 May 2025');
  });
});
