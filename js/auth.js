/**
 * OpsDesk authentication (browser-only).
 *
 * Accounts are stored in localStorage under `opsdesk:users`, the active session
 * under `opsdesk:session`. Passwords are never stored in plain text: each one is
 * salted and hashed with PBKDF2-SHA256 via the Web Crypto API.
 *
 * NOTE: with no backend, this keeps casual users out of the UI but is not real
 * security: anyone with access to the browser's dev tools can read or change
 * localStorage. Move to a real auth provider before storing sensitive data.
 */
(function (global) {
  'use strict';

  const USERS_KEY = 'opsdesk:users';
  const SESSION_KEY = 'opsdesk:session';
  const ROLES = ['Employee', 'Manager'];
  const ITERATIONS = 150000;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /**
   * Public demo accounts, so reviewers can try both roles without signing up.
   * Each is created in the visitor's own browser the first time it logs in, and
   * only ever sees that browser's data. Never reuse a real password here.
   */
  const DEMOS = [
    {
      id: 'u_demo_manager',
      fullName: 'Demo Manager',
      email: 'manager@opsdesk.example',
      password: 'OpsDesk-Demo-2026',
      role: 'Manager',
    },
    {
      id: 'u_demo_employee',
      fullName: 'Demo Employee',
      email: 'employee@opsdesk.example',
      password: 'OpsDesk-Employee-2026',
      role: 'Employee',
    },
  ];
  const demoFor = (mail) => DEMOS.find((d) => d.email === mail);

  /** Error carrying per-field messages: { field: message }. `_form` = whole form. */
  class AuthError extends Error {
    constructor(errors) {
      super(Object.values(errors)[0]);
      this.errors = errors;
    }
  }

  const normEmail = (e) => String(e || '').trim().toLowerCase();

  function readUsers() {
    try {
      const v = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) {
      return [];
    }
  }
  function writeUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function hashPassword(password, saltB64) {
    if (!global.crypto || !crypto.subtle) {
      throw new AuthError({
        _form: 'Secure sign-in is unavailable here. Open OpsDesk over https:// or http://localhost.',
      });
    }
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: fromB64(saltB64), iterations: ITERATIONS, hash: 'SHA-256' },
      key,
      256
    );
    return toB64(new Uint8Array(bits));
  }

  function publicUser(u) {
    if (!u) return null;
    const { passwordHash, salt, ...rest } = u;
    return rest;
  }

  /** Returns a list of unmet password rules (empty = OK). */
  function passwordIssues(pw) {
    const issues = [];
    if (pw.length < 8) issues.push('at least 8 characters');
    if (!/[A-Za-z]/.test(pw)) issues.push('a letter');
    if (!/\d/.test(pw)) issues.push('a number');
    return issues;
  }

  /** Add a demo account to this browser if it isn't there yet. */
  async function ensureDemoUser(demo) {
    if (readUsers().some((u) => u.email === demo.email)) return;
    const salt = toB64(crypto.getRandomValues(new Uint8Array(16)));
    const passwordHash = await hashPassword(demo.password, salt);
    const users = readUsers(); // re-read: another tab may have added it
    if (users.some((u) => u.email === demo.email)) return;
    users.push({
      id: demo.id,
      fullName: demo.fullName,
      email: demo.email,
      role: demo.role,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    });
    writeUsers(users);
  }

  const Auth = {
    DEMOS,
    ROLES,
    AuthError,
    passwordIssues,

    async signUp({ fullName, email, password, confirmPassword, role }) {
      const errors = {};
      const name = String(fullName || '').trim().replace(/\s+/g, ' ');
      const mail = normEmail(email);
      password = String(password || '');

      if (!name) errors.fullName = 'Please enter your full name.';
      else if (name.length < 2) errors.fullName = 'Name must be at least 2 characters.';
      else if (name.length > 60) errors.fullName = 'Name must be 60 characters or fewer.';

      if (!mail) errors.email = 'Please enter your email address.';
      else if (!EMAIL_RE.test(mail)) errors.email = 'Please enter a valid email address (e.g. name@swiftsupply.com).';
      else if (demoFor(mail) || readUsers().some((u) => u.email === mail))
        errors.email = 'An account with this email already exists. Try logging in instead.';

      if (!password) errors.password = 'Please create a password.';
      else {
        const issues = passwordIssues(password);
        if (issues.length) errors.password = 'Password needs ' + issues.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.';
      }

      if (!errors.password) {
        if (!confirmPassword) errors.confirmPassword = 'Please confirm your password.';
        else if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.';
      }

      if (!ROLES.includes(role)) errors.role = 'Please choose a role.';

      if (Object.keys(errors).length) throw new AuthError(errors);

      const salt = toB64(crypto.getRandomValues(new Uint8Array(16)));
      const user = {
        id: 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        fullName: name,
        email: mail,
        role,
        salt,
        passwordHash: await hashPassword(password, salt),
        createdAt: new Date().toISOString(),
      };
      // Re-read in case another tab registered the same email meanwhile.
      const users = readUsers();
      if (users.some((u) => u.email === mail))
        throw new AuthError({ email: 'An account with this email already exists. Try logging in instead.' });
      users.push(user);
      writeUsers(users);
      Auth._startSession(user.id);
      return publicUser(user);
    },

    async login({ email, password }) {
      const mail = normEmail(email);
      password = String(password || '');
      const errors = {};
      if (!mail) errors.email = 'Please enter your email address.';
      else if (!EMAIL_RE.test(mail)) errors.email = 'Please enter a valid email address.';
      if (!password) errors.password = 'Please enter your password.';
      if (Object.keys(errors).length) throw new AuthError(errors);

      const demo = demoFor(mail);
      if (demo) await ensureDemoUser(demo);
      const user = readUsers().find((u) => u.email === mail);
      if (!user) throw new AuthError({ email: 'No account found with this email. Check the spelling or sign up.' });

      const hash = await hashPassword(password, user.salt);
      if (hash !== user.passwordHash) throw new AuthError({ password: 'Incorrect password. Please try again.' });

      Auth._startSession(user.id);
      return publicUser(user);
    },

    logout() {
      localStorage.removeItem(SESSION_KEY);
    },

    /** The logged-in user (without password data), or null. */
    current() {
      try {
        const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
        if (!s || !s.userId) return null;
        return publicUser(readUsers().find((u) => u.id === s.userId));
      } catch (e) {
        return null;
      }
    },

    initials(name) {
      return (
        String(name || '')
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0].toUpperCase())
          .join('') || '?'
      );
    },

    _startSession(userId) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, startedAt: new Date().toISOString() }));
    },

    /** Call fn when the session changes in another tab (login/logout elsewhere). */
    onExternalChange(fn) {
      window.addEventListener('storage', (e) => {
        if (e.key === SESSION_KEY || e.key === USERS_KEY) fn();
      });
    },
  };

  global.Auth = Auth;
})(window);
