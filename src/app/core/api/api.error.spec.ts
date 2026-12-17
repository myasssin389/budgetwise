import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, apiMessage, toApiError } from './api.error';

const SERVER = 'Something went wrong on the server. Try again.';

/** The failure HttpClient hands on for a response with this status and JSON body. */
const response = (status: number, body: unknown, statusText = '') =>
  new HttpErrorResponse({ status, statusText, url: 'http://localhost:3000/expenses', error: body });

describe('toApiError', () => {
  it('keeps the status, the server’s reason and any field errors', () => {
    const error = toApiError(response(400, { error: 'Validation failed', details: { fieldErrors: { amount: ['Number must be greater than 0'], date: ['Required'] } } }, 'Bad Request'));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.reason).toBe('Validation failed');
    expect(error.fieldErrors).toEqual({ amount: ['Number must be greater than 0'], date: ['Required'] });
    expect(error.message).toBe('Validation failed');
  });

  it('has an empty reason when the body says nothing', () => {
    expect(toApiError(response(502, '<html>Bad gateway</html>'))).toEqual(jasmine.objectContaining({ status: 502, reason: '', fieldErrors: {} }));
    expect(toApiError(new HttpErrorResponse({ status: 0, error: new ProgressEvent('error') }))).toEqual(jasmine.objectContaining({ status: 0, reason: '' }));
  });
});

describe('apiMessage', () => {
  it('blames the connection when the server cannot be reached', () => {
    expect(apiMessage(new ApiError(0, ''))).toBe('Can’t reach the server. Check your connection and try again.');
  });

  it('never repeats what a failing server said', () => {
    expect(apiMessage(new ApiError(500, 'connect ECONNREFUSED 127.0.0.1:5432'))).toBe(SERVER);
    expect(apiMessage(new ApiError(503, 'Service Unavailable'))).toBe(SERVER);
  });

  it('words the API’s reasons for the person using the app', () => {
    const messages: [string, string][] = [
      ['Invalid email or password', 'Email or password is incorrect. Try again.'],
      ['A record with these unique fields already exists', 'An account already exists for this email. Log in instead.'],
      ['currentAmount cannot exceed targetAmount', 'That’s more than this goal has left to save.'],
      ['Invalid expense category', 'That category isn’t available. Choose another.'],
      ['One or more categories are invalid', 'One of these categories isn’t available. Choose another.'],
      ['frequency is required only when isRecurring is true', 'Choose how often this expense repeats.'],
      ['Validation failed', 'Some details aren’t valid. Check them and try again.']
    ];
    for (const [reason, message] of messages) expect(apiMessage(new ApiError(400, reason))).withContext(reason).toBe(message);
  });

  it('explains a record that has been removed', () => {
    expect(apiMessage(new ApiError(404, 'Expense not found'))).toBe('This record no longer exists.');
    expect(apiMessage(new ApiError(404, 'Budget not found'))).toBe('This record no longer exists.');
  });

  it('passes on any other client error the API words itself', () => {
    expect(apiMessage(new ApiError(429, 'Too many requests, try again later.'))).toBe('Too many requests, try again later.');
    expect(apiMessage(new ApiError(400, 'Only one budget per month is allowed'))).toBe('Only one budget per month is allowed');
  });

  it('has something to say when nothing else is known', () => {
    expect(apiMessage(new ApiError(400, ''))).toBe('The request couldn’t be completed.');
    expect(apiMessage(new Error('boom'))).toBe(SERVER);
    expect(apiMessage(undefined)).toBe(SERVER);
  });
});
