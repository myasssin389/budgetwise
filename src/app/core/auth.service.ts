import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { ApiClient } from './api/api.service';
import { AuthResponseDto } from './api/dto';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

interface Session {
  token: string;
  user: AuthUser;
}

const SESSION_KEY = 'budgetwise.session';
/** Where the mock auth service kept its accounts; cleared so they don't linger in the browser. */
const LEGACY_ACCOUNTS_KEY = 'budgetwise.accounts';

/**
 * Signs in and out against the API. The session is a JWT plus the user's name and email, kept in
 * localStorage ("Remember me") or sessionStorage; requests carry the token through authInterceptor.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly restored = this.restore();

  readonly token = signal<string | null>(this.restored?.token ?? null);
  readonly currentUser = signal<AuthUser | null>(this.restored?.user ?? null);

  constructor() {
    this.write(this.local, LEGACY_ACCOUNTS_KEY, null);
  }

  login(email: string, password: string, remember: boolean): Observable<AuthUser> {
    return this.api.post<AuthResponseDto>('/auth/login', { email: email.trim(), password }).pipe(
      tap(response => this.startSession(response, remember)),
      map(response => response.user)
    );
  }

  /** Registration signs the new account in straight away. */
  register(name: string, email: string, password: string): Observable<AuthUser> {
    return this.api.post<AuthResponseDto>('/auth/register', { name: name.trim(), email: email.trim(), password }).pipe(
      tap(response => this.startSession(response, false)),
      map(response => response.user)
    );
  }

  logout() {
    this.write(this.local, SESSION_KEY, null);
    this.write(this.session, SESSION_KEY, null);
    this.token.set(null);
    this.currentUser.set(null);
  }

  /** The API rejected the token (expired or signed out elsewhere): the session is over. */
  expire() {
    this.logout();
    this.router.navigate(['/login']);
  }

  private startSession(response: AuthResponseDto, remember: boolean) {
    const session: Session = { token: response.token, user: response.user };
    this.write(remember ? this.local : this.session, SESSION_KEY, session);
    this.write(remember ? this.session : this.local, SESSION_KEY, null);
    this.token.set(session.token);
    this.currentUser.set(session.user);
  }

  /** The stored session, or null (and removed) when it holds no token, as with the old mock auth. */
  private restore(): Session | null {
    for (const storage of [this.local, this.session]) {
      const stored = this.read<Partial<Session>>(storage, SESSION_KEY);
      if (!stored) continue;
      if (typeof stored.token === 'string' && stored.user?.email) return stored as Session;
      this.write(storage, SESSION_KEY, null);
    }
    return null;
  }

  private get local(): Storage | null {
    return this.storage('localStorage');
  }

  private get session(): Storage | null {
    return this.storage('sessionStorage');
  }

  private storage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
    try {
      return this.document.defaultView?.[kind] ?? null;
    } catch {
      return null;
    }
  }

  private read<T>(storage: Storage | null, key: string): T | null {
    try {
      const raw = storage?.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  private write(storage: Storage | null, key: string, value: unknown) {
    try {
      if (value === null) storage?.removeItem(key);
      else storage?.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can be unavailable (private mode); the session then lives in memory only.
    }
  }
}
