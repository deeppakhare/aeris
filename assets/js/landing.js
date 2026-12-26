/* ==========================================================================
   Aeris — Landing page live preview
   Hydrates the hero weather card, AQI bento and spot-metal tiles with real
   data from the keyless APIs in api.js.
   ========================================================================== */
(function () {
  'use strict';

  const api = window.AerisApi;
  if (!api) return;

  const location = api.DEFAULT_PREVIEW_LOCATION;
  const usdFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const numberFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

  function setText(selector, value) {
    document.querySelectorAll(selector).forEach((element) => {
      element.textContent = value;
    });
  }

  function formatUsd(value) {
    return Number.isFinite(value) ? usdFormatter.format(value) : '—';
  }

  function setWeatherUnavailable() {
    setText('[data-preview="temp"]', '—');
    setText('[data-preview="condition"]', 'Live data unavailable');
    setText('[data-preview="range"]', 'Check your connection and refresh');
    setText('[data-preview="weather-pill-text"]', 'Offline');
    setText('[data-preview="humidity"]', '—');
    setText('[data-preview="wind"]', '—');
    const iconMount = document.querySelector('[data-preview="icon"]');
    if (iconMount) iconMount.innerHTML = window.Aeris.icon('alert', 56);
    const forecastMount = document.querySelector('[data-preview="forecast"]');
    if (forecastMount) {
      forecastMount.innerHTML = '<p class="bento-empty">The five-day outlook is taking a breather. Please try again shortly.</p>';
    }
  }

  function renderWeather(weather) {
    const current = weather.current;
    const info = api.weatherInfo(current.weatherCode, current.isDay);
    const today = weather.daily[0] || {};

    setText('[data-preview="location"]', location.name);
    setText('[data-preview="region"]', [location.admin1, location.country].filter(Boolean).join(', '));
    setText('[data-preview="temp"]', String(Math.round(current.temperature)));
    setText('[data-preview="condition"]', info.label);
    setText('[data-preview="range"]', `H ${Math.round(today.max)}°  ·  L ${Math.round(today.min)}°`);
    setText('[data-preview="humidity"]', `${Math.round(current.humidity)}%`);
    setText('[data-preview="wind"]', `${Math.round(current.windSpeed)} km/h ${api.compass(current.windDirection)}`);
    setText('[data-preview="weather-pill-text"]', 'Live');

    const iconMount = document.querySelector('[data-preview="icon"]');
    if (iconMount) iconMount.innerHTML = api.weatherIcon(current.weatherCode, current.isDay);

    const forecastMount = document.querySelector('[data-preview="forecast"]');
    if (forecastMount) {
      const weekdayFormatter = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
      forecastMount.innerHTML = weather.daily
        .slice(0, 5)
        .map((day, index) => {
          const date = new Date(`${day.date}T12:00:00`);
          const name = index === 0 ? 'Today' : weekdayFormatter.format(date);
          return (
            `<div class="bf-day${index === 0 ? ' is-today' : ''}">` +
            `<span class="bf-name">${window.Aeris.escapeHtml(name)}</span>` +
            `<span class="bf-icon">${api.weatherIcon(day.weatherCode, true)}</span>` +
            `<span class="bf-temp">${Math.round(day.max)}°<span>${Math.round(day.min)}°</span></span>` +
            '</div>'
          );
        })
        .join('');
    }
  }

  function renderAirQuality(air) {
    const info = api.aqiInfo(air.aqi);
    const value = info.value;
    setText('[data-preview="aqi"]', value == null ? '—' : String(value));
    setText('[data-preview="aqi-label"]', info.label);
    setText('[data-preview="pm25"]', air.pm25 == null ? '—' : `${numberFormatter.format(air.pm25)} µg/m³`);
    setText('[data-preview="pm10"]', air.pm10 == null ? '—' : `${numberFormatter.format(air.pm10)} µg/m³`);

    const gauge = document.querySelector('[data-preview="aqi-gauge"]');
    if (gauge) {
      const filled = value == null ? 0 : Math.max(0, Math.min(100, value / 3));
      gauge.style.strokeDasharray = `${filled} 100`;
      gauge.style.stroke = info.color;
    }
    document.querySelectorAll('[data-preview="aqi-label"]').forEach((element) => {
      element.style.color = info.color;
    });
  }

  function setAirQualityUnavailable() {
    setText('[data-preview="aqi"]', '—');
    setText('[data-preview="aqi-label"]', 'Unavailable');
    setText('[data-preview="pm25"]', '—');
    setText('[data-preview="pm10"]', '—');
  }

  function renderMarkets(markets) {
    const gold = markets.gold ? formatUsd(markets.gold.price) : '—';
    const silver = markets.silver ? formatUsd(markets.silver.price) : '—';
    setText('[data-preview="gold"]', gold);
    setText('[data-preview="silver"]', silver);
    setText('[data-preview="bento-gold"]', gold);
    setText('[data-preview="bento-silver"]', silver);
    setText('[data-preview="market-note"]', 'Live spot · USD / troy oz');
  }

  function setMarketsUnavailable() {
    ['gold', 'silver', 'bento-gold', 'bento-silver'].forEach((key) => setText(`[data-preview="${key}"]`, '—'));
    setText('[data-preview="market-note"]', 'Markets are unavailable right now');
  }

  async function loadPreview() {
    const tasks = [
      api.getWeather(location.latitude, location.longitude).then(renderWeather).catch(setWeatherUnavailable),
      api.getAirQuality(location.latitude, location.longitude).then(renderAirQuality).catch(setAirQualityUnavailable),
      api.getMarkets().then(renderMarkets).catch(setMarketsUnavailable)
    ];
    await Promise.allSettled(tasks);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadPreview, { once: true });
  } else {
    loadPreview();
  }
})();
