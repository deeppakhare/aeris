/* ==========================================================================
   Aeris — Live data layer
   Keyless, CORS-friendly APIs:
   • Open-Meteo forecast, air quality & geocoding (weather + AQI + city search)
   • Gold-API (XAU / XAG spot prices in USD per troy ounce)
   • ExchangeRate-API (USD → INR)
   ========================================================================== */
(function () {
  'use strict';

  const ENDPOINTS = {
    forecast: 'https://api.open-meteo.com/v1/forecast',
    airQuality: 'https://air-quality-api.open-meteo.com/v1/air-quality',
    geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
    gold: 'https://api.gold-api.com/price/XAU',
    silver: 'https://api.gold-api.com/price/XAG',
    fx: 'https://open.er-api.com/v6/latest/USD'
  };

  const TROY_OUNCE_GRAMS = 31.1034768;

  const DEFAULT_PREVIEW_LOCATION = {
    name: 'New Delhi',
    admin1: 'Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata'
  };

  async function fetchJson(url, options = {}) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), options.timeout || 12000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
      return await response.json();
    } catch (error) {
      if (error && error.name === 'AbortError') throw new Error('The request timed out');
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function buildUrl(base, params) {
    return `${base}?${new URLSearchParams(params).toString()}`;
  }

  /* Weather & air quality -------------------------------------------------- */
  async function getWeather(latitude, longitude) {
    const url = buildUrl(ENDPOINTS.forecast, {
      latitude: String(latitude),
      longitude: String(longitude),
      current:
        'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
      timezone: 'auto',
      forecast_days: '5'
    });
    const raw = await fetchJson(url, { timeout: 12000 });
    if (!raw || !raw.current || !raw.daily) throw new Error('Weather data was incomplete');

    const current = raw.current;
    const daily = raw.daily;
    return {
      current: {
        temperature: Number(current.temperature_2m),
        feelsLike: Number(current.apparent_temperature),
        humidity: Number(current.relative_humidity_2m),
        isDay: Boolean(current.is_day),
        precipitation: Number(current.precipitation),
        weatherCode: Number(current.weather_code),
        windSpeed: Number(current.wind_speed_10m),
        windDirection: Number(current.wind_direction_10m)
      },
      daily: (daily.time || []).map((date, index) => ({
        date,
        weatherCode: Number(daily.weather_code[index]),
        max: Number(daily.temperature_2m_max[index]),
        min: Number(daily.temperature_2m_min[index]),
        sunrise: daily.sunrise[index],
        sunset: daily.sunset[index]
      })),
      timezone: raw.timezone || 'auto',
      timezoneAbbreviation: raw.timezone_abbreviation || '',
      utcOffsetSeconds: Number(raw.utc_offset_seconds) || 0,
      fetchedAt: new Date().toISOString()
    };
  }

  async function getAirQuality(latitude, longitude) {
    const url = buildUrl(ENDPOINTS.airQuality, {
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone',
      timezone: 'auto'
    });
    const raw = await fetchJson(url, { timeout: 12000 });
    if (!raw || !raw.current) throw new Error('Air quality data was incomplete');
    const current = raw.current;
    return {
      aqi: current.us_aqi == null ? null : Number(current.us_aqi),
      pm25: current.pm2_5 == null ? null : Number(current.pm2_5),
      pm10: current.pm10 == null ? null : Number(current.pm10),
      co: current.carbon_monoxide == null ? null : Number(current.carbon_monoxide),
      no2: current.nitrogen_dioxide == null ? null : Number(current.nitrogen_dioxide),
      so2: current.sulphur_dioxide == null ? null : Number(current.sulphur_dioxide),
      ozone: current.ozone == null ? null : Number(current.ozone),
      time: current.time || null,
      fetchedAt: new Date().toISOString()
    };
  }

  async function searchCities(query, count = 5) {
    const name = String(query || '').trim();
    if (name.length < 2) return [];
    const url = buildUrl(ENDPOINTS.geocoding, {
      name,
      count: String(count),
      language: 'en',
      format: 'json'
    });
    const raw = await fetchJson(url, { timeout: 9000 });
    return (raw.results || []).map((place) => ({
      id: place.id,
      name: place.name,
      country: place.country || '',
      admin1: place.admin1 || '',
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
      timezone: place.timezone || ''
    }));
  }

  /* Precious metals & FX --------------------------------------------------- */
  async function getMetal(symbol) {
    const url = symbol === 'XAU' ? ENDPOINTS.gold : ENDPOINTS.silver;
    const raw = await fetchJson(url, { timeout: 10000 });
    const price = Number(raw && raw.price);
    if (!Number.isFinite(price) || price <= 0) throw new Error(`${symbol} price was invalid`);
    return {
      symbol,
      name: raw.name || (symbol === 'XAU' ? 'Gold' : 'Silver'),
      price,
      currency: raw.currency || 'USD',
      updatedAt: raw.updatedAt || null
    };
  }

  async function getUsdInr() {
    const raw = await fetchJson(ENDPOINTS.fx, { timeout: 10000 });
    const rate = Number(raw && raw.rates && raw.rates.INR);
    if (!raw || raw.result !== 'success' || !Number.isFinite(rate) || rate <= 0) {
      throw new Error('USD to INR rate was invalid');
    }
    return { rate, updatedAt: raw.time_last_update_utc || null };
  }

  /**
   * Fetch both metals and the FX rate independently so one failing source
   * never hides the data that did load.
   */
  async function getMarkets() {
    const [goldResult, silverResult, fxResult] = await Promise.allSettled([
      getMetal('XAU'),
      getMetal('XAG'),
      getUsdInr()
    ]);

    if (goldResult.status === 'rejected' && silverResult.status === 'rejected') {
      throw new Error('Precious-metal prices are unavailable right now');
    }

    const gold = goldResult.status === 'fulfilled' ? goldResult.value : null;
    const silver = silverResult.status === 'fulfilled' ? silverResult.value : null;
    const fx = fxResult.status === 'fulfilled' ? fxResult.value : null;
    const stamps = [gold && gold.updatedAt, silver && silver.updatedAt].filter(Boolean);

    return {
      gold,
      silver,
      usdInr: fx ? fx.rate : null,
      fxUpdatedAt: fx ? fx.updatedAt : null,
      updatedAt: stamps.length ? stamps.sort().slice(-1)[0] : new Date().toISOString(),
      fetchedAt: new Date().toISOString()
    };
  }

  /* Weather code helpers --------------------------------------------------- */
  const WEATHER_CODES = {
    0: ['Clear sky', 'clear'],
    1: ['Mainly clear', 'mostly-clear'],
    2: ['Partly cloudy', 'partly'],
    3: ['Overcast', 'cloudy'],
    45: ['Foggy', 'fog'],
    48: ['Freezing fog', 'fog'],
    51: ['Light drizzle', 'drizzle'],
    53: ['Drizzle', 'drizzle'],
    55: ['Dense drizzle', 'drizzle'],
    56: ['Freezing drizzle', 'drizzle'],
    57: ['Freezing drizzle', 'drizzle'],
    61: ['Light rain', 'rain'],
    63: ['Moderate rain', 'rain'],
    65: ['Heavy rain', 'rain'],
    66: ['Freezing rain', 'rain'],
    67: ['Freezing rain', 'rain'],
    71: ['Light snow', 'snow'],
    73: ['Snowfall', 'snow'],
    75: ['Heavy snow', 'snow'],
    77: ['Snow grains', 'snow'],
    80: ['Light showers', 'rain'],
    81: ['Rain showers', 'rain'],
    82: ['Heavy showers', 'rain'],
    85: ['Snow showers', 'snow'],
    86: ['Snow showers', 'snow'],
    95: ['Thunderstorm', 'storm'],
    96: ['Thunderstorm with hail', 'storm'],
    99: ['Thunderstorm with hail', 'storm']
  };

  function weatherInfo(code, isDay = true) {
    const entry = WEATHER_CODES[Number(code)] || ['Unsettled', 'cloudy'];
    let iconType = entry[1];
    if (iconType === 'clear' && !isDay) iconType = 'clear-night';
    if (iconType === 'mostly-clear' && !isDay) iconType = 'mostly-clear-night';
    if (iconType === 'partly' && !isDay) iconType = 'partly-night';
    return { code: Number(code), label: entry[0], iconType, isDay: Boolean(isDay) };
  }

  function weatherIcon(code, isDay = true) {
    const type = typeof code === 'string' && WEATHER_CODES[code] === undefined ? code : weatherInfo(code, isDay).iconType;
    return `<svg class="wx-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${weatherGlyph(type)}</svg>`;
  }

  function sunGlyph(cx, cy, radius) {
    let rays = '';
    for (let index = 0; index < 8; index += 1) {
      const angle = (Math.PI / 4) * index;
      const inner = radius + 5.5;
      const outer = radius + 12;
      const x1 = (cx + Math.cos(angle) * inner).toFixed(1);
      const y1 = (cy + Math.sin(angle) * inner).toFixed(1);
      const x2 = (cx + Math.cos(angle) * outer).toFixed(1);
      const y2 = (cy + Math.sin(angle) * outer).toFixed(1);
      rays += `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
    }
    return `<circle cx="${cx}" cy="${cy}" r="${radius}"/><circle cx="${cx}" cy="${cy}" r="${Math.max(2, radius * 0.3)}" fill="currentColor" stroke="none"/>${rays}`;
  }

  const CLOUD_PATH = 'M19 47h27a10 10 0 0 0 1.4-19.9A15 15 0 0 0 18.6 30 9.5 9.5 0 0 0 19 47Z';
  const MOON_PATH = 'M42 38.5A19 19 0 0 1 25.5 22 19 19 0 1 0 42 38.5Z';

  function weatherGlyph(type) {
    switch (type) {
      case 'clear':
        return `<g class="wx-sun">${sunGlyph(32, 32, 10)}</g>`;
      case 'mostly-clear':
        return `${sunGlyph(32, 32, 10)}`;
      case 'clear-night':
      case 'mostly-clear-night':
        return `<path d="${MOON_PATH}"/><path d="M46 12v5M43.5 14.5h5" stroke-width="2.2"/>`;
      case 'partly':
        return `<g class="wx-sun">${sunGlyph(22, 22, 6.5)}</g><path d="${CLOUD_PATH}" fill="var(--wx-cloud-fill, rgba(255,255,255,0.08))" transform="translate(6 1)"/>`;
      case 'partly-night':
        return `<path d="M35 28.5a13 13 0 0 1-11-12.8A13 13 0 1 0 35 28.5Z"/><path d="M41 9v4M39 11h4" stroke-width="2"/><path d="${CLOUD_PATH}" fill="var(--wx-cloud-fill, rgba(255,255,255,0.08))" transform="translate(6 2)"/>`;
      case 'cloudy':
        return `<path d="${CLOUD_PATH}" transform="translate(-3 -3) scale(0.94)"/>`;
      case 'fog':
        return `<path d="${CLOUD_PATH}" transform="translate(0 -9)"/><path d="M14 43h36M19 50h27M24 57h17"/>`;
      case 'drizzle':
        return `<path d="${CLOUD_PATH}" transform="translate(0 -9)"/><path d="M24 46v2.5M33 46v2.5M42 46v2.5M28.5 53v2.5M37.5 53v2.5"/>`;
      case 'rain':
        return `<path d="${CLOUD_PATH}" transform="translate(0 -9)"/><path d="M23 46l-2.5 8M33 46l-2.5 8M43 46l-2.5 8"/>`;
      case 'snow':
        return `<path d="${CLOUD_PATH}" transform="translate(0 -9)"/><path d="M24 45v8M20.5 47l7 4M27.5 47l-7 4M42 45v8M38.5 47l7 4M45.5 47l-7 4"/>`;
      case 'storm':
        return `<path d="${CLOUD_PATH}" transform="translate(0 -11)"/><path d="M34 37l-6 11h7l-3 11 11-14h-7l4-8Z" fill="currentColor" stroke="none"/>`;
      case 'cloudy-night':
        return `<path d="${MOON_PATH}" transform="translate(8 -3) scale(0.8)"/><path d="${CLOUD_PATH}" transform="translate(5 3) scale(0.9)"/>`;
      default:
        return `<path d="${CLOUD_PATH}"/>`;
    }
  }

  /* AQI helpers ------------------------------------------------------------ */
  function aqiInfo(value) {
    const aqi = value == null || value === '' ? NaN : Number(value);
    if (!Number.isFinite(aqi)) {
      return {
        value: null,
        label: 'Unavailable',
        color: '#89948e',
        bg: '#eef1ec',
        summary: 'Air quality data is not available for this location right now.'
      };
    }
    const rounded = Math.round(aqi);
    if (rounded <= 50) {
      return { value: rounded, label: 'Good', color: '#2f9c65', bg: '#e8f5ec', summary: 'Fresh, clean air — a lovely time to be outside.' };
    }
    if (rounded <= 100) {
      return { value: rounded, label: 'Moderate', color: '#c58a16', bg: '#fbf3df', summary: 'Air quality is acceptable for most people.' };
    }
    if (rounded <= 150) {
      return {
        value: rounded,
        label: 'Unhealthy for sensitive groups',
        color: '#d9731f',
        bg: '#fcefe2',
        summary: 'Sensitive groups may notice mild effects. Take it a little easier outdoors.'
      };
    }
    if (rounded <= 200) {
      return {
        value: rounded,
        label: 'Unhealthy',
        color: '#d64d43',
        bg: '#fceae7',
        summary: 'Everyone may begin to feel effects. Keep outdoor time short.'
      };
    }
    if (rounded <= 300) {
      return {
        value: rounded,
        label: 'Very unhealthy',
        color: '#9a4bb5',
        bg: '#f3e9f8',
        summary: 'Health alert — avoid strenuous outdoor activity.'
      };
    }
    return {
      value: rounded,
      label: 'Hazardous',
      color: '#8b2d3b',
      bg: '#f6e3e6',
      summary: 'Serious health risk. Stay indoors and keep windows closed if you can.'
    };
  }

  function compass(degrees) {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const numeric = Number(degrees);
    if (!Number.isFinite(numeric)) return '';
    const index = Math.round((((numeric % 360) + 360) % 360) / 22.5) % 16;
    return directions[index];
  }

  window.AerisApi = {
    ENDPOINTS,
    TROY_OUNCE_GRAMS,
    DEFAULT_PREVIEW_LOCATION,
    getWeather,
    getAirQuality,
    searchCities,
    getMetal,
    getUsdInr,
    getMarkets,
    weatherInfo,
    weatherIcon,
    aqiInfo,
    compass
  };
})();
