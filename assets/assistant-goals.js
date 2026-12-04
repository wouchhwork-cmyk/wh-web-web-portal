/*
 * What the assistant collects, and when.
 *
 * ITS OWN SCRIPT AND ITS OWN SAVE, deliberately. The rest of this page is
 * one business record saved in one request; each goal here is a separate
 * resource behind a different permission, and folding them into the page
 * save would mean a failure on one silently discarding edits to the other.
 *
 * A CLOSED SET OF CHOICES, WHICH IS THE POINT. Nobody here writes what the
 * assistant says — that sentence lives in code and is argued over in a pull
 * request. A business chooses which details it needs and whether they are
 * asked for before or after. The difference matters: an admin who can author
 * a goal eventually authors "push the premium plan at everybody".
 */
(function () {
  if (!window.api.requireSession()) return;

  const rows = document.getElementById('goalRows');
  const message = document.getElementById('goalsMessage');
  if (!rows) return;

  /* What each detail is called to somebody reading the screen. */
  const DETAIL_LABELS = {
    mobile: 'Phone number',
    email: 'Email address',
    name: 'Name',
  };

  /*
   * The timing, in the terms a business thinks in rather than ours. The
   * descriptions are not decoration: "ask first" withholds something the
   * customer already owns until they hand something over, and somebody
   * choosing it should be choosing it knowingly.
   */
  const MODE_LABELS = {
    prerequisite: 'Ask first, then tell them',
    postrequisite: 'Tell them first, then ask',
    standalone: 'Ask on its own',
  };

  const MODE_NOTES = {
    prerequisite:
      'The assistant says there is a reward waiting without saying how much, and asks for ' +
      'the details before telling them.',
    postrequisite:
      'The assistant tells them what they have earned, then asks for the details so it can ' +
      'reach them.',
    standalone: 'The assistant asks for these details on their own, not attached to a reward.',
  };

  function show(kind, text, code) {
    message.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'message ' + kind;
    box.textContent = text;
    if (code) {
      const small = document.createElement('span');
      small.className = 'muted';
      small.textContent = ' (' + code + ')';
      box.appendChild(small);
    }
    message.appendChild(box);
  }

  function field(labelText, control) {
    const wrap = document.createElement('label');
    wrap.className = 'field';
    const span = document.createElement('span');
    span.textContent = labelText;
    wrap.appendChild(span);
    wrap.appendChild(control);
    return wrap;
  }

  function draw(goals) {
    rows.innerHTML = '';

    /*
     * AN EMPTY LIST SAYS SO. It rendered as a heading with nothing under it,
     * which reads as a half-built screen rather than an answer — and it is
     * exactly how a response this code failed to unwrap went unnoticed.
     */
    if (!goals || goals.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'No assistant goals are available to configure.';
      rows.appendChild(empty);
      return;
    }

    goals.forEach(function (goal) {
      const card = document.createElement('div');
      card.className = 'goal-card';

      const head = document.createElement('h3');
      head.textContent = goal.label;
      card.appendChild(head);

      /* Off is not the same as empty: switching it off keeps the choices,
         so turning it back on does not mean remembering them. */
      const enabled = document.createElement('input');
      enabled.type = 'checkbox';
      enabled.checked = goal.isEnabled === true;
      const enabledWrap = document.createElement('label');
      enabledWrap.className = 'check';
      enabledWrap.appendChild(enabled);
      const enabledText = document.createElement('span');
      enabledText.textContent = 'Collect details for this';
      enabledWrap.appendChild(enabledText);
      card.appendChild(enabledWrap);

      const mode = document.createElement('select');
      (goal.modes || []).forEach(function (one) {
        const option = document.createElement('option');
        option.value = one;
        option.textContent = MODE_LABELS[one] || one;
        if (goal.mode === one) option.selected = true;
        mode.appendChild(option);
      });
      card.appendChild(field('When', mode));

      const note = document.createElement('p');
      note.className = 'muted goal-note';
      card.appendChild(note);
      const describe = function () {
        note.textContent = MODE_NOTES[mode.value] || '';
      };
      mode.addEventListener('change', describe);
      describe();

      const details = document.createElement('div');
      details.className = 'goal-details';
      const boxes = {};
      Object.keys(DETAIL_LABELS).forEach(function (kind) {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = (goal.requires || []).indexOf(kind) !== -1;
        boxes[kind] = box;

        const wrap = document.createElement('label');
        wrap.className = 'check';
        wrap.appendChild(box);
        const text = document.createElement('span');
        text.textContent = DETAIL_LABELS[kind];
        wrap.appendChild(text);
        details.appendChild(wrap);
      });
      card.appendChild(field('Collect', details));

      /*
       * ALREADY ON THE RECORD IS NEVER ASKED FOR, and saying so here is
       * what stops somebody reading an empty report as a broken feature.
       */
      const caveat = document.createElement('p');
      caveat.className = 'muted goal-note';
      caveat.textContent =
        'Anything already on a customer’s record is skipped — they are only asked for ' +
        'what is missing, and never asked twice.';
      card.appendChild(caveat);

      const save = document.createElement('button');
      save.type = 'button';
      save.textContent = 'Save';
      save.addEventListener('click', function () {
        const requires = Object.keys(boxes).filter(function (kind) {
          return boxes[kind].checked;
        });

        /* Caught here as well as by the server, because the server's
           message arrives after a round trip and this one is instant. */
        if (enabled.checked && requires.length === 0) {
          show('error', 'Choose at least one detail, or turn this off.');
          return;
        }

        save.disabled = true;
        window.api
          .request('/assistant-goals/requirements/' + encodeURIComponent(goal.key), {
            method: 'PUT',
            body: { mode: mode.value, requires: requires, isEnabled: enabled.checked },
          })
          .then(function (result) {
            show('success', goal.label + ' saved.');
            /* `request` unwraps the envelope: the payload is on `data`. */
            draw((result.data && result.data.goals) || []);
          })
          .catch(function (error) {
            show('error', error.message, error.code);
          })
          .finally(function () {
            save.disabled = false;
          });
      });

      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.appendChild(save);
      card.appendChild(actions);

      rows.appendChild(card);
    });
  }

  window.api
    .request('/assistant-goals/requirements')
    .then(function (result) {
      draw((result.data && result.data.goals) || []);
    })
    .catch(function (error) {
      /* A business without permission to manage settings simply does not
         see this panel, rather than seeing it broken. */
      const panel = document.getElementById('assistantGoals');
      if (error.code === 'PERMISSION_DENIED' && panel) {
        panel.hidden = true;
        return;
      }
      show('error', error.message, error.code);
    });
})();
