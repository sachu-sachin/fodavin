/* Fodavin course pages: student-offer popup.
   Opens once per browser session, after 20 seconds or when the visitor has
   scrolled 45% of the page, whichever comes first. Never opens while someone
   is typing in a form, or after they have already sent a course enquiry.
   Buttons with data-bs-toggle="modal" data-bs-target="#courseOfferModal" open it any time. */
(function () {
  'use strict';

  var KEY_SEEN = 'fdvOfferSeen';
  var KEY_SENT = 'fdvCourseSent';

  function get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function set(k) { try { sessionStorage.setItem(k, '1'); } catch (e) { /* ignore */ } }

  function init() {
    var el = document.getElementById('courseOfferModal');
    if (!el || !window.bootstrap || !window.bootstrap.Modal) return;
    var modal = window.bootstrap.Modal.getOrCreateInstance(el);
    var done = false;

    el.addEventListener('shown.bs.modal', function () {
      set(KEY_SEEN);
      var first = el.querySelector('input[name="name"]');
      if (first) first.focus();
    });

    function busy() {
      var a = document.activeElement;
      return a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) ||
        document.querySelector('.modal.show');
    }

    function maybeOpen() {
      if (done) return;
      if (get(KEY_SEEN) || get(KEY_SENT)) { done = true; return; }
      if (busy()) return; // try again on the next trigger
      done = true;
      window.removeEventListener('scroll', onScroll);
      modal.show();
    }

    function onScroll() {
      var h = document.documentElement;
      if ((h.scrollTop + window.innerHeight) / h.scrollHeight >= 0.45) maybeOpen();
    }

    if (get(KEY_SEEN) || get(KEY_SENT)) return;
    window.setTimeout(maybeOpen, 20000);
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Bootstrap loads with defer before this file, so it is ready by DOMContentLoaded.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
