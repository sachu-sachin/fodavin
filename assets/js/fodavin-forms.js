/**
 * Progressive enhancement for the contact and newsletter forms.
 *
 * Any <form data-fodavin-form="contact|newsletter|course"> on the page is handled here:
 * validation, honeypot, loading state, and inline success/error messaging.
 * Submissions POST to the Apps Script endpoint in fodavin-config.js.
 * Also sends Meta Pixel Lead (contact form accepted) and Contact (WhatsApp/call/email click).
 */
(function () {
  'use strict';

  var cfg = window.FODAVIN_CONFIG || {};

  function field(form, name) {
    return form.querySelector('[name="' + name + '"]');
  }

  function value(form, name) {
    var el = field(form, name);
    return el ? el.value.trim() : '';
  }

  function statusBox(form) {
    var box = form.querySelector('.form-status');
    if (!box) {
      box = document.createElement('p');
      box.className = 'form-status';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      form.appendChild(box);
    }
    return box;
  }

  function setStatus(form, kind, message) {
    var box = statusBox(form);
    box.className = 'form-status form-status-' + kind;
    box.textContent = message;
  }

  function clearStatus(form) {
    var box = form.querySelector('.form-status');
    if (box) {
      box.className = 'form-status';
      box.textContent = '';
    }
  }

  function setBusy(form, busy) {
    var btn = form.querySelector('[type="submit"]');
    if (!btn) return;
    if (busy) {
      btn.dataset.originalLabel = btn.dataset.originalLabel || btn.innerHTML;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      var label = btn.querySelector('.btn-text');
      if (label) {
        label.dataset.originalText = label.dataset.originalText || label.textContent;
        label.textContent = 'Sending…';
      } else {
        btn.textContent = 'Sending…';
      }
    } else {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      var lbl = btn.querySelector('.btn-text');
      if (lbl && lbl.dataset.originalText) {
        lbl.textContent = lbl.dataset.originalText;
      } else if (btn.dataset.originalLabel) {
        btn.innerHTML = btn.dataset.originalLabel;
      }
    }
  }

  /** The optional topic picker travels inside the message, so the backend needs no new column. */
  function withTopic(form) {
    var topic = value(form, 'topic');
    var message = value(form, 'message');
    return topic ? 'Topic: ' + topic + '\n\n' + message : message;
  }

  // --- Partner referrals (see fodavin-ref.js) --------------------------------

  /** Contact-form topics mapped to partner-program service slugs. */
  var TOPIC_TO_SERVICE = {
    'Website or ecommerce store': 'website-development',
    'Custom, billing or ERP software': 'custom-software',
    'Mobile app': 'mobile-app',
    'SEO and digital marketing': 'seo',
    'Something else': 'other'
  };

  /** { token, code } from a partner link, or a code the visitor typed, or null. */
  function referral(form) {
    var ref = window.FODAVIN_REF && window.FODAVIN_REF.get();
    var typed = value(form, 'referral_code').toUpperCase();
    var pattern = window.FODAVIN_REF && window.FODAVIN_REF.codePattern;
    if (typed && pattern && !pattern.test(typed)) typed = '';
    if (!ref && !typed) return null;
    return { token: ref ? ref.token : null, code: ref ? ref.code : typed, typed: typed || null };
  }

  /**
   * Record a referred enquiry in the Partner Program as well. Runs after the
   * main backend has accepted the message; failures never affect the visitor.
   */
  function sendToPartnerProgram(fields, ref) {
    if (!cfg.partnerApi || !ref) return;
    fetch(cfg.partnerApi.replace(/\/+$/, '') + '/api/public/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        token: ref.token,
        referralCode: ref.typed,
        name: fields.name,
        email: fields.email,
        phone: fields.phone || undefined,
        service: TOPIC_TO_SERVICE[fields.topic] || undefined,
        requirement: fields.message,
        // The form states that sending it means agreeing to the privacy policy.
        consent: true,
        page: fields.page,
        company_website: fields.company_website
      })
    }).catch(function () { /* the enquiry already reached Fodavin */ });
  }

  // --- Meta Pixel (base code is in each page's <head>) ------------------------

  function pixel(event) {
    if (typeof window.fbq === 'function') window.fbq('track', event);
  }

  /** WhatsApp, call and email links count as a Contact. */
  function trackContactClicks() {
    document.addEventListener('click', function (ev) {
      var link = ev.target.closest && ev.target.closest('a[href]');
      if (!link) return;
      var href = link.getAttribute('href');
      if (/^(tel:|mailto:|https:\/\/(wa\.me|api\.whatsapp\.com)\/)/i.test(href)) pixel('Contact');
    });
  }

  /** Course enquiries: the course details travel inside the message column. */
  function courseMessage(form) {
    var student = field(form, 'college_student');
    var lines = [
      'Course: ' + (value(form, 'course') || '-'),
      'Preferred timing: ' + (value(form, 'slot') || '-'),
      'Language: ' + (value(form, 'language') || '-'),
      'College student: ' + (student && student.checked ? 'Yes' : 'No'),
      'Form: ' + (form.getAttribute('data-form-place') || '-')
    ];
    var note = value(form, 'message');
    return lines.join('\n') + (note ? '\n\n' + note : '');
  }

  function looksLikeEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  }

  function validate(form, type) {
    var email = value(form, 'email');
    if (!email) return 'Please enter your email address.';
    if (!looksLikeEmail(email)) return 'That email address does not look right.';

    if (type === 'contact') {
      if (!value(form, 'name')) return 'Please tell us your name.';
      if (!value(form, 'message')) return 'Please add a short message.';
    }
    if (type === 'course') {
      if (!value(form, 'name')) return 'Please tell us your name.';
      if (value(form, 'phone').replace(/\D/g, '').length < 10) return 'Please enter your phone or WhatsApp number.';
    }
    return null;
  }

  /** No endpoint configured yet - hand off to email rather than lose the message. */
  function mailtoFallback(form, type) {
    var to = cfg.fallbackEmail || 'enquiry@fodavin.in';
    var subject = type === 'contact'
      ? 'Website enquiry from ' + (value(form, 'name') || value(form, 'email'))
      : type === 'course' ? 'Course enquiry from ' + value(form, 'name')
      : 'Newsletter signup';
    var body = type === 'contact'
      ? 'Name: ' + value(form, 'name') + '\nEmail: ' + value(form, 'email') +
        '\n\n' + withTopic(form)
      : type === 'course'
      ? 'Name: ' + value(form, 'name') + '\nPhone: ' + value(form, 'phone') +
        '\nEmail: ' + value(form, 'email') + '\n\n' + courseMessage(form)
      : 'Please add ' + value(form, 'email') + ' to the mailing list.';

    window.location.href = 'mailto:' + to +
      '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(body);

    setStatus(form, 'info', 'Opening your email app so you can send this to us directly.');
  }

  function submit(form, type) {
    var problem = validate(form, type);
    if (problem) {
      setStatus(form, 'error', problem);
      var firstEmpty = form.querySelector('input:invalid, [name="name"], [name="email"]');
      if (firstEmpty) firstEmpty.focus();
      return;
    }

    if (!cfg.formsEndpoint) {
      mailtoFallback(form, type);
      return;
    }

    clearStatus(form);
    setBusy(form, true);

    var ref = type === 'contact' ? referral(form) : null;
    var payload = {
      action: 'submit',
      type: type,
      name: value(form, 'name'),
      email: value(form, 'email'),
      phone: value(form, 'phone'),
      // The referral travels inside the message, so the backend needs no new column.
      message: type === 'course' ? courseMessage(form) : (ref ?'Referral code: ' + ref.code + '\n\n' : '') + withTopic(form),
      page: window.location.pathname || '/',
      company_website: value(form, 'company_website') // honeypot
    };
    if (type === 'course') {
      // Also stored in their own sheet columns (Course, Preferred Timing, ...).
      var student = field(form, 'college_student');
      payload.course = value(form, 'course');
      payload.slot = value(form, 'slot');
      payload.language = value(form, 'language');
      payload.college_student = !!(student && student.checked);
      payload.form_place = form.getAttribute('data-form-place') || '';
    }
    var partnerFields = {
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      topic: value(form, 'topic'),
      message: value(form, 'message'),
      page: payload.page,
      company_website: payload.company_website
    };

    // No custom Content-Type header: that keeps this a "simple" CORS request,
    // which Apps Script can answer without a preflight it cannot serve.
    fetch(cfg.formsEndpoint, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        setBusy(form, false);
        if (data && data.ok) {
          sendToPartnerProgram(partnerFields, ref);
          if (type === 'contact' || type === 'course') pixel('Lead');
          if (type === 'course') {
            try { sessionStorage.setItem('fdvCourseSent', '1'); } catch (e) { /* ignore */ }
          }
          form.reset();
          setStatus(form, 'success', type === 'contact'
            ? 'Thanks — your message is with us. We reply within one working day.'
            : type === 'course'
            ? 'Thanks — we will call or WhatsApp you within one working day with the batch details.'
            : 'You are on the list. Thanks for subscribing.');
        } else {
          setStatus(form, 'error', (data && data.error) ||
            'Something went wrong. Please email us instead.');
        }
      })
      .catch(function () {
        setBusy(form, false);
        setStatus(form, 'error',
          'We could not reach the server. Please email ' +
          (cfg.fallbackEmail || 'us') + ' instead.');
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    trackContactClicks();
    var forms = document.querySelectorAll('[data-fodavin-form]');
    Array.prototype.forEach.call(forms, function (form) {
      var type = form.getAttribute('data-fodavin-form');
      form.setAttribute('novalidate', 'novalidate');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        submit(form, type);
      });
    });
  });
})();
