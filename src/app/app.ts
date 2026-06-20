import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostBinding, HostListener, OnInit, computed, inject, signal } from '@angular/core';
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
  private readonly elementRef = inject(ElementRef);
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
  protected isProfileModalOpen = signal(false);
  protected isSettingsModalOpen = signal(false);
  protected isHelpModalOpen = signal(false);
  
  protected theme = signal<'dark' | 'light'>('dark');
  protected isNotificationEnabled = signal(true);
  
  protected settingsTab: 'preferences' | 'profile' = 'preferences';
  protected settingsForm = signal({ name: '', email: '', cep: '', state: '', neighborhood: '' });
  protected settingsMessage = signal('');
  protected settingsError = signal(false);

  protected currentWeather = signal<CityWeather | null>(null);
  protected favorites = signal<string[]>([]);
  protected history = signal<HistoryItem[]>([]);
  protected alerts = signal<WeatherAlert[]>([]);
  protected notificationPermission = this.notifications.permission;
  protected authMessage = signal('');
  protected appMessage = signal('');
  protected isLoading = signal(false);
  protected isLocating = signal(false);

  @HostBinding('class.light-theme') get isLightTheme() {
    return this.theme() === 'light';
  }

  ngOnInit(): void {
    if (this.isLoggedIn()) {
      this.loadCachedData();
      this.loadUserData();
      this.startAlertMonitor();
    }
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (this.isUserMenuOpen() && !this.elementRef.nativeElement.querySelector('.user-menu')?.contains(target)) {
      this.isUserMenuOpen.set(false);
    }
  }

  private loadCachedData(): void {
    try {
      const cachedWeather = localStorage.getItem('cached_weather');
      if (cachedWeather) {
        this.currentWeather.set(JSON.parse(cachedWeather));
      }
      const cachedFavorites = localStorage.getItem('cached_favorites');
      if (cachedFavorites) {
        this.favorites.set(JSON.parse(cachedFavorites));
      }
      const cachedHistory = localStorage.getItem('cached_history');
      if (cachedHistory) {
        this.history.set(JSON.parse(cachedHistory));
      }
      const cachedAlerts = localStorage.getItem('cached_alerts');
      if (cachedAlerts) {
        this.alerts.set(JSON.parse(cachedAlerts));
      }

      const notifPref = localStorage.getItem('notifications_enabled');
      this.isNotificationEnabled.set(notifPref !== 'false');

      const savedTheme = localStorage.getItem('theme') as 'dark' | 'light';
      if (savedTheme) {
        this.theme.set(savedTheme);
      }
    } catch (error) {
      console.error('Erro ao carregar cache local:', error);
    }
  }

  protected async submitAuth(): Promise<void> {
    this.authMessage.set('');
    this.isLoading.set(true);

    try {
      if (this.authMode === 'register') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(this.authForm.email)) {
          this.authMessage.set('Por favor, insira um e-mail válido.');
          this.isLoading.set(false);
          return;
        }
        if (this.authForm.password.length < 8) {
          this.authMessage.set('A senha deve conter no mínimo 8 dígitos.');
          this.isLoading.set(false);
          return;
        }
        if (!this.authForm.name.trim() || !this.authForm.cep.trim() || !this.authForm.state.trim() || !this.authForm.neighborhood.trim()) {
          this.authMessage.set('Preencha todos os campos obrigatórios.');
          this.isLoading.set(false);
          return;
        }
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

  protected onCepChange(value: string): void {
    const cleanCep = value.replace(/\D/g, '');
    if (cleanCep.length === 8) {
      this.authMessage.set('Buscando CEP...');
      fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
        .then((res) => res.json())
        .then((data) => {
          if (data && !data.erro) {
            this.authForm.state = data.uf || '';
            this.authForm.neighborhood = data.bairro || '';
            this.authMessage.set('Endereço preenchido automaticamente.');
          } else {
            this.authMessage.set('CEP não encontrado.');
          }
        })
        .catch(() => {
          this.authMessage.set('Erro ao buscar CEP.');
        });
    }
  }

  protected onSettingsCepChange(value: string): void {
    const cleanCep = value.replace(/\D/g, '');
    if (cleanCep.length === 8) {
      this.settingsMessage.set('Buscando CEP...');
      this.settingsError.set(false);
      fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
        .then((res) => res.json())
        .then((data) => {
          if (data && !data.erro) {
            this.settingsForm.update((form) => ({
              ...form,
              state: data.uf || '',
              neighborhood: data.bairro || ''
            }));
            this.settingsMessage.set('Endereço preenchido automaticamente.');
          } else {
            this.settingsMessage.set('CEP não encontrado.');
            this.settingsError.set(true);
          }
        })
        .catch(() => {
          this.settingsMessage.set('Erro ao buscar CEP.');
          this.settingsError.set(true);
        });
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
    this.isProfileModalOpen.set(false);
    this.isSettingsModalOpen.set(false);
    this.isHelpModalOpen.set(false);
    this.stopAlertMonitor();
    try {
      localStorage.removeItem('cached_weather');
      localStorage.removeItem('cached_favorites');
      localStorage.removeItem('cached_history');
      localStorage.removeItem('cached_alerts');
    } catch (e) {}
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
      error: (error) => {
        const offlineMatch = this.findOfflineWeather(query);
        if (offlineMatch) {
          this.currentWeather.set(offlineMatch);
          this.city = '';
          this.appMessage.set(`Sem conexão. Exibindo dados salvos em cache offline para ${offlineMatch.city}.`);
        } else {
          this.appMessage.set(this.getErrorMessage(error));
        }
        this.isLoading.set(false);
      },
      complete: () => this.isLoading.set(false)
    });
  }

  private findOfflineWeather(cityName: string): CityWeather | null {
    const query = cityName.trim().toLowerCase();
    if (!query) return null;

    const matchInHistory = this.history().find(
      (item) => item.city.toLowerCase().includes(query) || query.includes(item.city.toLowerCase())
    );
    if (matchInHistory) {
      return matchInHistory;
    }

    const current = this.currentWeather();
    if (current && (current.city.toLowerCase().includes(query) || query.includes(current.city.toLowerCase()))) {
      return current;
    }

    return null;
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
          error: (error) => {
            const current = this.currentWeather();
            if (current) {
              this.appMessage.set('Sem conexão. Exibindo dados climáticos salvos offline.');
            } else {
              this.appMessage.set(this.getErrorMessage(error));
            }
            this.isLocating.set(false);
          },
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
        localStorage.setItem('cached_favorites', JSON.stringify(favorites));
        this.appMessage.set(`${favorite} foi adicionada aos favoritos.`);
      },
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  protected removeFavorite(cityName: string): void {
    this.weather.removeFavorite(cityName).subscribe({
      next: (favorites) => {
        this.favorites.set(favorites);
        localStorage.setItem('cached_favorites', JSON.stringify(favorites));
      },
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

  protected showProfile(): void {
    this.isProfileModalOpen.set(true);
    this.isUserMenuOpen.set(false);
  }

  protected closeProfile(): void {
    this.isProfileModalOpen.set(false);
  }

  protected showSettings(): void {
    const currentUser = this.user();
    if (currentUser) {
      this.settingsForm.set({
        name: currentUser.name,
        email: currentUser.email,
        cep: currentUser.cep || '',
        state: currentUser.state || '',
        neighborhood: currentUser.neighborhood || ''
      });
    }
    this.settingsMessage.set('');
    this.settingsError.set(false);
    this.settingsTab = 'preferences';
    this.isSettingsModalOpen.set(true);
    this.isUserMenuOpen.set(false);
  }

  protected closeSettings(): void {
    this.isSettingsModalOpen.set(false);
  }

  protected saveSettings(): void {
    const form = this.settingsForm();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    this.settingsMessage.set('');
    this.settingsError.set(false);

    if (!form.name.trim()) {
      this.settingsMessage.set('O nome é obrigatório.');
      this.settingsError.set(true);
      return;
    }
    if (!emailRegex.test(form.email)) {
      this.settingsMessage.set('Por favor, insira um e-mail válido.');
      this.settingsError.set(true);
      return;
    }
    if (!form.cep.trim() || !form.state.trim() || !form.neighborhood.trim()) {
      this.settingsMessage.set('CEP, estado e bairro são obrigatórios.');
      this.settingsError.set(true);
      return;
    }

    this.isLoading.set(true);
    this.auth.updateProfile(form).subscribe({
      next: () => {
        this.settingsMessage.set('Configurações salvas com sucesso!');
        setTimeout(() => this.isSettingsModalOpen.set(false), 1500);
      },
      error: (error) => {
        this.settingsMessage.set(this.getErrorMessage(error));
        this.settingsError.set(true);
      },
      complete: () => this.isLoading.set(false)
    });
  }

  protected showHelp(): void {
    this.isHelpModalOpen.set(true);
    this.isUserMenuOpen.set(false);
  }

  protected closeHelp(): void {
    this.isHelpModalOpen.set(false);
  }

  protected toggleTheme(): void {
    const nextTheme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(nextTheme);
    localStorage.setItem('theme', nextTheme);
  }

  protected toggleNotifications(): void {
    const newValue = !this.isNotificationEnabled();
    this.isNotificationEnabled.set(newValue);
    localStorage.setItem('notifications_enabled', String(newValue));
    if (newValue && this.notificationPermission() !== 'granted') {
      this.notifications.enable().then((enabled) => {
        if (enabled) {
          this.appMessage.set('Notificações ativadas com sucesso.');
        } else {
          this.appMessage.set('Permissão de notificação negada pelo navegador.');
          this.isNotificationEnabled.set(false);
          localStorage.setItem('notifications_enabled', 'false');
        }
      });
    } else {
      this.appMessage.set(newValue ? 'Notificações ativadas.' : 'Notificações desativadas no aplicativo.');
    }
  }

  private loadUserData(): void {
    this.loadFavorites();
    this.loadHistory();
    this.checkAlerts(false);
  }

  private loadFavorites(): void {
    this.weather.getFavorites().subscribe({
      next: (favorites) => {
        this.favorites.set(favorites);
        localStorage.setItem('cached_favorites', JSON.stringify(favorites));
      },
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  private loadHistory(): void {
    this.weather.getHistory().subscribe({
      next: (history) => {
        this.history.set(history);
        localStorage.setItem('cached_history', JSON.stringify(history));
      },
      error: (error) => this.appMessage.set(this.getErrorMessage(error))
    });
  }

  private applyWeatherResult(weather: CityWeather): void {
    this.currentWeather.set(weather);
    this.city = '';
    localStorage.setItem('cached_weather', JSON.stringify(weather));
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
        localStorage.setItem('cached_alerts', JSON.stringify(alerts));

        if (shouldNotify && this.isNotificationEnabled() && this.notificationPermission() === 'granted') {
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
