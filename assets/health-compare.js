/* Ländervergleich Gesundheit: sortierbare Tabelle, Gruppenfilter und zwei
   interaktive Diagramme (Balken und Punkte). Die Zahlen stehen als data-Werte
   in der Tabelle; ohne JavaScript bleibt die Tabelle vollständig lesbar. */
(function () {
  'use strict';

  var table = document.querySelector('[data-health-table]');
  if (!table || !table.tHead || !table.tBodies.length) return;

  var theadRow = table.tHead.rows[0];
  var tbody = table.tBodies[0];
  var status = document.querySelector('[data-health-status]');
  var ns = 'http://www.w3.org/2000/svg';
  var PLOT_W = 820;

  var GROUP_LABEL = {
    industrie: 'Industrienation',
    schwellenland: 'Schwellen- und Entwicklungsland'
  };

  Array.prototype.slice.call(document.querySelectorAll('[data-health-controls]')).forEach(function (el) {
    el.hidden = false;
  });

  function svgEl(name, attrs, text) {
    var node = document.createElementNS(ns, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, String(attrs[k])); });
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function fmtNum(num, digits) {
    return Number(num).toLocaleString('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function compareText(a, b) {
    return String(a).localeCompare(String(b), 'de');
  }

  function isMissing(value) {
    return value === null || value === undefined || value === '' ||
      (typeof value === 'number' && isNaN(value));
  }

  var headers = Array.prototype.slice.call(theadRow.querySelectorAll('th[data-key]'));
  var byKey = {};
  var labels = {};
  headers.forEach(function (th) {
    byKey[th.dataset.key] = th;
    var labelEl = th.querySelector('.sort-label');
    labels[th.dataset.key] = labelEl ? labelEl.textContent.trim() : th.textContent.trim();
  });

  /* Nur Spalten mit Einheit lassen sich in den Diagrammen als Kennzahl wählen. */
  var metrics = headers.filter(function (th) { return !!th.dataset.unit; }).map(function (th) {
    return { key: th.dataset.key, label: labels[th.dataset.key], unit: th.dataset.unit };
  });
  var byMetric = {};
  metrics.forEach(function (m) { byMetric[m.key] = m; });

  var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr')).map(function (tr) {
    var nameCell = tr.querySelector('[data-key="name"]');
    var values = {};
    headers.forEach(function (th) {
      var key = th.dataset.key;
      if (key === 'name') return;
      var cell = tr.querySelector('[data-key="' + key + '"]');
      var raw = cell && cell.dataset.value !== undefined ? cell.dataset.value : '';
      if (raw === '') { values[key] = null; return; }
      var num = Number(raw);
      values[key] = isNaN(num) ? raw : num;
    });
    return {
      tr: tr,
      iso: tr.dataset.iso || '',
      group: tr.dataset.group || 'industrie',
      name: nameCell.dataset.value || nameCell.textContent.trim(),
      values: values
    };
  });

  var filterButtons = Array.prototype.slice.call(document.querySelectorAll('[data-health-filter]'));
  var state = { key: 'uhc', dir: 'desc', filter: 'all' };
  var firstDir = { name: 'asc', gruppe: 'asc', uhc: 'desc', oop: 'desc', oop_jahr: 'desc', mirror_rank: 'asc' };
  var activeRow = null;
  var plots = [];

  function metricText(key, row) {
    var value = row.values[key];
    if (key === 'oop') {
      return labels[key] + ' ' + fmtNum(value, 1) + ' % (' + row.values.oop_jahr + ')';
    }
    return labels[key] + ' ' + fmtNum(value, 0) + ' Punkte';
  }

  function shortValue(key, value) {
    return key === 'oop' ? fmtNum(value, 1) + ' %' : fmtNum(value, 0);
  }

  function isVisible(row) {
    return state.filter === 'all' || row.group === state.filter;
  }

  function visibleRows() {
    return rows.filter(isVisible);
  }

  function axisInfo(metricKey, list) {
    var max = 100;
    if (metricKey === 'oop') {
      var highest = 0;
      list.forEach(function (row) {
        if (typeof row.values.oop === 'number' && row.values.oop > highest) highest = row.values.oop;
      });
      max = Math.max(40, Math.ceil(highest / 20) * 20);
    }
    var ticks = [];
    for (var t = 0; t <= max; t += 20) ticks.push(t);
    return { max: max, ticks: ticks };
  }

  function tickText(metricKey, value) {
    return metricKey === 'oop' ? fmtNum(value, 0) + ' %' : fmtNum(value, 0);
  }

  function bindMark(plot, row, g) {
    g.addEventListener('mouseenter', function () { setActive(row); });
    g.addEventListener('mouseleave', function () { setActive(null); });
    g.addEventListener('focus', function () { setActive(row); });
    g.addEventListener('blur', function () { setActive(null); });
    g.addEventListener('click', function () { setActive(row); });
    g.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        setActive(row);
      }
    });
  }

  /* ---------- Diagramme ---------- */

  function drawBars(plot) {
    var metricKey = plot.metricSel && byMetric[plot.metricSel.value] ? plot.metricSel.value : 'uhc';
    var meta = byMetric[metricKey];
    var list = visibleRows();
    var ML = 184, MR = 76, MT = 18, MB = 44, rowH = 27, barH = 18;
    var PH = Math.max(rowH, list.length * rowH);
    var H = MT + PH + MB;
    var PW = PLOT_W - ML - MR;
    var axis = axisInfo(metricKey, list);
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + PLOT_W + ' ' + H,
      role: 'group',
      'aria-label': 'Balkendiagramm: ' + meta.label + ' für ' + list.length + ' Länder'
    });

    axis.ticks.forEach(function (v) {
      var x = ML + (v / axis.max) * PW;
      svg.appendChild(svgEl('line', { x1: x, y1: MT, x2: x, y2: MT + PH, class: 'plot-grid' }));
      svg.appendChild(svgEl('text', { x: x, y: MT + PH + 20, 'text-anchor': 'middle', class: 'plot-tick' }, tickText(metricKey, v)));
    });
    svg.appendChild(svgEl('line', { x1: ML, y1: MT, x2: ML, y2: MT + PH, class: 'plot-axis-line' }));
    svg.appendChild(svgEl('line', { x1: ML, y1: MT + PH, x2: ML + PW, y2: MT + PH, class: 'plot-axis-line' }));
    svg.appendChild(svgEl('text', {
      x: ML + PW / 2, y: H - 8, 'text-anchor': 'middle', class: 'plot-axis-title'
    }, meta.label + ' (' + meta.unit + ')'));

    var ordered = list.slice();
    var mode = plot.sortSel ? plot.sortSel.value : 'desc';
    if (mode === 'desc') {
      ordered.sort(function (a, b) { return b.values[metricKey] - a.values[metricKey] || compareText(a.name, b.name); });
    } else if (mode === 'asc') {
      ordered.sort(function (a, b) { return a.values[metricKey] - b.values[metricKey] || compareText(a.name, b.name); });
    }

    ordered.forEach(function (row, i) {
      var value = row.values[metricKey];
      var cy = MT + i * rowH + rowH / 2;
      var barW = Math.max(2, (value / axis.max) * PW);
      var g = svgEl('g', {
        class: 'plot-bar ' + row.group,
        tabindex: '0',
        role: 'button',
        'aria-label': row.name + ' (' + row.iso + '): ' + metricText(metricKey, row) + ', ' + GROUP_LABEL[row.group]
      });
      g.appendChild(svgEl('rect', { x: ML, y: cy - barH / 2, width: barW, height: barH, rx: '4' }));
      g.appendChild(svgEl('text', { x: ML - 12, y: cy + 5, 'text-anchor': 'end', class: 'plot-tick bar-category' }, row.name));
      g.appendChild(svgEl('text', { x: ML + barW + 8, y: cy + 5, class: 'plot-tick bar-value' }, shortValue(metricKey, value)));
      bindMark(plot, row, g);
      svg.appendChild(g);
      plot.marks[row.iso] = g;
    });

    return svg;
  }

  /* Beschriftung (ISO-Kürzel) neben dem Punkt platzieren und Überdeckung vermeiden. */
  function placeIsoLabel(px, py, placedLabels, points, M, PW, PH) {
    var w = 36, h = 17;
    var candidates = [
      { x: px + 11, y: py + 4, anchor: 'start' },
      { x: px - 11, y: py + 4, anchor: 'end' },
      { x: px + 9, y: py - 9, anchor: 'start' },
      { x: px - 9, y: py - 9, anchor: 'end' },
      { x: px + 9, y: py + 21, anchor: 'start' },
      { x: px - 9, y: py + 21, anchor: 'end' },
      { x: px + 9, y: py - 24, anchor: 'start' },
      { x: px - 9, y: py - 24, anchor: 'end' }
    ];
    var best = null;
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var box = {
        x: c.anchor === 'start' ? c.x : c.x - w,
        y: c.y - 14, w: w, h: h
      };
      if (box.x < M.left + 2 || box.x + box.w > M.left + PW - 2 ||
          box.y < M.top + 2 || box.y + box.h > M.top + PH - 2) continue;
      var free = true;
      for (var j = 0; j < placedLabels.length; j++) {
        var p = placedLabels[j];
        if (box.x < p.x + p.w + 1 && box.x + box.w + 1 > p.x &&
            box.y < p.y + p.h + 1 && box.y + box.h + 1 > p.y) {
          free = false;
          break;
        }
      }
      if (free) {
        for (var k = 0; k < points.length; k++) {
          var pt = points[k];
          if (box.x < pt.px + 9 && box.x + box.w > pt.px - 9 &&
              box.y < pt.py + 9 && box.y + box.h > pt.py - 9) {
            free = false;
            break;
          }
        }
      }
      if (free) {
        placedLabels.push(box);
        best = { x: c.x, y: c.y, anchor: c.anchor };
        break;
      }
    }
    if (!best) {
      var fx = Math.max(M.left + 4, Math.min(px + 11, M.left + PW - w));
      var fy = Math.max(M.top + 16, Math.min(py + 4, M.top + PH - 4));
      placedLabels.push({ x: fx, y: fy - 14, w: w, h: h });
      best = { x: fx, y: fy, anchor: 'start' };
    }
    return best;
  }

  function drawPoints(plot) {
    var xKey = plot.xSel && byMetric[plot.xSel.value] ? plot.xSel.value : 'uhc';
    var yKey = plot.ySel && byMetric[plot.ySel.value] ? plot.ySel.value : 'oop';
    var list = visibleRows();
    var W = 820, H = 520, M = { top: 26, right: 34, bottom: 76, left: 78 };
    var PW = W - M.left - M.right, PH = H - M.top - M.bottom;
    var xAxis = axisInfo(xKey, list);
    var yAxis = axisInfo(yKey, list);
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      role: 'group',
      'aria-label': 'Punktdiagramm: ' + byMetric[xKey].label + ' gegen ' + byMetric[yKey].label + ', je ein Punkt pro Land'
    });

    xAxis.ticks.forEach(function (v) {
      var x = M.left + (v / xAxis.max) * PW;
      svg.appendChild(svgEl('line', { x1: x, y1: M.top, x2: x, y2: M.top + PH, class: 'plot-grid' }));
      svg.appendChild(svgEl('text', { x: x, y: M.top + PH + 22, 'text-anchor': 'middle', class: 'plot-tick' }, tickText(xKey, v)));
    });
    yAxis.ticks.forEach(function (v) {
      var y = M.top + PH - (v / yAxis.max) * PH;
      svg.appendChild(svgEl('line', { x1: M.left, y1: y, x2: M.left + PW, y2: y, class: 'plot-grid' }));
      svg.appendChild(svgEl('text', { x: M.left - 10, y: y + 4, 'text-anchor': 'end', class: 'plot-tick' }, tickText(yKey, v)));
    });
    svg.appendChild(svgEl('line', { x1: M.left, y1: M.top + PH, x2: M.left + PW, y2: M.top + PH, class: 'plot-axis-line' }));
    svg.appendChild(svgEl('line', { x1: M.left, y1: M.top, x2: M.left, y2: M.top + PH, class: 'plot-axis-line' }));
    svg.appendChild(svgEl('text', {
      x: M.left + PW / 2, y: H - 16, 'text-anchor': 'middle', class: 'plot-axis-title'
    }, byMetric[xKey].label + ' (' + byMetric[xKey].unit + ')'));
    svg.appendChild(svgEl('text', {
      x: 20, y: M.top + PH / 2, 'text-anchor': 'middle',
      transform: 'rotate(-90 20 ' + (M.top + PH / 2) + ')', class: 'plot-axis-title'
    }, byMetric[yKey].label + ' (' + byMetric[yKey].unit + ')'));

    /* Punkte leicht versetzen, damit dicht beieinanderliegende Länder sichtbar bleiben. */
    var coords = [];
    var placedPoints = [];
    list.slice().sort(function (a, b) {
      return a.values[xKey] - b.values[xKey] || a.values[yKey] - b.values[yKey];
    }).forEach(function (row) {
      var px = M.left + (row.values[xKey] / xAxis.max) * PW;
      var py = M.top + PH - (row.values[yKey] / yAxis.max) * PH;
      var shifts = [0, -13, 13, -26, 26, -39, 39, -52, 52];
      var chosen = py;
      for (var i = 0; i < shifts.length; i++) {
        var cand = py + shifts[i];
        if (cand < M.top + 6 || cand > M.top + PH - 6) continue;
        var ok = true;
        for (var j = 0; j < placedPoints.length; j++) {
          if (Math.abs(placedPoints[j].px - px) < 13 && Math.abs(placedPoints[j].py - cand) < 13) { ok = false; break; }
        }
        if (ok) { chosen = cand; break; }
      }
      placedPoints.push({ px: px, py: chosen });
      coords.push({ row: row, px: px, py: chosen });
    });

    var placedLabels = [];
    coords.slice().sort(function (a, b) { return a.py - b.py; }).forEach(function (c) {
      var label = placeIsoLabel(c.px, c.py, placedLabels, placedPoints, M, PW, PH);
      var g = svgEl('g', {
        class: 'plot-point ' + c.row.group,
        tabindex: '0',
        role: 'button',
        'aria-label': c.row.name + ' (' + c.row.iso + '): ' + metricText(xKey, c.row) + ', ' + metricText(yKey, c.row)
      });
      g.appendChild(svgEl('circle', { cx: c.px, cy: c.py, r: '6' }));
      g.appendChild(svgEl('text', { x: label.x, y: label.y, 'text-anchor': label.anchor }, c.row.iso));
      bindMark(plot, c.row, g);
      svg.appendChild(g);
      plot.marks[c.row.iso] = g;
    });

    return svg;
  }

  function drawPlot(plot) {
    plot.marks = {};
    var svg = plot.kind === 'points' ? drawPoints(plot) : drawBars(plot);
    plot.canvas.textContent = '';
    if (svg) plot.canvas.appendChild(svg);
    if (plot.fallback) plot.fallback.hidden = true;
  }

  function describeRow(plot, row) {
    var parts;
    if (plot.kind === 'bars') {
      var metricKey = plot.metricSel && byMetric[plot.metricSel.value] ? plot.metricSel.value : 'uhc';
      parts = [metricText(metricKey, row)];
    } else {
      var xKey = plot.xSel ? plot.xSel.value : 'uhc';
      var yKey = plot.ySel ? plot.ySel.value : 'oop';
      parts = xKey === yKey
        ? [metricText(xKey, row) + ' (auf beiden Achsen)']
        : [metricText(xKey, row), metricText(yKey, row)];
    }
    return row.name + ' (' + row.iso + '): ' + parts.join(' · ') + ' · ' + GROUP_LABEL[row.group];
  }

  function applyActive() {
    plots.forEach(function (plot) {
      Object.keys(plot.marks).forEach(function (iso) {
        plot.marks[iso].classList.toggle('is-active', !!activeRow && activeRow.iso === iso);
      });
      if (plot.readout) {
        plot.readout.textContent = activeRow ? describeRow(plot, activeRow) : plot.defaultReadout;
      }
    });
  }

  function setActive(row) {
    if (activeRow === row) return;
    if (activeRow) activeRow.tr.classList.remove('is-highlighted');
    activeRow = row;
    if (activeRow) activeRow.tr.classList.add('is-highlighted');
    applyActive();
  }

  function populateSelect(sel, preferred) {
    if (!sel) return;
    sel.textContent = '';
    metrics.forEach(function (m) {
      var opt = document.createElement('option');
      opt.value = m.key;
      opt.textContent = m.label + ' (' + m.unit + ')';
      sel.appendChild(opt);
    });
    sel.value = byMetric[preferred] ? preferred : (metrics[0] ? metrics[0].key : '');
  }

  Array.prototype.slice.call(document.querySelectorAll('[data-health-chart]')).forEach(function (figure) {
    var kind = figure.dataset.healthChart === 'points' ? 'points' : 'bars';
    var canvas = figure.querySelector('[data-health-canvas]');
    if (!canvas) return;
    var readout = figure.querySelector('[data-health-readout]');
    var fallback = figure.querySelector('[data-health-fallback]');
    var plot = {
      kind: kind,
      canvas: canvas,
      readout: readout,
      fallback: fallback,
      defaultReadout: readout ? readout.textContent.trim() : '',
      marks: {},
      metricSel: figure.querySelector('[data-health-metric]'),
      sortSel: figure.querySelector('[data-health-barsort]'),
      xSel: figure.querySelector('[data-health-x]'),
      ySel: figure.querySelector('[data-health-y]')
    };
    if (kind === 'bars') {
      populateSelect(plot.metricSel, figure.dataset.healthDefault || 'uhc');
      if (plot.metricSel) plot.metricSel.addEventListener('change', function () { drawPlot(plot); applyActive(); });
      if (plot.sortSel) plot.sortSel.addEventListener('change', function () { drawPlot(plot); applyActive(); });
    } else {
      populateSelect(plot.xSel, figure.dataset.healthDefaultX || 'uhc');
      populateSelect(plot.ySel, figure.dataset.healthDefaultY || 'oop');
      [plot.xSel, plot.ySel].forEach(function (sel) {
        if (sel) sel.addEventListener('change', function () { drawPlot(plot); applyActive(); });
      });
    }
    plots.push(plot);
  });

  /* ---------- Tabelle ---------- */

  function valueFor(row, key) {
    if (key === 'name') return row.name;
    return row.values[key];
  }

  function sortRows() {
    var key = state.key;
    var factor = state.dir === 'asc' ? 1 : -1;
    var textSort = key === 'name' || key === 'gruppe';
    var sorted = rows.slice().sort(function (a, b) {
      var va = valueFor(a, key);
      var vb = valueFor(b, key);
      var aMissing = isMissing(va);
      var bMissing = isMissing(vb);
      if (aMissing && bMissing) return compareText(a.name, b.name);
      if (aMissing) return 1;   /* fehlende Werte immer ans Ende */
      if (bMissing) return -1;
      var cmp = textSort ? compareText(va, vb) : Number(va) - Number(vb);
      if (cmp === 0) return compareText(a.name, b.name);
      return cmp * factor;
    });
    sorted.forEach(function (row) { tbody.appendChild(row.tr); });
    rows = sorted;
  }

  function render() {
    sortRows();

    headers.forEach(function (th) {
      var key = th.dataset.key;
      var active = key === state.key;
      th.classList.toggle('is-sorted', active);
      th.setAttribute('aria-sort', active ? (state.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      var arrow = th.querySelector('.sort-arrow');
      if (arrow) arrow.textContent = active ? (state.dir === 'asc' ? '▲' : '▼') : '↕';
      var btn = th.querySelector('.sort-btn');
      if (btn) {
        btn.setAttribute('aria-label', labels[key] + (active
          ? (state.dir === 'asc' ? ', aufsteigend sortiert; klicken für absteigend' : ', absteigend sortiert; klicken für aufsteigend')
          : ', klicken zum Sortieren'));
      }
    });

    var shown = 0;
    rows.forEach(function (row) {
      var show = isVisible(row);
      row.tr.hidden = !show;
      if (show) shown++;
    });

    if (activeRow && !isVisible(activeRow)) {
      activeRow.tr.classList.remove('is-highlighted');
      activeRow = null;
    }

    filterButtons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.dataset.healthFilter === state.filter ? 'true' : 'false');
    });

    if (status) {
      status.textContent = 'Sortiert nach: ' + labels[state.key] + ' · ' +
        (state.dir === 'asc' ? 'aufsteigend (↑)' : 'absteigend (↓)') + ' · ' +
        shown + ' von ' + rows.length + ' Ländern';
    }

    plots.forEach(drawPlot);
    applyActive();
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
        state.dir = firstDir[key] || 'asc';
      }
      render();
    });
  });

  filterButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = btn.dataset.healthFilter || 'all';
      if (next === state.filter) return;
      state.filter = next;
      render();
    });
  });

  rows.forEach(function (row) {
    row.tr.addEventListener('mouseenter', function () { if (isVisible(row)) setActive(row); });
    row.tr.addEventListener('mouseleave', function () { setActive(null); });
  });

  render();
})();
