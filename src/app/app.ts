import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './services/auth.service';
import { NotificationService } from './services/notification.service';
import { WeatherService } from './services/weather.service';
import { CityWeather, HistoryItem, RegisterForm, WeatherAlert } from './types';

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly weather = inject(WeatherService);
  private readonly notifications = inject(NotificationService);
  private alertTimer?: number;

  protected readonly user = this.auth.user;
  protected readonly isLoggedIn = computed(() => Boolean(this.user()));

  protected authMode: 'login' | 'register' = 'login';
  protected authForm: RegisterForm = {
    name: '',
    email: '',
    password: '',
    cep: '',
    state: '',
    neighborhood: ''
  };
  protected city = '';
  protected isUserMenuOpen = signal(false);
  protected currentWeather = signal<CityWeather | null>(null);
  protected favorites = signal<string[]>([]);
  protected history = signal<HistoryItem[]>([]);
  protected alerts = signal<WeatherAlert[]>([]);
  protected notificationPermission = this.notifications.permission;
  protected authMessage = signal('');
  protected appMessage = signal('');
  protected isLoading = signal(false);
  protected isLocating = signal(false);

  ngOnInit(): void {
    if (this.isLoggedIn()) {
      this.loadUserData();
      this.startAlertMonitor();
    }
  }

  protected async submitAuth(): Promise<void> {
    this.authMessage.set('');
    this.isLoading.set(true);

    try {
      if (this.authMode === 'register') {
        await firstValueFrom(this.auth.register(this.authForm));
      } else {
        await firstValueFrom(this.auth.login(this.authForm.email, this.authForm.password));
      }

      this.authForm = {
        name: '',
        email: '',
        password: '',
        cep: '',
        state: '',
        neighborhood: ''
      };
      this.loadUserData();
      this.startAlertMonitor();
    } catch (error) {
      this.authMessage.set(this.getErrorMessage(error));
    } finally {
      this.isLoading.set(false);
    }
  }

  protected logout(): void {
    this.auth.logout();
    this.currentWeather.set(null);
    this.favorites.set([]);
    this.history.set([]);
    this.alerts.set([]);
    this.appMessage.set('');
    this.isUserMenuOpen.set(false);
    this.stopAlertMonitor();
  }

  protected searchCity(cityName = this.city): void {
    const query = cityName.trim();
    if (!query || !this.isLoggedIn()) {
      return;
    }

    this.isLoading.set(true);
    this.appMessage.set('');

    this.weather.search(query).subscribe({
      next: (weather) => {
        this.applyWeatherResult(weather);
      },
      error: (error) => this.appMessage.set(this.getErrorMessage(error)),
      complete: () => this.isLoading.set(false)
    });
  }

  protected useCurrentLocation(): void {
    if (!('geolocation' in navigator)) {
      this.appMessage.set('Seu navegador nao oferece localizacao por GPS.');
      return;
    }

    this.isLocating.set(true);
    this.appMessage.set('Buscando sua localizacao...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        this.weather.searchByLocation(latitude, longitude).subscribe({
          next: (weather) => {
            this.applyWeatherResult(weather);
            this.appMessage.set('Previsao carregada pela sua localizacao atual.');
          },
          error: (error) => this.appMessage.set(this.getErrorMessage(error)),
          complete: () => this.isLocating.set(false)
        });
      },
      () => {
        this.isLocating.set(false);
        this.appMessage.set('Nao foi possivel acessar sua localizacao.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  protected addFavorite(cityName?: string): void {
    const favorite = (cityName || this.currentWeather()?.city || '').trim();
    if (!favorite) {
      return;
    }

    this.weather.addFavorite(favorite).subscribe({
      next: (favorites) => {
        this.favorites.set(favorites);
        this.appMessage.set(`${favorite} foi adicionada aos favoritos.`);
      },
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  protected removeFavorite(cityName: string): void {
    this.weather.removeFavorite(cityName).subscribe({
      next: (favorites) => this.favorites.set(favorites),
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  protected isFavorite(cityName: string): boolean {
    return this.favorites().some((favorite) => favorite.toLowerCase() === cityName.toLowerCase());
  }

  protected switchMode(mode: 'login' | 'register'): void {
    this.authMode = mode;
    this.authMessage.set('');
  }

  protected toggleUserMenu(): void {
    this.isUserMenuOpen.update((isOpen) => !isOpen);
  }

  protected async enableNotifications(): Promise<void> {
    const enabled = await this.notifications.enable();
    this.appMessage.set(
      enabled
        ? 'Notificacoes ativadas. Voce recebera alertas importantes do clima.'
        : 'Nao foi possivel ativar notificacoes neste navegador.'
    );

    if (enabled) {
      this.checkAlerts(true);
    }
  }

  private loadUserData(): void {
    this.loadFavorites();
    this.loadHistory();
    this.checkAlerts(false);
  }

  private loadFavorites(): void {
    this.weather.getFavorites().subscribe({
      next: (favorites) => this.favorites.set(favorites),
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  private loadHistory(): void {
    this.weather.getHistory().subscribe({
      next: (history) => this.history.set(history),
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  private applyWeatherResult(weather: CityWeather): void {
    this.currentWeather.set(weather);
    this.city = '';
    this.loadHistory();
    this.checkAlerts(false);
  }

  private startAlertMonitor(): void {
    this.stopAlertMonitor();
    this.alertTimer = window.setInterval(() => this.checkAlerts(true), 60000);
  }

  private stopAlertMonitor(): void {
    if (this.alertTimer) {
      window.clearInterval(this.alertTimer);
      this.alertTimer = undefined;
    }
  }

  private checkAlerts(shouldNotify: boolean): void {
    this.weather.getAlerts().subscribe({
      next: (alerts) => {
        const knownIds = new Set(this.alerts().map((alert) => alert.id));
        this.alerts.set(alerts);

        if (shouldNotify && this.notificationPermission() === 'granted') {
          alerts
            .filter((alert) => !knownIds.has(alert.id))
            .forEach((alert) => this.notifications.notify(alert));
        }
      },
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  private getErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error && 'error' in error) {
      const response = error as { error?: { message?: string } };
      return response.error?.message || 'Nao foi possivel concluir a acao.';
    }

    return 'Nao foi possivel concluir a acao.';
  }
}
