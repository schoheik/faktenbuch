/* Suchfunktion für die Fragenliste auf der Startseite: filtert die
   Fragestellungen nach Stichworten und Hashtags. Ohne JavaScript bleibt die
   vollständige Liste sichtbar, das Suchfeld wird dann ausgeblendet. */
(function () {
  'use strict';

  var controls = document.querySelector('[data-question-controls]');
  var input = document.querySelector('[data-question-search]');
  var clearBtn = document.querySelector('[data-question-clear]');
  var status = document.querySelector('[data-question-status]');
  var empty = document.querySelector('[data-question-empty]');
  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-question]'));
  if (!input || !cards.length) return;

  function normalize(text) {
    var s = String(text).toLowerCase();
    if (s.normalize) {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return s
      .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss')
      .replace(/#/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Suchtext je Frage: sichtbarer Text, Hashtags und zusätzliche Stichworte. */
  cards.forEach(function (card) {
    var tagButtons = Array.prototype.slice.call(card.querySelectorAll('[data-tag]'))
      .map(function (btn) { return btn.dataset.tag; })
      .join(' ');
    card.searchText = normalize(
      card.textContent + ' ' + (card.dataset.tags || '') + ' ' + tagButtons
    );
  });

  function apply() {
    var query = normalize(input.value);
    var terms = query ? query.split(' ') : [];
    var shown = 0;

    cards.forEach(function (card) {
      var match = terms.every(function (term) {
        return card.searchText.indexOf(term) !== -1;
      });
      card.hidden = !match;
      if (match) shown++;
    });

    if (status) {
      status.textContent = shown === cards.length
        ? (cards.length === 1 ? '1 Frage' : 'Alle ' + cards.length + ' Fragen')
        : shown + ' von ' + cards.length + ' Fragen';
    }
    if (empty) empty.hidden = shown !== 0;
    if (clearBtn) clearBtn.hidden = input.value === '';
  }

  function clear() {
    input.value = '';
    apply();
    input.focus();
  }

  if (controls) controls.hidden = false;
  input.addEventListener('input', apply);
  input.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && input.value !== '') {
      ev.preventDefault();
      clear();
    }
  });
  if (clearBtn) clearBtn.addEventListener('click', clear);

  Array.prototype.slice.call(document.querySelectorAll('[data-tag]')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tag = '#' + btn.dataset.tag;
      input.value = input.value === tag ? '' : tag;
      apply();
      input.focus();
    });
  });

  apply();
})();
