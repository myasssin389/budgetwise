import { HttpErrorResponse } from '@angular/common/http';

/** A failed API call, carrying what the server said about it (empty when there was no answer). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
    readonly fieldErrors: Record<string, string[]> = {}
  ) {
    super(reason);
    this.name = 'ApiError';
  }
}

const OFFLINE = 'Can’t reach the server. Check your connection and try again.';
const SERVER = 'Something went wrong on the server. Try again.';

/** Reasons the API sends, worded for the person using the app. */
const REASONS: Record<string, string> = {
  'Invalid email or password': 'Email or password is incorrect. Try again.',
  'A record with these unique fields already exists': 'An account already exists for this email. Log in instead.',
  'currentAmount cannot exceed targetAmount': 'That’s more than this goal has left to save.',
  'Invalid expense category': 'That category isn’t available. Choose another.',
  'One or more categories are invalid': 'One of these categories isn’t available. Choose another.',
  'frequency is required only when isRecurring is true': 'Choose how often this expense repeats.',
  'Validation failed': 'Some details aren’t valid. Check them and try again.'
};

export function toApiError(response: HttpErrorResponse): ApiError {
  const body = response.error as { error?: unknown; details?: { fieldErrors?: Record<string, string[]> } } | null;
  const reason = typeof body?.error === 'string' ? body.error : '';
  return new ApiError(response.status, reason, body?.details?.fieldErrors ?? {});
}

/** The sentence to show for a failed request. Unknown client errors are quoted as the server sent them. */
export function apiMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return SERVER;
  if (error.status === 0) return OFFLINE;
  if (error.status >= 500) return SERVER;
  if (error.status === 404 && /not found/i.test(error.reason)) return 'This record no longer exists.';
  return REASONS[error.reason] ?? (error.reason || 'The request couldn’t be completed.');
}
