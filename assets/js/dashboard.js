/* ==========================================================================
   Aeris — Home dashboard
   Live weather, five-day outlook, air quality, gold & silver rates, city
   search and unit toggle. Data flows through window.AerisApi.
   ========================================================================== */
(function () {
  'use strict';

  const Auth = window.Aeris;
  const Api = window.AerisApi;
  const root = document.getElementById('main');
  if (!Auth || !Api || !root || document.body.dataset.page !== 'dashboard') return;

  const $ = (selector, context = document) => context.querySelector(selector);

  const panels = {
    weather: document.getElementById('weatherPanel'),
    aqi: document.getElementById('aqiPanel'),
    forecast: document.getElementById('forecastPanel'),
    metals: document.getElementById('metalsPanel')
  };

  const form = $('#cityForm');
  const input = $('#cityInput');
  const suggestions = $('#citySuggestions');
  const searchButton = $('#citySearchBtn');
  const geoButton = $('#geoBtn');
  const refreshButton = $('#refreshBtn');
  const metaWrap = $('.location-meta');
  const lastUpdated = $('#lastUpdated');

  const AQI_STOPS = [50, 100, 150, 200, 300, 500];
  const AQI_BANDS = ['Good', 'Moderate', 'Sensitive', 'Unhealthy', 'Very unhealthy', 'Hazardous'];

  const state = {
    location: loadLocation(),
    unit: loadUnit(),
    weather: null,
    aqi: null,
    markets: null,
    errors: { weather: '', aqi: '', markets: '' },
    syncedAt: { weather: null, aqi: null, markets: null },
    pending: { weather: false, aqi: false, markets: false },
    suggestions: [],
    activeSuggestion: -1
  };

  let debounceTimer = 0;
  let searchSeq = 0;
  let submitSeq = 0;
  let weatherSeq = 0;
  let aqiSeq = 0;
  let marketsSeq = 0;

  /* Persistence & formatting ----------------------------------------------- */
  function loadLocation() {
    const fallback = Object.assign({}, Api.DEFAULT_PREVIEW_LOCATION);
    const stored = Auth.readStore(localStorage, Auth.STORAGE_KEYS.location);
    if (
      stored &&
      typeof stored === 'object' &&
      typeof stored.name === 'string' &&
      Number.isFinite(Number(stored.latitude)) &&
      Number.isFinite(Number(stored.longitude))
    ) {
      return {
        name: stored.name,
        admin1: stored.admin1 || '',
        country: stored.country || '',
        latitude: Number(stored.latitude),
        longitude: Number(stored.longitude),
        timezone: stored.timezone || ''
      };
    }
    return fallback;
  }

  function loadUnit() {
    const stored = Auth.readStore(localStorage, Auth.STORAGE_KEYS.unit);
    return stored === 'f' ? 'f' : 'c';
  }

  function saveLocation(location) {
    Auth.writeStore(localStorage, Auth.STORAGE_KEYS.location, location);
  }

  function locationKey(location) {
    return `${Number(location.latitude).toFixed(3)},${Number(location.longitude).toFixed(3)}`;
  }

  function currentKey() {
    return locationKey(state.location);
  }

  function formatCoords(latitude, longitude) {
    const lat = `${Math.abs(latitude).toFixed(2)}° ${latitude >= 0 ? 'N' : 'S'}`;
    const lon = `${Math.abs(longitude).toFixed(2)}° ${longitude >= 0 ? 'E' : 'W'}`;
    return `${lat}, ${lon}`;
  }

  function regionLabel(location) {
    return [location.admin1, location.country].filter(Boolean).join(', ') || 'Live conditions';
  }

  function toUnit(celsius) {
    const value = Number(celsius);
    return state.unit === 'f' ? value * 1.8 + 32 : value;
  }

  function temp(celsius) {
    return Math.round(toUnit(celsius));
  }

  function unitLabel() {
    return state.unit === 'f' ? '°F' : '°C';
  }

  function formatReading(value) {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    const numeric = Number(value);
    if (Math.abs(numeric) >= 100) return String(Math.round(numeric));
    return numeric.toFixed(1);
  }

  function formatClock(iso) {
    const match = typeof iso === 'string' ? iso.match(/T(\d{2}:\d{2})/) : null;
    return match ? match[1] : '—';
  }

  function parseIsoDate(iso) {
    const [year, month, day] = String(iso).split('-').map(Number);
    return new Date(year, (month || 1) - 1, day || 1);
  }

  function describeError(error) {
    const raw = String((error && error.message) || error || '').trim();
    if (/timed out/i.test(raw)) return 'The live source took too long to respond. Please try again.';
    if (/status 429/i.test(raw)) return 'The live source is rate-limiting requests. Please wait a moment and try again.';
    if (/status 5\d\d/i.test(raw)) return 'The live source is busy right now. Please try again in a moment.';
    if (/fetch|network|load failed/i.test(raw)) return 'We couldn’t reach the live source. Check your connection and try again.';
    if (/request failed/i.test(raw)) return 'The live source didn’t respond as expected. Please try again.';
    return raw || 'Something interrupted the live update. Please try again.';
  }

  /* Greeting & unit controls ----------------------------------------------- */
  function initGreeting() {
    const hour = new Date().getHours();
    let greeting = 'Good evening';
    if (hour < 5) greeting = 'Good night';
    else if (hour < 12) greeting = 'Good morning';
    else if (hour < 17) greeting = 'Good afternoon';
    else if (hour >= 21) greeting = 'Good night';

    const greetingEl = $('[data-greeting-time]');
    const nameEl = $('[data-greeting-name]');
    const todayEl = $('[data-today]');
    const session = Auth.getSession();

    if (greetingEl) greetingEl.textContent = greeting;
    if (nameEl) nameEl.textContent = session ? Auth.firstName(session.name) : 'explorer';
    if (todayEl) {
      todayEl.textContent = new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      }).format(new Date());
    }
  }

  function syncUnitButtons() {
    document.querySelectorAll('[data-unit]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.unit === state.unit));
    });
  }

  function setUnit(unit) {
    if ((unit !== 'c' && unit !== 'f') || unit === state.unit) return;
    state.unit = unit;
    Auth.writeStore(localStorage, Auth.STORAGE_KEYS.unit, unit);
    syncUnitButtons();
    renderWeather();
    renderForecast();
  }

  function bindControls() {
    document.querySelectorAll('[data-unit]').forEach((button) => {
      button.addEventListener('click', () => setUnit(button.dataset.unit));
    });

    if (refreshButton) {
      refreshButton.addEventListener('click', () => {
        loadWeather();
        loadAqi();
        loadMarkets();
        Auth.toast('Checking the latest weather, air quality and markets…', 'info', 2400);
      });
    }

    root.addEventListener('click', (event) => {
      const retry = event.target.closest('[data-retry]');
      if (!retry) return;
      const kind = retry.dataset.retry;
      if (kind === 'weather') loadWeather();
      if (kind === 'aqi') loadAqi();
      if (kind === 'markets') loadMarkets();
    });
  }

  /* Shared status line ----------------------------------------------------- */
  const clockFormatter = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  function updateMeta() {
    const pending = state.pending.weather || state.pending.aqi || state.pending.markets;

    if (refreshButton) {
      refreshButton.classList.toggle('is-loading', pending);
      refreshButton.disabled = pending;
      refreshButton.setAttribute('aria-busy', String(pending));
    }

    if (!lastUpdated) return;
    if (pending) {
      lastUpdated.textContent = 'Updating live data…';
      if (metaWrap) metaWrap.classList.remove('is-idle');
      return;
    }

    const stamps = Object.values(state.syncedAt).filter(Boolean);
    if (!stamps.length) {
      lastUpdated.textContent = 'Live data unavailable — try Refresh';
      if (metaWrap) metaWrap.classList.add('is-idle');
      return;
    }

    const latest = new Date(Math.max.apply(null, stamps.map((date) => date.getTime())));
    lastUpdated.textContent = `Updated at ${clockFormatter.format(latest)}`;
    if (metaWrap) metaWrap.classList.remove('is-idle');
  }

  /* Shared markup builders ------------------------------------------------- */
  function errorHTML({ dark = false, title, message, kind }) {
    return `<div class="panel-state ${dark ? 'panel-state--dark' : ''}">
      <span class="panel-state-icon" aria-hidden="true">${Auth.icon('alert', 22)}</span>
      <h2>${Auth.escapeHtml(title)}</h2>
      <p>${Auth.escapeHtml(message)}</p>
      <button class="btn ${dark ? 'btn-lime' : 'btn-primary'} btn-sm" type="button" data-retry="${kind}">
        ${Auth.icon('refresh', 16)}Try again
      </button>
    </div>`;
  }

  const CALENDAR_ICON =
    '<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
  const ARROW_UP_RIGHT =
    '<svg class="icon suggestion-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  /* Weather ---------------------------------------------------------------- */
  function weatherSkeletonHTML() {
    return `<div class="wx-inner wx-skeleton" aria-hidden="true">
      <div class="wx-sk-top">
        <span class="skeleton" style="width: 170px; height: 38px; border-radius: 13px"></span>
        <span class="skeleton" style="width: 92px; height: 30px; border-radius: 99px"></span>
      </div>
      <div class="wx-sk-main">
        <span class="skeleton wx-sk-temp"></span>
        <span class="skeleton wx-sk-art"></span>
      </div>
      <div class="wx-sk-metrics">
        <span class="skeleton wx-sk-tile"></span>
        <span class="skeleton wx-sk-tile"></span>
        <span class="skeleton wx-sk-tile"></span>
        <span class="skeleton wx-sk-tile"></span>
      </div>
    </div>`;
  }

  function weatherHTML(data) {
    const location = state.location;
    const current = data.current;
    const today = data.daily[0] || {};
    const info = Api.weatherInfo(current.weatherCode, current.isDay);
    const windDirection = Api.compass(current.windDirection);
    const unitName = state.unit === 'f' ? 'Fahrenheit' : 'Celsius';

    return `<div class="wx-inner">
      <div class="wx-top">
        <div class="wx-place">
          <span class="wx-pin" aria-hidden="true">${Auth.icon('pin', 18)}</span>
          <div class="wx-place-text">
            <strong class="wx-city">${Auth.escapeHtml(location.name)}</strong>
            <span class="wx-region">${Auth.escapeHtml(regionLabel(location))}</span>
          </div>
        </div>
        <span class="live-pill live-pill--glass wx-pill"><span class="live-dot"></span>Live now</span>
      </div>

      <div class="wx-main">
        <div class="wx-reading">
          <p class="wx-temp" aria-label="Temperature ${temp(current.temperature)} degrees ${unitName}">
            <span class="wx-temp-value">${temp(current.temperature)}</span><span class="wx-temp-unit">${unitLabel()}</span>
          </p>
          <p class="wx-desc">
            <strong>${Auth.escapeHtml(info.label)}</strong>
            <span>Feels like ${temp(current.feelsLike)}°</span>
          </p>
        </div>
        <div class="wx-art" role="img" aria-label="${Auth.escapeHtml(info.label)}">
          ${Api.weatherIcon(current.weatherCode, current.isDay)}
        </div>
      </div>

      <dl class="wx-metrics">
        <div class="wx-metric">
          <dt>${Auth.icon('droplet', 15)}Humidity</dt>
          <dd>${Math.round(current.humidity)}%</dd>
        </div>
        <div class="wx-metric">
          <dt>${Auth.icon('wind', 15)}Wind</dt>
          <dd>${Math.round(current.windSpeed)} km/h${windDirection ? ` <span>${windDirection}</span>` : ''}</dd>
        </div>
        <div class="wx-metric">
          <dt>${Auth.icon('sunrise', 15)}Sunrise</dt>
          <dd>${formatClock(today.sunrise)}</dd>
        </div>
        <div class="wx-metric">
          <dt>${Auth.icon('sunset', 15)}Sunset</dt>
          <dd>${formatClock(today.sunset)}</dd>
        </div>
      </dl>
    </div>`;
  }

  function renderWeather() {
    const panel = panels.weather;
    if (!panel) return;
    const entry = state.weather;
    const hasData = Boolean(entry && entry.key === currentKey());

    if (!hasData) {
      panel.innerHTML = state.errors.weather
        ? errorHTML({
            dark: true,
            title: 'Weather is hiding for now',
            message: state.errors.weather,
            kind: 'weather'
          })
        : weatherSkeletonHTML();
      panel.setAttribute('aria-busy', String(!state.errors.weather));
      return;
    }

    panel.innerHTML = weatherHTML(entry.data);
    panel.setAttribute('aria-busy', 'false');
  }

  async function loadWeather() {
    const location = state.location;
    const key = locationKey(location);
    const seq = ++weatherSeq;
    const hadCurrent = Boolean(state.weather && state.weather.key === key);

    state.pending.weather = true;
    state.errors.weather = '';
    if (!hadCurrent) {
      renderWeather();
      renderForecast();
    }
    updateMeta();

    try {
      const data = await Api.getWeather(location.latitude, location.longitude);
      if (seq !== weatherSeq) return;
      state.weather = { key, data };
      state.errors.weather = '';
      state.syncedAt.weather = new Date();
      renderWeather();
      renderForecast();
    } catch (error) {
      if (seq !== weatherSeq) return;
      if (hadCurrent) {
        Auth.toast(`Couldn’t refresh the weather — showing the last reading. ${describeError(error)}`, 'info', 5000);
      } else {
        state.weather = null;
        state.errors.weather = describeError(error);
        state.syncedAt.weather = null;
        renderWeather();
        renderForecast();
      }
    } finally {
      if (seq === weatherSeq) {
        state.pending.weather = false;
        updateMeta();
      }
    }
  }

  /* Forecast --------------------------------------------------------------- */
  function forecastSkeletonHTML() {
    return `<div class="forecast-head">
        <span class="skeleton" style="width: 150px; height: 30px; border-radius: 10px"></span>
        <span class="skeleton" style="width: 96px; height: 28px; border-radius: 99px"></span>
      </div>
      <div class="forecast-skeleton" aria-hidden="true">
        <span class="skeleton"></span>
        <span class="skeleton"></span>
        <span class="skeleton"></span>
        <span class="skeleton"></span>
        <span class="skeleton"></span>
      </div>`;
  }

  const weekdayFormatter = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
  const dayFormatter = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

  function forecastHTML(data) {
    const days = (data.daily || []).slice(0, 5);
    const location = state.location;

    return `<div class="forecast-head">
        <span class="panel-kicker"><span class="kicker-icon">${CALENDAR_ICON}</span>5-day outlook</span>
        <span class="forecast-place">${Auth.escapeHtml(location.name)}</span>
      </div>
      <div class="forecast-list" role="list">
        ${days
          .map((day, index) => {
            const date = parseIsoDate(day.date);
            const info = Api.weatherInfo(day.weatherCode, true);
            const isToday = index === 0;
            return `<article class="forecast-day ${isToday ? 'forecast-day--today' : ''}" role="listitem">
              <span class="forecast-day-name">${isToday ? 'Today' : weekdayFormatter.format(date)}</span>
              <span class="forecast-date">${dayFormatter.format(date)}</span>
              <span class="forecast-icon" role="img" aria-label="${Auth.escapeHtml(info.label)}">${Api.weatherIcon(day.weatherCode, true)}</span>
              <span class="forecast-temps"><strong class="forecast-max">${temp(day.max)}°</strong><span class="forecast-min">${temp(day.min)}°</span></span>
              <span class="forecast-label">${Auth.escapeHtml(info.label)}</span>
            </article>`;
          })
          .join('')}
      </div>`;
  }

  function renderForecast() {
    const panel = panels.forecast;
    if (!panel) return;
    const entry = state.weather;
    const hasData = Boolean(entry && entry.key === currentKey() && entry.data && entry.data.daily.length);

    if (!hasData) {
      panel.innerHTML = state.errors.weather
        ? errorHTML({
            title: 'The outlook is unavailable',
            message: state.errors.weather,
            kind: 'weather'
          })
        : forecastSkeletonHTML();
      panel.setAttribute('aria-busy', String(!state.errors.weather));
      return;
    }

    panel.innerHTML = forecastHTML(entry.data);
    panel.setAttribute('aria-busy', 'false');
  }

  /* Air quality ------------------------------------------------------------ */
  function aqiPosition(value) {
    const numeric = Math.max(0, Number(value) || 0);
    let index = AQI_STOPS.findIndex((stop) => numeric <= stop);
    if (index === -1) index = AQI_STOPS.length - 1;
    const lower = index === 0 ? 0 : AQI_STOPS[index - 1];
    const upper = AQI_STOPS[index];
    const fraction = Math.min(1, Math.max(0, (numeric - lower) / (upper - lower)));
    return {
      index,
      percent: Math.min(98.5, Math.max(1.5, ((index + fraction) / AQI_STOPS.length) * 100))
    };
  }

  function aqiSkeletonHTML() {
    return `<div class="aqi-inner aqi-skeleton" aria-hidden="true">
      <div class="panel-head">
        <span class="skeleton" style="width: 134px; height: 30px; border-radius: 10px"></span>
        <span class="skeleton" style="width: 86px; height: 26px; border-radius: 99px"></span>
      </div>
      <div class="aqi-sk-row">
        <span class="skeleton aqi-sk-value"></span>
        <span class="skeleton aqi-sk-chip"></span>
      </div>
      <span class="skeleton aqi-sk-track"></span>
      <span class="skeleton aqi-sk-line" style="width: 92%"></span>
      <span class="skeleton aqi-sk-line" style="width: 64%; margin-bottom: 18px"></span>
      <div class="aqi-sk-tiles">
        <span class="skeleton"></span>
        <span class="skeleton"></span>
        <span class="skeleton"></span>
        <span class="skeleton"></span>
      </div>
    </div>`;
  }

  function aqiHTML(data) {
    const info = Api.aqiInfo(data.aqi);
    const hasValue = info.value != null;
    const position = hasValue ? aqiPosition(info.value) : null;
    const style = `--aqi-color:${info.color};--aqi-bg:${info.bg};${position ? `--aqi-pos:${position.percent.toFixed(1)}%;` : ''}`;
    const readings = [
      ['PM2.5', data.pm25],
      ['PM10', data.pm10],
      ['Ozone', data.ozone],
      ['NO₂', data.no2]
    ];
    const scaleLabel = hasValue
      ? `Air quality index ${Math.round(info.value)} out of 500, ${info.label}`
      : 'Air quality index unavailable';

    return `<div class="aqi-inner" style="${style}">
      <div class="panel-head">
        <span class="panel-kicker"><span class="kicker-icon">${Auth.icon('leaf', 16)}</span>Air quality</span>
        <span class="live-pill aqi-live"><span class="live-dot"></span>US AQI</span>
      </div>

      <div class="aqi-main">
        <div class="aqi-reading">
          <span class="aqi-value">${hasValue ? Math.round(info.value) : '—'}</span>
          <span class="aqi-chip">${Auth.escapeHtml(info.label)}</span>
        </div>
      </div>

      <div class="aqi-scale" role="img" aria-label="${Auth.escapeHtml(scaleLabel)}">
        <div class="aqi-track">${position ? '<span class="aqi-marker"></span>' : ''}</div>
        <div class="aqi-labels" aria-hidden="true">
          ${AQI_BANDS.map(
            (band, index) => `<span class="${position && position.index === index ? 'is-active' : ''}">${band}</span>`
          ).join('')}
        </div>
      </div>

      <p class="aqi-summary">${Auth.escapeHtml(info.summary)}</p>

      <dl class="aqi-pollutants">
        ${readings
          .map(
            ([label, value]) =>
              `<div><dt>${label}</dt><dd>${formatReading(value)}<small>µg/m³</small></dd></div>`
          )
          .join('')}
      </dl>
    </div>`;
  }

  function renderAqi() {
    const panel = panels.aqi;
    if (!panel) return;
    const entry = state.aqi;
    const hasData = Boolean(entry && entry.key === currentKey());

    if (!hasData) {
      panel.innerHTML = state.errors.aqi
        ? errorHTML({
            title: 'Air quality is out of reach',
            message: state.errors.aqi,
            kind: 'aqi'
          })
        : aqiSkeletonHTML();
      panel.setAttribute('aria-busy', String(!state.errors.aqi));
      return;
    }

    panel.innerHTML = aqiHTML(entry.data);
    panel.setAttribute('aria-busy', 'false');
  }

  async function loadAqi() {
    const location = state.location;
    const key = locationKey(location);
    const seq = ++aqiSeq;
    const hadCurrent = Boolean(state.aqi && state.aqi.key === key);

    state.pending.aqi = true;
    state.errors.aqi = '';
    if (!hadCurrent) renderAqi();
    updateMeta();

    try {
      const data = await Api.getAirQuality(location.latitude, location.longitude);
      if (seq !== aqiSeq) return;
      state.aqi = { key, data };
      state.errors.aqi = '';
      state.syncedAt.aqi = new Date();
      renderAqi();
    } catch (error) {
      if (seq !== aqiSeq) return;
      if (hadCurrent) {
        Auth.toast(`Couldn’t refresh air quality — showing the last reading. ${describeError(error)}`, 'info', 5000);
      } else {
        state.aqi = null;
        state.errors.aqi = describeError(error);
        state.syncedAt.aqi = null;
        renderAqi();
      }
    } finally {
      if (seq === aqiSeq) {
        state.pending.aqi = false;
        updateMeta();
      }
    }
  }

  /* Gold & silver ---------------------------------------------------------- */
  const usdNumber = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const METAL_ICONS = {
    gold: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 11.5h19l3 9h-25l3-9Z"/><path d="M10 20.5v4.5h12v-4.5"/><path d="M11 11.5 12.5 7h7L21 11.5"/><path d="M25.5 4.5v3M24 6h3"/></svg>',
    silver:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="6.4"/><path d="M16 12.6v6.8M13.7 14.5h4.6M13.7 17.5h4.6"/><path d="M8.4 8.4 9.8 7"/></svg>'
  };

  function formatUsd(value) {
    return `$${usdNumber.format(Number(value))}`;
  }

  function formatInr(value, decimals = 0) {
    return `₹${new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(Number(value))}`;
  }

  function metalCardHTML(kind, quote, fx) {
    const isGold = kind === 'gold';
    const name = isGold ? 'Gold' : 'Silver';
    const symbol = isGold ? 'XAU' : 'XAG';
    const purity = isGold ? '24K · 99.9% fine' : '999 · Fine silver';
    const perOz = quote && Number.isFinite(Number(quote.price)) ? Number(quote.price) : null;
    const perGramInr = perOz != null && fx ? (perOz / Api.TROY_OUNCE_GRAMS) * fx : null;
    const headlineInr = perGramInr == null ? null : isGold ? perGramInr * 10 : perGramInr * 1000;
    const headlineLabel = isGold ? 'per 10 g · 24K eq.' : 'per kg · 999';
    const stats = [
      [isGold ? 'Per 10 grams' : 'Per kilogram', headlineInr == null ? '—' : formatInr(headlineInr, 0)],
      ['Per gram', perGramInr == null ? '—' : formatInr(perGramInr, isGold ? 0 : 2)],
      ['USD per ounce', perOz == null ? '—' : formatUsd(perOz)]
    ];

    return `<article class="metal-card metal-card--${kind}" aria-label="Live ${name.toLowerCase()} spot price">
      <div class="metal-head">
        <div class="metal-id">
          <span class="metal-emblem" aria-hidden="true">${METAL_ICONS[kind]}</span>
          <div class="metal-name">
            <h3>${name}<span class="metal-symbol">${symbol}</span></h3>
            <p>${purity}</p>
          </div>
        </div>
        <span class="metal-tag">Spot · USD</span>
      </div>

      <div class="metal-quote">
        <p class="metal-usd">
          <span class="metal-currency">$</span>${perOz == null ? '—' : usdNumber.format(perOz)}<span class="metal-per">/ troy oz</span>
        </p>
        <p class="metal-inr">
          <span>${headlineInr == null ? '—' : formatInr(headlineInr, 0)}</span>
          <small>${headlineLabel}</small>
        </p>
      </div>

      <dl class="metal-stats">
        ${stats.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}
      </dl>

      <p class="metal-note">${
        fx
          ? `Converted at $1 = ₹${fx.toFixed(3)} · ${isGold ? '24K equivalent' : '999 equivalent'} from the spot ounce price.`
          : 'INR conversion is unavailable right now — showing USD spot only.'
      }</p>
    </article>`;
  }

  function metalEmptyHTML(kind) {
    const name = kind === 'gold' ? 'Gold' : 'Silver';
    return `<div class="panel-state metal-empty">
      <span class="panel-state-icon" aria-hidden="true">${Auth.icon('alert', 22)}</span>
      <h2>${name} spot is unavailable</h2>
      <p>The live ${name.toLowerCase()} price couldn’t be loaded right now. Please try again in a moment.</p>
      <button class="btn btn-primary btn-sm" type="button" data-retry="markets">
        ${Auth.icon('refresh', 16)}Try again
      </button>
    </div>`;
  }

  function metalsSkeletonHTML() {
    const card = `<div class="metal-card metal-skeleton" aria-hidden="true">
      <div class="metal-sk-head">
        <span class="skeleton" style="width: 56px; height: 56px; border-radius: 18px"></span>
        <div class="metal-sk-lines">
          <span class="skeleton" style="width: 112px; height: 20px; border-radius: 99px"></span>
          <span class="skeleton" style="width: 148px; height: 12px; border-radius: 99px"></span>
        </div>
      </div>
      <span class="skeleton metal-sk-price"></span>
      <span class="skeleton metal-sk-sub"></span>
      <div class="metal-sk-stats">
        <span class="skeleton"></span>
        <span class="skeleton"></span>
        <span class="skeleton"></span>
      </div>
    </div>`;
    return card + card;
  }

  function metalsHTML(data) {
    const fx = data.usdInr;
    const updated = new Date(data.fetchedAt || Date.now());
    const updatedText = Number.isNaN(updated.getTime()) ? 'just now' : clockFormatter.format(updated);
    const cards = [
      data.gold ? metalCardHTML('gold', data.gold, fx) : metalEmptyHTML('gold'),
      data.silver ? metalCardHTML('silver', data.silver, fx) : metalEmptyHTML('silver')
    ].join('');

    return `${cards}
      <div class="metals-foot">
        <span class="metals-foot-item">${Auth.icon('refresh', 14)}Refreshed at ${updatedText} · $1 = ${fx ? `₹${fx.toFixed(3)}` : '—'}</span>
        <span class="metals-foot-item">Sources: Gold-API spot &amp; ExchangeRate-API · Indicative &amp; delayed</span>
      </div>`;
  }

  function renderMetals() {
    const panel = panels.metals;
    if (!panel) return;
    const entry = state.markets;
    const hasData = Boolean(entry && entry.key === currentKey());

    if (!hasData) {
      panel.innerHTML = state.errors.markets
        ? errorHTML({
            title: 'Metal prices are out of reach',
            message: state.errors.markets,
            kind: 'markets'
          })
        : metalsSkeletonHTML();
      panel.setAttribute('aria-busy', String(!state.errors.markets));
      return;
    }

    panel.innerHTML = metalsHTML(entry.data);
    panel.setAttribute('aria-busy', 'false');
  }

  async function loadMarkets() {
    const location = state.location;
    const key = locationKey(location);
    const seq = ++marketsSeq;
    const hadCurrent = Boolean(state.markets && state.markets.key === key);

    state.pending.markets = true;
    state.errors.markets = '';
    if (!hadCurrent) renderMetals();
    updateMeta();

    try {
      const data = await Api.getMarkets();
      if (seq !== marketsSeq) return;
      state.markets = { key, data };
      state.errors.markets = '';
      state.syncedAt.markets = new Date();
      renderMetals();
    } catch (error) {
      if (seq !== marketsSeq) return;
      if (hadCurrent) {
        Auth.toast(`Couldn’t refresh metal prices — showing the last reading. ${describeError(error)}`, 'info', 5000);
      } else {
        state.markets = null;
        state.errors.markets = describeError(error);
        state.syncedAt.markets = null;
        renderMetals();
      }
    } finally {
      if (seq === marketsSeq) {
        state.pending.markets = false;
        updateMeta();
      }
    }
  }

  /* City search ------------------------------------------------------------ */
  function setSearching(busy) {
    if (!searchButton) return;
    searchButton.classList.toggle('is-loading', busy);
    searchButton.disabled = busy;
    searchButton.setAttribute('aria-busy', String(busy));
  }

  function closeSuggestions() {
    if (!suggestions || !input) return;
    state.suggestions = [];
    state.activeSuggestion = -1;
    suggestions.hidden = true;
    suggestions.innerHTML = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function dismissSuggestions() {
    window.clearTimeout(debounceTimer);
    searchSeq += 1;
    closeSuggestions();
  }

  function updateActiveSuggestion() {
    if (!suggestions || !input) return;
    const options = suggestions.querySelectorAll('.suggestion');
    let active = null;
    options.forEach((option) => {
      const selected = Number(option.dataset.index) === state.activeSuggestion;
      option.setAttribute('aria-selected', String(selected));
      if (selected) active = option;
    });
    if (active) {
      input.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function renderSuggestions(message) {
    if (!suggestions || !input) return;

    if (message) {
      suggestions.innerHTML = `<p class="suggestions-empty">${Auth.escapeHtml(message)}</p>`;
    } else if (!state.suggestions.length) {
      closeSuggestions();
      return;
    } else {
      suggestions.innerHTML = state.suggestions
        .map((place, index) => {
          const detail = [place.admin1, place.country].filter(Boolean).join(' · ') || 'Location';
          return `<button class="suggestion" type="button" role="option" id="city-option-${index}" data-index="${index}" aria-selected="false">
            <span class="suggestion-pin" aria-hidden="true">${Auth.icon('pin', 17)}</span>
            <span class="suggestion-text">
              <strong>${Auth.escapeHtml(place.name)}</strong>
              <span>${Auth.escapeHtml(detail)}</span>
            </span>
            ${ARROW_UP_RIGHT}
          </button>`;
        })
        .join('');
    }

    suggestions.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    updateActiveSuggestion();
  }

  async function runSuggestions(query, seq) {
    try {
      const results = await Api.searchCities(query, 5);
      if (seq !== searchSeq) return;
      state.suggestions = results;
      state.activeSuggestion = -1;
      renderSuggestions(
        results.length ? '' : `No places found for “${query}”. Try another spelling or a nearby city.`
      );
    } catch (error) {
      if (seq !== searchSeq) return;
      state.suggestions = [];
      state.activeSuggestion = -1;
      renderSuggestions('City search is unavailable right now. Please try again.');
    }
  }

  function chooseCity(place) {
    dismissSuggestions();
    setSearching(false);
    if (input) {
      input.value = '';
      input.blur();
    }

    const samePlace =
      Math.abs(Number(place.latitude) - state.location.latitude) < 0.0001 &&
      Math.abs(Number(place.longitude) - state.location.longitude) < 0.0001 &&
      place.name === state.location.name;

    if (samePlace) {
      Auth.toast(`You’re already viewing ${place.name}.`, 'info', 2600);
      return;
    }

    setLocation({
      name: place.name,
      admin1: place.admin1 || '',
      country: place.country || '',
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
      timezone: place.timezone || ''
    });
    Auth.toast(`Showing live conditions for ${place.name}.`, 'success', 2800);
  }

  function bindSearch() {
    if (!form || !input || !suggestions) return;

    input.addEventListener('input', () => {
      window.clearTimeout(debounceTimer);
      submitSeq += 1;
      setSearching(false);
      searchSeq += 1;
      const seq = searchSeq;
      const query = input.value.trim();

      if (query.length < 2) {
        closeSuggestions();
        return;
      }
      debounceTimer = window.setTimeout(() => runSuggestions(query, seq), 280);
    });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!suggestions.hidden) {
          event.preventDefault();
          dismissSuggestions();
        }
        return;
      }

      if (suggestions.hidden || !state.suggestions.length) return;

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const count = state.suggestions.length;
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        if (state.activeSuggestion === -1) {
          state.activeSuggestion = direction === 1 ? 0 : count - 1;
        } else {
          state.activeSuggestion = (state.activeSuggestion + direction + count) % count;
        }
        updateActiveSuggestion();
      }
    });

    suggestions.addEventListener('click', (event) => {
      const option = event.target.closest('.suggestion');
      if (!option) return;
      const place = state.suggestions[Number(option.dataset.index)];
      if (place) chooseCity(place);
    });

    document.addEventListener('pointerdown', (event) => {
      if (suggestions.hidden) return;
      if (event.target.closest('.city-search') || event.target.closest('.suggestions')) return;
      dismissSuggestions();
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      if (!suggestions.hidden && state.activeSuggestion >= 0) {
        const active = state.suggestions[state.activeSuggestion];
        if (active) {
          chooseCity(active);
          return;
        }
      }

      const query = input.value.trim();
      if (query.length < 2) {
        input.focus();
        Auth.toast('Type at least two letters of a city name to search.', 'info', 3400);
        return;
      }

      window.clearTimeout(debounceTimer);
      searchSeq += 1;
      const seq = ++submitSeq;
      closeSuggestions();
      setSearching(true);

      try {
        const results = await Api.searchCities(query, 5);
        if (seq !== submitSeq) return;
        if (!results.length) {
          state.suggestions = [];
          state.activeSuggestion = -1;
          renderSuggestions(`No places found for “${query}”. Try another spelling or a nearby city.`);
          return;
        }
        chooseCity(results[0]);
      } catch (error) {
        if (seq !== submitSeq) return;
        Auth.toast('City search is unavailable right now. Please try again.', 'error', 4200);
      } finally {
        if (seq === submitSeq) setSearching(false);
      }
    });
  }

  /* Keyboard shortcuts ----------------------------------------------------- */
  function bindShortcuts() {
    if (!input) return;
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key !== '/') return;
      const target = event.target;
      const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
      event.preventDefault();
      input.focus();
      input.select();
    });
  }

  /* Geolocation ------------------------------------------------------------ */
  function bindGeolocation() {
    if (!geoButton) return;

    geoButton.addEventListener('click', () => {
      if (!('geolocation' in navigator)) {
        Auth.toast('This browser doesn’t support location access. Search for a city instead.', 'info', 4200);
        return;
      }

      geoButton.disabled = true;
      geoButton.setAttribute('aria-busy', 'true');

      navigator.geolocation.getCurrentPosition(
        (position) => {
          geoButton.disabled = false;
          geoButton.removeAttribute('aria-busy');
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;
          setLocation({
            name: 'Current location',
            admin1: formatCoords(latitude, longitude),
            country: '',
            latitude,
            longitude,
            timezone: ''
          });
          Auth.toast('Location found — loading your local weather.', 'success', 3000);
        },
        (error) => {
          geoButton.disabled = false;
          geoButton.removeAttribute('aria-busy');
          const messages = {
            1: 'Location permission was blocked. Allow it in your browser or search for a city instead.',
            2: 'We couldn’t determine your location just now. Try searching for a city.',
            3: 'Finding your location took too long. Please try again or search for a city.'
          };
          Auth.toast(messages[error.code] || 'Location is unavailable right now. Search for a city instead.', 'info', 5000);
        },
        { enableHighAccuracy: false, timeout: 9000, maximumAge: 300000 }
      );
    });
  }

  /* Location switching & boot ---------------------------------------------- */
  function renderAll() {
    renderWeather();
    renderAqi();
    renderForecast();
    renderMetals();
  }

  function setLocation(location) {
    state.location = location;
    saveLocation(location);
    state.weather = null;
    state.aqi = null;
    state.markets = null;
    state.errors = { weather: '', aqi: '', markets: '' };
    state.syncedAt = { weather: null, aqi: null, markets: null };
    weatherSeq += 1;
    aqiSeq += 1;
    marketsSeq += 1;
    renderAll();
    loadWeather();
    loadAqi();
    loadMarkets();
    updateMeta();
  }

  initGreeting();
  syncUnitButtons();
  bindControls();
  bindSearch();
  bindShortcuts();
  bindGeolocation();
  renderAll();
  loadWeather();
  loadAqi();
  loadMarkets();
  updateMeta();
})();
