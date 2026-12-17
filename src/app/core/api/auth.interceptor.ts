import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';

/** Signs API requests in with the session token; a rejected token ends the session. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const signedIn = !!token && request.url.startsWith(environment.apiBaseUrl) && !request.url.includes('/auth/');
  return next(signedIn && token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request).pipe(
    catchError((response: unknown) => {
      if (response instanceof HttpErrorResponse && response.status === 401 && signedIn) auth.expire();
      return throwError(() => response);
    })
  );
};
