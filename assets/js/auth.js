/**
 * assets/js/auth.js
 *
 * Shared auth utilities used by login.html and signup.html.
 * Session is backed by the real API — JWT stored in sessionStorage.
 */

var DPR = window.DPR = window.DPR || {};

// ── Session helpers ───────────────────────────────────────────────────────
DPR.session = {
  KEY:          'dpr_session',
  REMEMBER_KEY: 'dpr_remember',

  /** Save session after successful login/register */
  save: function (user, token, remember) {
    var data = { id: user.id, email: user.email, name: user.name, ts: Date.now() };
    try {
      sessionStorage.setItem(this.KEY, JSON.stringify(data));
      DPR.api.saveToken(token);
      if (remember) localStorage.setItem(this.REMEMBER_KEY, user.email);
      else          localStorage.removeItem(this.REMEMBER_KEY);
    } catch (e) {}
  },

  get: function () {
    try {
      var raw = sessionStorage.getItem(this.KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },

  clear: function () {
    try {
      sessionStorage.removeItem(this.KEY);
      DPR.api.clearToken();
    } catch (e) {}
  },

  remembered: function () {
    try { return localStorage.getItem(this.REMEMBER_KEY) || ''; } catch (e) { return ''; }
  },

  requireAuth: function () {
    if (!this.get() || !DPR.api.getToken()) {
      window.location.replace('login.html');
      return false;
    }
    return true;
  },

  redirectIfAuth: function () {
    if (this.get() && DPR.api.getToken()) {
      window.location.replace('dashboard.html');
      return true;
    }
    return false;
  }
};

// ── Toast ─────────────────────────────────────────────────────────────────
var _toastTimer = null;
DPR.toast = function (msg, type) {
  var t = document.getElementById('toast');
  if (!t) return;
  document.getElementById('toast-text').textContent = msg;
  t.className = 'toast show ' + (type || '');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3500);
};

// ── Field error helpers ───────────────────────────────────────────────────
DPR.setErr = function (inputId, msg) {
  var inp = document.getElementById(inputId);
  var err = document.getElementById(inputId + '-err');
  var txt = document.getElementById(inputId + '-err-text');
  if (inp) { inp.classList.add('err-input'); inp.classList.remove('ok-input'); inp.setAttribute('aria-invalid', 'true'); }
  if (txt) txt.textContent = msg;
  if (err) err.classList.add('show');
};

DPR.clrErr = function (inputId) {
  var inp = document.getElementById(inputId);
  var err = document.getElementById(inputId + '-err');
  if (inp) { inp.classList.remove('err-input'); inp.removeAttribute('aria-invalid'); }
  if (err) err.classList.remove('show');
};

DPR.setGenErr = function (msg) {
  var el = document.getElementById('gen-err');
  var tx = document.getElementById('gen-err-text');
  if (tx) tx.textContent = msg;
  if (el) el.classList.add('show');
};

DPR.clrGenErr = function () {
  var el = document.getElementById('gen-err');
  if (el) el.classList.remove('show');
};

// ── Password toggle ───────────────────────────────────────────────────────
DPR.togglePwd = function (inputId, showIconId, hideIconId, btnId) {
  var inp = document.getElementById(inputId);
  if (!inp) return;
  var isHidden = inp.type === 'password';
  inp.type = isHidden ? 'text' : 'password';
  var si = document.getElementById(showIconId);
  var hi = document.getElementById(hideIconId);
  if (si) si.style.display = isHidden ? 'none' : '';
  if (hi) hi.style.display = isHidden ? '' : 'none';
  var btn = document.getElementById(btnId);
  if (btn) btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
  inp.focus();
};

// ── Email regex ───────────────────────────────────────────────────────────
DPR.validEmail = function (v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
};
