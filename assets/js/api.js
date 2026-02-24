/**
 * assets/js/api.js  — DPR Web Frontend
 *
 * ▶ IMPORTANT: Change BASE_URL to your actual InfinityFree domain.
 *   Example: 'https://yourusername.infinityfreeapp.com'
 *   Leave /api at the end — all routes are prefixed with it.
 *
 * This file is used by the WEB browser version only.
 * The Android app has its own copy inside the APK.
 */

var DPR = window.DPR = window.DPR || {};

DPR.api = (function () {

  // ▶▶▶  PUT YOUR INFINITYFREE DOMAIN HERE  ◀◀◀
  var BASE_URL = 'https://dprapp.page.gd';
  // Example: 'https://dprapp.infinityfreeapp.com'
  // If you have a custom domain: 'https://dprapp.page.gd'

  function getToken() { try { return sessionStorage.getItem('dpr_token') || ''; } catch (e) { return ''; } }
  function saveToken(t) { try { sessionStorage.setItem('dpr_token', t); } catch (e) { } }
  function clearToken() { try { sessionStorage.removeItem('dpr_token'); } catch (e) { } }

  async function request(method, path, body) {
    var url = BASE_URL + '/api' + path;
    var headers = { 'Content-Type': 'application/json' };
    var token = getToken();
    if (token) {
      headers['Authorization'] = 'Bearer ' + token;
      headers['X-Authorization'] = 'Bearer ' + token;
    }

    var options = { method: method, headers: headers };
    if (body !== undefined) options.body = JSON.stringify(body);

    var res;
    try {
      res = await fetch(url, options);
    } catch (e) {
      throw { error: 'Cannot reach the server. Check your connection.' };
    }

    var data;
    try { data = await res.json(); } catch (e) { data = {}; }

    if (res.status === 401) {
      clearToken();
      try { sessionStorage.removeItem('dpr_session'); } catch (e) { }
      window.location.replace('login.html');
      throw { error: 'Session expired. Please sign in again.' };
    }

    if (!res.ok) throw data;

    return data;
  }

  return {
    getToken: getToken,
    saveToken: saveToken,
    clearToken: clearToken,
    get: function (path) { return request('GET', path); },
    post: function (path, body) { return request('POST', path, body); },
    put: function (path, body) { return request('PUT', path, body); },
    'delete': function (path) { return request('DELETE', path); },
  };

})();
