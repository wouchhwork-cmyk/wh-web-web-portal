/*
 * Whether the model provider is answering, on the platform admin page.
 *
 * WHY THIS EXISTS AT ALL. On 29 Nov the chat model was switched to
 * gemini-3.5-flash, Google returned `503 UNAVAILABLE — this model is currently
 * experiencing high demand` on every call, and nothing in this portal moved.
 * Four messages went unanswered and the first anybody knew was a customer
 * writing "You know i am not happy with your attitude". The service had been
 * recording every one of those failures the whole time; there was simply no
 * page that read them.
 *
 * SO THE BANNER IS THE FEATURE AND THE TABLE IS THE FOOTNOTE. A page that
 * reports an outage accurately to whoever happens to open it would have
 * changed nothing that day. The strip at the top of the document renders on
 * every load, healthy or not, so a reader learns where it is while it is green
 * — and the one time it is red, they are already looking at it.
 *
 * A COUNT IN A WINDOW, NOT A RATE. One 503 is weather and recovers on its own,
 * which is why this must not shout about one. Five inside a few minutes is a
 * provider that is not coming back by itself, and telling those two apart is
 * the whole value of the thing. Both numbers come from the API, which reads
 * them from CHAT_FAILURE_ALERT_COUNT and CHAT_FAILURE_ALERT_WINDOW_MINUTES —
 * the right threshold for a bad ten minutes is not the right one for a key
 * that has been revoked, so neither is baked in here.
 */
(function () {
  if (!window.api || !document.getElementById('modelHealthPanel')) return;

  /*
   * The alert window is measured in MINUTES, so half a minute is already far
   * finer than the thing being reported — and anything shorter would mostly
   * re-read the same aggregate. Two indexes serve the whole page
   * (model_calls_health_idx and the partial failures one), so the cost of a
   * tab left open is a pair of index scans twice a minute.
   */
  var REFRESH_MS = 30000;

  var banner = document.getElementById('modelAlert');
  var bannerText = banner.querySelector('.model-alert-text');
  var inUse = document.getElementById('mhInUse');
  var tiles = document.getElementById('mhTiles');
  var modelRows = document.getElementById('mhModelRows');
  var failureRows = document.getElementById('mhFailureRows');
  var windowLabel = document.getElementById('mhWindow');
  var updated = document.getElementById('mhUpdated');
  var message = document.getElementById('mhMessage');
  var timer = null;

  /*
   * One request at a time. `setInterval` does not wait for the previous call,
   * so a slow response lets them stack and an OLDER answer can render after a
   * newer one — on a monitor, a wrong number presented confidently is worse
   * than a late one.
   */
  var inFlight = false;

  function number(value) {
    return (value || 0).toLocaleString();
  }

  function millis(value) {
    return value === null || value === undefined ? '—' : number(value) + ' ms';
  }

  function when(value) {
    return value ? new Date(value).toLocaleString() : '—';
  }

  /**
   * Minutes, said the way a person would say them.
   *
   * The window is CONFIGURED (CHAT_FAILURE_ALERT_WINDOW_MINUTES) and arrives
   * with every response, so it is never written into this page — a banner that
   * says "15 minutes" while the service counts over 60 is worse than one that
   * says nothing, because it is believed.
   */
  function minutes(value) {
    if (!value && value !== 0) return 'few minutes';
    if (value === 60) return 'hour';
    if (value % 60 === 0) return value / 60 + ' hours';
    return value + ' minutes';
  }

  function hours(value) {
    if (!value && value !== 0) return 'the window';
    return value === 1 ? 'the last hour' : 'the last ' + value + ' hours';
  }

  /** Built from nodes rather than a string: none of this is ours to trust. */
  function line(className, text) {
    var node = document.createElement('div');
    node.className = className;
    node.textContent = text;
    return node;
  }

  function cell(text) {
    var td = document.createElement('td');
    td.textContent = text;
    return td;
  }

  function emptyRow(body, span, text) {
    var tr = document.createElement('tr');
    var td = document.createElement('td');
    td.colSpan = span;
    td.textContent = text;
    tr.appendChild(td);
    body.appendChild(tr);
  }

  /**
   * The strip at the top of the page, in one of four states.
   *
   * THE FOURTH ONE IS THE EASIEST TO FORGET AND THE MOST DANGEROUS. If the
   * health request itself fails, the banner must not keep saying everything is
   * fine — a monitor that goes green when it loses its own data source is
   * worse than no monitor, because somebody is now relying on it.
   */
  function renderBanner(data, failure) {
    banner.className = 'model-alert';
    bannerText.innerHTML = '';

    if (failure) {
      banner.classList.add('is-stale');
      bannerText.appendChild(
        line('model-alert-head', 'This page cannot tell you whether the model is answering.'),
      );
      bannerText.appendChild(
        line(
          'model-alert-why',
          'Its own request failed, so the figures below are from the last successful read. ' +
            (failure.message || 'Request failed.'),
        ),
      );
      return;
    }

    var alert = data.alert || {};
    var using = data.inUse || {};
    var window_ = minutes(alert.windowMinutes);

    if (alert.raised) {
      banner.classList.add('is-raised');
      bannerText.appendChild(
        line(
          'model-alert-head',
          number(alert.failures) +
            (alert.failures === 1 ? ' model call has' : ' model calls have') +
            ' failed in the last ' +
            window_ +
            '. The assistant is not answering customers.',
        ),
      );
      bannerText.appendChild(
        line(
          'model-alert-why',
          'The alert raises at ' +
            number(alert.threshold) +
            ' in the last ' +
            window_ +
            ' — this is ' +
            number(alert.failures) +
            '. Calling ' +
            (using.provider || 'unknown provider') +
            ' · ' +
            (using.model || 'no model set') +
            '. See the codes below for which kind of failure, and the service log for the ' +
            'provider’s own words.',
        ),
      );
      return;
    }

    /*
     * No key is its OWN state rather than a green one. An assistant that is
     * silent because nobody configured a key looks exactly like one whose
     * provider is down, and the two need completely different people — saying
     * which costs a line and saves an investigation.
     */
    if (using.enabled === false) {
      banner.classList.add('is-unconfigured');
      bannerText.appendChild(
        line(
          'model-alert-head',
          'No key for ' + (using.provider || 'the chosen provider') + ', so no call is made.',
        ),
      );
      bannerText.appendChild(
        line(
          'model-alert-why',
          'Nothing is failing because nothing is being attempted. Set a key in “How the ' +
            'assistant replies” above, or in this environment.',
        ),
      );
      return;
    }

    banner.classList.add('is-clear');
    bannerText.appendChild(
      line(
        'model-alert-head',
        alert.failures > 0
          ? number(alert.failures) +
              ' failed call' +
              (alert.failures === 1 ? '' : 's') +
              ' in the last ' +
              window_ +
              ' — under the ' +
              number(alert.threshold) +
              ' that raises the alert.'
          : 'The model provider is answering. No failed calls in the last ' + window_ + '.',
      ),
    );
    bannerText.appendChild(
      line(
        'model-alert-why',
        'Calling ' +
          (using.provider || 'unknown provider') +
          ' · ' +
          (using.model || 'no model set') +
          ', key present. This strip turns red at ' +
          number(alert.threshold) +
          ' failures in the last ' +
          window_ +
          '.',
      ),
    );
  }

  /** Provider, model and key, repeated in the panel for somebody who scrolled. */
  function renderInUse(data) {
    var using = data.inUse || {};
    inUse.innerHTML = '';

    var row = document.createElement('div');
    row.className = 'mh-inuse';

    var pill = document.createElement('span');
    pill.className = 'pill ' + (using.enabled ? 'ok' : 'warning');
    pill.textContent = using.enabled ? 'key present' : 'no key';

    row.appendChild(
      line('mh-inuse-model', (using.provider || '—') + ' · ' + (using.model || '—')),
    );
    row.appendChild(pill);
    inUse.appendChild(row);
  }

  function renderTiles(data) {
    var totals = data.totals || {};
    var entries = [
      ['Calls', totals.calls],
      ['Answered', totals.ok],
      ['Failed', totals.failed],
      /* Beside `failed`, never folded into it: "we stopped listening" is a
         different claim from "the provider refused", and only one of them is
         about the provider. */
      ['Never answered', totals.unknown],
      ['In flight', totals.inFlight],
      ['Tokens', totals.totalTokens],
    ];

    tiles.innerHTML = '';
    entries.forEach(function (entry) {
      var box = document.createElement('div');
      box.className = 'tile';
      box.innerHTML = '<div class="n"></div><div class="k"></div>';
      box.querySelector('.n').textContent = number(entry[1]);
      box.querySelector('.k').textContent = entry[0];
      tiles.appendChild(box);
    });
  }

  function renderModels(data) {
    var rows = data.byModel || [];
    modelRows.innerHTML = '';

    if (rows.length === 0) {
      emptyRow(
        modelRows,
        12,
        'No model has been called in this window. That is not the same as healthy — if the ' +
          'assistant should be replying, nothing is reaching the provider at all.',
      );
      return;
    }

    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      /*
       * Not clickable, and no hover affordance worth reading: there is nothing
       * underneath to open. Every row here is an aggregate, and the individual
       * calls it came from belong to businesses this console must not open.
       */
      tr.style.cursor = 'default';
      [
        row.provider,
        row.model,
        String(row.purpose || '').replace(/_/g, ' '),
        number(row.calls),
        number(row.ok),
        number(row.failed),
        number(row.unknown),
        number(row.inFlight),
        millis(row.p50Ms),
        millis(row.p95Ms),
        number(row.totalTokens),
        when(row.lastAt),
      ].forEach(function (text) {
        tr.appendChild(cell(text));
      });

      // A model with any failure at all is worth finding by eye in a long table.
      if ((row.failed || 0) + (row.unknown || 0) > 0) tr.className = 'mh-has-failures';
      modelRows.appendChild(tr);
    });
  }

  function renderFailures(data) {
    var rows = data.failures || [];
    failureRows.innerHTML = '';

    if (rows.length === 0) {
      emptyRow(failureRows, 2, 'Nothing has failed in this window.');
      return;
    }

    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      tr.style.cursor = 'default';
      tr.appendChild(cell(row.code));
      tr.appendChild(cell(number(row.count)));
      failureRows.appendChild(tr);
    });
  }

  function render(data) {
    windowLabel.textContent = hours(data.windowHours);
    renderBanner(data, null);
    renderInUse(data);
    renderTiles(data);
    renderModels(data);
    renderFailures(data);
  }

  async function load() {
    if (inFlight) return;
    inFlight = true;
    try {
      var result = await window.api.request('/platform/model-health');
      message.innerHTML = '';
      render(result.data);
      updated.textContent = 'updated ' + new Date().toLocaleTimeString();
    } catch (error) {
      /*
       * A 401 means the token expired while the tab sat open — the same
       * handling as the rest of this page, rather than an error box nobody can
       * act on.
       */
      if (error.status === 401) {
        window.api.clearSession();
        window.location.href = 'index.html';
        return;
      }

      /*
       * The tables keep whatever they last drew; only the banner changes, and
       * it changes to say it does not know. Blanking the panel would look
       * exactly like a platform on which nothing is happening.
       */
      renderBanner(null, error);
      message.innerHTML = '';
      var box = document.createElement('div');
      box.className = 'message error';
      box.textContent = error.message || 'Could not read the model health view.';
      if (error.code) {
        var code = document.createElement('span');
        code.className = 'code';
        code.textContent = error.code;
        box.appendChild(code);
      }
      message.appendChild(box);
    } finally {
      inFlight = false;
    }
  }

  function startAuto() {
    if (timer) clearInterval(timer);
    timer = setInterval(load, REFRESH_MS);
  }

  function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  document.getElementById('mhRefresh').addEventListener('click', function () {
    void load();
  });

  /*
   * Polling a hidden tab is pure waste, and coming back to a stale banner is
   * worse than waiting one beat for a fresh one — a green strip that was
   * computed an hour ago is the exact failure this page was built to end.
   */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopAuto();
    } else {
      void load();
      startAuto();
    }
  });

  void load();
  startAuto();
})();
