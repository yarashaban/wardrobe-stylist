// Fetches today's weather for Amman, Jordan from Open-Meteo (free, no API key).
const AMMAN = { latitude: 31.95, longitude: 35.93 };

// Open-Meteo returns standardized "WMO weather codes" — map them to words.
const WEATHER_CODES = {
  0: 'clear sky', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast',
  45: 'fog', 48: 'fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle',
  61: 'light rain', 63: 'rain', 65: 'heavy rain',
  71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'rain showers', 81: 'rain showers', 82: 'heavy rain showers',
  85: 'snow showers', 86: 'snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with hail',
};

async function getAmmanWeather() {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${AMMAN.latitude}&longitude=${AMMAN.longitude}` +
    '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m' +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=auto';

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Weather service returned ${response.status}`);
  const data = await response.json();

  return {
    city: 'Amman',
    temperature: Math.round(data.current.temperature_2m),
    feelsLike: Math.round(data.current.apparent_temperature),
    description: WEATHER_CODES[data.current.weather_code] || 'unknown',
    windKmh: Math.round(data.current.wind_speed_10m),
    todayMax: Math.round(data.daily.temperature_2m_max[0]),
    todayMin: Math.round(data.daily.temperature_2m_min[0]),
    rainChance: data.daily.precipitation_probability_max[0],
  };
}

module.exports = { getAmmanWeather };
