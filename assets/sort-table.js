/* Sortierbare Tabelle: Die gewählte Spalte rückt direkt hinter die Lebensmittel
   und sortiert auf- oder absteigend. Ohne JavaScript bleibt die Tabelle lesbar. */
(function () {
  'use strict';

  var table = document.querySelector('[data-sortable-table]');
  if (!table || !table.tHead || !table.tBodies.length) return;

  var theadRow = table.tHead.rows[0];
  var tbody = table.tBodies[0];
  var status = document.querySelector('[data-sort-status]');
  var headers = Array.prototype.slice.call(theadRow.querySelectorAll('th[data-key]'));
  var byKey = {};
  var labels = {};
  headers.forEach(function (th) {
    byKey[th.dataset.key] = th;
    var label = th.querySelector('.sort-label');
    labels[th.dataset.key] = label ? label.textContent.trim() : th.textContent.trim();
  });

  var baseOrder = headers.map(function (th) { return th.dataset.key; });
  var metricOrder = baseOrder.filter(function (k) { return k !== 'name'; });
  var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));

  var state = {
    key: table.dataset.defaultSort || 'preis',
    dir: table.dataset.defaultDir || 'asc'
  };

  function columnOrder() {
    if (state.key === 'name') return baseOrder.slice();
    return ['name', state.key].concat(metricOrder.filter(function (k) { return k !== state.key; }));
  }

  function cellValue(row, key) {
    var cell = row.querySelector('[data-key="' + key + '"]');
    if (!cell) return '';
    if (cell.dataset.value !== undefined) return Number(cell.dataset.value);
    return cell.textContent.trim();
  }

  /* Abgeleitete Spalten werden aus den Basisspalten derselben Zeile berechnet. */
  function fmt(num, digits) {
    return num.toFixed(digits).replace('.', ',');
  }

  function computeDerived() {
    var derived = tbody.querySelectorAll('[data-derived]');
    Array.prototype.forEach.call(derived, function (cell) {
      var parts = (cell.dataset.from || '').split(' ');
      var row = cell.closest('tr');
      var a = cellValue(row, parts[0]);
      var b = cellValue(row, parts[1]);
      if (typeof a !== 'number' || typeof b !== 'number' || !b) return;
      var value = a / b;
      cell.dataset.value = String(value);
      var main = cell.querySelector('.cell-main');
      var sub = cell.querySelector('.cell-sub');
      if (cell.dataset.derived === 'euro-pro-kcal') {
        if (main) main.textContent = fmt(value, 4) + ' €/kcal';
        if (sub) sub.textContent = fmt(value * 1000, 2) + ' €/1.000 kcal';
      } else if (cell.dataset.derived === 'energie-pro-kcal') {
        if (main) main.textContent = fmt(value, 4) + ' MJ/kcal';
        if (sub) sub.textContent = fmt(value * 1000, 2) + ' kJ/kcal';
      }
    });
  }

  function render() {
    var focusedBtn = document.activeElement && document.activeElement.closest
      ? document.activeElement.closest('.sort-btn')
      : null;
    var keys = columnOrder();

    keys.forEach(function (key) {
      var th = byKey[key];
      theadRow.appendChild(th);
      var active = key === state.key;
      var btn = th.querySelector('.sort-btn');
      var arrow = th.querySelector('.sort-arrow');
      th.classList.toggle('is-sorted', active);
      th.setAttribute('aria-sort', active ? (state.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      if (arrow) arrow.textContent = active ? (state.dir === 'asc' ? '▲' : '▼') : '↕';
      if (btn) {
        btn.setAttribute('aria-label', labels[key] + (active
          ? (state.dir === 'asc' ? ', aufsteigend sortiert; klicken für absteigend' : ', absteigend sortiert; klicken für aufsteigend')
          : ', klicken zum Sortieren'));
      }
    });

    var sorted = rows.slice().sort(function (a, b) {
      var va = cellValue(a, state.key);
      var vb = cellValue(b, state.key);
      var cmp = typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va).localeCompare(String(vb), 'de');
      return state.dir === 'asc' ? cmp : -cmp;
    });

    sorted.forEach(function (row) {
      keys.forEach(function (key) {
        var cell = row.querySelector('[data-key="' + key + '"]');
        if (cell) row.appendChild(cell);
      });
      tbody.appendChild(row);
    });

    if (status) {
      status.textContent = 'Sortiert nach: ' + labels[state.key] + ' · ' +
        (state.dir === 'asc' ? 'aufsteigend (↑)' : 'absteigend (↓)') +
        ' – diese Spalte steht direkt nach „Lebensmittel“.';
    }
    if (focusedBtn) focusedBtn.focus();
  }

  headers.forEach(function (th) {
    var btn = th.querySelector('.sort-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var key = th.dataset.key;
      if (state.key === key) {
        state.dir = state.dir === 'asc' ? 'desc' : 'asc';
      } else {
        state.key = key;
        state.dir = 'asc';
      }
      render();
    });
  });

  computeDerived();
  render();
})();
