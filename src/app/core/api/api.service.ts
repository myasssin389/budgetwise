import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MonoTypeOperatorFunction, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { toApiError } from './api.error';

/** Thin typed wrapper over HttpClient: every failure leaves here as an ApiError. */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl.replace(/\/$/, '');

  get<T>(path: string) {
    return this.http.get<T>(this.base + path).pipe(this.failures());
  }

  post<T>(path: string, body: unknown) {
    return this.http.post<T>(this.base + path, body).pipe(this.failures());
  }

  put<T>(path: string, body: unknown) {
    return this.http.put<T>(this.base + path, body).pipe(this.failures());
  }

  /** The API answers 204 No Content, which HttpClient delivers as null. */
  delete(path: string) {
    return this.http.delete<void>(this.base + path).pipe(this.failures());
  }

  private failures<T>(): MonoTypeOperatorFunction<T> {
    return catchError((response: unknown) =>
      throwError(() => (response instanceof HttpErrorResponse ? toApiError(response) : response))
    );
  }
}
