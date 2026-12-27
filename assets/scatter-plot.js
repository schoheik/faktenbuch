/* Interaktive Diagramme: Punktdiagramm (zwei Tabellenspalten als Achsen) und
   Balkendiagramm (eine Tabellenspalte als Balkenlänge). Beide Diagramme haben
   eigene Dropdowns zur Spaltenwahl und nutzen dieselben Werte aus der
   Vergleichstabelle. Ohne JavaScript bleibt die Tabelle vollständig lesbar. */
(function () {
  'use strict';

  var table = document.querySelector('[data-sortable-table]');
  var plotBlocks = document.querySelectorAll('[data-plot]');
  if (!table || !plotBlocks.length || !table.tHead || !table.tBodies.length) return;

  var ns = 'http://www.w3.org/2000/svg';
  var W = 820, H = 480;
  var MP = { top: 26, right: 28, bottom: 74, left: 84 };
  var MB = { top: 26, right: 160, bottom: 62, left: 196 };

  function svgEl(name, attrs, text) {
    var node = document.createElementNS(ns, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, String(attrs[k])); });
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function fmtNum(num, digits) {
    return num.toLocaleString('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function fmtValue(num) {
    var a = Math.abs(num);
    return fmtNum(num, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6);
  }

  function fmtTick(num, span) {
    if (span >= 100) return fmtNum(num, 0);
    if (span >= 10) return fmtNum(num, num % 1 === 0 ? 0 : 1);
    if (span >= 1) return fmtNum(num, num % 1 === 0 ? 0 : 2);
    return fmtNum(num, 4);
  }

  function niceStep(range, count) {
    var raw = range / count;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var norm = raw / mag;
    var step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    return step * mag;
  }

  /* Achsenbereich und Tick-Werte; linear ab 0, logarithmisch in Zehnerpotenzen. */
  function makeScale(values, useLog) {
    var maxVal = Math.max.apply(null, values);
    var minVal = Math.min.apply(null, values);
    var ticks = [];
    var lo, hi, f;

    if (useLog) {
      var minPos = Math.min.apply(null, values.filter(function (v) { return v > 0; }));
      lo = Math.pow(10, Math.floor(Math.log10(minPos)));
      hi = Math.pow(10, Math.ceil(Math.log10(maxVal)));
      if (hi <= lo) hi = lo * 10;
      var decades = Math.round(Math.log10(hi / lo));
      var mults = decades <= 3 ? [1, 2, 5] : [1];
      for (var d = 0; d <= decades; d++) {
        for (var m = 0; m < mults.length; m++) {
          var v = lo * Math.pow(10, d) * mults[m];
          if (v >= lo * 0.999 && v <= hi * 1.001) ticks.push(v);
        }
      }
      f = function (x) { return Math.log10(x); };
      lo = f(lo);
      hi = f(hi);
    } else {
      var step = niceStep(maxVal || 1, 5);
      hi = Math.max(step, Math.ceil(maxVal / step) * step);
      lo = 0;
      for (var t = 0; t <= hi + step * 0.001; t += step) ticks.push(t);
      f = function (x) { return x; };
    }

    return {
      ticks: ticks,
      span: Math.max(maxVal - minVal, maxVal * 0.1, 0.0001),
      pos: function (v) {
        var bounded = Math.max(lo, Math.min(hi, f(v)));
        return (bounded - lo) / (hi - lo);
      }
    };
  }

  /* Labels der Punkte leicht versetzt platzieren, damit sie sich nicht überdecken. */
  function placeLabel(name, px, py, placed) {
    var width = name.length * 6.6 + 8;
    var height = 17;
    var anchor = px > W - MP.right - width - 18 ? 'end' : 'start';
    var baseX = anchor === 'start' ? px + 12 : px - 12;
    var offsets = [4, -21, 26, -42, 46, -62, 66];
    var chosenY = py + 4;
    var bottom = MP.top + (H - MP.top - MP.bottom) - 4;

    for (var i = 0; i < offsets.length; i++) {
      var y = Math.max(MP.top + 8, Math.min(bottom, py + offsets[i]));
      var box = {
        x: anchor === 'start' ? baseX : baseX - width,
        y: y - height + 2,
        w: width,
        h: height
      };
      var free = true;
      for (var j = 0; j < placed.length; j++) {
        var p = placed[j];
        if (box.x < p.x + p.w && box.x + box.w > p.x && box.y < p.y + p.h && box.y + box.h > p.y) {
          free = false;
          break;
        }
      }
      if (free) { chosenY = y; placed.push(box); break; }
    }
    return { x: baseX, y: chosenY, anchor: anchor };
  }

  var headerKeys = Array.prototype.slice.call(table.tHead.rows[0].querySelectorAll('th[data-key]'))
    .map(function (th) { return th.dataset.key; });
  var metricKeys = headerKeys.filter(function (k) { return k !== 'name'; });

  var metrics = metricKeys.map(function (key) {
    var th = table.tHead.rows[0].querySelector('th[data-key="' + key + '"]');
    var labelEl = th.querySelector('.sort-label');
    var label = labelEl ? labelEl.textContent.trim() : key;
    return { key: key, label: label, unit: th.dataset.unit || '' };
  });
  var byKey = {};
  metrics.forEach(function (m) { byKey[m.key] = m; });

  var items = Array.prototype.slice.call(table.tBodies[0].querySelectorAll('tr')).map(function (tr) {
    var values = {};
    metricKeys.forEach(function (key) {
      var cell = tr.querySelector('[data-key="' + key + '"]');
      values[key] = cell && cell.dataset.value !== undefined ? Number(cell.dataset.value) : NaN;
    });
    return {
      tr: tr,
      name: tr.querySelector('[data-key="name"]').textContent.trim(),
      group: tr.dataset.group === 'pflanzlich' ? 'pflanzlich' : 'tierisch',
      values: values
    };
  });
  var byName = {};
  items.forEach(function (item) { byName[item.name] = item; });

  /* Aktuelle Tabellenreihenfolge („Wie in der Tabelle“ bei den Balken). */
  function tableOrder() {
    return Array.prototype.slice.call(table.tBodies[0].querySelectorAll('tr'))
      .map(function (tr) {
        return byName[tr.querySelector('[data-key="name"]').textContent.trim()];
      })
      .filter(Boolean);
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
    sel.value = byKey[preferred] ? preferred : metrics[0].key;
  }

  var plots = [];
  var lastActive = null;

  function updateReadout(plot, item) {
    if (!plot.readout) return;
    if (!item) {
      plot.readout.textContent = plot.defaultReadout;
      return;
    }
    var xm = byKey[plot.xSel.value];
    var text = item.name + ': ' + xm.label + ' ' +
      fmtValue(item.values[xm.key]) + ' ' + xm.unit;
    if (plot.kind === 'points') {
      var ym = byKey[plot.ySel.value];
      text += ' · ' + ym.label + ' ' + fmtValue(item.values[ym.key]) + ' ' + ym.unit;
    }
    plot.readout.textContent = text;
  }

  function applyActive(plot, item) {
    if (plot.active && plot.groups[plot.active.name]) {
      var prev = plot.groups[plot.active.name];
      prev.g.classList.remove('is-active');
      if (prev.mark.tag === 'circle') prev.mark.setAttribute('r', '7');
    }
    plot.active = item;
    if (item && plot.groups[item.name]) {
      var cur = plot.groups[item.name];
      cur.g.classList.add('is-active');
      if (cur.mark.tag === 'circle') cur.mark.setAttribute('r', '10');
    }
    updateReadout(plot, item);
  }

  function setActive(item) {
    if (lastActive === item) return;
    if (lastActive) lastActive.tr.classList.remove('is-highlighted');
    plots.forEach(function (plot) { applyActive(plot, item); });
    if (item) item.tr.classList.add('is-highlighted');
    lastActive = item;
  }

  function bindGroup(plot, item, g, mark) {
    plot.groups[item.name] = { g: g, mark: mark };
    g.addEventListener('mouseenter', function () { setActive(item); });
    g.addEventListener('mouseleave', function () { setActive(null); });
    g.addEventListener('focus', function () { setActive(item); });
    g.addEventListener('blur', function () { setActive(null); });
    g.addEventListener('click', function () { setActive(item); });
  }

  function drawPoints(plot) {
    var xKey = plot.xSel.value, yKey = plot.ySel.value;
    var useLog = !!(plot.logCheck && plot.logCheck.checked);
    var xScale = makeScale(items.map(function (i) { return i.values[xKey]; }), useLog);
    var yScale = makeScale(items.map(function (i) { return i.values[yKey]; }), useLog);
    var xMeta = byKey[xKey], yMeta = byKey[yKey];
    var PW = W - MP.left - MP.right;
    var PH = H - MP.top - MP.bottom;

    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      role: 'img',
      'aria-label': 'Punktdiagramm: ' + xMeta.label + ' gegen ' + yMeta.label +
        ', je ein Punkt pro Lebensmittel'
    });

    xScale.ticks.forEach(function (v) {
      var x = MP.left + xScale.pos(v) * PW;
      svg.appendChild(svgEl('line', {
        x1: x, y1: MP.top, x2: x, y2: MP.top + PH, class: 'plot-grid'
      }));
      svg.appendChild(svgEl('text', {
        x: x, y: MP.top + PH + 22, 'text-anchor': 'middle', class: 'plot-tick'
      }, fmtTick(v, xScale.span)));
    });
    yScale.ticks.forEach(function (v) {
      var y = MP.top + PH - yScale.pos(v) * PH;
      svg.appendChild(svgEl('line', {
        x1: MP.left, y1: y, x2: MP.left + PW, y2: y, class: 'plot-grid'
      }));
      svg.appendChild(svgEl('text', {
        x: MP.left - 10, y: y + 4, 'text-anchor': 'end', class: 'plot-tick'
      }, fmtTick(v, yScale.span)));
    });
    svg.appendChild(svgEl('line', {
      x1: MP.left, y1: MP.top + PH, x2: MP.left + PW, y2: MP.top + PH, class: 'plot-axis-line'
    }));
    svg.appendChild(svgEl('line', {
      x1: MP.left, y1: MP.top, x2: MP.left, y2: MP.top + PH, class: 'plot-axis-line'
    }));
    svg.appendChild(svgEl('text', {
      x: MP.left + PW / 2, y: H - 16, 'text-anchor': 'middle', class: 'plot-axis-title'
    }, xMeta.label + ' (' + xMeta.unit + ')'));
    svg.appendChild(svgEl('text', {
      x: 20, y: MP.top + PH / 2, 'text-anchor': 'middle',
      transform: 'rotate(-90 20 ' + (MP.top + PH / 2) + ')', class: 'plot-axis-title'
    }, yMeta.label + ' (' + yMeta.unit + ')'));

    var sortedItems = items.slice().sort(function (a, b) { return a.values[yKey] - b.values[yKey]; });
    var placedPoints = [];
    var placedLabels = [];
    var coords = {};
    sortedItems.forEach(function (item) {
      var px = MP.left + xScale.pos(item.values[xKey]) * PW;
      var py = MP.top + PH - yScale.pos(item.values[yKey]) * PH;
      for (var k = 0; k < placedPoints.length; k++) {
        if (Math.abs(placedPoints[k].x - px) < 14 && Math.abs(placedPoints[k].y - py) < 14) {
          py -= 14;
        }
      }
      py = Math.max(MP.top + 8, Math.min(MP.top + PH - 8, py));
      placedPoints.push({ x: px, y: py });
      coords[item.name] = {
        px: px,
        py: py,
        label: placeLabel(item.name, px, py, placedLabels)
      };
    });

    sortedItems.forEach(function (item) {
      var px = coords[item.name].px;
      var py = coords[item.name].py;
      var label = coords[item.name].label;
      var g = svgEl('g', {
        class: 'plot-point ' + item.group,
        tabindex: '0',
        role: 'button',
        'aria-label': item.name + ': ' + xMeta.label + ' ' + fmtValue(item.values[xKey]) +
          ' ' + xMeta.unit + ', ' + yMeta.label + ' ' + fmtValue(item.values[yKey]) + ' ' + yMeta.unit
      });
      var circle = svgEl('circle', { cx: px, cy: py, r: '7' });
      var text = svgEl('text', {
        x: label.x, y: label.y, 'text-anchor': label.anchor
      }, item.name);
      g.appendChild(circle);
      g.appendChild(text);
      svg.appendChild(g);
      bindGroup(plot, item, g, circle);
    });
    return svg;
  }

  function drawBars(plot) {
    var xKey = plot.xSel.value;
    var useLog = !!(plot.logCheck && plot.logCheck.checked);
    var xScale = makeScale(items.map(function (i) { return i.values[xKey]; }), useLog);
    var xMeta = byKey[xKey];
    var PBW = W - MB.left - MB.right;
    var PH = H - MB.top - MB.bottom;
    var rowH = PH / items.length;
    var barH = Math.min(28, rowH - 18);

    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      role: 'img',
      'aria-label': 'Balkendiagramm: ' + xMeta.label + ' für jedes Lebensmittel'
    });

    xScale.ticks.forEach(function (v) {
      var x = MB.left + xScale.pos(v) * PBW;
      svg.appendChild(svgEl('line', {
        x1: x, y1: MB.top, x2: x, y2: MB.top + PH, class: 'plot-grid'
      }));
      svg.appendChild(svgEl('text', {
        x: x, y: MB.top + PH + 22, 'text-anchor': 'middle', class: 'plot-tick'
      }, fmtTick(v, xScale.span)));
    });
    svg.appendChild(svgEl('line', {
      x1: MB.left, y1: MB.top, x2: MB.left, y2: MB.top + PH, class: 'plot-axis-line'
    }));
    svg.appendChild(svgEl('line', {
      x1: MB.left, y1: MB.top + PH, x2: MB.left + PBW, y2: MB.top + PH, class: 'plot-axis-line'
    }));
    svg.appendChild(svgEl('text', {
      x: MB.left + PBW / 2, y: H - 14, 'text-anchor': 'middle', class: 'plot-axis-title'
    }, xMeta.label + ' (' + xMeta.unit + ')'));

    var mode = plot.sortSel ? plot.sortSel.value : 'desc';
    var ordered = tableOrder();
    if (mode === 'desc') {
      ordered.sort(function (a, b) { return b.values[xKey] - a.values[xKey]; });
    } else if (mode === 'asc') {
      ordered.sort(function (a, b) { return a.values[xKey] - b.values[xKey]; });
    }

    ordered.forEach(function (item, i) {
      var rowTop = MB.top + i * rowH;
      var cy = rowTop + rowH / 2;
      var barW = Math.max(2, xScale.pos(item.values[xKey]) * PBW);
      var g = svgEl('g', {
        class: 'plot-bar ' + item.group,
        tabindex: '0',
        role: 'button',
        'aria-label': item.name + ': ' + xMeta.label + ' ' +
          fmtValue(item.values[xKey]) + ' ' + xMeta.unit
      });
      var rect = svgEl('rect', {
        x: MB.left, y: cy - barH / 2, width: barW, height: barH, rx: '4'
      });
      var cat = svgEl('text', {
        x: MB.left - 12, y: cy + 5, 'text-anchor': 'end', class: 'plot-tick bar-category'
      }, item.name);
      var val = svgEl('text', {
        x: MB.left + barW + 8, y: cy + 5, class: 'plot-tick bar-value'
      }, fmtValue(item.values[xKey]) + ' ' + xMeta.unit);
      g.appendChild(rect);
      g.appendChild(cat);
      g.appendChild(val);
      svg.appendChild(g);
      bindGroup(plot, item, g, rect);
    });
    return svg;
  }

  function draw(plot) {
    plot.active = null;
    plot.groups = {};
    plot.container.textContent = '';
    plot.container.appendChild(plot.kind === 'bars' ? drawBars(plot) : drawPoints(plot));
    if (plot.fallback) plot.fallback.hidden = true;
    if (lastActive) applyActive(plot, lastActive);
  }

  Array.prototype.slice.call(plotBlocks).forEach(function (block) {
    var section = block.closest('section') || document;
    var container = section.querySelector('[data-plot-container]');
    if (!container) return;

    var xSel = block.querySelector('[data-plot-column="x"]');
    var ySel = block.querySelector('[data-plot-column="y"]');
    var sortSel = block.querySelector('[data-plot-barsort]');
    var logCheck = block.querySelector('[data-plot-log]');
    var readout = section.querySelector('[data-plot-readout]');
    var fallback = container.querySelector('[data-plot-fallback]');
    var kind = block.dataset.plot === 'bars' ? 'bars' : 'points';

    populateSelect(xSel, kind === 'bars'
      ? (block.dataset.plotX || 'wasser')
      : (block.dataset.plotX || table.dataset.plotX || 'kcal'));
    populateSelect(ySel, block.dataset.plotY || table.dataset.plotY || 'wasser');

    var plot = {
      kind: kind,
      xSel: xSel,
      ySel: ySel,
      sortSel: sortSel,
      logCheck: logCheck,
      readout: readout,
      defaultReadout: readout ? readout.textContent.trim() : '',
      container: container,
      fallback: fallback,
      active: null,
      groups: {}
    };
    plots.push(plot);

    [xSel, ySel, sortSel, logCheck].forEach(function (ctrl) {
      if (ctrl) ctrl.addEventListener('change', function () { draw(plot); });
    });
    draw(plot);
  });

  items.forEach(function (item) {
    item.tr.addEventListener('mouseenter', function () { setActive(item); });
    item.tr.addEventListener('mouseleave', function () { setActive(null); });
  });
})();
