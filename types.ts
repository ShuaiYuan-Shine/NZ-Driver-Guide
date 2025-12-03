
export interface City {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  arrivalDate?: string;
}

export interface HourlyWeather {
  time: string; // ISO string
  temperature: number;
  weatherCode: number;
  rainProbability: number;
  windSpeed: number;
}

export interface DailyWeather {
  date: string; // ISO string YYYY-MM-DD
  weatherCode: number;
  maxTemp: number;
  minTemp: number;
  rainProbabilityMax: number;
  sunset: string;
}

export interface WeatherData {
  currentTemp: number;
  hourly: HourlyWeather[];
  daily: DailyWeather[];
}