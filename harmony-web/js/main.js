const NAV_ADMIN = [['dashboard', 'Dashboard'], ['members', 'Members'], ['events', 'Events & Calendar'], ['attendance', 'Attendance'],
  ['contributions', 'Contributions'], ['expenses', 'Expenses'], ['categories', 'Categories'], ['excuses', 'Excuse Letters'], ['feed', 'Event Feed'], ['reports', 'Reports'], ['help', 'Help & FAQ']];
const NAV_MEMBER = [['dashboard', 'Dashboard'], ['qr', 'My QR Code'], ['events', 'Events & Calendar'], ['attendance', 'My Attendance'],
  ['contributions', 'My Contributions'], ['excuses', 'Excuse Letters'], ['feed', 'Event Feed'], ['help', 'Help & FAQ']];
const NAV_ICON = { dashboard: 'dashboard', members: 'members', qr: 'qr', events: 'events', attendance: 'attendance', contributions: 'contributions', expenses: 'expenses', categories: 'expenses', excuses: 'excuses', feed: 'feed', reports: 'reports', help: 'help' };
const brand = `<div class="brand"><div class="brand-mark">ΤΓΦ</div><div><strong>TAU GAMMA PHI / SIGMA</strong><span>Libmanan Municipal Council &ndash; Harmony Chapter</span></div></div>`;

function loadUser(uid) {
  return DB.get(`SELECT u.user_id,u.username,u.role,u.member_id,m.first_name,m.last_name,m.member_code,m.status
    FROM users u JOIN members m ON m.member_id=u.member_id WHERE u.user_id=?`, [uid]);
}

function showLogin() {
  const app = $('#app');
  app.className = 'auth';
  document.body.classList.remove('nav-open');
  app.innerHTML = `<div class="theme-float">${themeBtn()}</div><div class="login-card">${brand}
    <form data-form="login" novalidate><div id="login-error" class="form-error" role="alert"></div>
    ${field('Username', '<input name="username" required autofocus autocomplete="username">')}
    ${field('Password', '<div class="pw-wrap"><input name="password" type="password" required autocomplete="current-password"><button type="button" class="btn ghost sm" data-act="showpw">Show</button></div>')}
    <button class="btn" type="submit">Log in</button></form>
    <p class="muted" style="margin-top:24px;text-align:center">Contribution, Expense, and Attendance Management System</p></div>`;
  prepForms(app);
}
actions.showpw = (id, btn) => {
  const i = $('input', btn.parentNode);
  i.type = i.type === 'password' ? 'text' : 'password';
  btn.textContent = i.type === 'password' ? 'Show' : 'Hide';
};

function shell() {
  const app = $('#app');
  app.className = '';
  const nav = isAdmin() ? NAV_ADMIN : NAV_MEMBER;
  app.innerHTML = `<header class="topbar no-print"><div class="brand"><div class="brand-mark">ΤΓΦ</div><strong>HARMONY CHAPTER</strong></div>
      <div class="actions">${themeBtn()}<button type="button" class="btn outline sm" data-act="nav" aria-label="Open menu">${icon('menu')} Menu</button></div></header>
    <aside class="sidebar no-print" id="sidebar">${brand}
    <nav class="nav" aria-label="Main">${nav.map(([r, l]) => `<a href="#/${r}" data-r="${r}">${icon(NAV_ICON[r])}<span>${l}</span></a>`).join('')}</nav>
    <div class="sidebar-user"><div><strong>${esc(state.user.first_name)} ${esc(state.user.last_name)}</strong><br>
    <span class="muted">${state.user.role === 'admin' ? 'Admin' : 'Member'} &middot; ${state.user.member_code}</span></div>
    <div class="row">${themeBtn('btn ghost')}<button class="btn outline" data-act="logout">Log out</button></div></div></aside><main class="content" id="main"></main>`;
  Theme.set(Theme.get());
}
actions.nav = () => document.body.classList.toggle('nav-open');
document.addEventListener('click', (e) => {
  if (document.body.classList.contains('nav-open') && (e.target.closest('.nav a') || (!e.target.closest('.sidebar') && !e.target.closest('[data-act=nav]')))) document.body.classList.remove('nav-open');
});

forms.login = async (f) => {
  const d = Object.fromEntries(new FormData(f));
  const err = $('#login-error');
  const fail = (m) => { err.textContent = m; err.classList.add('show'); };
  err.classList.remove('show');
  let res;
  try { res = await DB.login(d.username.trim(), d.password); await DB.refresh(); } catch (e) { return fail(e.message); }
  state.user = loadUser(res.user.user_id);
  shell();
  go('#/dashboard');
};
actions.logout = async () => {
  if (state.cleanup) { try { await state.cleanup(); } catch (e) {  } state.cleanup = null; }
  await DB.logout();
  state.user = null;
  state.f = {};
  location.hash = '';
  showLogin();
};

async function route() {
  if (state.cleanup) { try { await state.cleanup(); } catch (e) {  } state.cleanup = null; }
  if (!state.user) return showLogin();
  const shell0 = $('#main');
  if (shell0 && DB.needsRefresh()) shell0.innerHTML = skeletonPage();
  try { await DB.refreshIfNeeded(); } catch (e) { if (e.status === 401) { state.user = null; return showLogin(); } toast(e.message, 'error'); }
  if (!$('#main')) shell();
  document.body.classList.remove('nav-open');
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const key = PAGES[name] ? name : 'dashboard';
  const page = PAGES[key], main = $('#main');
  $$('.nav a').forEach((a) => {
    const on = a.dataset.r === key || (key === 'event' && a.dataset.r === 'events') || (key === 'qr-sheet' && a.dataset.r === 'members');
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (page.admin && !isAdmin()) main.innerHTML = head('Admins only', 'This page is for admins only.');
  else page.render(main, arg);
  hydrate(main);
  labelTables(main);
  prepForms(main);
  animateBars(main);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
window.addEventListener('unhandledrejection', (e) => {
  e.preventDefault();
  const err = e.reason || {};
  if (err.status === 401) { state.user = null; showLogin(); return; }
  toast(err.message || 'Something went wrong. Please try again.', 'error');
});
(async function boot() {
  Theme.init();
  try {
    await DB.init();
  } catch (e) {
    $('#app').innerHTML = `<div class="login-card" style="margin:auto"><h2>Could not start</h2><p class="muted" style="margin-top:16px">${esc(e.message || e)}<br><br>
      Open the site through the Harmony server (node server.js, then http://localhost:3000) and make sure you are online for the first load.</p></div>`;
    return;
  }
  try {
    const { user } = await DB.me().catch((e) => { if (e.status === 401) return {}; throw e; });
    if (user) { await DB.refresh(); state.user = loadUser(user.user_id); }
  } catch (e) {
    $('#app').innerHTML = `<div class="login-card" style="margin:auto"><h2>Cannot reach the server</h2><p class="muted" style="margin-top:16px">${esc(e.message || e)}</p></div>`;
    return;
  }
  route();
})();
