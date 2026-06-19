export interface AuthUser {
  id: string;
  name: string;
  email: string;
  cep?: string;
  state?: string;
  neighborhood?: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface RegisterForm {
  name: string;
  email: string;
  password: string;
  cep: string;
  state: string;
  neighborhood: string;
}

export interface CityWeather {
  city: string;
  condition: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  wind: number;
  hourly: HourlyForecast[];
  daily: DailyForecast[];
}

export interface HistoryItem extends CityWeather {
  id: string;
  searchedAt: string;
}

export interface HourlyForecast {
  time: string;
  temperature: number;
  condition: string;
  rainChance: number;
}

export interface DailyForecast {
  date: string;
  min: number;
  max: number;
  condition: string;
  rainChance: number;
}

export interface WeatherAlert {
  id: string;
  city: string;
  type: 'rain' | 'heat' | 'cold';
  title: string;
  message: string;
  severity: 'moderate' | 'high';
  issuedAt: string;
}
