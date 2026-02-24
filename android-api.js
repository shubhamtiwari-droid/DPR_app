/**
 * assets/js/api.js  — DPR Android App (WebView)
 *
 * ▶ IMPORTANT: Change BASE_URL to your InfinityFree domain.
 *   This is the ANDROID version — it lives inside the APK.
 *   The web version is a separate copy on InfinityFree.
 *
 * DprBridge is kept ONLY for saveFile() (PDF/JPG/XLSX exports).
 * All auth + data now goes over fetch() to the hosted API.
 */

var DPR = window.DPR = window.DPR || {};

// ▶▶▶  YOUR INFINITYFREE DOMAIN  ◀◀◀
var _API_BASE = 'https://dprapp.page.gd/api';
// Example: 'https://dprapp.infinityfreeapp.com/api'

DPR.api = (function () {

  function getToken() { try { return sessionStorage.getItem('dpr_token') || ''; } catch (e) { return ''; } }
  function saveToken(t) { try { sessionStorage.setItem('dpr_token', t); } catch (e) { } }
  function clearToken() { try { sessionStorage.removeItem('dpr_token'); } catch (e) { } }

  function request(method, path, body) {
    return new Promise(function (resolve, reject) {
      var url = _API_BASE + path;
      var headers = { 'Content-Type': 'application/json' };
      var token = getToken();
      if (token) {
        headers['Authorization'] = 'Bearer ' + token;
        headers['X-Authorization'] = 'Bearer ' + token;
      }

      var opts = { method: method, headers: headers };
      if (body !== undefined) opts.body = JSON.stringify(body);

      fetch(url, opts)
        .then(function (res) {
          return res.json().then(function (data) {
            if (res.status === 401) {
              clearToken();
              try { sessionStorage.removeItem('dpr_session'); } catch (e) { }
              window.location.replace('login.html');
              reject({ error: 'Session expired. Please sign in again.' });
              return;
            }
            if (res.status >= 200 && res.status < 300) resolve(data);
            else reject(data);
          });
        })
        .catch(function () {
          reject({ error: 'Network error. Check your internet connection.' });
        });
    });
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
