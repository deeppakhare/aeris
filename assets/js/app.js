/* ==========================================================================
   Aeris — Shared UI behaviour
   Navigation, auth state, clocks, toasts, footer and small helpers.
   ========================================================================== */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  const STORAGE_KEYS = {
    session: 'aeris.session.v1',
    users: 'aeris.users.v1',
    flash: 'aeris.flash.v1',
    newsletter: 'aeris.newsletter.v1',
    messages: 'aeris.messages.v1',
    location: 'aeris.location.v1',
    unit: 'aeris.unit.v1'
  };

  /* Inline icon set (24px grid, stroke based) ----------------------------- */
  const ICONS = {
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'arrow-up-right': '<path d="M7 17 17 7M8 7h9v9"/>',
    'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
    pin: '<path d="M20 10.4c0 5.2-8 11.6-8 11.6S4 15.6 4 10.4a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10.2" r="2.8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/>',
    locate: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.7-4L3 9M4 13a8 8 0 0 0 14.7 4L21 15"/><path d="M3 4v5h5M21 20v-5h-5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="m3 3 18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.2 3.8M6.3 6.9C3.9 8.6 2.5 12 2.5 12S6 18 12 18c1.2 0 2.3-.2 3.3-.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16.2v.2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.2"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.2 12.3 2.6 2.6 5-5.4"/>',
    send: '<path d="m21 3-9.5 18-2.3-7.2L2 11.5 21 3Z"/><path d="M9.2 13.8 21 3"/>',
    wind: '<path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5"/>',
    droplet: '<path d="M12 3.5S6.5 9.4 6.5 14a5.5 5.5 0 0 0 11 0c0-4.6-5.5-10.5-5.5-10.5Z"/>',
    leaf: '<path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14Z"/><path d="M5 19c3-5 6-8 10-10"/>',
    shield: '<path d="M12 3 5 6v5c0 4.6 3 8 7 10 4-2 7-5.4 7-10V6l-7-3Z"/><path d="m9 12 2.2 2.2L15 10"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    lock: '<rect x="4.5" y="10" width="15" height="10" rx="3"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
    'sunrise': '<path d="M12 3v4M5.6 8.6 7 10M18.4 8.6 17 10M2.5 18h19M5 18a7 7 0 0 1 14 0M8 22h8"/>',
    'sunset': '<path d="M12 7V3M5.6 10 7 8.4M18.4 10 17 8.4M2.5 18h19M5 18a7 7 0 0 1 14 0M8 22h8"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    message: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1.4-4.5A8.5 8.5 0 1 1 20.5 11.5Z"/>'
  };

  function icon(name, size = 20, className = '') {
    const body = ICONS[name] || '';
    return (
      `<svg class="icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" ` +
      `stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`
    );
  }

  /* Small helpers --------------------------------------------------------- */
  const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || 'there';
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'A';
    const first = parts[0][0] || '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase();
  }

  function readStore(store, key) {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function writeStore(store, key, value) {
    try {
      store.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function removeStore(store, key) {
    try {
      store.removeItem(key);
    } catch (error) {
      /* Storage can be unavailable in private browsing; the UI still works. */
    }
  }

  /* Auth state (demo only — lives entirely in this browser) ---------------- */
  function getSession() {
    const session = readStore(sessionStorage, STORAGE_KEYS.session) || readStore(localStorage, STORAGE_KEYS.session);
    if (session && typeof session === 'object' && session.email) return session;
    return null;
  }

  function clearSession() {
    removeStore(sessionStorage, STORAGE_KEYS.session);
    removeStore(localStorage, STORAGE_KEYS.session);
  }

  function login(user, remember = true) {
    const session = {
      name: user.name || 'Aeris member',
      email: user.email,
      signedInAt: new Date().toISOString()
    };
    clearSession();
    writeStore(remember ? localStorage : sessionStorage, STORAGE_KEYS.session, session);
    renderAuthState();
    return session;
  }

  function renderAuthState() {
    const session = getSession();
    document.querySelectorAll('[data-guest-actions]').forEach((element) => {
      element.hidden = Boolean(session);
    });
    document.querySelectorAll('[data-user-actions]').forEach((element) => {
      element.hidden = !session;
    });
    if (!session) return;
    document.querySelectorAll('[data-user-name]').forEach((element) => {
      element.textContent = firstName(session.name);
    });
    document.querySelectorAll('[data-user-initials]').forEach((element) => {
      element.textContent = initials(session.name);
    });
  }

  /* Toasts ---------------------------------------------------------------- */
  let toastRegion = null;

  function getToastRegion() {
    if (toastRegion && document.body.contains(toastRegion)) return toastRegion;
    toastRegion = document.querySelector('.toast-region');
    if (!toastRegion) {
      toastRegion = document.createElement('div');
      toastRegion.className = 'toast-region';
      toastRegion.setAttribute('role', 'status');
      toastRegion.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastRegion);
    }
    return toastRegion;
  }

  function toast(message, type = 'success', duration = 5200) {
    const region = getToastRegion();
    while (region.children.length >= 3) region.firstElementChild.remove();

    const item = document.createElement('div');
    item.className = `toast toast--${type}`;

    const iconName = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check-circle';
    const iconWrap = document.createElement('span');
    iconWrap.className = 'toast-icon';
    iconWrap.innerHTML = icon(iconName, 19);

    const text = document.createElement('span');
    text.className = 'toast-message';
    text.textContent = message;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast-close';
    close.setAttribute('aria-label', 'Dismiss notification');
    close.innerHTML = icon('close', 15);

    const dismiss = () => {
      if (item.classList.contains('is-leaving')) return;
      item.classList.add('is-leaving');
      window.setTimeout(() => item.remove(), 320);
    };

    close.addEventListener('click', dismiss);
    item.append(iconWrap, text, close);
    region.appendChild(item);
    window.setTimeout(dismiss, duration);
  }

  /* Flash messages survive a page redirect (sign up → dashboard, etc.) ---- */
  function flash(message, type = 'success') {
    writeStore(sessionStorage, STORAGE_KEYS.flash, { message, type });
  }

  function consumeFlash() {
    const payload = readStore(sessionStorage, STORAGE_KEYS.flash);
    removeStore(sessionStorage, STORAGE_KEYS.flash);
    if (payload && payload.message) toast(payload.message, payload.type || 'success');
  }

  /* Navigation & header --------------------------------------------------- */
  function initNavigation() {
    const page = document.body.dataset.page;
    document.querySelectorAll('.nav-links a[data-nav]').forEach((link) => {
      if (page && link.dataset.nav === page) link.setAttribute('aria-current', 'page');
    });

    const header = document.querySelector('[data-header]');
    const toggle = document.querySelector('[data-nav-toggle]');
    if (header && toggle) {
      const setOpen = (open) => {
        header.classList.toggle('nav-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      };

      toggle.addEventListener('click', () => setOpen(!header.classList.contains('nav-open')));
      header.querySelectorAll('.nav-links a').forEach((link) => {
        link.addEventListener('click', () => setOpen(false));
      });
      document.addEventListener('click', (event) => {
        if (header.classList.contains('nav-open') && !header.contains(event.target)) setOpen(false);
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && header.classList.contains('nav-open')) {
          setOpen(false);
          toggle.focus();
        }
      });
      window.addEventListener('resize', () => {
        if (window.innerWidth > 960) setOpen(false);
      });
    }

    const onScroll = () => {
      if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    document.addEventListener('click', (event) => {
      const signout = event.target.closest('[data-signout]');
      if (!signout) return;
      event.preventDefault();
      clearSession();
      flash("You've been signed out. See you soon.", 'info');
      window.location.href = 'index.html';
    });
  }

  /* Footer (rendered once from a single source of truth) ------------------- */
  const SOCIALS = [
    { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/' },
    { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/' },
    { id: 'twitter', label: 'Twitter', url: 'https://twitter.com/' }
  ];

  const SOCIAL_PATHS = {
    linkedin:
      '<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/>',
    instagram:
      '<path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zm0 10.162a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/>',
    twitter:
      '<path d="M23.953 4.57a10 10 0 0 1-2.825.775 4.958 4.958 0 0 0 2.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 0 0-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 0 0-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 0 1-2.228-.616v.06a4.923 4.923 0 0 0 3.946 4.827 4.996 4.996 0 0 1-2.212.085 4.936 4.936 0 0 0 4.604 3.417 9.867 9.867 0 0 1-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 0 0 7.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0 0 24 4.59z"/>'
  };

  function socialSvg(id) {
    return (
      `<svg class="social-glyph" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">` +
      `${SOCIAL_PATHS[id] || ''}</svg>`
    );
  }

  function brandMark(className = 'brand-mark') {
    return (
      `<svg class="${className}" viewBox="0 0 40 40" aria-hidden="true">` +
      '<rect width="40" height="40" rx="12" fill="#0E2A23"/>' +
      '<circle cx="27.5" cy="12.5" r="4.5" fill="#C8F169"/>' +
      '<path d="M8 25c3.2-2.6 6.2-2.6 9.4 0s6.2 2.6 9.4 0 5-2 7.2-.9" fill="none" stroke="#F4F1E8" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M8 31c3.2-2.6 6.2-2.6 9.4 0s6.2 2.6 9.4 0" fill="none" stroke="#C8F169" stroke-width="2.4" stroke-linecap="round"/>' +
      '</svg>'
    );
  }

  function renderFooter() {
    const mount = document.querySelector('[data-footer]');
    if (!mount) return;

    const socials = SOCIALS.map(
      (social) =>
        `<a class="social-link" href="${social.url}" target="_blank" rel="noopener noreferrer" ` +
        `aria-label="${social.label} (demo link)" title="${social.label}">${socialSvg(social.id)}</a>`
    ).join('');

    mount.innerHTML = `
      <div class="container">
        <div class="footer-top">
          <div class="footer-brand">
            <a class="brand" href="index.html" aria-label="Aeris home">
              ${brandMark()}
              <span class="brand-word">Aeris<span>.</span></span>
            </a>
            <p>Weather outside, wealth in motion. Aeris brings live forecasts, air quality, world clocks and precious-metal spot prices into one calm view.</p>
            <div class="social-row">${socials}</div>
          </div>
          <div class="footer-col">
            <h3>Explore</h3>
            <ul>
              <li><a href="index.html">Home</a></li>
              <li><a href="home.html">Live dashboard</a></li>
              <li><a href="login.html">Sign in</a></li>
              <li><a href="signup.html">Create account</a></li>
              <li><a href="contact.html">Contact</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h3>Live modules</h3>
            <ul>
              <li><a href="home.html#weatherPanel">Weather &amp; forecast</a></li>
              <li><a href="home.html#aqiPanel">Air quality</a></li>
              <li><a href="home.html#clockPanel">World clock</a></li>
              <li><a href="home.html#metals">Gold &amp; silver rates</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h3>The Sunday brief</h3>
            <p class="footer-note" style="margin: 0 0 16px; font-size: 0.88rem; color: rgba(255, 253, 248, 0.62);">One thoughtful note on markets, weather and calmer mornings.</p>
            <form class="footer-form" data-newsletter>
              <label class="sr-only" for="newsletter-email">Email address</label>
              <input id="newsletter-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>
              <button type="submit" class="icon-btn" aria-label="Subscribe to the Sunday brief">${icon('arrow-right', 18)}</button>
            </form>
            <p class="footer-note">Demo only — no emails are sent.</p>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} Aeris Labs. Crafted as a frontend demo. · <a class="footer-source-link" href="https://github.com/deeppakhare/aeris" target="_blank" rel="noopener noreferrer">Source on GitHub${icon('arrow-up-right', 13)}</a></span>
          <span><span class="live-dot" aria-hidden="true"></span>Market data is indicative &amp; delayed · <a class="footer-source-link footer-top-link" href="#top">Back to top${icon('arrow-up', 13)}</a></span>
        </div>
      </div>`;
  }

  function initNewsletter() {
    const form = document.querySelector('[data-newsletter]');
    if (!form) return;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = form.querySelector('input[type="email"]');
      if (!input || !input.value.trim() || !input.checkValidity()) {
        if (input) input.reportValidity();
        return;
      }
      writeStore(localStorage, STORAGE_KEYS.newsletter, {
        email: input.value.trim(),
        subscribedAt: new Date().toISOString()
      });
      input.value = '';
      toast("You're on the list! This is a demo, so no emails will be sent.", 'success');
    });
  }

  /* Live clocks ----------------------------------------------------------- */
  const clockFormatters = {
    time: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }),
    dateLong: new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    dateShort: new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
    worldCache: new Map()
  };

  function worldFormatter(timeZone) {
    if (!clockFormatters.worldCache.has(timeZone)) {
      clockFormatters.worldCache.set(
        timeZone,
        new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      );
    }
    return clockFormatters.worldCache.get(timeZone);
  }

  function initClocks() {
    const timeEls = Array.from(document.querySelectorAll('[data-local-time]'));
    const dateEls = Array.from(document.querySelectorAll('[data-local-date]'));
    const worldEls = Array.from(document.querySelectorAll('[data-world-time]'));
    const zoneEls = Array.from(document.querySelectorAll('[data-local-zone]'));
    if (!timeEls.length && !dateEls.length && !worldEls.length) return;

    let localZone = 'Local time';
    try {
      localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || localZone;
    } catch (error) {
      /* Keep the friendly fallback label. */
    }
    zoneEls.forEach((element) => {
      element.textContent = localZone.replace(/_/g, ' ');
    });

    const tick = () => {
      const now = new Date();
      const timeText = clockFormatters.time.format(now);
      timeEls.forEach((element) => {
        element.textContent = timeText;
      });
      dateEls.forEach((element) => {
        const format = element.dataset.dateFormat === 'short' ? 'dateShort' : 'dateLong';
        element.textContent = clockFormatters[format].format(now);
      });
      worldEls.forEach((element) => {
        const zone = element.dataset.timezone;
        if (!zone) return;
        try {
          element.textContent = worldFormatter(zone).format(now);
        } catch (error) {
          element.textContent = '—';
        }
      });
    };

    tick();
    window.setInterval(tick, 1000);
  }

  /* Reveal on scroll ------------------------------------------------------ */
  function initReveal() {
    const elements = Array.from(document.querySelectorAll('.reveal'));
    if (!elements.length) return;
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' }
    );
    elements.forEach((element) => observer.observe(element));
  }

  /* Initialise ------------------------------------------------------------ */
  renderFooter();
  initNavigation();
  renderAuthState();
  initClocks();
  initNewsletter();
  initReveal();
  consumeFlash();

  window.Aeris = {
    STORAGE_KEYS,
    icon,
    toast,
    flash,
    getSession,
    login,
    logout: clearSession,
    renderAuthState,
    escapeHtml,
    firstName,
    initials,
    readStore,
    writeStore,
    removeStore,
    brandMark,
    socialSvg,
    SOCIALS
  };
})();
