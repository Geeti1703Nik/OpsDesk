/**
 * Login and Sign Up screens. Rendered into #auth-root while nobody is logged in.
 */
(function (global) {
  'use strict';

  const eye =
    '<svg class="i-show" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' +
    '<svg class="i-hide" viewBox="0 0 24 24"><path d="M17.9 17.9A10 10 0 0 1 12 19c-6.5 0-10-7-10-7a18 18 0 0 1 5.1-5.9M9.9 5.2A9 9 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2M2 2l20 20"/></svg>';
  const alertIcon =
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>';

  function field({ name, label, type = 'text', autocomplete, placeholder, hint }) {
    const isPw = type === 'password';
    return `
      <div class="auth-field" data-field="${name}">
        <label for="f-${name}">${label}</label>
        <div class="input-wrap">
          <input id="f-${name}" name="${name}" type="${type}" autocomplete="${autocomplete}"
                 placeholder="${placeholder || ''}" aria-describedby="e-${name}${hint ? ` h-${name}` : ''}" />
          ${isPw ? `<button type="button" class="pw-toggle" aria-label="Show password" tabindex="-1">${eye}</button>` : ''}
        </div>
        ${hint ? `<p class="field-hint" id="h-${name}">${hint}</p>` : ''}
        <p class="field-error" id="e-${name}" role="alert"></p>
      </div>`;
  }

  function shell(inner) {
    return `
      <div class="auth">
        <section class="auth-brand" aria-hidden="true">
          <div class="auth-brand-inner">
            <div class="brand">
              <div class="brand-logo"><svg viewBox="0 0 24 24"><path d="M4 8l8-4.5L20 8v8l-8 4.5L4 16z" /><path d="M4 8l8 4.5L20 8M12 12.5V20.5" /></svg></div>
              <div class="brand-text"><span class="brand-name">OpsDesk</span><span class="brand-sub">SwiftSupply Operations</span></div>
            </div>
            <h2>Purchasing, vendors and stock: one desk.</h2>
            <ul class="auth-points">
              <li><span></span>Raise and approve purchase requests</li>
              <li><span></span>Keep every supplier in one place</li>
              <li><span></span>Get alerted before stock runs out</li>
            </ul>
          </div>
          <div class="auth-orbs"><i></i><i></i><i></i></div>
        </section>
        <section class="auth-main">
          <div class="auth-card">${inner}</div>
        </section>
      </div>`;
  }

  const views = {
    login: {
      title: 'Log in',
      render() {
        return shell(`
          <h1>Welcome back</h1>
          <p class="muted auth-sub">Log in to your OpsDesk account.</p>
          <div class="form-alert" role="alert" hidden>${alertIcon}<span></span></div>
          <form novalidate id="auth-form">
            ${field({ name: 'email', label: 'Email', type: 'email', autocomplete: 'email', placeholder: 'name@swiftsupply.com' })}
            ${field({ name: 'password', label: 'Password', type: 'password', autocomplete: 'current-password', placeholder: 'Your password' })}
            <button class="btn btn-primary btn-block" type="submit"><span class="spinner"></span><span class="label">Log in</span></button>
          </form>
          <p class="auth-switch">New to OpsDesk? <a href="#/signup">Create an account</a></p>
          <div class="auth-demo">
            <strong>Just looking? Use a demo account</strong>
            ${Auth.DEMOS.map((d, i) => `
              <div class="auth-demo-row">
                <dl>
                  <dt>${UI.esc(d.role)}</dt><dd>${UI.esc(d.email)}</dd>
                  <dt>Password</dt><dd>${UI.esc(d.password)}</dd>
                </dl>
                <button type="button" class="btn btn-ghost btn-sm" data-demo="${i}" aria-label="Fill in the demo ${UI.esc(d.role.toLowerCase())} login">Fill in</button>
              </div>`).join('')}
          </div>`);
      },
      mount(root) {
        root.querySelectorAll('[data-demo]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const demo = Auth.DEMOS[btn.dataset.demo];
            const form = root.querySelector('#auth-form');
            ['email', 'password'].forEach((name) => {
              form.elements[name].value = demo[name];
              form.elements[name].dispatchEvent(new Event('input', { bubbles: true })); // clears old errors
            });
            form.querySelector('button[type=submit]').focus();
          });
        });
      },
      submit: (data) => Auth.login(data),
      success: (user) => `Welcome back, ${user.fullName.split(' ')[0]}`,
    },

    signup: {
      title: 'Sign up',
      render() {
        return shell(`
          <h1>Create your account</h1>
          <p class="muted auth-sub">Join your team's OpsDesk workspace.</p>
          <div class="form-alert" role="alert" hidden>${alertIcon}<span></span></div>
          <form novalidate id="auth-form">
            ${field({ name: 'fullName', label: 'Full name', autocomplete: 'name', placeholder: 'Jordan Lee' })}
            ${field({ name: 'email', label: 'Email', type: 'email', autocomplete: 'email', placeholder: 'name@swiftsupply.com' })}
            ${field({
              name: 'password',
              label: 'Password',
              type: 'password',
              autocomplete: 'new-password',
              placeholder: 'Create a password',
              hint: 'At least 8 characters, with a letter and a number.',
            })}
            <div class="pw-meter" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
            ${field({ name: 'confirmPassword', label: 'Confirm password', type: 'password', autocomplete: 'new-password', placeholder: 'Repeat your password' })}
            <div class="auth-field" data-field="role">
              <span class="label" id="role-label">Role</span>
              <div class="role-picker" role="radiogroup" aria-labelledby="role-label" aria-describedby="e-role">
                ${Auth.ROLES.map(
                  (r) => `
                  <label class="role-option">
                    <input type="radio" name="role" value="${r}" />
                    <span class="role-card">
                      <strong>${r}</strong>
                      <small>${r === 'Manager' ? 'Reviews and approves requests' : 'Raises requests and updates stock'}</small>
                    </span>
                  </label>`
                ).join('')}
              </div>
              <p class="field-error" id="e-role" role="alert"></p>
            </div>
            <button class="btn btn-primary btn-block" type="submit"><span class="spinner"></span><span class="label">Create account</span></button>
          </form>
          <p class="auth-switch">Already have an account? <a href="#/login">Log in</a></p>`);
      },
      mount(root) {
        const pw = root.querySelector('#f-password');
        const meter = root.querySelector('.pw-meter');
        pw.addEventListener('input', () => {
          const v = pw.value;
          const score = !v ? 0 : 4 - Auth.passwordIssues(v).length + (v.length >= 12 && /[^A-Za-z0-9]/.test(v) ? 1 : 0);
          meter.dataset.score = Math.max(0, Math.min(4, score));
        });
      },
      submit: (data) => Auth.signUp(data),
      success: (user) => `Account created. Welcome, ${user.fullName.split(' ')[0]}!`,
    },
  };

  /** Shared behaviour for both forms. */
  function mountForm(root, view, onSuccess) {
    const form = root.querySelector('#auth-form');
    const alertBox = root.querySelector('.form-alert');
    const btn = form.querySelector('button[type=submit]');

    root.querySelectorAll('.pw-toggle').forEach((t) =>
      t.addEventListener('click', () => {
        const input = t.previousElementSibling;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        t.classList.toggle('on', show);
        t.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      })
    );

    // Clear a field's error as soon as the user edits it.
    form.addEventListener('input', (e) => {
      const wrap = e.target.closest('.auth-field');
      if (wrap) setError(wrap.dataset.field, '');
      alertBox.hidden = true;
    });

    function setError(name, msg) {
      const wrap = form.querySelector(`[data-field="${name}"]`);
      if (!wrap) return;
      wrap.classList.toggle('invalid', !!msg);
      wrap.querySelector('.field-error').textContent = msg;
      wrap.querySelectorAll('input').forEach((i) => i.setAttribute('aria-invalid', msg ? 'true' : 'false'));
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.querySelectorAll('.auth-field').forEach((w) => setError(w.dataset.field, ''));
      alertBox.hidden = true;
      const data = Object.fromEntries(new FormData(form).entries());

      btn.disabled = true;
      btn.classList.add('loading');
      try {
        const user = await view.submit(data);
        onSuccess(view.success(user));
      } catch (err) {
        const errors = err instanceof Auth.AuthError ? err.errors : { _form: 'Something went wrong. Please try again.' };
        if (!(err instanceof Auth.AuthError)) console.error(err);
        Object.entries(errors).forEach(([k, msg]) => {
          if (k === '_form') {
            alertBox.querySelector('span').textContent = msg;
            alertBox.hidden = false;
          } else setError(k, msg);
        });
        const firstBad = form.querySelector('.invalid input');
        if (firstBad) firstBad.focus();
        root.querySelector('.auth-card').classList.remove('shake');
        void root.offsetWidth; // restart animation
        root.querySelector('.auth-card').classList.add('shake');
        btn.disabled = false;
        btn.classList.remove('loading');
      }
    });

    const first = form.querySelector('input');
    if (first && matchMedia('(min-width: 640px)').matches) first.focus();
  }

  global.OpsAuthViews = { views, mountForm };
})(window);
