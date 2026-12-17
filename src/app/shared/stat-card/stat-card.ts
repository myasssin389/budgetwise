import { ChangeDetectionStrategy, Component, input } from '@angular/core';

type Tone = 'teal' | 'red' | 'blue' | 'amber';

/** Stat card from the mockups: label, icon badge, value and a coloured hint or trend line. */
@Component({
  selector: 'app-stat-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="summary-card">
      <div class="summary-top">
        <span>{{ label() }}</span>
        @if (icon()) {
          <span class="metric-icon tone-{{ tone() }}"><i class="{{ icon() }}"></i></span>
        }
      </div>
      <strong class="metric-value">{{ value() }}</strong>
      @if (trendText()) {
        <div class="metric-change {{ trendTone() }}">
          <i class="pi {{ trendIcon() }}"></i><b>{{ trendText() }}</b><span>{{ hint() }}</span>
        </div>
      } @else {
        <div class="metric-change solid {{ hintTone() }}"><span>{{ hint() }}</span></div>
      }
    </article>
  `
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input('');
  readonly icon = input('');
  readonly tone = input<Tone>('teal');
  /** Colours the hint text when there is no trend. */
  readonly hintTone = input('text-teal');
  readonly trendIcon = input('');
  readonly trendText = input('');
  readonly trendTone = input('good');
}
