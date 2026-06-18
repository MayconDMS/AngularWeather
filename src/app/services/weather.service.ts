import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { CityWeather, HistoryItem, WeatherAlert } from '../types';

const API_URL = 'http://localhost:3000/api';

@Injectable({ providedIn: 'root' })
export class WeatherService {
  constructor(private readonly http: HttpClient) {}

  search(city: string) {
    return this.http.post<CityWeather>(`${API_URL}/weather/search`, { city });
  }

  searchByLocation(latitude: number, longitude: number) {
    return this.http.post<CityWeather>(`${API_URL}/weather/location`, { latitude, longitude });
  }

  getFavorites() {
    return this.http.get<string[]>(`${API_URL}/favorites`);
  }

  addFavorite(city: string) {
    return this.http.post<string[]>(`${API_URL}/favorites`, { city });
  }

  removeFavorite(city: string) {
    return this.http.delete<string[]>(`${API_URL}/favorites/${encodeURIComponent(city)}`);
  }

  getHistory() {
    return this.http.get<HistoryItem[]>(`${API_URL}/history`);
  }

  getAlerts() {
    return this.http.get<WeatherAlert[]>(`${API_URL}/alerts`);
  }
}
