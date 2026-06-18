import { Injectable, signal } from '@angular/core';
import { WeatherAlert } from '../types';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  readonly permission = signal<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'denied'
  );

  async enable(): Promise<boolean> {
    if (!('Notification' in window)) {
      this.permission.set('denied');
      return false;
    }

    const permission = await Notification.requestPermission();
    this.permission.set(permission);

    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/weather-sw.js');
    }

    return permission === 'granted';
  }

  async notify(alert: WeatherAlert): Promise<void> {
    if (this.permission() !== 'granted') {
      return;
    }

    const options: NotificationOptions = {
      body: alert.message,
      tag: alert.id,
      icon: '/favicon.ico',
      data: { city: alert.city, type: alert.type }
    };

    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(alert.title, options);
      return;
    }

    new Notification(alert.title, options);
  }
}
