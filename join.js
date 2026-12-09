// kepta.kitchen/join: a family kitchen invite link, https://kepta.kitchen/join#QX2M4P
// The code rides after the #, which browsers never send to any server. This script
// only reads it, shows it, and offers to copy it. It makes no network requests and
// stores nothing: no cookies, no localStorage, no analytics. Text from the address is
// only ever written with textContent, never as HTML.
(function () {
  var ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var APP_STORE = 'https://apps.apple.com/app/id6805635396';

  function $(id) { return document.getElementById(id); }

  // iPhone, iPod, or iPad (iPadOS Safari presents itself as a Mac with a touch screen).
  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);

  function readCode() {
    var raw = '';
    try { raw = decodeURIComponent(location.hash.replace(/^#/, '')); }
    catch (e) { raw = location.hash.replace(/^#/, ''); }
    var cleaned = raw.replace(/[\s-]/g, '').toUpperCase();
    if (!cleaned) return { state: 'missing' };
    if (cleaned.length !== 6) return { state: 'invalid' };
    for (var i = 0; i < cleaned.length; i++) {
      if (ALPHABET.indexOf(cleaned.charAt(i)) === -1) return { state: 'invalid' };
    }
    return { state: 'valid', code: cleaned };
  }

  var current = '';

  function render() {
    var result = readCode();
    var invite = $('invite'), noCode = $('no-code');
    if (!invite || !noCode) return;

    if (result.state === 'valid') {
      current = result.code;
      $('code-shown').textContent = current.slice(0, 3) + '-' + current.slice(3);
      $('code-spoken').textContent = 'Invite code: ' + current.split('').join(', ');
      $('open-app').setAttribute('href', 'kepta://join/' + current);
      resetCopyButton();
      noCode.hidden = true;
      invite.hidden = false;
    } else {
      current = '';
      $('code-shown').textContent = '';
      $('code-spoken').textContent = '';
      $('open-app').setAttribute('href', 'kepta://join/');
      $('no-code-title').textContent = result.state === 'missing'
        ? 'This Invite Link Is Missing Its\u00a0Code'
        : "This Invite Code Doesn't Look\u00a0Right";
      invite.hidden = true;
      noCode.hidden = false;
    }
  }

  // Show the iPhone wording or the computer and Android wording.
  function applyPlatform() {
    var ios = document.querySelectorAll('[data-ios]');
    var other = document.querySelectorAll('[data-other]');
    var i;
    for (i = 0; i < ios.length; i++) ios[i].hidden = !isIOS;
    for (i = 0; i < other.length; i++) other[i].hidden = isIOS;
  }

  // Copying: the Clipboard API where allowed, a hidden textarea where it is not.
  function copyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    ta.style.fontSize = '16px'; // keeps iOS from zooming the page
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (e) {}
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  // Calls done(true or false) once. Must start inside a tap so browsers allow it.
  function copyText(text, done) {
    var finished = false;
    function finish(ok) { if (!finished) { finished = true; done(ok); } }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { finish(true); }, function () {
        finish(copyFallback(text));
      });
    } else {
      finish(copyFallback(text));
    }
  }

  var copyTimer = null;
  function resetCopyButton() {
    var btn = $('copy-code');
    if (copyTimer) { clearTimeout(copyTimer); copyTimer = null; }
    if (btn) btn.textContent = 'Copy Code';
  }

  function onCopyClick() {
    if (!current) return;
    var btn = $('copy-code');
    var status = $('copy-status');
    copyText(current, function (ok) {
      if (copyTimer) clearTimeout(copyTimer);
      btn.textContent = ok ? 'Copied' : 'Couldn\'t Copy';
      status.textContent = ok ? 'Invite code copied' : 'Couldn\'t copy. Select the code and copy it instead.';
      copyTimer = setTimeout(function () {
        btn.textContent = 'Copy Code';
        status.textContent = '';
        copyTimer = null;
      }, 2000);
    });
  }

  // New to Kepta on an iPhone: copy the code inside this tap, then go to the App Store.
  // Nothing is copied unless the badge is tapped.
  function onGetAppClick(e) {
    if (!isIOS || !current) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return;
    e.preventDefault();
    var href = e.currentTarget.getAttribute('href') || APP_STORE;
    var gone = false;
    function go() { if (!gone) { gone = true; window.location.href = href; } }
    copyText(current, go);
    setTimeout(go, 800); // never hold the visitor here if copying stalls
  }

  function start() {
    applyPlatform();
    render();
    var btn = $('copy-code');
    if (btn) btn.addEventListener('click', onCopyClick);
    var get = $('get-app');
    if (get) get.addEventListener('click', onGetAppClick);
    window.addEventListener('hashchange', render);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
