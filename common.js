/* 全画面で使う部品 */
(function () {
  var cfg = window.RECEPTION || {};
  cfg.apiUrl = String(cfg.apiUrl || '').trim();

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // Google側へ問い合わせる。混雑や一瞬の通信切れは、間隔を空けて自動でやり直す
  async function api(action, params, opt) {
    opt = opt || {};
    if (!/^(https:\/\/script\.google\.com\/|\/)/.test(cfg.apiUrl || '')) {
      return { ok: false, code: 'CONFIG', message: '設定が終わっていません。config.js にURLを貼り付けてください。' };
    }
    var body = JSON.stringify(Object.assign({ action: action }, params || {}));
    var tries = opt.tries || 6, last = null;
    for (var i = 0; i < tries; i++) {
      if (i) await wait(500 * Math.pow(1.8, i - 1) + Math.random() * 500);
      var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 25000);
      try {
        var res = await fetch(cfg.apiUrl, { method: 'POST', body: body, credentials: 'omit', redirect: 'follow', signal: stop.signal });
        var data = JSON.parse(await res.text());
        if (data.ok || data.code !== 'SERVER') return data;
        last = data;
      } catch (e) { last = null; } finally { clearTimeout(timer); }
    }
    return last || { ok: false, code: 'NETWORK', message: '通信できませんでした。電波を確認して、もう一度お試しください。' };
  }

  // 保存領域（使えない端末でも止まらないようにする）
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== false) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    [].concat(children || []).forEach(function (c) { if (c) n.append(c); });
    return n;
  }

  // ひらがな・半角カナをカタカナにそろえ、カナ以外を取り除く
  function kana(s) {
    return String(s || '').normalize('NFKC')
      .replace(/[\u3041-\u3096]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); })
      .replace(/[^\u30A1-\u30FA\u30FC]/g, '');
  }

  // QRコードをSVGで描く
  function drawQr(box, text) {
    var q = qrcode(0, 'M'); q.addData(text); q.make();
    var n = q.getModuleCount(), m = 4, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    var size = n + m * 2;
    box.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" role="img" aria-label="QRコード"><path fill="#fff" d="M0 0h' + size + 'v' + size + 'H0z"/><path fill="#000" d="' + d + '"/></svg>';
  }

  // 受付係・幹事のログイン（合言葉は12時間だけこの端末に残す）
  var staff = {
    get: function () { var s = store.get('msg_staff'); return s && s.until > Date.now() ? s : null; },
    set: function (pass, desk) { store.set('msg_staff', { pass: pass, desk: desk, until: Date.now() + 12 * 3600 * 1000 }); },
    clear: function () { store.del('msg_staff'); },
    api: function (action, params, opt) {
      var s = staff.get() || {};
      return api(action, Object.assign({ pass: s.pass, desk: s.desk }, params || {}), opt);
    }
  };

  window.App = { api: api, store: store, el: el, kana: kana, drawQr: drawQr, staff: staff, $: function (id) { return document.getElementById(id); } };
})();
