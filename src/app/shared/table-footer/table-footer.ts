import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** "Showing 1–6 of 19 records" plus the prev / page numbers / next pager under a table. */
@Component({
  selector: 'app-table-footer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="table-footer">
      <span>{{ label() }}</span>
      @if (total()) {
        <nav class="pager" aria-label="Pagination">
          <button type="button" aria-label="Previous page" [disabled]="page() <= 1" (click)="go(-1)"><i class="pi pi-angle-left"></i></button>
          @for (number of pageNumbers(); track number) {
            <button type="button" class="page" [class.current]="number === page()" [attr.aria-current]="number === page() ? 'page' : null" (click)="pageChange.emit(number)">{{ number }}</button>
          }
          <button type="button" aria-label="Next page" [disabled]="page() >= pages()" (click)="go(1)"><i class="pi pi-angle-right"></i></button>
        </nav>
      }
    </div>
  `
})
export class TableFooter {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly pageChange = output<number>();

  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  readonly pageNumbers = computed(() => Array.from({ length: this.pages() }, (_, index) => index + 1));
  readonly label = computed(() => {
    const total = this.total();
    if (!total) return 'No records';
    const start = (this.page() - 1) * this.pageSize() + 1;
    const end = Math.min(this.page() * this.pageSize(), total);
    return `Showing ${start}\u2013${end} of ${total} records`;
  });

  go(delta: number) {
    const next = this.page() + delta;
    if (next >= 1 && next <= this.pages()) this.pageChange.emit(next);
  }
}
