import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CanActivateFn, NavigationEnd, UrlTree } from '@angular/router';
import { Router, provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { filter } from 'rxjs/operators';
import { apiMessage } from './api/api.error';
import { AuthService } from './auth.service';
import { authGuard, guestGuard } from './auth.guard';
import { FinanceStore, NOW } from './finance-store.service';
import { MOCK_TODAY } from './testing/mock-workspace';
import { API, flushWorkspace } from './testing/load-workspace';

const SESSION_KEY = 'budgetwise.session';
const USER = { id: 'user-1', name: 'Alex Morgan', email: 'alex@example.com' };
const TOKEN = 'jwt-token';
const SESSION = { token: TOKEN, user: USER };

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class Blank {}

describe('AuthService', () => {
  let http: HttpTestingController;
  let auth: AuthService | undefined;

  /** The session is read when the service is created, so tests seed storage before the first call. */
  const service = () => (auth ??= TestBed.inject(AuthService));

  /** Signs in through the API and answers the request with a session. */
  const signIn = (email: string, password: string, remember: boolean) => {
    let user: unknown;
    service().login(email, password, remember).subscribe(value => (user = value));
    http.expectOne({ method: 'POST', url: `${API}/auth/login` }).flush({ token: TOKEN, user: USER });
    return user;
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    auth = undefined;
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([
        { path: 'login', component: Blank },
        { path: 'dashboard', component: Blank }
      ])]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts signed out', () => {
    expect(service().currentUser()).toBeNull();
    expect(service().token()).toBeNull();
  });

  it('signs in against the API and keeps a remembered session in localStorage', () => {
    expect(signIn('alex@example.com', 'budget#2025', true)).toEqual(USER);
    expect(service().token()).toBe(TOKEN);
    expect(service().currentUser()).toEqual(USER);
    expect(JSON.parse(localStorage.getItem(SESSION_KEY)!)).toEqual(SESSION);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('keeps a plain sign-in in sessionStorage instead', () => {
    signIn('alex@example.com', 'budget#2025', true);
    signIn('alex@example.com', 'budget#2025', false);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY)!)).toEqual(SESSION);
  });

  it('sends the trimmed email and the password as typed, signing in only once the API answers', () => {
    service().login('  alex@example.com ', 'budget#2025', false).subscribe();
    const request = http.expectOne({ method: 'POST', url: `${API}/auth/login` });
    expect(request.request.body).toEqual({ email: 'alex@example.com', password: 'budget#2025' });
    expect(service().currentUser()).toBeNull();
    request.flush({ token: TOKEN, user: USER });
    expect(service().currentUser()).toEqual(USER);
  });

  it('reports a wrong password and keeps the visitor signed out', () => {
    let failure: unknown;
    service().login('alex@example.com', 'nope', true).subscribe({ error: (error: unknown) => (failure = error) });
    http.expectOne({ method: 'POST', url: `${API}/auth/login` }).flush({ error: 'Invalid email or password' }, { status: 401, statusText: 'Unauthorized' });

    expect(apiMessage(failure)).toBe('Email or password is incorrect. Try again.');
    expect(service().currentUser()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('reports an email that is already registered', () => {
    let failure: unknown;
    service().register('Sam Rivera', 'alex@example.com', 'passw0rd!').subscribe({ error: (error: unknown) => (failure = error) });
    http.expectOne({ method: 'POST', url: `${API}/auth/register` }).flush(
      { error: 'A record with these unique fields already exists' }, { status: 409, statusText: 'Conflict' }
    );
    expect(apiMessage(failure)).toBe('An account already exists for this email. Log in instead.');
    expect(service().currentUser()).toBeNull();
  });

  it('registers a new account and signs it in', () => {
    const sam = { id: 'user-2', name: 'Sam Rivera', email: 'sam@example.com' };
    let user: unknown;
    service().register(' Sam Rivera ', ' sam@example.com ', 'passw0rd!').subscribe(value => (user = value));
    const request = http.expectOne({ method: 'POST', url: `${API}/auth/register` });
    expect(request.request.body).toEqual({ name: 'Sam Rivera', email: 'sam@example.com', password: 'passw0rd!' });
    request.flush({ token: TOKEN, user: sam });

    expect(user).toEqual(sam);
    expect(service().currentUser()).toEqual(sam);
    // A new account is signed in for this browser session only.
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY)!)).toEqual({ token: TOKEN, user: sam });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('restores a remembered session on start-up', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(SESSION));
    expect(service().currentUser()).toEqual(USER);
    expect(service().token()).toBe(TOKEN);
  });

  it('restores a session kept for this browser session only', () => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(SESSION));
    expect(service().currentUser()).toEqual(USER);
  });

  it('discards the sessions the old in-memory auth kept, which held no token', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(USER));
    localStorage.setItem('budgetwise.accounts', JSON.stringify([{ email: 'alex@example.com' }]));
    expect(service().currentUser()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem('budgetwise.accounts')).toBeNull();
  });

  it('signs out and clears both storages', () => {
    signIn('alex@example.com', 'budget#2025', true);
    signIn('alex@example.com', 'budget#2025', false);
    service().logout();
    expect(service().currentUser()).toBeNull();
    expect(service().token()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('ends the session and returns to the login page when the token is rejected', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/dashboard');
    signIn('alex@example.com', 'budget#2025', true);

    const redirected = firstValueFrom(router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd)));
    service().expire();
    await redirected;

    expect(router.url).toBe('/login');
    expect(service().currentUser()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});

describe('route guards', () => {
  let http: HttpTestingController;

  /** Runs a guard inside the test injector; our guards decide synchronously. */
  const run = (guard: CanActivateFn): boolean | UrlTree | Observable<true> =>
    TestBed.runInInjectionContext(() => guard(undefined as never, undefined as never)) as boolean | UrlTree | Observable<true>;
  const target = (guard: CanActivateFn) => {
    const result = run(guard);
    return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;
  };
  const signInStored = () => localStorage.setItem(SESSION_KEY, JSON.stringify(SESSION));

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: NOW, useValue: MOCK_TODAY }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends signed-out visitors to the login page', () => {
    expect(target(authGuard)).toBe('/login');
    expect(target(guestGuard)).toBeTrue();
  });

  it('waits for the workspace to load before letting a signed-in user in', () => {
    signInStored();
    const auth = TestBed.inject(AuthService);
    const store = TestBed.inject(FinanceStore);

    let allowed: boolean | undefined;
    (run(authGuard) as Observable<true>).subscribe(value => (allowed = value));
    expect(allowed).toBeUndefined();
    expect(store.status()).toBe('loading');
    flushWorkspace(http);

    expect(allowed).toBeTrue();
    expect(store.status()).toBe('ready');
    expect(auth.currentUser()).toEqual(USER);
    // Signed-in users are kept away from the auth pages.
    expect(target(guestGuard)).toBe('/dashboard');
  });

  it('drops the loaded workspace when a signed-out visitor reaches the auth pages', () => {
    signInStored();
    TestBed.inject(AuthService);
    const store = TestBed.inject(FinanceStore);
    store.ensureLoaded().subscribe();
    flushWorkspace(http);
    expect(store.expenses()).toHaveSize(44);

    // A rejected token, or the log-out button: either way the session ends without a page reload,
    // and the next sign-in must load that account's own records.
    TestBed.inject(AuthService).logout();
    expect(target(guestGuard)).toBeTrue();
    expect(store.status()).toBe('idle');
    expect(store.expenses()).toEqual([]);
    expect(store.categories()).toEqual([]);
  });
});
