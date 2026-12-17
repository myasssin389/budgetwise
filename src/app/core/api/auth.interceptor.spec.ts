import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { filter } from 'rxjs/operators';
import { ApiError } from './api.error';
import { ApiClient } from './api.service';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../auth.service';
import { API } from '../testing/load-workspace';

const SESSION_KEY = 'budgetwise.session';
const TOKEN = 'jwt-token';
const USER = { id: 'user-1', name: 'Alex Morgan', email: 'alex@example.com' };

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class Blank {}

describe('authInterceptor', () => {
  let http: HttpTestingController;

  /** Sends a request through the app's interceptor chain. */
  const get = (url: string) => {
    const responses: unknown[] = [];
    TestBed.runInInjectionContext(() => TestBed.inject(HttpClient).get(url).subscribe(value => responses.push(value)));
    return responses;
  };
  const signIn = () => localStorage.setItem(SESSION_KEY, JSON.stringify({ token: TOKEN, user: USER }));

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([
        { path: 'login', component: Blank },
        { path: 'dashboard', component: Blank }
      ])]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('leaves requests alone while signed out', () => {
    const responses = get(`${API}/categories`);
    const request = http.expectOne(`${API}/categories`);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush(['Housing']);
    expect(responses).toEqual([['Housing']]);
  });

  it('signs API requests in with the session token', () => {
    signIn();
    TestBed.inject(AuthService);
    get(`${API}/expenses`);
    expect(http.expectOne(`${API}/expenses`).request.headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
  });

  it('sends the sign-in calls without a token, so a stale one cannot get in the way', () => {
    signIn();
    TestBed.inject(AuthService);
    TestBed.runInInjectionContext(() => TestBed.inject(HttpClient).post(`${API}/auth/login`, {}).subscribe());
    expect(http.expectOne({ method: 'POST', url: `${API}/auth/login` }).request.headers.has('Authorization')).toBeFalse();
  });

  it('leaves requests to other servers alone', () => {
    signIn();
    TestBed.inject(AuthService);
    get('https://example.com/data');
    expect(http.expectOne('https://example.com/data').request.headers.has('Authorization')).toBeFalse();
  });

  it('hands a failure on as an ApiError, whatever the server answered', () => {
    signIn();
    TestBed.inject(AuthService);
    let failure: unknown;
    TestBed.inject(ApiClient).get('/expenses').subscribe({ error: (error: unknown) => (failure = error) });
    http.expectOne(`${API}/expenses`).flush('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' });
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(502);
    expect((failure as ApiError).reason).toBe('');
  });

  it('ends the session and returns to the login page when the API rejects the token', async () => {
    signIn();
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/dashboard');

    let failure: unknown;
    TestBed.inject(ApiClient).get('/expenses').subscribe({ error: (error: unknown) => (failure = error) });
    const redirected = firstValueFrom(router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd)));
    http.expectOne(`${API}/expenses`).flush({ error: 'Invalid token' }, { status: 401, statusText: 'Unauthorized' });
    await redirected;

    // The caller still hears about the failure.
    expect((failure as ApiError).status).toBe(401);
    expect(auth.currentUser()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(router.url).toBe('/login');
  });

  it('keeps the session when the API cannot be reached', () => {
    signIn();
    const auth = TestBed.inject(AuthService);
    TestBed.runInInjectionContext(() => TestBed.inject(HttpClient).get(`${API}/expenses`).subscribe({ error: () => undefined }));
    http.expectOne(`${API}/expenses`).flush(new ProgressEvent('error'), { status: 0, statusText: 'Network error' });
    expect(auth.currentUser()).toEqual(USER);
    expect(auth.token()).toBe(TOKEN);
  });

  it('keeps the session when a request fails for another reason', () => {
    signIn();
    const auth = TestBed.inject(AuthService);
    TestBed.runInInjectionContext(() => TestBed.inject(HttpClient).post(`${API}/goals`, {}).subscribe({ error: () => undefined }));
    http.expectOne({ method: 'POST', url: `${API}/goals` }).flush({ error: 'currentAmount cannot exceed targetAmount' }, { status: 400, statusText: 'Bad Request' });
    expect(auth.currentUser()).toEqual(USER);
  });
});
