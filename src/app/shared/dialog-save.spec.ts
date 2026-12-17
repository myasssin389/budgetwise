import { DestroyRef, signal } from '@angular/core';
import { Subject, throwError } from 'rxjs';
import { ApiError } from '../core/api/api.error';
import { SaveState, saveWithDialog } from './dialog-save';

describe('saveWithDialog', () => {
  let state: SaveState;
  let closed: () => void;
  /** Stands in for the dialog's lifetime: `destroy()` tears down what the dialog was waiting for. */
  let destroyRef: { onDestroy: (callback: () => void) => () => void; destroy: () => void };

  beforeEach(() => {
    state = { saving: signal(false), error: signal('') };
    const teardown: (() => void)[] = [];
    destroyRef = {
      onDestroy: (callback: () => void) => {
        teardown.push(callback);
        return () => undefined;
      },
      destroy: () => teardown.forEach(callback => callback())
    };
    closed = jasmine.createSpy('closed');
  });

  it('waits for the request and only then lets the dialog close', () => {
    const request = new Subject<void>();
    saveWithDialog(request, state, closed, destroyRef as unknown as DestroyRef);
    expect(state.saving()).toBeTrue();
    expect(state.error()).toBe('');
    expect(closed).not.toHaveBeenCalled();

    request.next();
    expect(state.saving()).toBeFalse();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('shows why the request failed instead of closing', () => {
    const request = throwError(() => new ApiError(400, 'currentAmount cannot exceed targetAmount'));
    saveWithDialog(request, state, closed, destroyRef as unknown as DestroyRef);
    expect(state.saving()).toBeFalse();
    expect(state.error()).toBe('That’s more than this goal has left to save.');
    expect(closed).not.toHaveBeenCalled();
  });

  it('clears an earlier message when the next attempt starts', () => {
    state.error.set('Earlier failure');
    saveWithDialog(new Subject<void>(), state, closed, destroyRef as unknown as DestroyRef);
    expect(state.error()).toBe('');
  });

  it('stops waiting once the dialog is gone', () => {
    const request = new Subject<void>();
    saveWithDialog(request, state, closed, destroyRef as unknown as DestroyRef);
    destroyRef.destroy();
    request.next();
    // The page that owned the dialog has moved on; a late answer must not act on it.
    expect(closed).not.toHaveBeenCalled();
    expect(state.error()).toBe('');
  });
});
