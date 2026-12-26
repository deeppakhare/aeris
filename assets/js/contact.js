/* ==========================================================================
   Aeris — Contact page
   Demo socials, copy-to-clipboard email, validated contact form (stored in
   localStorage only) and a tidy single-open FAQ.
   ========================================================================== */
(function () {
  'use strict';

  const Auth = window.Aeris;
  const root = document.getElementById('main');
  if (!Auth || !root || document.body.dataset.page !== 'contact') return;

  const $ = (selector, context = document) => context.querySelector(selector);
  const reduceMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const form = $('#contactForm');
  const nameInput = $('#contactName');
  const emailInput = $('#contactEmail');
  const subjectInput = $('#contactSubject');
  const messageInput = $('#contactMessage');
  const messageCounter = $('#contactCounter');
  const alertBox = $('#contactAlert');
  const submitButton = $('#contactSubmit');
  const successPanel = $('#contactSuccess');
  const successTitle = $('#contactSuccessTitle');
  const successText = $('#contactSuccessText');
  const successRef = $('#contactSuccessRef');
  const againButton = $('#contactAgain');

  const SUBJECT_LABELS = {
    general: 'General question',
    feedback: 'Feedback & ideas',
    partnership: 'Partnership',
    bug: 'Report a bug'
  };

  const MESSAGE_LIMIT = 1000;
  const MAX_STORED = 25;
  let sending = false;

  /* Helpers ----------------------------------------------------------------- */
  function text(value) {
    return String(value == null ? '' : value).trim();
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  }

  function setFieldError(input, message) {
    const field = input.closest('.c-field');
    const error = document.getElementById(`${input.id}Error`);
    if (field) field.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    if (!error) return;
    error.innerHTML = `${Auth.icon('alert', 14)}<span></span>`;
    error.querySelector('span').textContent = message;
    error.hidden = false;
  }

  function clearFieldError(input) {
    const field = input.closest('.c-field');
    const error = document.getElementById(`${input.id}Error`);
    if (field) field.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
    if (error) {
      error.hidden = true;
      error.innerHTML = '';
    }
  }

  function showAlert(message) {
    if (!alertBox) return;
    const label = alertBox.querySelector('span');
    if (label) label.textContent = message;
    alertBox.hidden = false;
  }

  function hideAlert() {
    if (alertBox) alertBox.hidden = true;
  }

  function setBusy(busy) {
    if (!submitButton) return;
    submitButton.classList.toggle('is-loading', busy);
    submitButton.disabled = busy;
    submitButton.setAttribute('aria-busy', String(busy));
  }

  /* Validation -------------------------------------------------------------- */
  function validateName() {
    const value = text(nameInput && nameInput.value);
    if (!value) return 'Enter your full name.';
    if (value.length < 2) return 'Your name needs at least 2 characters.';
    return '';
  }

  function validateEmail() {
    const value = text(emailInput && emailInput.value);
    if (!value) return 'Enter your email address.';
    if (!validEmail(value)) return 'That email doesn’t look right. Try name@example.com.';
    return '';
  }

  function validateSubject() {
    const value = subjectInput ? subjectInput.value : '';
    if (!value) return 'Choose a topic so we can route your note.';
    if (!Object.prototype.hasOwnProperty.call(SUBJECT_LABELS, value)) {
      return 'Pick one of the listed topics.';
    }
    return '';
  }

  function validateMessage() {
    const value = text(messageInput && messageInput.value);
    if (!value) return 'Write a short message before sending.';
    if (value.length < 10) return 'Tell us a little more — at least 10 characters.';
    return '';
  }

  /* Contact form ------------------------------------------------------------ */
  function updateCounter() {
    if (!messageCounter || !messageInput) return;
    const length = messageInput.value.length;
    messageCounter.textContent = `${length} / ${MESSAGE_LIMIT}`;
    messageCounter.classList.toggle('is-near', length >= 850 && length < MESSAGE_LIMIT);
    messageCounter.classList.toggle('is-full', length >= MESSAGE_LIMIT);
  }

  function makeReference(entries) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 8; attempt += 1) {
      let code = '';
      for (let index = 0; index < 6; index += 1) {
        if (window.crypto && window.crypto.getRandomValues) {
          const buffer = new Uint8Array(1);
          window.crypto.getRandomValues(buffer);
          code += alphabet[buffer[0] % alphabet.length];
        } else {
          code += alphabet[Math.floor(Math.random() * alphabet.length)];
        }
      }
      const reference = `AER-${code}`;
      if (!entries.some((entry) => entry && entry.id === reference)) return reference;
    }
    return `AER-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  }

  function showSuccess(record, saved) {
    if (!form || !successPanel) return;

    form.hidden = true;
    successPanel.hidden = false;

    if (successRef) successRef.textContent = record.id;
    if (successTitle) successTitle.textContent = `Thanks, ${Auth.firstName(record.name)}.`;
    if (successText) {
      successText.textContent = saved
        ? `Your note about “${record.subjectLabel}” is saved in this browser. It’s a demo inbox, so nothing is emailed — keep the reference below for this device.`
        : 'This browser blocked local storage, so your note couldn’t be saved — the rest of the form works. Try again in a regular window, or email us directly.';
    }

    if (reduceMotion || !successPanel.scrollIntoView) {
      successTitle.focus();
      return;
    }
    successPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => successTitle.focus({ preventScroll: true }), 220);
  }

  function resetFormView() {
    if (!form || !successPanel) return;
    successPanel.hidden = true;
    form.hidden = false;
    updateCounter();
    if (nameInput) nameInput.focus();
  }

  function bindForm() {
    if (!form || !nameInput || !emailInput || !subjectInput || !messageInput) return;

    const checks = [
      [nameInput, validateName],
      [emailInput, validateEmail],
      [subjectInput, validateSubject],
      [messageInput, validateMessage]
    ];

    // Pre-fill the signed-in member's details when the fields are still empty.
    const session = Auth.getSession();
    if (session) {
      if (!nameInput.value && session.name) nameInput.value = session.name;
      if (!emailInput.value && session.email) emailInput.value = session.email;
    }
    updateCounter();

    checks.forEach(([input, validate]) => {
      const recheck = () => {
        const field = input.closest('.c-field');
        if (!field || !field.classList.contains('is-invalid')) return;
        const message = validate();
        if (message) setFieldError(input, message);
        else clearFieldError(input);
      };
      input.addEventListener('input', () => {
        recheck();
        hideAlert();
      });
      input.addEventListener('change', recheck);
      input.addEventListener('blur', () => {
        const field = input.closest('.c-field');
        if (field && field.classList.contains('is-invalid')) recheck();
      });
    });

    messageInput.addEventListener('input', updateCounter);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (sending) return;

      hideAlert();
      const invalid = [];
      checks.forEach(([input, validate]) => {
        const message = validate();
        if (message) {
          setFieldError(input, message);
          invalid.push(input);
        } else {
          clearFieldError(input);
        }
      });

      if (invalid.length) {
        showAlert(
          invalid.length === 1
            ? 'Almost there — fix the highlighted field and try again.'
            : 'Almost there — fix the highlighted fields and try again.'
        );
        invalid[0].focus();
        return;
      }

      sending = true;
      setBusy(true);

      const record = {
        id: '',
        name: text(nameInput.value),
        email: text(emailInput.value).toLowerCase(),
        subject: subjectInput.value,
        subjectLabel: SUBJECT_LABELS[subjectInput.value] || 'General question',
        message: text(messageInput.value),
        createdAt: new Date().toISOString()
      };

      window.setTimeout(() => {
        const existing = Auth.readStore(localStorage, Auth.STORAGE_KEYS.messages);
        const entries = Array.isArray(existing) ? existing.filter((entry) => entry && typeof entry === 'object') : [];
        record.id = makeReference(entries);
        entries.push(record);
        while (entries.length > MAX_STORED) entries.shift();
        const saved = Auth.writeStore(localStorage, Auth.STORAGE_KEYS.messages, entries);

        sending = false;
        setBusy(false);
        form.reset();
        checks.forEach(([input]) => clearFieldError(input));
        hideAlert();
        updateCounter();
        showSuccess(record, saved);
        Auth.toast(
          saved
            ? `Message saved — reference ${record.id}.`
            : 'Message ready, but this browser blocked local storage.',
          saved ? 'success' : 'info',
          4600
        );
      }, 650);
    });

    if (againButton) againButton.addEventListener('click', resetFormView);
  }

  /* Social links ------------------------------------------------------------ */
  const SOCIAL_META = {
    linkedin: 'Company page & product updates',
    instagram: 'Skies, cities & behind the scenes',
    twitter: 'Market notes & weather in brief'
  };

  const DIAGONAL_ARROW =
    '<svg class="icon contact-social-arrow" width="17" height="17" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M7 17 17 7M8 7h9v9"/></svg>';

  function renderSocials() {
    const mount = $('[data-contact-socials]');
    if (!mount || !Array.isArray(Auth.SOCIALS)) return;

    mount.innerHTML = Auth.SOCIALS.map((social) => {
      const meta = SOCIAL_META[social.id] || 'Say hello on social';
      return `<a class="contact-social contact-social--${Auth.escapeHtml(social.id)}" href="${Auth.escapeHtml(social.url)}" ` +
        `target="_blank" rel="noopener noreferrer" aria-label="${Auth.escapeHtml(social.label)} — ${Auth.escapeHtml(meta)} (demo link, opens in a new tab)">` +
        `<span class="contact-social-icon">${Auth.socialSvg(social.id)}</span>` +
        `<span class="contact-social-text"><strong>${Auth.escapeHtml(social.label)}</strong><span>${Auth.escapeHtml(meta)}</span></span>` +
        `${DIAGONAL_ARROW}</a>`;
    }).join('');
  }

  /* Copy demo email --------------------------------------------------------- */
  async function copyText(value) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (error) {
      /* Fall through to the legacy path. */
    }
    try {
      const scratch = document.createElement('textarea');
      scratch.value = value;
      scratch.setAttribute('readonly', '');
      scratch.style.position = 'fixed';
      scratch.style.top = '-1000px';
      scratch.style.opacity = '0';
      document.body.appendChild(scratch);
      scratch.select();
      const copied = document.execCommand('copy');
      scratch.remove();
      return copied;
    } catch (error) {
      return false;
    }
  }

  function bindCopyEmail() {
    const button = $('#copyEmail');
    if (!button) return;
    const address = button.dataset.email || 'hello@aeris.app';
    const label = button.querySelector('span');
    let timer = 0;

    button.addEventListener('click', async () => {
      const copied = await copyText(address);
      if (!copied) {
        Auth.toast(`Couldn’t copy automatically — select ${address} to copy it.`, 'info', 4200);
        return;
      }
      button.classList.add('is-copied');
      button.setAttribute('aria-label', 'Demo email address copied');
      if (label) label.textContent = 'Copied';
      Auth.toast(`${address} copied to your clipboard.`, 'success', 2600);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.classList.remove('is-copied');
        button.setAttribute('aria-label', 'Copy demo email address');
        if (label) label.textContent = 'Copy';
      }, 2000);
    });
  }

  /* FAQ accordion (one answer open at a time) ------------------------------- */
  function bindFaq() {
    const items = Array.from(document.querySelectorAll('.faq-item'));
    if (items.length < 2) return;

    items.forEach((item) => {
      item.addEventListener('toggle', () => {
        if (!item.open) return;
        items.forEach((other) => {
          if (other !== item && other.open) other.open = false;
        });
      });
    });
  }

  renderSocials();
  bindForm();
  bindCopyEmail();
  bindFaq();
})();
