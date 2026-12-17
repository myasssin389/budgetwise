import { Directive, effect, input, output, signal } from '@angular/core';

/** Shared open/close plumbing for the PrimeNG dialogs in the feature folders. */
@Directive()
export abstract class DialogBase {
  readonly visible = input(false);
  /** True while the parent saves what the dialog collected; the footer waits for it. */
  readonly saving = input(false);
  /** Why the last save failed, shown inside the dialog so nothing typed is lost. */
  readonly serverError = input('');
  readonly closed = output<void>();

  protected readonly show = signal(false);
  private open = false;

  // Public so that subclasses without their own constructor stay usable as component types.
  constructor() {
    effect(() => {
      const visible = this.visible();
      this.show.set(visible);
      // Re-renders of the parent re-run this effect (e.g. after a dropdown selection), so only a
      // closed -> open transition may reload the form; otherwise typed values would be wiped.
      if (visible && !this.open) this.onOpen();
      this.open = visible;
    });
  }

  /** Called each time the dialog opens. */
  protected abstract onOpen(): void;

  protected onVisibleChange(visible: boolean) {
    if (!visible) this.closed.emit();
  }

  protected close() {
    if (!this.saving()) {
      this.show.set(false);
      this.closed.emit();
    }
  }
}
