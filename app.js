'use strict';

// Pure pixel-destruction helpers (kept standalone so tests can import/evaluate them directly).
const RedactCore = (() => {
  const MAX_DIM = 2800;
  const MAX_PIXELS = 6_000_000;

  function fitSafeDimensions(width, height, maxDim = MAX_DIM, maxPixels = MAX_PIXELS) {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    let scale = 1;
    if (w > maxDim || h > maxDim) {
      scale = Math.min(scale, maxDim / Math.max(w, h));
    }
    if (w * h * scale * scale > maxPixels) {
      scale = Math.min(scale, Math.sqrt(maxPixels / (w * h)));
    }
    if (scale >= 1) return { width: w, height: h, resized: false };
    return {
      width: Math.max(1, Math.round(w * scale)),
      height: Math.max(1, Math.round(h * scale)),
      resized: true
    };
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    if (clean === 'ffffff' || clean === 'fff') return [255, 255, 255];
    if (clean.length !== 6) return [0, 0, 0];
    const n = parseInt(clean, 16);
    if (!Number.isFinite(n)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function normalizeRect(x1, y1, x2, y2, maxW, maxH) {
    const left = Math.max(0, Math.min(maxW, Math.floor(Math.min(x1, x2))));
    const top = Math.max(0, Math.min(maxH, Math.floor(Math.min(y1, y2))));
    const right = Math.max(0, Math.min(maxW, Math.ceil(Math.max(x1, x2))));
    const bottom = Math.max(0, Math.min(maxH, Math.ceil(Math.max(y1, y2))));
    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  function applySolidToImageData(data, imgW, imgH, rect, colorHex) {
    const box = normalizeRect(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, imgW, imgH);
    if (box.w <= 0 || box.h <= 0) return;
    const [r, g, b] = hexToRgb(colorHex);
    for (let y = box.y; y < box.y + box.h; y++) {
      let idx = (y * imgW + box.x) * 4;
      for (let x = box.x; x < box.x + box.w; x++) {
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
        idx += 4;
      }
    }
  }

  function quantizeChannel(value, step, bias) {
    // Keep neutral/white backgrounds neutral and avoid false color tinting
    const shifted = Math.round((value + bias) / step) * step;
    return Math.max(0, Math.min(255, shifted));
  }

  function blockHashBias(bx, by) {
    const h = Math.sin(bx * 12.9898 + by * 78.233) * 43758.5453;
    const frac = h - Math.floor(h);
    return Math.round((frac - 0.5) * 10);
  }

  function applyMosaicToImageData(data, imgW, imgH, rect, blockSize = 16, hardQuantize = true) {
    const box = normalizeRect(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h, imgW, imgH);
    if (box.w <= 0 || box.h <= 0) return;
    const step = Math.max(6, Math.min(64, Math.round(blockSize)));
    for (let by = box.y; by < box.y + box.h; by += step) {
      const bh = Math.min(step, box.y + box.h - by);
      for (let bx = box.x; bx < box.x + box.w; bx += step) {
        const bw = Math.min(step, box.x + box.w - bx);
        let rSum = 0, gSum = 0, bSum = 0, count = 0;
        for (let y = by; y < by + bh; y++) {
          let idx = (y * imgW + bx) * 4;
          for (let x = bx; x < bx + bw; x++) {
            const a = data[idx + 3] / 255;
            rSum += data[idx] * a + 255 * (1 - a);
            gSum += data[idx + 1] * a + 255 * (1 - a);
            bSum += data[idx + 2] * a + 255 * (1 - a);
            count++;
            idx += 4;
          }
        }
        if (!count) continue;
        let r = Math.round(rSum / count);
        let g = Math.round(gSum / count);
        let b = Math.round(bSum / count);
        if (hardQuantize) {
          const isNearWhite = r >= 235 && g >= 235 && b >= 235;
          const isNearBlack = r <= 20 && g <= 20 && b <= 20;
          if (!isNearWhite && !isNearBlack) {
            const bias = blockHashBias(bx, by);
            r = quantizeChannel(r, 24, bias);
            g = quantizeChannel(g, 24, bias);
            b = quantizeChannel(b, 24, bias);
          } else {
            r = quantizeChannel(r, 16, 0);
            g = quantizeChannel(g, 16, 0);
            b = quantizeChannel(b, 16, 0);
          }
        }
        for (let y = by; y < by + bh; y++) {
          let idx = (y * imgW + bx) * 4;
          for (let x = bx; x < bx + bw; x++) {
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 255;
            idx += 4;
          }
        }
      }
    }
  }

  function stampDisc(data, imgW, imgH, cx, cy, radius, r, g, b) {
    const rInt = Math.ceil(radius);
    const r2 = radius * radius;
    const minY = Math.max(0, Math.floor(cy - rInt));
    const maxY = Math.min(imgH - 1, Math.ceil(cy + rInt));
    const minX = Math.max(0, Math.floor(cx - rInt));
    const maxX = Math.min(imgW - 1, Math.ceil(cx + rInt));
    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      let idx = (y * imgW + minX) * 4;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
        idx += 4;
      }
    }
  }

  function applyBrushToImageData(data, imgW, imgH, points, size, colorHex) {
    if (!points || !points.length) return;
    const radius = Math.max(4, Math.min(64, size / 2));
    const [r, g, b] = hexToRgb(colorHex);
    const spacing = Math.max(1, radius * 0.35);
    stampDisc(data, imgW, imgH, points[0].x, points[0].y, radius, r, g, b);
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const steps = Math.max(1, Math.ceil(dist / spacing));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        stampDisc(data, imgW, imgH, p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, radius, r, g, b);
      }
    }
  }

  function applyOpToImageData(imgData, op) {
    const { data, width, height } = imgData;
    if (op.type === 'solid') {
      applySolidToImageData(data, width, height, op, op.color);
    } else if (op.type === 'mosaic') {
      applyMosaicToImageData(data, width, height, op, op.blockSize, op.hardQuantize);
    } else if (op.type === 'brush') {
      applyBrushToImageData(data, width, height, op.points, op.size, op.color);
    }
  }

  function sanitizePrefs(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    if (['solid', 'mosaic', 'brush'].includes(raw.mode)) out.mode = raw.mode;
    if (['#000000', '#ffffff'].includes(raw.color)) out.color = raw.color;
    if (Number.isFinite(raw.mosaicSize)) out.mosaicSize = Math.max(8, Math.min(48, Math.round(raw.mosaicSize / 2) * 2));
    if (Number.isFinite(raw.brushSize)) out.brushSize = Math.max(16, Math.min(80, Math.round(raw.brushSize / 2) * 2));
    if (typeof raw.hardQuantize === 'boolean') out.hardQuantize = raw.hardQuantize;
    if (['png', 'jpeg'].includes(raw.exportFormat)) out.exportFormat = raw.exportFormat;
    return out;
  }

  return {
    MAX_DIM,
    MAX_PIXELS,
    fitSafeDimensions,
    normalizeRect,
    applySolidToImageData,
    applyMosaicToImageData,
    applyBrushToImageData,
    applyOpToImageData,
    sanitizePrefs
  };
})();

if (typeof module !== 'undefined') module.exports = { RedactCore };

// Browser app wiring (skipped when evaluated in pure Node unit tests without window/document).
if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const langStorageKey = 'redaction-pen.language';
  const prefsStorageKey = 'redaction-pen.prefs';

  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toast = el('toast');
  const canvas = el('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const dropZone = el('dropZone');
  const dragOverlay = el('dragOverlay');
  const compareBadge = el('compareBadge');

  const baseCanvas = document.createElement('canvas');
  const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });

  let toastTimer = 0;
  function showToast(message, durationMs = 2000) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  // Preferences (never stores image data)
  const prefs = {
    mode: 'solid',
    color: '#000000',
    mosaicSize: 16,
    brushSize: 32,
    hardQuantize: true,
    exportFormat: 'png'
  };
  try {
    const saved = JSON.parse(localStorage.getItem(prefsStorageKey) || 'null');
    Object.assign(prefs, RedactCore.sanitizePrefs(saved));
  } catch {}

  function savePrefs() {
    try {
      localStorage.setItem(prefsStorageKey, JSON.stringify(prefs));
    } catch {}
  }

  // Redaction state (ops array keeps Undo lightweight on iOS Safari)
  let ops = [];
  let redoStack = [];
  let clearedBatch = null;
  let isSample = true;
  let comparing = false;
  let activeDrag = null;
  let currentLang = 'en';

  // Expose ops globally for site.js canApplyUpdate()
  window.ops = ops;

  function syncOpsGlobal() {
    window.ops = ops;
  }

  function hasUndoable() {
    return ops.length > 0 || (clearedBatch !== null && clearedBatch.length > 0);
  }

  function currentMessages() {
    return messages[currentLang] || messages.en;
  }

  function formatMsg(key, vars = {}) {
    let text = currentMessages()[key] || messages.en[key] || key;
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll('{' + k + '}', String(v));
    }
    return text;
  }

  // Language setup
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(langStorageKey)); } catch {}
  el('version').textContent = RELEASE + ' · Beta';
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function updateStatus() {
    const key = isSample ? 'statusSample' : 'statusImage';
    el('statusText').textContent = formatMsg(key, {
      w: baseCanvas.width,
      h: baseCanvas.height,
      n: ops.length
    });
    const usesMosaic = ops.some(op => op.type === 'mosaic') || prefs.mode === 'mosaic';
    el('mosaicHint').hidden = !usesMosaic;
  }

  function translate() {
    const code = choice || detectLanguage(navigator.languages, navigator.language);
    currentLang = code;
    const t = messages[code];
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;
    const metaTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (metaTitle) metaTitle.setAttribute('content', t.appTitle);
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) {
      if (el(id)) el(id).setAttribute('aria-label', t[id]);
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const k = node.dataset.text;
      if (t[k]) node.textContent = t[k];
    }
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'redaction-pen', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    updateStatus();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(langStorageKey, choice);
      else localStorage.removeItem(langStorageKey);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });
  el('help').onclick = () => dialog.showModal();

  // Tool panel sync
  function syncToolUI() {
    for (const btn of document.querySelectorAll('.seg-btn')) {
      const active = btn.dataset.mode === prefs.mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of document.querySelectorAll('.swatch-btn')) {
      const active = btn.dataset.color === prefs.color;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    el('colorGroup').hidden = prefs.mode === 'mosaic';
    el('mosaicGroup').hidden = prefs.mode !== 'mosaic';
    el('brushGroup').hidden = prefs.mode !== 'brush';
    el('mosaicSize').value = String(prefs.mosaicSize);
    el('mosaicSizeOut').textContent = prefs.mosaicSize + ' px';
    el('hardQuantize').checked = prefs.hardQuantize;
    el('brushSize').value = String(prefs.brushSize);
    el('brushSizeOut').textContent = prefs.brushSize + ' px';
    el('exportFormat').value = prefs.exportFormat;
    el('undo').disabled = !hasUndoable();
    el('redo').disabled = redoStack.length === 0;
    el('compare').disabled = ops.length === 0;
    el('clear').disabled = ops.length === 0;
    updateStatus();
  }

  function render() {
    if (!baseCanvas.width || !baseCanvas.height) return;
    if (canvas.width !== baseCanvas.width || canvas.height !== baseCanvas.height) {
      canvas.width = baseCanvas.width;
      canvas.height = baseCanvas.height;
    }
    ctx.drawImage(baseCanvas, 0, 0);
    compareBadge.hidden = !comparing;
    if (comparing) return;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (const op of ops) {
      RedactCore.applyOpToImageData(imgData, op);
    }
    if (activeDrag && activeDrag.kind === 'brush' && activeDrag.points.length) {
      RedactCore.applyBrushToImageData(imgData.data, imgData.width, imgData.height, activeDrag.points, prefs.brushSize, prefs.color);
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle live selection outline while dragging a solid or mosaic box
    if (activeDrag && activeDrag.kind === 'rect') {
      const box = RedactCore.normalizeRect(activeDrag.x0, activeDrag.y0, activeDrag.x1, activeDrag.y1, canvas.width, canvas.height);
      if (box.w > 1 && box.h > 1) {
        const previewData = ctx.getImageData(box.x, box.y, box.w, box.h);
        if (prefs.mode === 'solid') {
          RedactCore.applySolidToImageData(previewData.data, box.w, box.h, { x: 0, y: 0, w: box.w, h: box.h }, prefs.color);
        } else {
          RedactCore.applyMosaicToImageData(previewData.data, box.w, box.h, { x: 0, y: 0, w: box.w, h: box.h }, prefs.mosaicSize, prefs.hardQuantize);
        }
        ctx.putImageData(previewData, box.x, box.y);
        ctx.save();
        ctx.strokeStyle = '#2f5242';
        ctx.lineWidth = Math.max(2, Math.round(canvas.width / 380));
        ctx.setLineDash([8, 5]);
        ctx.strokeRect(box.x + 1, box.y + 1, Math.max(0, box.w - 2), Math.max(0, box.h - 2));
        ctx.restore();
      }
    }
  }

  // Generate clean synthetic screenshot sample (100% fictional data)
  function drawRoundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function loadSampleScreenshot(notify = false) {
    const W = 960, H = 640;
    baseCanvas.width = W;
    baseCanvas.height = H;
    const c = baseCtx;

    // Subtle desk background
    c.fillStyle = '#e9ecef';
    c.fillRect(0, 0, W, H);

    // Outer card
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#d3d8de';
    c.lineWidth = 2;
    drawRoundRect(c, 52, 40, W - 104, H - 80, 20);
    c.fill();
    c.stroke();

    // Window header bar
    c.fillStyle = '#f6f7f9';
    drawRoundRect(c, 53, 41, W - 106, 62, 19);
    c.fill();
    c.fillRect(53, 82, W - 106, 22);
    c.fillStyle = '#e1e5ea';
    c.fillRect(53, 103, W - 106, 1.5);

    const dots = ['#d8dde3', '#cfd5dc', '#c6cdd5'];
    dots.forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(88 + i * 24, 72, 6.5, 0, Math.PI * 2);
      c.fill();
    });

    c.fillStyle = '#475059';
    c.font = '600 18px system-ui, -apple-system, sans-serif';
    c.textBaseline = 'middle';
    c.fillText('Account Summary · Demo', 176, 72);

    // Tag pill
    c.fillStyle = '#edf3ef';
    drawRoundRect(c, W - 266, 56, 184, 32, 16);
    c.fill();
    c.fillStyle = '#2f5242';
    c.font = '600 13px system-ui, -apple-system, sans-serif';
    c.fillText('DEMO DATA ONLY', W - 241, 72);

    // Title block
    c.fillStyle = '#1f252b';
    c.font = '700 30px system-ui, -apple-system, sans-serif';
    c.fillText('Transfer & API Receipt', 98, 158);
    c.fillStyle = '#68737d';
    c.font = '400 18px system-ui, -apple-system, sans-serif';
    c.fillText('Drag across any row below to redact with true pixel destruction.', 98, 196);

    // Rows of fictional sensitive data
    const rows = [
      { label: 'Email', value: 'alex.chen@example.test', bg: '#f8f9fa' },
      { label: 'Phone', value: '+886 900-000-000', bg: '#ffffff' },
      { label: 'Card', value: '0000  0000  0000  4242', bg: '#f8f9fa' },
      { label: 'Order ID', value: 'ORD-DEMO-0000-9981', bg: '#ffffff' },
      { label: 'API Token', value: 'sk_demo_EXAMPLE_ONLY_NOT_REAL', bg: '#f8f9fa', mono: true }
    ];

    let ry = 222;
    rows.forEach(row => {
      c.fillStyle = row.bg;
      c.strokeStyle = '#e4e8ed';
      c.lineWidth = 1.5;
      drawRoundRect(c, 96, ry, W - 192, 54, 12);
      c.fill();
      c.stroke();

      c.fillStyle = '#5f6973';
      c.font = '600 16px system-ui, -apple-system, sans-serif';
      c.fillText(row.label, 122, ry + 27);

      c.fillStyle = '#171c21';
      c.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
      c.fillText(row.value, 256, ry + 27);

      ry += 62;
    });

    // Bottom disclaimer (plenty of breathing room below the last row)
    c.fillStyle = '#828d96';
    c.font = '400 14px system-ui, -apple-system, sans-serif';
    c.fillText('Synthetic sample screenshot generated locally in canvas — contains no real personal information.', 98, H - 62);

    ops = [];
    redoStack = [];
    clearedBatch = null;
    syncOpsGlobal();
    isSample = true;
    comparing = false;
    syncToolUI();
    render();
    if (notify) showToast(formatMsg('sampleLoaded'));
  }

  function loadImageBlob(blob) {
    if (!blob || !blob.type.startsWith('image/')) {
      showToast(formatMsg('loadError'));
      return;
    }
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const fit = RedactCore.fitSafeDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
      baseCanvas.width = fit.width;
      baseCanvas.height = fit.height;
      baseCtx.clearRect(0, 0, fit.width, fit.height);
      baseCtx.fillStyle = '#ffffff';
      baseCtx.fillRect(0, 0, fit.width, fit.height);
      baseCtx.drawImage(img, 0, 0, fit.width, fit.height);
      ops = [];
      redoStack = [];
      clearedBatch = null;
      syncOpsGlobal();
      isSample = false;
      comparing = false;
      syncToolUI();
      render();
      if (fit.resized) {
        showToast(formatMsg('statusResized', { w: fit.width, h: fit.height }), 2800);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast(formatMsg('loadError'));
    };
    img.setAttribute('src', url);
  }

  // Coordinate mapping (CSS pixels -> canvas bitmap pixels)
  function pointerToCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: Math.max(0, Math.min(canvas.width, (event.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(canvas.height, (event.clientY - rect.top) * scaleY))
    };
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (!baseCanvas.width || !baseCanvas.height) return;
    comparing = false;
    const pt = pointerToCanvas(event);
    try { canvas.setPointerCapture(event.pointerId); } catch {}
    if (prefs.mode === 'brush') {
      activeDrag = { id: event.pointerId, kind: 'brush', points: [pt] };
    } else {
      activeDrag = { id: event.pointerId, kind: 'rect', x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y };
    }
    render();
  });

  canvas.addEventListener('pointermove', event => {
    if (!activeDrag || activeDrag.id !== event.pointerId) return;
    const pt = pointerToCanvas(event);
    if (activeDrag.kind === 'brush') {
      const prev = activeDrag.points[activeDrag.points.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 2) {
        activeDrag.points.push(pt);
        render();
      }
    } else {
      activeDrag.x1 = pt.x;
      activeDrag.y1 = pt.y;
      render();
    }
  });

  function finishDrag(event) {
    if (!activeDrag || activeDrag.id !== event.pointerId) return;
    const drag = activeDrag;
    activeDrag = null;
    try { canvas.releasePointerCapture(event.pointerId); } catch {}
    if (drag.kind === 'brush') {
      if (drag.points.length > 0) {
        ops.push({ type: 'brush', points: drag.points, size: prefs.brushSize, color: prefs.color });
        redoStack = [];
        clearedBatch = null;
      }
    } else {
      const box = RedactCore.normalizeRect(drag.x0, drag.y0, drag.x1, drag.y1, canvas.width, canvas.height);
      if (box.w >= 4 && box.h >= 4) {
        if (prefs.mode === 'solid') {
          ops.push({ type: 'solid', ...box, color: prefs.color });
        } else {
          ops.push({ type: 'mosaic', ...box, blockSize: prefs.mosaicSize, hardQuantize: prefs.hardQuantize });
        }
        redoStack = [];
        clearedBatch = null;
      }
    }
    syncOpsGlobal();
    syncToolUI();
    render();
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  // Mode, color, sliders (explicitly wired by id)
  for (const id of ['modeSolid', 'modeMosaic', 'modeBrush']) {
    const btn = el(id);
    btn.onclick = () => {
      prefs.mode = btn.dataset.mode;
      savePrefs();
      syncToolUI();
    };
  }
  for (const id of ['colorBlack', 'colorWhite']) {
    const btn = el(id);
    btn.onclick = () => {
      prefs.color = btn.dataset.color;
      savePrefs();
      syncToolUI();
    };
  }
  el('mosaicSize').oninput = e => {
    prefs.mosaicSize = Number(e.target.value);
    el('mosaicSizeOut').textContent = prefs.mosaicSize + ' px';
    savePrefs();
  };
  el('hardQuantize').onchange = e => {
    prefs.hardQuantize = e.target.checked;
    savePrefs();
  };
  el('brushSize').oninput = e => {
    prefs.brushSize = Number(e.target.value);
    el('brushSizeOut').textContent = prefs.brushSize + ' px';
    savePrefs();
  };
  el('exportFormat').onchange = e => {
    prefs.exportFormat = e.target.value === 'jpeg' ? 'jpeg' : 'png';
    savePrefs();
  };

  // Actions
  el('undo').onclick = () => {
    if (ops.length > 0) {
      redoStack.push(ops.pop());
    } else if (clearedBatch !== null && clearedBatch.length > 0) {
      ops = clearedBatch;
      clearedBatch = null;
    } else {
      return;
    }
    syncOpsGlobal();
    syncToolUI();
    render();
  };

  el('redo').onclick = () => {
    if (!redoStack.length) return;
    ops.push(redoStack.pop());
    clearedBatch = null;
    syncOpsGlobal();
    syncToolUI();
    render();
  };

  el('clear').onclick = () => {
    if (!ops.length) return;
    clearedBatch = ops.slice();
    ops = [];
    redoStack = [];
    syncOpsGlobal();
    syncToolUI();
    render();
    showToast(formatMsg('clearedToast'));
  };

  const compareBtn = el('compare');
  const setCompare = active => {
    if (!ops.length && active) return;
    comparing = active;
    render();
  };
  compareBtn.addEventListener('pointerdown', () => setCompare(true));
  compareBtn.addEventListener('pointerup', () => setCompare(false));
  compareBtn.addEventListener('pointerleave', () => setCompare(false));
  compareBtn.addEventListener('pointercancel', () => setCompare(false));
  compareBtn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') setCompare(true); });
  compareBtn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') setCompare(false); });
  compareBtn.addEventListener('blur', () => setCompare(false));

  // Image sources
  el('openImage').onclick = () => el('fileInput').click();
  el('fileInput').onchange = e => {
    const file = e.target.files?.[0];
    if (file) loadImageBlob(file);
    e.target.value = '';
  };
  el('loadSample').onclick = () => loadSampleScreenshot(true);

  el('pasteImage').onclick = async () => {
    if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
      try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find(t => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            loadImageBlob(blob);
            return;
          }
        }
        showToast(formatMsg('pasteEmpty'));
        return;
      } catch {
        showToast(formatMsg('pasteTip'));
        return;
      }
    }
    showToast(formatMsg('pasteTip'));
  };

  document.addEventListener('paste', event => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          event.preventDefault();
          loadImageBlob(blob);
          return;
        }
      }
    }
  });

  // Drag & drop
  let dragDepth = 0;
  function hasFiles(e) {
    return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  }
  dropZone.addEventListener('dragenter', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    dropZone.classList.add('dragover');
    dragOverlay.hidden = false;
  });
  dropZone.addEventListener('dragover', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
  });
  dropZone.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) {
      dropZone.classList.remove('dragover');
      dragOverlay.hidden = true;
    }
  });
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    dropZone.classList.remove('dragover');
    dragOverlay.hidden = true;
    const file = e.dataTransfer?.files?.[0];
    if (file) loadImageBlob(file);
  });

  // Flattened anti-forensic export (no layers, no EXIF/GPS/ICC metadata)
  function buildFlatExportCanvas(forJpeg = false) {
    const out = document.createElement('canvas');
    out.width = baseCanvas.width;
    out.height = baseCanvas.height;
    const octx = out.getContext('2d', { willReadFrequently: true });
    if (forJpeg) {
      octx.fillStyle = '#ffffff';
      octx.fillRect(0, 0, out.width, out.height);
    }
    octx.drawImage(baseCanvas, 0, 0);
    const imgData = octx.getImageData(0, 0, out.width, out.height);
    for (const op of ops) {
      RedactCore.applyOpToImageData(imgData, op);
    }
    octx.putImageData(imgData, 0, 0);
    return out;
  }

  function exportBlob(format = prefs.exportFormat) {
    const isJpeg = format === 'jpeg';
    const mime = isJpeg ? 'image/jpeg' : 'image/png';
    const out = buildFlatExportCanvas(isJpeg);
    return new Promise((resolve, reject) => {
      out.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(Error('Export failed'));
      }, mime, isJpeg ? 0.92 : undefined);
    });
  }

  function timestampName(ext) {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `redacted-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
  }

  el('download').onclick = async () => {
    try {
      const fmt = prefs.exportFormat;
      const ext = fmt === 'jpeg' ? 'jpg' : 'png';
      const blob = await exportBlob(fmt);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('href', url);
      a.download = timestampName(ext);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(formatMsg('savedToast', { fmt: ext.toUpperCase() }));
    } catch {
      showToast(formatMsg('loadError'));
    }
  };

  el('copyImage').onclick = async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof ClipboardItem === 'undefined') {
      showToast(formatMsg('copyUnsupported'));
      return;
    }
    try {
      const blob = await exportBlob('png');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast(formatMsg('copiedToast'));
    } catch {
      showToast(formatMsg('copyUnsupported'));
    }
  };

  // Share tool button inside Help dialog (R053)
  el('shareApp').onclick = async () => {
    const url = location.protocol === 'file:'
      ? 'https://peterkuo.github.io/redaction-pen/'
      : location.origin + location.pathname;
    const shareData = { title: currentMessages().appTitle, url };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast(formatMsg('shareCopied'));
        return;
      }
    } catch {}
    showToast(url, 3200);
  };

  // Preferences JSON backup (no screenshots included)
  el('exportPrefs').onclick = () => {
    const payload = { app: 'redaction-pen', version: typeof RELEASE === 'string' ? RELEASE : 'v001', prefs };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = 'redaction-pen-prefs.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(formatMsg('prefsExported'));
  };

  el('importPrefs').onclick = () => el('prefsInput').click();
  el('prefsInput').onchange = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = parsed && parsed.prefs ? parsed.prefs : parsed;
      const clean = RedactCore.sanitizePrefs(incoming);
      if (!Object.keys(clean).length) throw Error('empty');
      Object.assign(prefs, clean);
      savePrefs();
      syncToolUI();
      showToast(formatMsg('prefsImported'));
    } catch {
      showToast(formatMsg('prefsInvalid'));
    }
  };

  // Keyboard shortcuts
  document.addEventListener('keydown', event => {
    if (event.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) el('redo').click();
      else el('undo').click();
    } else if (mod && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      el('redo').click();
    }
  });

  // Expose minimal read-only inspection helper for tests
  window.__redactPen = Object.freeze({
    getMarkCount: () => ops.length,
    getSize: () => ({ width: baseCanvas.width, height: baseCanvas.height }),
    isSample: () => isSample,
    getPrefs: () => ({ ...prefs }),
    hasPendingUndoClear: () => clearedBatch !== null && clearedBatch.length > 0
  });

  // Boot
  translate();
  loadSampleScreenshot(false);
}
