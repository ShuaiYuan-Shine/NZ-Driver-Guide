
import { HourlyWeather, DailyWeather, WeatherData, City } from '../types';

interface OpenMeteoResponse {
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weathercode: number[];
    windspeed_10m: number[];
  };
  daily: {
    time: string[];
    weathercode: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    sunset: string[];
  };
}

interface GeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    country?: string;
    admin1?: string;
  }>;
}

export const searchCity = async (query: string): Promise<City | null> => {
  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`
    );

    if (!response.ok) {
      throw new Error('Failed to search city');
    }

    const data: GeocodingResponse = await response.json();

    if (data.results && data.results.length > 0) {
      const result = data.results[0];
      return {
        id: String(result.id),
        name: result.name,
        latitude: result.latitude,
        longitude: result.longitude,
      };
    }
    return null;
  } catch (error) {
    console.error("Geocoding fetch error:", error);
    return null;
  }
};

export const fetchWeatherData = async (lat: number, lon: number): Promise<WeatherData> => {
  try {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,precipitation_probability,weathercode,windspeed_10m&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset&timezone=auto&forecast_days=8`
    );

    if (!response.ok) {
      throw new Error('Failed to fetch weather data');
    }

    const data: OpenMeteoResponse = await response.json();
    
    // --- Process Hourly Data ---
    const now = new Date();
    const nowTs = now.getTime();

    const hourlyData: HourlyWeather[] = data.hourly.time.map((time, index) => ({
      time: time,
      temperature: data.hourly.temperature_2m[index],
      weatherCode: data.hourly.weathercode[index],
      rainProbability: data.hourly.precipitation_probability[index],
      windSpeed: data.hourly.windspeed_10m[index],
    }));

    // Filter for the next 24 hours starting from current hour
    // findIndex finds the first hour that is in the future or very close to now
    const startIndex = hourlyData.findIndex(h => new Date(h.time).getTime() >= nowTs - 3600000); 

    const next24Hours = hourlyData.slice(startIndex >= 0 ? startIndex : 0, (startIndex >= 0 ? startIndex : 0) + 24);

    // --- Process Daily Data ---
    const dailyData: DailyWeather[] = data.daily.time.map((time, index) => ({
      date: time,
      weatherCode: data.daily.weathercode[index],
      maxTemp: data.daily.temperature_2m_max[index],
      minTemp: data.daily.temperature_2m_min[index],
      rainProbabilityMax: data.daily.precipitation_probability_max[index],
      sunset: data.daily.sunset[index],
    }));

    return {
      currentTemp: next24Hours[0]?.temperature || 0,
      hourly: next24Hours,
      daily: dailyData,
    };
  } catch (error) {
    console.error("Weather fetch error:", error);
    throw error;
  }
};
