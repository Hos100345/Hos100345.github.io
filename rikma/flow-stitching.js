/* Experimental local stitch-flow field for Ricoma DST digitizing.
 * Browser-only, dependency-free. This file is deliberately standalone:
 * it does not alter the production digitizer until reviewed and integrated.
 * License: same repository license; no third-party code included.
 */
(function (root) {
  'use strict';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function grayAt(data, i) {
    return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }

  // Small separable box blur, used to smooth the structure tensor components.
  function blur(src, w, h, radius) {
    if (radius < 1) return new Float32Array(src);
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) {
      let sum = 0, count = 0;
      for (let x = -radius; x <= radius; x++) {
        if (x >= 0 && x < w) { sum += src[y * w + x]; count++; }
      }
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = sum / count;
        const removeX = x - radius, addX = x + radius + 1;
        if (removeX >= 0) { sum -= src[y * w + removeX]; count--; }
        if (addX < w) { sum += src[y * w + addX]; count++; }
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0, count = 0;
      for (let y = -radius; y <= radius; y++) {
        if (y >= 0 && y < h) { sum += tmp[y * w + x]; count++; }
      }
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / count;
        const removeY = y - radius, addY = y + radius + 1;
        if (removeY >= 0) { sum -= tmp[removeY * w + x]; count--; }
        if (addY < h) { sum += tmp[addY * w + x]; count++; }
      }
    }
    return out;
  }

  /**
   * Build a per-pixel tangent direction field from image structure.
   * imageData: ImageData; mask: optional Uint8Array where nonzero = region.
   * Returns Float32Array angle (radians, modulo PI) and coherence in [0,1].
   */
  function structureTensor(imageData, mask, options) {
    const opts = options || {};
    const w = imageData.width, h = imageData.height, n = w * h;
    if (!w || !h || imageData.data.length < n * 4) throw new Error('Invalid imageData');
    if (mask && mask.length < n) throw new Error('Mask is smaller than image');
    const g = new Float32Array(n), gx = new Float32Array(n), gy = new Float32Array(n);
    for (let i = 0; i < n; i++) g[i] = grayAt(imageData.data, i * 4);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx[i] = (g[i + 1] - g[i - 1]) * 0.5;
      gy[i] = (g[i + w] - g[i - w]) * 0.5;
    }
    const xx = new Float32Array(n), xy = new Float32Array(n), yy = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      xx[i] = gx[i] * gx[i]; xy[i] = gx[i] * gy[i]; yy[i] = gy[i] * gy[i];
    }
    const radius = clamp(Math.round(opts.smoothingRadius == null ? 2 : opts.smoothingRadius), 0, 8);
    const Jxx = blur(xx, w, h, radius), Jxy = blur(xy, w, h, radius), Jyy = blur(yy, w, h, radius);
    const angle = new Float32Array(n), coherence = new Float32Array(n);
    const fallback = ((opts.fallbackAngle == null ? 0 : opts.fallbackAngle) * Math.PI) / 180;
    const minEnergy = opts.minEnergy == null ? 18 : opts.minEnergy;
    for (let i = 0; i < n; i++) {
      // Gradient points across edges; embroidery rows follow the tangent.
      const a = Jxx[i] - Jyy[i], b = 2 * Jxy[i];
      const strength = Jxx[i] + Jyy[i];
      const phi = 0.5 * Math.atan2(b, a);
      angle[i] = strength < minEnergy ? fallback : phi + Math.PI / 2;
      const anisotropy = Math.sqrt(a * a + b * b);
      coherence[i] = strength < minEnergy ? 0 : clamp(anisotropy / (strength + 1e-6), 0, 1);
      if (mask && !mask[i]) coherence[i] = 0;
    }
    return { width: w, height: h, angle, coherence };
  }

  function sample(field, x, y) {
    const ix = clamp(Math.round(x), 0, field.width - 1);
    const iy = clamp(Math.round(y), 0, field.height - 1);
    const i = iy * field.width + ix;
    return { angle: field.angle[i], coherence: field.coherence[i] };
  }

  // Trace a short row through a mask using midpoint integration (RK2).
  // Rows stop at the mask boundary; output points are [x,y] pairs.
  function traceRow(field, mask, startX, startY, options) {
    const opts = options || {}, w = field.width, h = field.height;
    const step = clamp(opts.step == null ? 1 : opts.step, 0.5, 3);
    const maxSteps = opts.maxSteps || Math.ceil(Math.hypot(w, h) / step) + 8;
    const minCoherence = opts.minCoherence == null ? 0.12 : opts.minCoherence;
    function inside(x, y) {
      const ix = Math.round(x), iy = Math.round(y);
      return ix >= 0 && iy >= 0 && ix < w && iy < h && (!mask || mask[iy * w + ix] !== 0);
    }
    function direction(x, y, previous) {
      const s = sample(field, x, y);
      if (s.coherence < minCoherence) return previous || [Math.cos(s.angle), Math.sin(s.angle)];
      let dx = Math.cos(s.angle), dy = Math.sin(s.angle);
      if (previous && dx * previous[0] + dy * previous[1] < 0) { dx = -dx; dy = -dy; }
      return [dx, dy];
    }
    function walk(sign) {
      let x = startX, y = startY, prev = null;
      const points = [[x, y]];
      for (let k = 0; k < maxSteps; k++) {
        const d1 = direction(x, y, prev);
        const mx = x + d1[0] * step * sign * 0.5;
        const my = y + d1[1] * step * sign * 0.5;
        const d2 = direction(mx, my, d1);
        const nx = x + d2[0] * step * sign, ny = y + d2[1] * step * sign;
        if (!inside(nx, ny)) break;
        x = nx; y = ny; prev = [d2[0] * sign, d2[1] * sign];
        points.push([x, y]);
      }
      return points;
    }
    const back = walk(-1).reverse(), forward = walk(1);
    back.pop();
    return back.concat(forward);
  }

  root.RIKMA_FLOW = { structureTensor, traceRow };
})(typeof self !== 'undefined' ? self : globalThis);
