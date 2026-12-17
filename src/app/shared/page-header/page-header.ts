import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Page title block: eyebrow, h1, subtitle and a slot for the primary action. */
@Component({
  selector: 'app-page-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div class="page-header-copy">
        <div class="page-eyebrow">{{ eyebrow() }}</div>
        <h1>{{ title() }}</h1>
        <p>{{ subtitle() }}</p>
      </div>
      <ng-content />
    </header>
  `
})
export class PageHeader {
  readonly eyebrow = input('Money management');
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
