/* ==========================================================================
   Aeris — Authentication (demo only, browser-side)
   Sign-in validates against a built-in demo account or accounts created on
   this device. Nothing is sent to a server.
   ========================================================================== */
(function () {
  'use strict';

  const Auth = window.Aeris;
  if (!Auth) return;

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const MIN_PASSWORD_LENGTH = 8;
  const DEMO_ACCOUNT = {
    name: 'Aarav Mehta',
    email: 'demo@aeris.app',
    password: 'Aeris@123'
  };

  function $(selector, root = document) {
    return root.querySelector(selector);
  }

  function getUsers() {
    const stored = Auth.readStore(localStorage, Auth.STORAGE_KEYS.users);
    return Array.isArray(stored) ? stored : [];
  }

  function saveUsers(users) {
    return Auth.writeStore(localStorage, Auth.STORAGE_KEYS.users, users);
  }

  /* Field-level validation helpers ---------------------------------------- */
  function setFieldError(input, message) {
    const field = input.closest('.field');
    if (!field) return;
    field.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    const error = field.querySelector('.field-error');
    if (!error) return;
    error.innerHTML = `${Auth.icon('alert', 14)}<span></span>`;
    error.querySelector('span').textContent = message;
    error.hidden = false;
  }

  function clearFieldError(input) {
    const field = input.closest('.field');
    if (!field) return;
    field.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
    const error = field.querySelector('.field-error');
    if (error) {
      error.hidden = true;
      error.textContent = '';
    }
  }

  function clearFormErrors(form) {
    form.querySelectorAll('.field.is-invalid').forEach((field) => field.classList.remove('is-invalid'));
    form.querySelectorAll('[aria-invalid="true"]').forEach((input) => input.removeAttribute('aria-invalid'));
    form.querySelectorAll('.field-error').forEach((error) => {
      error.hidden = true;
      error.textContent = '';
    });
  }

  function focusFirstInvalid(form) {
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) invalid.focus();
  }

  function setLoading(button, loading, loadingLabel) {
    button.classList.toggle('is-loading', loading);
    button.disabled = loading;
    button.setAttribute('aria-busy', String(loading));
    const label = button.querySelector('.btn-label');
    if (!label) return;
    if (loading) {
      button.dataset.idleLabel = label.textContent;
      if (loadingLabel) label.textContent = loadingLabel;
    } else if (button.dataset.idleLabel) {
      label.textContent = button.dataset.idleLabel;
    }
  }

  function getNextUrl() {
    const next = new URLSearchParams(window.location.search).get('next');
    const allowed = ['home.html', 'contact.html'];
    return allowed.includes(next) ? next : 'home.html';
  }

  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((button) => {
      const target = document.getElementById(button.getAttribute('aria-controls') || '');
      if (!target) return;
      button.addEventListener('click', () => {
        const show = target.type === 'password';
        target.type = show ? 'text' : 'password';
        button.setAttribute('aria-pressed', String(show));
        button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        target.focus({ preventScroll: true });
      });
    });
  }

  function initCapsLockHints() {
    document.querySelectorAll('input[type="password"]').forEach((input) => {
      const wrap = input.closest('.input-wrap');
      if (!wrap) return;

      const hint = document.createElement('p');
      hint.className = 'caps-hint';
      hint.setAttribute('role', 'status');
      hint.textContent = 'Caps Lock is on — passwords are case-sensitive.';
      hint.hidden = true;
      wrap.insertAdjacentElement('afterend', hint);

      const update = (event) => {
        if (typeof event.getModifierState !== 'function') return;
        hint.hidden = !event.getModifierState('CapsLock');
      };

      input.addEventListener('keydown', update);
      input.addEventListener('keyup', update);
      input.addEventListener('blur', () => {
        hint.hidden = true;
      });
    });
  }

  /* Sign in ---------------------------------------------------------------- */
  function initLogin() {
    const form = $('#loginForm');
    if (!form) return;

    const email = $('#loginEmail');
    const password = $('#loginPassword');
    const remember = $('#rememberMe');
    const submit = $('#loginSubmit');
    const alertBox = $('#loginAlert');
    const alertText = alertBox ? alertBox.querySelector('span') : null;

    function hideAlert() {
      if (alertBox) alertBox.hidden = true;
    }

    function showAlert(message) {
      if (!alertBox || !alertText) return;
      alertText.textContent = message;
      alertBox.hidden = false;
    }

    function validateEmail() {
      const value = email.value.trim();
      if (!value) {
        setFieldError(email, 'Enter your email address.');
        return false;
      }
      if (!EMAIL_PATTERN.test(value)) {
        setFieldError(email, 'That email doesn’t look right. Try name@example.com.');
        return false;
      }
      clearFieldError(email);
      return true;
    }

    function validatePassword() {
      const value = password.value;
      if (!value) {
        setFieldError(password, 'Enter your password.');
        return false;
      }
      if (value.length < MIN_PASSWORD_LENGTH) {
        setFieldError(password, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        return false;
      }
      clearFieldError(password);
      return true;
    }

    /* If a session already exists, offer a shortcut without blocking a switch. */
    const existing = Auth.getSession();
    const signedInNote = $('#alreadySignedIn');
    if (existing && signedInNote) {
      const nameEl = $('#signedInName', signedInNote);
      if (nameEl) nameEl.textContent = existing.name;
      signedInNote.hidden = false;
    }

    const fillDemo = $('#fillDemo');
    if (fillDemo) {
      fillDemo.addEventListener('click', () => {
        clearFormErrors(form);
        hideAlert();
        email.value = DEMO_ACCOUNT.email;
        password.value = DEMO_ACCOUNT.password;
        submit.focus();
        Auth.toast('Demo credentials filled — press “Sign in to Aeris”.', 'info', 3600);
      });
    }

    const forgot = $('#forgotPassword');
    if (forgot) {
      forgot.addEventListener('click', () => {
        Auth.toast('Password reset isn’t connected in this demo. Use the demo account or create a new one.', 'info', 5200);
      });
    }

    [email, password].forEach((input) => {
      input.addEventListener('input', () => {
        clearFieldError(input);
        hideAlert();
      });
    });

    email.addEventListener('blur', () => {
      if (email.value.trim()) validateEmail();
    });
    password.addEventListener('blur', () => {
      if (password.value) validatePassword();
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const emailOk = validateEmail();
      const passwordOk = validatePassword();
      if (!emailOk || !passwordOk) {
        focusFirstInvalid(form);
        return;
      }

      hideAlert();
      setLoading(submit, true, 'Signing you in…');

      window.setTimeout(() => {
        const normalizedEmail = email.value.trim().toLowerCase();
        const candidates = [
          { name: DEMO_ACCOUNT.name, email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
          ...getUsers()
        ];
        const account = candidates.find(
          (candidate) =>
            String(candidate.email || '').toLowerCase() === normalizedEmail && candidate.password === password.value
        );

        if (!account) {
          setLoading(submit, false);
          showAlert('We couldn’t match those details. Check your email and password, or use the demo account above.');
          password.focus();
          password.select();
          return;
        }

        Auth.login({ name: account.name, email: account.email }, remember.checked);
        Auth.flash(`Welcome back, ${Auth.firstName(account.name)}. Your live overview is ready.`, 'success');
        window.location.href = getNextUrl();
      }, 520);
    });
  }

  /* Sign up ---------------------------------------------------------------- */
  function initSignup() {
    const form = $('#signupForm');
    if (!form) return;

    const nameInput = $('#signupName');
    const email = $('#signupEmail');
    const password = $('#signupPassword');
    const confirm = $('#signupConfirm');
    const terms = $('#signupTerms');
    const submit = $('#signupSubmit');
    const alertBox = $('#signupAlert');
    const alertText = alertBox ? alertBox.querySelector('span') : null;
    const strength = $('#passwordStrength');
    const strengthLabel = $('#passwordStrengthLabel');
    const ruleItems = Array.from(form.querySelectorAll('.password-rules li'));

    function hideAlert() {
      if (alertBox) alertBox.hidden = true;
    }

    function showAlert(message) {
      if (!alertBox || !alertText) return;
      alertText.textContent = message;
      alertBox.hidden = false;
    }

    function passwordChecks(value) {
      return {
        length: value.length >= MIN_PASSWORD_LENGTH,
        case: /[a-z]/.test(value) && /[A-Z]/.test(value),
        number: /\d/.test(value)
      };
    }

    function updateStrength() {
      const value = password.value;
      const checks = passwordChecks(value);
      const metCount = [checks.length, checks.case, checks.number].filter(Boolean).length;
      const hasBonus = value.length >= 12 || /[^A-Za-z0-9]/.test(value);
      let score = 0;
      if (value) {
        if (metCount <= 1) score = 1;
        else if (metCount === 2) score = 2;
        else score = hasBonus ? 4 : 3;
      }
      const labels = ['Not set', 'Weak', 'Fair', 'Good', 'Strong'];
      if (strength) strength.dataset.score = String(score);
      if (strengthLabel) strengthLabel.textContent = labels[score];
      ruleItems.forEach((item) => {
        item.classList.toggle('is-met', Boolean(checks[item.dataset.rule]));
      });
    }

    function validateName() {
      const value = nameInput.value.trim();
      if (!value) {
        setFieldError(nameInput, 'Enter your full name.');
        return false;
      }
      if (value.length < 2) {
        setFieldError(nameInput, 'Your name needs at least 2 characters.');
        return false;
      }
      clearFieldError(nameInput);
      return true;
    }

    function validateEmail() {
      const value = email.value.trim();
      if (!value) {
        setFieldError(email, 'Enter your email address.');
        return false;
      }
      if (!EMAIL_PATTERN.test(value)) {
        setFieldError(email, 'That email doesn’t look right. Try name@example.com.');
        return false;
      }
      clearFieldError(email);
      return true;
    }

    function emailAlreadyExists(normalizedEmail) {
      if (normalizedEmail === DEMO_ACCOUNT.email.toLowerCase()) return true;
      return getUsers().some((user) => String(user.email || '').toLowerCase() === normalizedEmail);
    }

    function validatePassword() {
      const value = password.value;
      const checks = passwordChecks(value);
      if (!value) {
        setFieldError(password, 'Create a password for your account.');
        return false;
      }
      if (!checks.length) {
        setFieldError(password, `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
        return false;
      }
      if (!checks.case) {
        setFieldError(password, 'Include both uppercase and lowercase letters.');
        return false;
      }
      if (!checks.number) {
        setFieldError(password, 'Add at least one number to your password.');
        return false;
      }
      clearFieldError(password);
      return true;
    }

    function validateConfirm() {
      if (!confirm.value) {
        setFieldError(confirm, 'Re-enter your password to confirm it.');
        return false;
      }
      if (confirm.value !== password.value) {
        setFieldError(confirm, 'Passwords don’t match yet. Try again.');
        return false;
      }
      clearFieldError(confirm);
      return true;
    }

    function validateTerms() {
      if (!terms.checked) {
        setFieldError(terms, 'Please accept the demo terms to continue.');
        return false;
      }
      clearFieldError(terms);
      return true;
    }

    nameInput.addEventListener('input', () => {
      clearFieldError(nameInput);
      hideAlert();
    });
    nameInput.addEventListener('blur', () => {
      if (nameInput.value.trim()) validateName();
    });

    email.addEventListener('input', () => {
      clearFieldError(email);
      hideAlert();
    });
    email.addEventListener('blur', () => {
      if (email.value.trim()) validateEmail();
    });

    password.addEventListener('input', () => {
      updateStrength();
      clearFieldError(password);
      hideAlert();
      if (confirm.value) validateConfirm();
    });
    password.addEventListener('blur', () => {
      if (password.value) validatePassword();
    });

    confirm.addEventListener('input', () => {
      clearFieldError(confirm);
      hideAlert();
    });
    confirm.addEventListener('blur', () => {
      if (confirm.value) validateConfirm();
    });

    terms.addEventListener('change', () => {
      if (terms.checked) clearFieldError(terms);
      hideAlert();
    });

    updateStrength();

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const valid = [
        validateName(),
        validateEmail(),
        validatePassword(),
        validateConfirm(),
        validateTerms()
      ].every(Boolean);

      if (!valid) {
        focusFirstInvalid(form);
        return;
      }

      const normalizedEmail = email.value.trim().toLowerCase();
      if (emailAlreadyExists(normalizedEmail)) {
        setFieldError(email, 'An account with this email already exists. Try signing in instead.');
        email.focus();
        return;
      }

      hideAlert();
      setLoading(submit, true, 'Creating your account…');

      window.setTimeout(() => {
        const users = getUsers();
        const account = {
          id: `usr_${Date.now().toString(36)}`,
          name: nameInput.value.trim(),
          email: normalizedEmail,
          password: password.value,
          createdAt: new Date().toISOString()
        };
        users.push(account);

        /* Demo persistence only: real apps must hash passwords on a server. */
        if (!saveUsers(users)) {
          setLoading(submit, false);
          showAlert('Your browser blocked local storage, so this demo account couldn’t be saved. Please check your privacy settings and try again.');
          return;
        }

        Auth.login({ name: account.name, email: account.email }, true);
        Auth.flash(`Welcome to Aeris, ${Auth.firstName(account.name)}! Your live overview is ready.`, 'success');
        window.location.href = 'home.html';
      }, 600);
    });
  }

  /* Initialise ------------------------------------------------------------- */
  initPasswordToggles();
  initCapsLockHints();
  const page = document.body.dataset.page;
  if (page === 'login') initLogin();
  if (page === 'signup') initSignup();
})();
