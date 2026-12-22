// The kepta.kitchen/reset page: ask for a reset email, then pick a new
// password when the emailed link comes back here.
//
// How the link comes back (any of these is handled):
//   1. #access_token=...&type=recovery   Supabase's default email link (the
//      implicit flow this page asks for). Works on any device.
//   2. ?token_hash=...&type=recovery     Only if the Reset Password email
//      template is changed to the token form (see the settings sheet). The
//      page waits for one tap, then uses it.
//   3. ?code=...                         A link asked for by an app with the
//      PKCE handshake. Only the app that asked can finish it, so the page
//      says so and offers a new link. (Kepta 1.2.18 and 1.2.19 never ask
//      Supabase for a reset; their Forgot Password button opens this page.)
//   4. #error=... or ?error=...          An expired or already used link.
//
// Safety rules this file keeps:
//   - The link details are read once, then wiped from the address bar before
//     anything else happens. They are never written to the page, never logged
//     and never sent anywhere except Supabase.
//   - Every message is fixed text set with textContent. Nothing from the
//     address bar is ever shown.
//   - The reset link always points at one fixed address on kepta.kitchen.
//   - The short-lived sign-in lives in sessionStorage (gone when the tab
//     closes) and is signed out the moment the new password saves.
//   - Supabase's answer to "send a reset" is the same whether or not the
//     account exists, and so is ours.
(function () {
  "use strict";

  document.documentElement.classList.remove("no-js");

  // Public by design: the same two values ship inside every copy of the app
  // (Config.swift). The publishable key only allows what the app can already
  // do, and row level security protects everyone's data.
  var SUPABASE_URL = "https://oqqubkcgatycxzvqxmeg.supabase.co";
  var SUPABASE_KEY = "sb_publishable_a8dMcuJN9u0EHPpD1OSSiw_bF171kWP";

  // Where the emailed link sends people. Fixed, never read from the address
  // bar. The branch preview may use its own address so the whole loop can be
  // tried before publishing, and only if that exact address is also on the
  // Supabase redirect list; everywhere else it is kepta.kitchen.
  var HOME = "https://kepta.kitchen";
  var PREVIEW = "https://claude-password-reset-dec21.kepta-site.pages.dev";
  var RESET_PAGE = (location.origin === PREVIEW ? PREVIEW : HOME) + "/reset";

  var MIN_LEN = 6;   // the app's own rule: "Passwords need at least 6 characters."
  var MAX_BYTES = 72; // Supabase refuses passwords over 72 bytes (an emoji or accented letter takes 2 to 4)
  var RESEND_WAIT = 60; // seconds; Supabase allows one reset email a minute per address

  var TEXT = {
    loadFailed: "The page couldn’t load everything it needs. Check your connection and refresh, or email support@kepta.kitchen.",
    sent: "If that email has a Kepta account, the link is on its way. It can take a minute. Check your spam folder too.",
    badEmail: "That email doesn’t look right. Check it and try again.",
    tooMany: "Too many tries. Wait a minute, then try again.",
    offline: "Couldn’t reach the server. Check your connection and try again.",
    generic: "Something went wrong. Try again, or email support@kepta.kitchen.",
    expired: "That link expired or was already used. Ask for a new one below.",
    linkFailed: "That link didn’t work. Ask for a new one below.",
    appLink: "That link can’t be finished on this page. Ask for a new one below.",
    timedOut: "This page waited too long and the link stopped working. Ask for a new one below.",
    short: "Passwords need at least 6 characters.",
    long: "That password is too long. Try a shorter one.",
    mismatch: "Those passwords don’t match.",
    same: "That’s already your password. Pick a different one, or just sign in with it.",
    leaked: "That password has shown up in a data leak on another site. Pick a different one.",
    weakLength: "That password is too short. Try a longer one.",
    weakKinds: "That password needs more kinds of characters, like letters and numbers.",
    weak: "That password is too easy to guess. Try a longer one."
  };

  // ---- Read the link once, then wipe it from the address bar. ----
  var hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  var query = new URLSearchParams(location.search);
  var link = {
    error: !!(hash.get("error") || hash.get("error_code") || query.get("error") || query.get("error_code")),
    errorCode: hash.get("error_code") || query.get("error_code") || "",
    accessToken: hash.get("access_token") || "",
    refreshToken: hash.get("refresh_token") || "",
    hashType: hash.get("type") || "",
    tokenHash: query.get("token_hash") || "",
    queryType: query.get("type") || "",
    code: query.get("code") || ""
  };
  hash = null;
  query = null;
  if (location.hash || location.search) {
    history.replaceState(null, "", location.pathname);
  }

  // ---- Small helpers. ----
  function el(id) { return document.getElementById(id); }
  function show(id) { el(id).classList.remove("hidden"); }
  function hide(id) { el(id).classList.add("hidden"); }

  // Joins the last two words so no line ends with one word alone, like the
  // rest of the site.
  function tidy(text) {
    var i = text.lastIndexOf(" ");
    return i > 0 ? text.slice(0, i) + "\u00A0" + text.slice(i + 1) : text;
  }

  function say(id, text, ok) {
    var box = el(id);
    box.textContent = tidy(text);
    box.className = "msg " + (ok ? "ok" : "bad");
  }

  function clear(id) {
    var box = el(id);
    box.textContent = "";
    box.className = "msg hidden";
  }

  function only(id) {
    ["loading", "request", "confirm", "update", "done"].forEach(function (s) {
      if (s === id) { show(s); } else { hide(s); }
    });
  }

  function showRequest(message) {
    only("request");
    if (message) { say("requestMsg", message, false); } else { clear("requestMsg"); }
  }

  function showUpdate(email) {
    el("account").value = email || "";
    el("pw1").value = "";
    el("pw2").value = "";
    clear("updateMsg");
    only("update");
    el("pw1").focus();
  }

  function errorCode(error) {
    return (error && (error.code || (error.error_code))) || "";
  }

  function isOffline(error) {
    if (!navigator.onLine) { return true; }
    var name = (error && error.name) || "";
    return name === "AuthRetryableFetchError" || (error && error.status === 0);
  }

  function isTooMany(error) {
    var code = errorCode(error);
    return (error && error.status === 429) ||
      code === "over_email_send_rate_limit" || code === "over_request_rate_limit";
  }

  function isSessionGone(error) {
    var code = errorCode(error);
    var name = (error && error.name) || "";
    return name === "AuthSessionMissingError" ||
      code === "session_not_found" || code === "session_expired" ||
      code === "refresh_token_not_found" || code === "refresh_token_already_used" ||
      code === "bad_jwt" || code === "reauthentication_needed" ||
      (error && (error.status === 401 || error.status === 403));
  }

  function weakText(error) {
    var reasons = (error && error.reasons) || [];
    if (reasons.indexOf("pwned") >= 0) { return TEXT.leaked; }
    if (reasons.indexOf("length") >= 0) { return TEXT.weakLength; }
    if (reasons.indexOf("characters") >= 0) { return TEXT.weakKinds; }
    return TEXT.weak;
  }

  // ---- Start once the page and the library have loaded. ----
  document.addEventListener("DOMContentLoaded", function () {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      // The library did not load (offline, blocked, or the integrity check
      // refused it). The link, if any, is already wiped; ask for a new one.
      only("request");
      hide("requestForm");
      say("requestMsg", TEXT.loadFailed, false);
      return;
    }

    var client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        // Implicit flow: the emailed link carries everything it needs, so it
        // works in any browser on any device, not only the one that asked.
        flowType: "implicit",
        // This file reads the link itself (above), so the library never
        // looks at the address bar.
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: false,
        // sessionStorage dies with the tab, so no sign-in lingers on a
        // shared computer.
        storage: window.sessionStorage
      }
    });

    wireForms(client);
    // A malformed link can make the library throw instead of answering with
    // an error. Never leave the page stuck on the loading line.
    route(client).catch(function () { showRequest(TEXT.linkFailed); });
  });

  async function route(client) {
    // Take the sign-in tokens out of the shared object right away, whatever
    // kind of link this turns out to be.
    var tokens = (link.accessToken && link.refreshToken)
      ? { access_token: link.accessToken, refresh_token: link.refreshToken }
      : null;
    link.accessToken = "";
    link.refreshToken = "";

    // 4. An expired or already used link.
    if (link.error) {
      tokens = null;
      showRequest(link.errorCode === "otp_expired" ? TEXT.expired : TEXT.linkFailed);
      return;
    }

    // 1. The default emailed link: a short-lived sign-in in the # part.
    //    Only a password recovery link is accepted here; any other kind is
    //    dropped without signing in.
    if (tokens && link.hashType === "recovery") {
      await useHashLink(client, tokens);
      tokens = null;
      return;
    }
    tokens = null;

    // 2. The token form of the link: wait for one tap.
    if (link.tokenHash && link.queryType === "recovery") {
      var tokenHash = link.tokenHash;
      link.tokenHash = "";
      pending = function () { return useTokenHash(client, tokenHash); };
      only("confirm");
      return;
    }
    link.tokenHash = "";

    // 3. A link only an app can finish.
    if (link.code) {
      link.code = "";
      showRequest(TEXT.appLink);
      return;
    }

    // A refresh of this tab after the link was used: the short sign-in is
    // still in sessionStorage.
    var current = null;
    try { current = await client.auth.getSession(); } catch (e) { current = null; }
    var session = current && current.data && current.data.session;
    if (session) {
      showUpdate(session.user && session.user.email);
      return;
    }

    showRequest();
  }

  // What Continue does: use a token-form link after one tap, or try a link
  // again after the connection dropped. The link stays in this variable only
  // (never in the page or in storage) and is dropped once used.
  var pending = null;

  function waitForRetry(retry, message) {
    pending = retry;
    only("confirm");
    el("continueBtn").disabled = false;
    say("confirmMsg", message || TEXT.offline, false);
  }

  async function useHashLink(client, tokens) {
    var set;
    try {
      set = await client.auth.setSession(tokens);
    } catch (e) {
      set = { error: e };
    }
    if (set.error && isOffline(set.error)) {
      // Nothing was used up. One tap tries the same link again, so the
      // person doesn't need another email (Supabase sends few an hour).
      waitForRetry(function () { return useHashLink(client, tokens); });
      return;
    }
    pending = null;
    if (set.error || !set.data || !set.data.session) {
      showRequest(TEXT.expired);
      return;
    }
    // The browser's History list may still hold the first address, tokens
    // and all, even after the address bar was cleaned. Trading the link's
    // refresh token for a new one right away means that copy can't start a
    // new sign-in later. (Its access token still runs out within the hour.)
    try { await client.auth.refreshSession(); } catch (e) { /* the current sign-in still works */ }
    showUpdate(set.data.session.user && set.data.session.user.email);
  }

  async function useTokenHash(client, tokenHash) {
    var result;
    try {
      result = await client.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
    } catch (e) {
      result = { error: e };
    }
    var error = result && result.error;
    var session = result && result.data && result.data.session;
    if (error && (isOffline(error) || isTooMany(error))) {
      // Nothing was used up; the same tap can be tried again.
      waitForRetry(function () { return useTokenHash(client, tokenHash); },
                   isTooMany(error) ? TEXT.tooMany : TEXT.offline);
      return;
    }
    pending = null;
    if (!error && session) {
      showUpdate(session.user && session.user.email);
      return;
    }
    showRequest(TEXT.expired);
  }

  function wireForms(client) {
    var cooling = false;

    // ---- Step 1: send the reset email. ----
    el("requestForm").addEventListener("submit", async function (event) {
      event.preventDefault();
      if (cooling) { return; }
      var email = el("email").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        say("requestMsg", TEXT.badEmail, false);
        return;
      }
      var button = el("sendBtn");
      button.disabled = true;
      var result;
      try {
        result = await client.auth.resetPasswordForEmail(email, { redirectTo: RESET_PAGE });
      } catch (e) {
        result = { error: e };
      }
      var error = result && result.error;
      if (!error) {
        // Same calm answer whether or not an account exists.
        say("requestMsg", TEXT.sent, true);
        coolDown(button);
        return;
      }
      button.disabled = false;
      if (isTooMany(error)) {
        say("requestMsg", TEXT.tooMany, false);
      } else if (errorCode(error) === "email_address_invalid" || errorCode(error) === "validation_failed") {
        say("requestMsg", TEXT.badEmail, false);
      } else if (isOffline(error)) {
        say("requestMsg", TEXT.offline, false);
      } else {
        say("requestMsg", TEXT.generic, false);
      }
    });

    // After a send, the button waits a minute (Supabase would refuse a
    // second email to the same address sooner anyway).
    function coolDown(button) {
      cooling = true;
      var left = RESEND_WAIT;
      button.textContent = "Sent";
      var timer = setInterval(function () {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          cooling = false;
          button.disabled = false;
          button.textContent = "Send Again";
        }
      }, 1000);
    }

    // ---- Step 1b: Continue (a token-form link, or a retry). ----
    el("continueBtn").addEventListener("click", async function () {
      if (!pending) { return; }
      var run = pending;
      pending = null;
      el("continueBtn").disabled = true;
      clear("confirmMsg");
      try {
        await run();
      } catch (e) {
        showRequest(TEXT.linkFailed);
      }
    });

    // ---- Step 2: save the new password. ----
    function clearPasswords() {
      el("pw1").value = "";
      el("pw2").value = "";
      el("showPw").checked = false;
      el("pw1").type = "password";
      el("pw2").type = "password";
    }

    el("showPw").addEventListener("change", function () {
      var type = el("showPw").checked ? "text" : "password";
      el("pw1").type = type;
      el("pw2").type = type;
    });

    el("updateForm").addEventListener("submit", async function (event) {
      event.preventDefault();
      var pw1 = el("pw1").value;
      var pw2 = el("pw2").value;
      if (pw1.length < MIN_LEN) { say("updateMsg", TEXT.short, false); return; }
      if (new TextEncoder().encode(pw1).length > MAX_BYTES) { say("updateMsg", TEXT.long, false); return; }
      if (pw1 !== pw2) { say("updateMsg", TEXT.mismatch, false); return; }

      var button = el("saveBtn");
      button.disabled = true;
      var result;
      try {
        result = await client.auth.updateUser({ password: pw1 });
      } catch (e) {
        result = { error: e };
      }
      pw1 = "";
      pw2 = "";
      var error = result && result.error;

      if (!error) {
        clearPasswords();
        // Scope "local" signs out only this browser. Without it the library
        // signs the account out everywhere, including the person's phone.
        try { await client.auth.signOut({ scope: "local" }); } catch (e) { /* nothing to undo */ }
        try { window.sessionStorage.clear(); } catch (e) { /* storage blocked */ }
        only("done");
        button.disabled = false;
        return;
      }

      button.disabled = false;
      var code = errorCode(error);
      if (code === "same_password") {
        say("updateMsg", TEXT.same, false);
      } else if (code === "validation_failed") {
        say("updateMsg", TEXT.long, false);
      } else if (code === "weak_password" || (error && error.name === "AuthWeakPasswordError")) {
        say("updateMsg", weakText(error), false);
      } else if (isTooMany(error)) {
        say("updateMsg", TEXT.tooMany, false);
      } else if (isOffline(error)) {
        say("updateMsg", TEXT.offline, false);
      } else if (isSessionGone(error)) {
        try { await client.auth.signOut({ scope: "local" }); } catch (e) { /* already gone */ }
        clearPasswords();
        showRequest(TEXT.timedOut);
      } else {
        say("updateMsg", TEXT.generic, false);
      }
    });
  }
})();
