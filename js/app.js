/**
 * OpsDesk app shell: auth gate, hash router, sidebar, theme and toasts.
 * Hash routing (#/vendors) keeps everything working on static hosting.
 */
(function () {
  'use strict';

  const DEFAULT_ROUTE = 'dashboard';
  const AUTH_ROUTES = ['login', 'signup'];
  const root = document.documentElement;
  const view = document.getElementById('view');
  const authRoot = document.getElementById('auth-root');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const titleEl = document.getElementById('page-title');
  const crumbEl = document.getElementById('crumb');
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setHash = (route) => history.replaceState(null, '', '#/' + route);

  const app = {
    current: null,

    routeName() {
      return location.hash.replace(/^#\/?/, '').split('?')[0];
    },

    render() {
      const user = Auth.current();
      let name = app.routeName();

      // ---- Not logged in: only Login / Sign Up are reachable ----
      if (!user) {
        if (!AUTH_ROUTES.includes(name)) {
          // Remember where they were heading so we can send them there after login.
          if (name && OpsViews[name]) sessionStorage.setItem('opsdesk:next', name);
          name = 'login';
          setHash(name);
        }
        app.renderAuth(name);
        return;
      }

      // ---- Logged in ----
      if (!OpsViews[name]) {
        name = AUTH_ROUTES.includes(name) ? sessionStorage.getItem('opsdesk:next') || DEFAULT_ROUTE : DEFAULT_ROUTE;
        if (!OpsViews[name]) name = DEFAULT_ROUTE;
        sessionStorage.removeItem('opsdesk:next');
        setHash(name);
      }
      app.renderApp(name, user);
    },

    renderAuth(name) {
      const v = OpsAuthViews.views[name];
      root.dataset.auth = 'out';
      app.current = null;
      view.innerHTML = '';
      if (window.OpsSearch) OpsSearch.clear(); // never leave results for the next person
      document.title = `${v.title} · OpsDesk`;
      authRoot.innerHTML = v.render();
      if (v.mount) v.mount(authRoot);
      OpsAuthViews.mountForm(authRoot, v, (message) => {
        app.toast(message, 'success');
        app.render();
      });
    },

    renderApp(name, user) {
      const v = OpsViews[name];
      const changed = app.current !== name;
      const wasOut = root.dataset.auth !== 'in';
      app.current = name;
      root.dataset.auth = 'in';
      root.dataset.page = name; // the dashboard has its own, larger search bar
      if (changed && window.OpsSearch) OpsSearch.clear();
      authRoot.innerHTML = '';

      const paint = () => {
        view.innerHTML = v.render();
        if (v.mount) v.mount(view, app);
        view.classList.remove('leaving');
        view.classList.add('entering');
        requestAnimationFrame(() => requestAnimationFrame(() => view.classList.remove('entering')));
      };

      titleEl.textContent = v.title;
      crumbEl.textContent = v.crumb;
      document.title = `${v.title} · OpsDesk`;
      document.querySelectorAll('.nav-item').forEach((a) => {
        const active = a.dataset.route === name;
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });

      if (changed && !wasOut && view.innerHTML && !reduceMotion()) {
        view.classList.add('leaving');
        setTimeout(paint, 160);
      } else {
        paint();
      }
      if (changed) window.scrollTo({ top: 0 });
      app.closeSidebar();
      app.updateBadges();
      app.updateUser(user);
    },

    updateBadges() {
      document.querySelectorAll('[data-count]').forEach((b) => {
        const n = Store.count(b.dataset.count);
        b.textContent = n;
        b.hidden = n === 0;
      });
      if (window.OpsBell) OpsBell.refresh();
    },

    updateUser(user = Auth.current()) {
      if (!user) return;
      const values = { name: user.fullName, email: user.email, role: user.role, initials: Auth.initials(user.fullName) };
      document.querySelectorAll('[data-user]').forEach((el) => (el.textContent = values[el.dataset.user]));
      document.querySelectorAll('.role-pill').forEach((el) => (el.dataset.role = user.role.toLowerCase()));
    },

    logout() {
      if (window.OpsBell) OpsBell.close();
      if (window.OpsAIInsights) OpsAIInsights.reset();
      Auth.logout();
      sessionStorage.removeItem('opsdesk:next');
      setHash('login');
      app.render();
      app.toast('You have been logged out', 'info');
    },

    // ---- Theme ----
    applyTheme() {
      const dark = Store.getSettings().theme === 'dark';
      root.dataset.theme = dark ? 'dark' : 'light';
      const t = document.getElementById('dark-toggle');
      if (t) t.checked = dark;
    },
    setTheme(theme) {
      root.classList.add('theme-anim');
      Store.updateSettings({ theme });
      app.applyTheme();
      setTimeout(() => root.classList.remove('theme-anim'), 400);
    },

    // ---- Sidebar (mobile) ----
    openSidebar() {
      sidebar.classList.add('open');
      backdrop.classList.add('show');
    },
    closeSidebar() {
      sidebar.classList.remove('open');
      backdrop.classList.remove('show');
    },

    // ---- Toasts ----
    toast(message, type = 'info') {
      const stack = document.getElementById('toasts');
      const el = document.createElement('div');
      el.className = `toast toast-${type}`;
      el.setAttribute('role', 'status');
      el.textContent = message;
      stack.appendChild(el);
      setTimeout(() => {
        el.classList.add('out');
        el.addEventListener('animationend', () => el.remove(), { once: true });
      }, 2600);
    },
  };

  // ---- Wire up ----
  window.addEventListener('hashchange', app.render);
  document.getElementById('menu-btn').addEventListener('click', app.openSidebar);
  backdrop.addEventListener('click', app.closeSidebar);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && app.closeSidebar());
  document.getElementById('theme-btn').addEventListener('click', () =>
    app.setTheme(Store.getSettings().theme === 'dark' ? 'light' : 'dark')
  );
  document.querySelectorAll('[data-logout]').forEach((b) => b.addEventListener('click', app.logout));
  Store.subscribe(() => {
    if (root.dataset.auth === 'in') app.updateBadges();
  });
  // Logging in or out in another tab updates this one too.
  Auth.onExternalChange(() => {
    const loggedIn = !!Auth.current();
    if (loggedIn !== (root.dataset.auth === 'in')) app.render();
    else if (loggedIn) app.updateUser();
  });

  if (!location.hash) setHash(DEFAULT_ROUTE);
  app.applyTheme();
  app.render();

  window.OpsDesk = app;
})();
