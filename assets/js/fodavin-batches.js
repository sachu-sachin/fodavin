/* Fodavin: upcoming course batch start dates.
   New batches start every Monday and Wednesday (India time).
   Fills every element with [data-fodavin-batches] with the next start dates.
   Optional data-fodavin-batches="4" sets how many dates to show.
   Without JavaScript the element keeps its static fallback text. */
(function () {
  'use strict';

  var START_DAYS = [1, 3]; // Monday, Wednesday
  var TZ = 'Asia/Kolkata';

  // Today's calendar date in India, as a UTC-midnight Date.
  function todayInIndia() {
    var parts = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date())
      .forEach(function (p) { parts[p.type] = p.value; });
    return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day));
  }

  function nextStarts(count) {
    var d = todayInIndia();
    var out = [];
    while (out.length < count) {
      d = new Date(d.getTime() + 86400000); // start from tomorrow
      if (START_DAYS.indexOf(d.getUTCDay()) !== -1) out.push(d);
    }
    return out;
  }

  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var fmt = { format: function (d) { // e.g. "Mon, 7 Dec 2026"
    return DAYS[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  } };

  function render(el) {
    var count = parseInt(el.getAttribute('data-fodavin-batches'), 10) || 4;
    var list = document.createElement('ul');
    list.className = 'list-unstyled mb-0 d-flex flex-column gap-2 fs-5';
    nextStarts(count).forEach(function (d, i) {
      var li = document.createElement('li');
      li.className = 'd-flex align-items-center gap-2 flex-wrap';
      var time = document.createElement('time');
      time.setAttribute('datetime', d.toISOString().slice(0, 10));
      time.textContent = fmt.format(d);
      li.appendChild(time);
      if (i === 0) {
        var badge = document.createElement('span');
        badge.className = 'badge text-bg-dark';
        badge.textContent = 'Next batch';
        li.appendChild(badge);
      }
      list.appendChild(li);
    });
    el.replaceChildren(list);
  }

  function init() {
    var els = document.querySelectorAll('[data-fodavin-batches]');
    for (var i = 0; i < els.length; i++) {
      try { render(els[i]); } catch (e) { /* keep fallback text */ }
    }
    // Inline "next batch" text, e.g. in the offer strip and popup.
    var nexts = document.querySelectorAll('[data-fodavin-next-batch]');
    if (nexts.length) {
      try {
        var label = fmt.format(nextStarts(1)[0]);
        for (var j = 0; j < nexts.length; j++) nexts[j].textContent = label;
      } catch (e) { /* keep fallback text */ }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
