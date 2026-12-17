import { DestroyRef, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { apiMessage } from '../core/api/api.error';

/** The two signals a page keeps for the dialog it is driving. */
export interface SaveState {
  saving: WritableSignal<boolean>;
  error: WritableSignal<string>;
}

/**
 * Runs the request behind a dialog: the dialog waits with its footer disabled, closes when the
 * request succeeds, and otherwise shows why it failed so nothing typed is lost.
 */
export function saveWithDialog(request: Observable<unknown>, state: SaveState, onSuccess: () => void, destroyRef: DestroyRef): void {
  state.saving.set(true);
  state.error.set('');
  request.pipe(takeUntilDestroyed(destroyRef)).subscribe({
    next: () => {
      state.saving.set(false);
      onSuccess();
    },
    error: (error: unknown) => {
      state.saving.set(false);
      state.error.set(apiMessage(error));
    }
  });
}
