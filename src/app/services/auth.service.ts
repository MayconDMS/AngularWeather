import { HttpClient } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { tap } from 'rxjs';
import { AuthResponse, AuthUser, RegisterForm } from '../types';

const API_URL = 'http://localhost:3000/api';
const TOKEN_KEY = 'angular_weather_token';
const USER_KEY = 'angular_weather_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<AuthUser | null>(this.readUser());

  constructor(private readonly http: HttpClient) {}

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  login(email: string, password: string) {
    return this.http.post<AuthResponse>(`${API_URL}/auth/login`, { email, password }).pipe(
      tap((response) => this.setSession(response))
    );
  }

  register(form: RegisterForm) {
    return this.http.post<AuthResponse>(`${API_URL}/auth/register`, form).pipe(
      tap((response) => this.setSession(response))
    );
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.user.set(null);
  }

  updateProfile(profile: { name: string; email: string; cep: string; state: string; neighborhood: string }) {
    return this.http.post<{ user: AuthUser }>(`${API_URL}/auth/profile`, profile).pipe(
      tap((response) => {
        const storedUser = localStorage.getItem(USER_KEY);
        if (storedUser) {
          const u = JSON.parse(storedUser);
          const updated = { ...u, ...response.user };
          localStorage.setItem(USER_KEY, JSON.stringify(updated));
          this.user.set(updated);
        }
      })
    );
  }

  private setSession(response: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, response.token);
    localStorage.setItem(USER_KEY, JSON.stringify(response.user));
    this.user.set(response.user);
  }

  private readUser(): AuthUser | null {
    const stored = localStorage.getItem(USER_KEY);
    return stored ? JSON.parse(stored) as AuthUser : null;
  }
}
