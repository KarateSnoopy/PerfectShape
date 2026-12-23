// Procedural library of 250+ single-stroke drawable shapes.
// Every shape is a single continuous stroke (open or closed).
// Exposes window.ShapeLibrary

(function () {
  const TAU = Math.PI * 2;
  const CATEGORIES = [
    "All",
    "Polygons & Stars",
    "Curves & Spirals",
    "Waves & Paths",
    "Nature & Creatures",
    "Symbols & Icons",
    "Letters & Math"
  ];

  const v = (x, y) => ({ x, y });

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function normalizePoints(pts) {
    if (!pts.length) return pts;
    let minX = pts[0].x, maxX = pts[0].x;
    let minY = pts[0].y, maxY = pts[0].y;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const maxDim = Math.max(maxX - minX, maxY - minY, 0.0001);
    const scale = 2.0 / maxDim;
    return pts.map((p) => v((p.x - cx) * scale, (p.y - cy) * scale));
  }

  function resamplePoints(pts, targetCount, isClosed) {
    if (pts.length < 2) return pts;
    const count = pts.length;
    const segs = isClosed ? count : count - 1;
    const segLengths = new Array(segs);
    let totalLen = 0;
    for (let i = 0; i < segs; i++) {
      const d = dist(pts[i], pts[(i + 1) % count]);
      segLengths[i] = d;
      totalLen += d;
    }
    if (totalLen < 0.0001) return pts;

    const out = new Array(targetCount);
    const step = totalLen / (isClosed ? targetCount : targetCount - 1);
    let segIdx = 0;
    let segAccum = 0;
    out[0] = v(pts[0].x, pts[0].y);
    for (let k = 1; k < targetCount; k++) {
      const targetD = step * k;
      while (segIdx < segs - 1 && segAccum + segLengths[segIdx] < targetD) {
        segAccum += segLengths[segIdx];
        segIdx++;
      }
      const segLen = segLengths[segIdx];
      const t = segLen < 0.00001 ? 0 : Math.min(1, Math.max(0, (targetD - segAccum) / segLen));
      const a = pts[segIdx];
      const b = pts[(segIdx + 1) % count];
      out[k] = v(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
    }
    return out;
  }

  function polyNgon(sides, angleOffset = -Math.PI * 0.5, rx = 1, ry = 1) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = angleOffset + (TAU * i) / sides;
      pts.push(v(Math.cos(a) * rx, Math.sin(a) * ry));
    }
    return pts;
  }

  function star(pointsCount, innerRatio = 0.42, angleOffset = -Math.PI * 0.5) {
    const pts = [];
    const total = pointsCount * 2;
    for (let i = 0; i < total; i++) {
      const r = i % 2 === 0 ? 1.0 : innerRatio;
      const a = angleOffset + (TAU * i) / total;
      pts.push(v(Math.cos(a) * r, Math.sin(a) * r));
    }
    return pts;
  }

  // Continuous Eulerian {n/k} star polygon (gcd(n, k) === 1)
  function starPolygon(n, k, angleOffset = -Math.PI * 0.5) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const idx = (i * k) % n;
      const a = angleOffset + (TAU * idx) / n;
      pts.push(v(Math.cos(a), Math.sin(a)));
    }
    return pts;
  }

  function arc(startDeg, endDeg, steps = 64, rx = 1, ry = 1, cx = 0, cy = 0) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = degToRad(lerp(startDeg, endDeg, t));
      pts.push(v(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry));
    }
    return pts;
  }

  function roundedRect(w, h, r, segsPerCorner = 8) {
    const hw = w * 0.5, hh = h * 0.5;
    const cr = Math.min(r, hw, hh);
    return [
      ...arc(-90, 0, segsPerCorner, cr, cr, hw - cr, -hh + cr),
      ...arc(0, 90, segsPerCorner, cr, cr, hw - cr, hh - cr),
      ...arc(90, 180, segsPerCorner, cr, cr, -hw + cr, hh - cr),
      ...arc(180, 270, segsPerCorner, cr, cr, -hw + cr, -hh + cr)
    ];
  }

  function spirograph(R, r, d, revs = 3, steps = 220) {
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const t = (TAU * revs * i) / steps;
      const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
      const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      pts.push(v(x, y));
    }
    return pts;
  }

  function epitrochoid(R, r, d, revs = 2, steps = 200) {
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const t = (TAU * revs * i) / steps;
      const x = (R + r) * Math.cos(t) - d * Math.cos(((R + r) / r) * t);
      const y = (R + r) * Math.sin(t) - d * Math.sin(((R + r) / r) * t);
      pts.push(v(x, y));
    }
    return pts;
  }

  function superformula(m, n1, n2, n3, steps = 180) {
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const phi = (TAU * i) / steps;
      const t1 = Math.pow(Math.abs(Math.cos((m * phi) / 4)), n2);
      const t2 = Math.pow(Math.abs(Math.sin((m * phi) / 4)), n3);
      const r = Math.pow(t1 + t2, -1 / n1);
      pts.push(v(r * Math.cos(phi), r * Math.sin(phi)));
    }
    return pts;
  }

  function kochSnowflake(order = 2) {
    let pts = polyNgon(3, -Math.PI * 0.5);
    for (let o = 0; o < order; o++) {
      const next = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const p1 = v(lerp(a.x, b.x, 1 / 3), lerp(a.y, b.y, 1 / 3));
        const p3 = v(lerp(a.x, b.x, 2 / 3), lerp(a.y, b.y, 2 / 3));
        const dx = p3.x - p1.x, dy = p3.y - p1.y;
        const angle = -Math.PI / 3;
        const p2 = v(
          p1.x + dx * Math.cos(angle) - dy * Math.sin(angle),
          p1.y + dx * Math.sin(angle) + dy * Math.cos(angle)
        );
        next.push(a, p1, p2, p3);
      }
      pts = next;
    }
    return pts;
  }

  function dragonCurve(iterations = 5) {
    let pts = [v(-1, 0), v(1, 0)];
    for (let it = 0; it < iterations; it++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const midX = (a.x + b.x) * 0.5, midY = (a.y + b.y) * 0.5;
        const dx = (b.x - a.x) * 0.5, dy = (b.y - a.y) * 0.5;
        const sign = i % 2 === 0 ? 1 : -1;
        next.push(v(midX - sign * dy, midY + sign * dx), b);
      }
      pts = next;
    }
    return pts;
  }

  function levyCCurve(iterations = 5) {
    let pts = [v(-1, 0), v(1, 0)];
    for (let it = 0; it < iterations; it++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const midX = (a.x + b.x) * 0.5, midY = (a.y + b.y) * 0.5;
        const dx = (b.x - a.x) * 0.5, dy = (b.y - a.y) * 0.5;
        next.push(v(midX + dy, midY - dx), b);
      }
      pts = next;
    }
    return pts;
  }

  function hilbertCurve(order = 2) {
    const pts = [];
    function hilbert(x, y, xi, xj, yi, yj, n) {
      if (n <= 0) {
        pts.push(v(x + (xi + yi) * 0.5, y + (xj + yj) * 0.5));
      } else {
        hilbert(x, y, yi * 0.5, yj * 0.5, xi * 0.5, xj * 0.5, n - 1);
        hilbert(x + xi * 0.5, y + xj * 0.5, xi * 0.5, xj * 0.5, yi * 0.5, yj * 0.5, n - 1);
        hilbert(x + xi * 0.5 + yi * 0.5, y + xj * 0.5 + yj * 0.5, xi * 0.5, xj * 0.5, yi * 0.5, yj * 0.5, n - 1);
        hilbert(x + xi * 0.5 + yi, y + xj * 0.5 + yj, -yi * 0.5, -yj * 0.5, -xi * 0.5, -xj * 0.5, n - 1);
      }
    }
    hilbert(-1, -1, 2, 0, 0, 2, order);
    return pts;
  }

  const shapes = [];
  const usedIds = new Set();
  function add(id, name, category, difficulty, isClosed, rawPts, sampleCount = 180) {
    if (usedIds.has(id)) return;
    usedIds.add(id);
    const norm = normalizePoints(rawPts);
    const points = resamplePoints(norm, sampleCount, isClosed);
    shapes.push({ id, name, category, difficulty, isClosed, points });
  }

  // =========================================================================
  // 1. POLYGONS & STARS (46 shapes)
  // =========================================================================
  const c1 = "Polygons & Stars";
  add("circle", "Perfect Circle", c1, "Easy", true, polyNgon(96));
  add("oval_h", "Horizontal Oval", c1, "Easy", true, polyNgon(96, 0, 1.0, 0.58));
  add("oval_v", "Vertical Oval", c1, "Easy", true, polyNgon(96, 0, 0.58, 1.0));
  add("triangle", "Equilateral Triangle", c1, "Easy", true, polyNgon(3, -Math.PI * 0.5));
  add("triangle_inv", "Inverted Triangle", c1, "Easy", true, polyNgon(3, Math.PI * 0.5));
  add("right_triangle", "Right Triangle", c1, "Easy", true, [v(-0.8, 0.8), v(0.8, 0.8), v(-0.8, -0.8)]);
  add("square", "Square", c1, "Easy", true, polyNgon(4, -Math.PI * 0.25));
  add("rounded_square", "Rounded Square", c1, "Easy", true, roundedRect(2, 2, 0.45));
  add("chamfer_square", "Chamfered Square", c1, "Easy", true, [
    v(-0.6, -1), v(0.6, -1), v(1, -0.6), v(1, 0.6),
    v(0.6, 1), v(-0.6, 1), v(-1, 0.6), v(-1, -0.6)
  ]);
  add("rect_wide", "Wide Rectangle", c1, "Easy", true, [v(-1, -0.55), v(1, -0.55), v(1, 0.55), v(-1, 0.55)]);
  add("rect_tall", "Tall Rectangle", c1, "Easy", true, [v(-0.55, -1), v(0.55, -1), v(0.55, 1), v(-0.55, 1)]);
  add("diamond", "Diamond", c1, "Easy", true, polyNgon(4, -Math.PI * 0.5, 0.72, 1.0));
  add("parallelogram", "Parallelogram", c1, "Medium", true, [v(-0.6, -0.6), v(1.0, -0.6), v(0.6, 0.6), v(-1.0, 0.6)]);
  add("trapezoid", "Trapezoid", c1, "Medium", true, [v(-0.55, -0.65), v(0.55, -0.65), v(1.0, 0.65), v(-1.0, 0.65)]);
  add("kite", "Kite", c1, "Medium", true, [v(0, -1.0), v(0.75, -0.25), v(0, 1.0), v(-0.75, -0.25)]);
  add("pentagon", "Pentagon", c1, "Easy", true, polyNgon(5));
  add("hexagon", "Hexagon", c1, "Easy", true, polyNgon(6));
  add("heptagon", "Heptagon", c1, "Medium", true, polyNgon(7));
  add("octagon", "Octagon", c1, "Medium", true, polyNgon(8, -Math.PI / 8));
  add("nonagon", "Nonagon", c1, "Medium", true, polyNgon(9));
  add("decagon", "Decagon", c1, "Medium", true, polyNgon(10));
  add("dodecagon", "Dodecagon", c1, "Hard", true, polyNgon(12));
  add("star_3", "3-Point Star", c1, "Medium", true, star(3, 0.35));
  add("star_4", "4-Point Star", c1, "Medium", true, star(4, 0.36));
  add("star_5", "5-Point Star", c1, "Medium", true, star(5, 0.38));
  add("star_6", "6-Point Star", c1, "Medium", true, star(6, 0.52));
  add("star_7", "7-Point Star", c1, "Hard", true, star(7, 0.45));
  add("star_8", "8-Point Star", c1, "Hard", true, star(8, 0.45));
  add("star_10", "10-Point Star", c1, "Hard", true, star(10, 0.5));
  add("star_12", "12-Point Sunburst", c1, "Expert", true, star(12, 0.55));
  add("star_fat", "Chubby Star", c1, "Medium", true, star(5, 0.62));
  add("pentagram", "Pentagram {5/2}", c1, "Hard", true, starPolygon(5, 2));
  add("heptagram_2", "Heptagram {7/2}", c1, "Hard", true, starPolygon(7, 2));
  add("heptagram_3", "Heptagram {7/3}", c1, "Expert", true, starPolygon(7, 3));
  add("octagram_3", "Octagram {8/3}", c1, "Expert", true, starPolygon(8, 3));
  add("enneagram_4", "Enneagram {9/4}", c1, "Expert", true, starPolygon(9, 4));
  add("compass_rose", "Compass Rose", c1, "Hard", true, [
    v(0, -1), v(0.22, -0.35), v(0.55, -0.55), v(0.35, -0.22),
    v(1, 0), v(0.35, 0.22), v(0.55, 0.55), v(0.22, 0.35),
    v(0, 1), v(-0.22, 0.35), v(-0.55, 0.55), v(-0.35, 0.22),
    v(-1, 0), v(-0.35, -0.22), v(-0.55, -0.55), v(-0.22, -0.35)
  ]);
  add("shuriken", "Ninja Shuriken", c1, "Hard", true, [
    v(0, -1), v(0.28, -0.28), v(1, 0), v(0.28, 0.28),
    v(0, 1), v(-0.28, 0.28), v(-1, 0), v(-0.28, -0.28)
  ]);
  add("cross_plus", "Plus Cross", c1, "Medium", true, [
    v(-0.32, -1), v(0.32, -1), v(0.32, -0.32), v(1, -0.32),
    v(1, 0.32), v(0.32, 0.32), v(0.32, 1), v(-0.32, 1),
    v(-0.32, 0.32), v(-1, 0.32), v(-1, -0.32), v(-0.32, -0.32)
  ]);
  add("cross_x", "X-Cross", c1, "Medium", true, [
    v(-0.7, -1), v(0, -0.32), v(0.7, -1), v(1, -0.7), v(0.32, 0),
    v(1, 0.7), v(0.7, 1), v(0, 0.32), v(-0.7, 1), v(-1, 0.7), v(-0.32, 0), v(-1, -0.7)
  ]);
  add("arrow_right", "Right Arrow", c1, "Medium", true, [
    v(-1, -0.35), v(0.15, -0.35), v(0.15, -0.8), v(1, 0),
    v(0.15, 0.8), v(0.15, 0.35), v(-1, 0.35)
  ]);
  add("arrow_up", "Up Arrow", c1, "Medium", true, [
    v(-0.35, 1), v(-0.35, -0.15), v(-0.8, -0.15), v(0, -1),
    v(0.8, -0.15), v(0.35, -0.15), v(0.35, 1)
  ]);
  add("double_arrow", "Double Arrow", c1, "Hard", true, [
    v(-1, 0), v(-0.45, -0.65), v(-0.45, -0.28), v(0.45, -0.28),
    v(0.45, -0.65), v(1, 0), v(0.45, 0.65), v(0.45, 0.28),
    v(-0.45, 0.28), v(-0.45, 0.65)
  ]);
  add("chevron", "Chevron", c1, "Medium", true, [
    v(-0.8, -0.9), v(0.1, -0.9), v(0.8, 0), v(0.1, 0.9),
    v(-0.8, 0.9), v(-0.1, 0)
  ]);
  add("block_t", "Block T", c1, "Medium", true, [
    v(-0.9, -0.9), v(0.9, -0.9), v(0.9, -0.35), v(0.28, -0.35),
    v(0.28, 0.9), v(-0.28, 0.9), v(-0.28, -0.35), v(-0.9, -0.35)
  ]);
  add("block_h", "Block H", c1, "Hard", true, [
    v(-0.8, -0.9), v(-0.3, -0.9), v(-0.3, -0.25), v(0.3, -0.25), v(0.3, -0.9), v(0.8, -0.9),
    v(0.8, 0.9), v(0.3, 0.9), v(0.3, 0.25), v(-0.3, 0.25), v(-0.3, 0.9), v(-0.8, 0.9)
  ]);

  // =========================================================================
  // 2. CURVES & SPIRALS (44 shapes)
  // =========================================================================
  const c2 = "Curves & Spirals";

  const heartPts = [];
  for (let i = 0; i < 120; i++) {
    const t = (TAU * i) / 120;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    heartPts.push(v(x, y));
  }
  add("heart", "Heart", c2, "Medium", true, heartPts);

  const infPts = [];
  for (let i = 0; i < 140; i++) {
    const t = (TAU * i) / 140;
    const denom = 1 + Math.sin(t) * Math.sin(t);
    infPts.push(v(Math.cos(t) / denom, (Math.sin(t) * Math.cos(t)) / denom));
  }
  add("infinity", "Infinity Loop", c2, "Hard", true, infPts);

  const fig8Pts = [];
  for (let i = 0; i < 140; i++) {
    const t = (TAU * i) / 140;
    const denom = 1 + Math.sin(t) * Math.sin(t);
    fig8Pts.push(v((Math.sin(t) * Math.cos(t)) / denom, Math.cos(t) / denom));
  }
  add("figure_8", "Figure 8", c2, "Hard", true, fig8Pts);

  const spiralPts = [];
  for (let i = 0; i < 160; i++) {
    const t = i / 159;
    const a = t * TAU * 2.5;
    const r = 0.1 + 0.9 * t;
    spiralPts.push(v(Math.cos(a) * r, Math.sin(a) * r));
  }
  add("spiral", "Archimedean Spiral", c2, "Hard", false, spiralPts);

  const tightSpiral = [];
  for (let i = 0; i < 200; i++) {
    const t = i / 199;
    const a = t * TAU * 4.0;
    const r = 0.06 + 0.94 * t;
    tightSpiral.push(v(Math.cos(a) * r, Math.sin(a) * r));
  }
  add("spiral_tight", "Tight Spiral", c2, "Expert", false, tightSpiral, 220);

  const logSpiral = [];
  for (let i = 0; i < 180; i++) {
    const t = i / 179;
    const a = t * TAU * 3.0;
    const r = 0.05 * Math.exp(3.0 * t);
    logSpiral.push(v(Math.cos(a) * r, Math.sin(a) * r));
  }
  add("spiral_log", "Golden Spiral", c2, "Hard", false, logSpiral);

  const doubleSpiral = [];
  for (let i = 100; i >= 0; i--) {
    const t = i / 100;
    const a = t * TAU * 1.5;
    const r = 0.6 * t;
    doubleSpiral.push(v(-0.4 + Math.cos(a) * r, Math.sin(a) * r));
  }
  for (let i = 1; i <= 100; i++) {
    const t = i / 100;
    const a = t * TAU * 1.5 + Math.PI;
    const r = 0.6 * t;
    doubleSpiral.push(v(0.4 + Math.cos(a) * r, Math.sin(a) * r));
  }
  add("spiral_double", "Double S-Spiral", c2, "Expert", false, doubleSpiral, 220);

  const sqSpiral = [];
  let sLen = 0.15;
  let pos = v(0, 0);
  const dirs = [v(1, 0), v(0, 1), v(-1, 0), v(0, -1)];
  sqSpiral.push(pos);
  for (let stepI = 0; stepI < 14; stepI++) {
    const d = dirs[stepI % 4];
    pos = v(pos.x + d.x * sLen, pos.y + d.y * sLen);
    sqSpiral.push(pos);
    sLen += 0.14;
  }
  add("spiral_square", "Square Spiral", c2, "Hard", false, sqSpiral);

  const triSpiral = [];
  let tLen = 0.2;
  let tPos = v(0, 0);
  triSpiral.push(tPos);
  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 3;
    tPos = v(tPos.x + Math.cos(a) * tLen, tPos.y + Math.sin(a) * tLen);
    triSpiral.push(tPos);
    tLen += 0.15;
  }
  add("spiral_triangle", "Triangle Spiral", c2, "Hard", false, triSpiral);

  const tearPts = [];
  for (let i = 0; i < 100; i++) {
    const t = (TAU * i) / 100;
    tearPts.push(v(Math.sin(t) * Math.pow(Math.sin(t * 0.5), 1.4) * 1.15, -Math.cos(t)));
  }
  add("teardrop", "Teardrop", c2, "Medium", true, tearPts);

  const eggPts = [];
  for (let i = 0; i < 100; i++) {
    const t = (TAU * i) / 100;
    eggPts.push(v(0.75 * Math.sin(t) * (1 - 0.18 * Math.cos(t)), -Math.cos(t)));
  }
  add("egg", "Egg / Ovoid", c2, "Easy", true, eggPts);

  const beanPts = [];
  for (let i = 0; i < 120; i++) {
    const t = (TAU * i) / 120;
    const r = Math.pow(Math.sin(t), 3) + Math.pow(Math.cos(t), 3);
    beanPts.push(v(r * Math.cos(t), r * Math.sin(t)));
  }
  add("bean", "Bean Curve", c2, "Medium", true, beanPts);

  const peanutPts = [];
  for (let i = 0; i < 140; i++) {
    const t = (TAU * i) / 140;
    const cos2t = Math.cos(2 * t);
    const r = Math.sqrt(Math.max(0.05, cos2t + Math.sqrt(1.12 - Math.sin(2 * t) * Math.sin(2 * t))));
    peanutPts.push(v(r * Math.cos(t), r * Math.sin(t)));
  }
  add("peanut", "Cassini Peanut", c2, "Medium", true, peanutPts);

  const moonPts = [];
  for (let i = 0; i < 50; i++) {
    const a = lerp(-Math.PI * 0.42, Math.PI * 0.42, i / 49);
    moonPts.push(v(Math.cos(a), Math.sin(a)));
  }
  for (let i = 0; i < 50; i++) {
    const a = lerp(Math.PI * 0.42, -Math.PI * 0.42, i / 49);
    moonPts.push(v(Math.cos(a) * 0.65 + 0.35, Math.sin(a) * 0.88));
  }
  add("crescent", "Crescent Moon", c2, "Hard", true, moonPts);

  const clover3 = [];
  for (let i = 0; i < 150; i++) {
    const t = (TAU * i) / 150;
    const r = 0.35 + 0.65 * Math.abs(Math.cos(1.5 * t));
    clover3.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("clover_3", "3-Leaf Clover", c2, "Hard", true, clover3);

  const clover4 = [];
  for (let i = 0; i < 160; i++) {
    const t = (TAU * i) / 160;
    const r = 0.3 + 0.7 * Math.abs(Math.cos(2.0 * t));
    clover4.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("clover_4", "4-Leaf Clover", c2, "Hard", true, clover4);

  const rose3 = [];
  for (let i = 0; i < 150; i++) {
    const t = (Math.PI * i) / 150;
    const r = Math.cos(3.0 * t);
    rose3.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("rose_3", "3-Petal Rose", c2, "Hard", true, rose3);

  const rose4 = [];
  for (let i = 0; i < 180; i++) {
    const t = (TAU * i) / 180;
    const r = Math.cos(2.0 * t);
    rose4.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("rose_4", "4-Petal Rose", c2, "Hard", true, rose4);

  const rose5 = [];
  for (let i = 0; i < 180; i++) {
    const t = (Math.PI * i) / 180;
    const r = Math.cos(5.0 * t);
    rose5.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("rose_5", "5-Petal Rose", c2, "Expert", true, rose5);

  const rose7 = [];
  for (let i = 0; i < 200; i++) {
    const t = (Math.PI * i) / 200;
    const r = Math.cos(7.0 * t);
    rose7.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("rose_7", "7-Petal Rose", c2, "Expert", true, rose7, 220);

  const flower6 = [];
  for (let i = 0; i < 160; i++) {
    const t = (TAU * i) / 160;
    const r = 0.65 + 0.35 * Math.cos(6.0 * t);
    flower6.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("flower_6", "6-Petal Flower", c2, "Medium", true, flower6);

  const flower8 = [];
  for (let i = 0; i < 180; i++) {
    const t = (TAU * i) / 180;
    const r = 0.68 + 0.32 * Math.cos(8.0 * t);
    flower8.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("flower_8", "8-Petal Flower", c2, "Hard", true, flower8);

  const cardioid = [];
  for (let i = 0; i < 120; i++) {
    const t = (TAU * i) / 120;
    const r = 1.0 - Math.sin(t);
    cardioid.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("cardioid", "Cardioid", c2, "Medium", true, cardioid);

  const limaconLoop = [];
  for (let i = 0; i < 140; i++) {
    const t = (TAU * i) / 140;
    const r = 0.5 + Math.cos(t);
    limaconLoop.push(v(Math.cos(t) * r, Math.sin(t) * r));
  }
  add("limacon_loop", "Limaçon Loop", c2, "Hard", true, limaconLoop);

  const nephroid = [];
  for (let i = 0; i < 140; i++) {
    const t = (TAU * i) / 140;
    nephroid.push(v(3 * Math.cos(t) - Math.cos(3 * t), 3 * Math.sin(t) - Math.sin(3 * t)));
  }
  add("nephroid", "Nephroid", c2, "Medium", true, nephroid);

  const astroid = [];
  for (let i = 0; i < 120; i++) {
    const t = (TAU * i) / 120;
    astroid.push(v(Math.pow(Math.cos(t), 3), Math.pow(Math.sin(t), 3)));
  }
  add("astroid", "Astroid", c2, "Hard", true, astroid);

  const deltoid = [];
  for (let i = 0; i < 120; i++) {
    const t = (TAU * i) / 120;
    deltoid.push(v(2 * Math.cos(t) + Math.cos(2 * t), 2 * Math.sin(t) - Math.sin(2 * t)));
  }
  add("deltoid", "Deltoid", c2, "Hard", true, deltoid);

  const squircle = [];
  for (let i = 0; i < 120; i++) {
    const t = (TAU * i) / 120;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    squircle.push(v(Math.sign(ct) * Math.sqrt(Math.abs(ct)), Math.sign(st) * Math.sqrt(Math.abs(st))));
  }
  add("squircle", "Squircle", c2, "Easy", true, squircle);

  const liss23 = [];
  for (let i = 0; i < 180; i++) {
    const t = (TAU * i) / 180;
    liss23.push(v(Math.sin(2 * t), Math.sin(3 * t)));
  }
  add("lissajous_2_3", "Lissajous 2:3", c2, "Expert", true, liss23);

  const liss34 = [];
  for (let i = 0; i < 200; i++) {
    const t = (TAU * i) / 200;
    liss34.push(v(Math.sin(3 * t + Math.PI * 0.25), Math.sin(4 * t)));
  }
  add("lissajous_3_4", "Lissajous 3:4", c2, "Expert", true, liss34);

  const liss13 = [];
  for (let i = 0; i < 160; i++) {
    const t = (TAU * i) / 160;
    liss13.push(v(Math.sin(t), Math.sin(3 * t)));
  }
  add("lissajous_1_3", "Lissajous 1:3", c2, "Hard", true, liss13);

  const trefoil = [];
  for (let i = 0; i < 180; i++) {
    const t = (TAU * i) / 180;
    trefoil.push(v(Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t)));
  }
  add("trefoil_knot", "Trefoil Knot", c2, "Expert", true, trefoil);

  add("spiro_5", "Spirograph 5-Lobe", c2, "Expert", true, spirograph(5, 3, 5, 3, 220), 220);
  add("spiro_7", "Spirograph 7-Lobe", c2, "Expert", true, spirograph(7, 4, 5, 4, 240), 240);
  add("epi_3", "Epicycloid 3-Lobe", c2, "Hard", true, epitrochoid(3, 1, 1.3, 1, 180));
  add("epi_5", "Epicycloid 5-Lobe", c2, "Hard", true, epitrochoid(5, 1, 1.4, 1, 200));
  add("super_3", "Organic Trifoil", c2, "Medium", true, superformula(3, 1, 2, 2));
  add("super_6", "Hexa-Blossom", c2, "Medium", true, superformula(6, 1, 4, 4));
  add("ribbon_loop", "Awareness Ribbon", c2, "Medium", false, [
    v(-0.45, 1.0), v(0.42, -0.35), v(0.35, -0.82), v(0, -1.0),
    v(-0.35, -0.82), v(-0.42, -0.35), v(0.45, 1.0)
  ]);
  add("boomerang", "Boomerang", c2, "Medium", true, [
    v(-0.9, -0.6), v(0.0, -0.9), v(0.9, 0.6), v(0.4, 0.8),
    v(-0.05, -0.25), v(-0.7, -0.1)
  ]);
  add("yin_yang_s", "Yin-Yang S-Curve", c2, "Medium", false, [
    ...arc(180, 360, 32, 0.5, 0.5, 0, -0.5),
    ...arc(180, 0, 32, 0.5, 0.5, 0, 0.5)
  ]);
  add("bicorn", "Bicorn Hat", c2, "Hard", true, [
    ...arc(180, 360, 48, 1.0, 0.9, 0, 0.3),
    v(1.0, 0.3), v(0.3, -0.1), v(0.0, -0.9), v(-0.3, -0.1), v(-1.0, 0.3)
  ]);
  add("pretzel_loop", "Pretzel Loop", c2, "Expert", true, [
    v(0, -0.85), v(0.85, -0.65), v(0.95, 0.3), v(0.35, 0.85),
    v(-0.3, 0.15), v(-0.55, -0.35), v(0.0, -0.1), v(0.55, -0.35),
    v(0.3, 0.15), v(-0.35, 0.85), v(-0.95, 0.3), v(-0.85, -0.65)
  ]);
  add("piriform", "Pear Drop", c2, "Medium", true, (() => {
    const p = [];
    for (let i = 0; i < 120; i++) {
      const t = (TAU * i) / 120;
      p.push(v(Math.sin(t) * (1 + Math.cos(t)) * 0.65, -Math.cos(t)));
    }
    return p;
  })());

  // =========================================================================
  // 3. WAVES & PATHS (34 shapes)
  // =========================================================================
  const c3 = "Waves & Paths";

  const sine1 = [];
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    sine1.push(v(lerp(-1, 1, t), -Math.sin(t * TAU) * 0.65));
  }
  add("sine_wave", "Sine Wave", c3, "Easy", false, sine1);

  const sine2 = [];
  for (let i = 0; i < 140; i++) {
    const t = i / 139;
    sine2.push(v(lerp(-1, 1, t), -Math.sin(t * TAU * 2) * 0.55));
  }
  add("double_sine", "Double Sine Wave", c3, "Medium", false, sine2);

  const sine3 = [];
  for (let i = 0; i < 160; i++) {
    const t = i / 159;
    sine3.push(v(lerp(-1, 1, t), -Math.sin(t * TAU * 3) * 0.5));
  }
  add("triple_sine", "Triple Sine Wave", c3, "Hard", false, sine3);

  const dampedSine = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    dampedSine.push(v(lerp(-1, 1, t), -Math.sin(t * TAU * 3.5) * Math.exp(-2.2 * t)));
  }
  add("damped_sine", "Damped Sine Wave", c3, "Hard", false, dampedSine);

  const growingSine = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    growingSine.push(v(lerp(-1, 1, t), -Math.sin(t * TAU * 3.5) * (0.1 + 0.9 * t)));
  }
  add("growing_sine", "Amplifying Wave", c3, "Hard", false, growingSine);

  const chirpWave = [];
  for (let i = 0; i < 160; i++) {
    const t = i / 159;
    chirpWave.push(v(lerp(-1, 1, t), -Math.sin(t * t * TAU * 4) * 0.6));
  }
  add("chirp_wave", "Chirp Frequency Wave", c3, "Expert", false, chirpWave);

  add("square_wave", "Square Wave", c3, "Medium", false, [
    v(-1, 0.5), v(-1, -0.5), v(-0.5, -0.5), v(-0.5, 0.5),
    v(0, 0.5), v(0, -0.5), v(0.5, -0.5), v(0.5, 0.5),
    v(1, 0.5), v(1, -0.5)
  ]);

  add("sawtooth_wave", "Sawtooth Wave", c3, "Medium", false, [
    v(-1, 0.5), v(-0.33, -0.5), v(-0.33, 0.5),
    v(0.33, -0.5), v(0.33, 0.5), v(1, -0.5)
  ]);

  add("zigzag", "Zigzag", c3, "Easy", false, [
    v(-1, 0.45), v(-0.6, -0.45), v(-0.2, 0.45),
    v(0.2, -0.45), v(0.6, 0.45), v(1, -0.45)
  ]);

  add("lightning", "Lightning Bolt", c3, "Medium", true, [
    v(0.2, -1.0), v(-0.55, 0.05), v(-0.05, 0.05),
    v(-0.35, 1.0), v(0.6, -0.15), v(0.08, -0.15)
  ]);

  add("semicircle", "Semicircle", c3, "Easy", true, arc(180, 360, 64));
  add("rainbow_arch", "Rainbow Arch", c3, "Easy", false, arc(180, 360, 64));
  add("c_arc", "C-Arc", c3, "Easy", false, arc(45, 315, 64));

  const para = [];
  for (let i = 0; i < 80; i++) {
    const x = lerp(-1, 1, i / 79);
    para.push(v(x, 1.0 - 2.0 * (1.0 - x * x)));
  }
  add("parabola", "Parabola (U)", c3, "Easy", false, para);

  const scurve = [];
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    scurve.push(v(Math.sin(t * TAU) * 0.6, lerp(-1, 1, t)));
  }
  add("s_curve", "S-Curve", c3, "Medium", false, scurve);

  add("staircase", "Staircase", c3, "Medium", false, [
    v(-1, 0.8), v(-0.6, 0.8), v(-0.6, 0.4), v(-0.2, 0.4),
    v(-0.2, 0.0), v(0.2, 0.0), v(0.2, -0.4), v(0.6, -0.4),
    v(0.6, -0.8), v(1.0, -0.8)
  ]);

  add("battlement", "Castle Battlement", c3, "Medium", false, [
    v(-1, 0.4), v(-0.75, 0.4), v(-0.75, -0.4), v(-0.45, -0.4), v(-0.45, 0.4),
    v(-0.15, 0.4), v(-0.15, -0.4), v(0.15, -0.4), v(0.15, 0.4),
    v(0.45, 0.4), v(0.45, -0.4), v(0.75, -0.4), v(0.75, 0.4), v(1, 0.4)
  ]);

  add("greek_meander", "Greek Key Meander", c3, "Expert", false, [
    v(-1, 0.5), v(-0.35, 0.5), v(-0.35, -0.5), v(-0.8, -0.5), v(-0.8, 0.15), v(-0.6, 0.15),
    v(-0.6, -0.2), v(-0.55, -0.2),
    v(0.1, -0.5), v(0.1, 0.5), v(0.95, 0.5), v(0.95, -0.5), v(0.4, -0.5), v(0.4, 0.15), v(0.7, 0.15)
  ]);

  add("heartbeat", "Heartbeat ECG", c3, "Hard", false, [
    v(-1.0, 0.1), v(-0.5, 0.1), v(-0.35, -0.15), v(-0.22, 0.1),
    v(-0.1, 0.25), v(0.05, -0.9), v(0.2, 0.75), v(0.32, 0.1),
    v(0.5, -0.2), v(0.65, 0.1), v(1.0, 0.1)
  ]);

  const loopDe = [];
  for (let i = 0; i < 120; i++) {
    const t = lerp(-1.4, 1.4, i / 119);
    const x = t - 1.3 * Math.sin(t * 2.2) * Math.exp(-t * t * 1.2);
    const y = -1.1 * Math.cos(t * 2.2) * Math.exp(-t * t * 1.2) + 0.4;
    loopDe.push(v(x, y));
  }
  add("loop_de_loop", "Loop-de-Loop", c3, "Hard", false, loopDe);

  const doubleLoop = [];
  for (let i = 0; i < 160; i++) {
    const t = lerp(-1.2, 1.2, i / 159);
    const x = t - 0.38 * Math.sin(t * 6.0);
    const y = -0.35 * Math.cos(t * 6.0);
    doubleLoop.push(v(x, y));
  }
  add("corkscrew", "Corkscrew Coil", c3, "Expert", false, doubleLoop, 200);

  const cycloid = [
    ...arc(180, 360, 24, 0.33, 0.45, -0.66, 0.2),
    ...arc(180, 360, 24, 0.33, 0.45, 0, 0.2),
    ...arc(180, 360, 24, 0.33, 0.45, 0.66, 0.2)
  ];
  add("scallop_wave", "Triple Arch Scallop", c3, "Medium", false, cycloid);

  const uChain = [
    ...arc(180, 0, 24, 0.33, 0.45, -0.66, -0.2),
    ...arc(180, 0, 24, 0.33, 0.45, 0, -0.2),
    ...arc(180, 0, 24, 0.33, 0.45, 0.66, -0.2)
  ];
  add("u_chain", "Ocean Ripples", c3, "Medium", false, uChain);

  add("koch_1", "Koch Star (Order 1)", c3, "Hard", true, kochSnowflake(1));
  add("koch_2", "Koch Snowflake", c3, "Expert", true, kochSnowflake(2), 240);
  add("hilbert_2", "Hilbert Curve", c3, "Expert", false, hilbertCurve(2), 200);
  add("dragon_5", "Dragon Curve", c3, "Expert", false, dragonCurve(5), 220);
  add("levy_5", "Lévy C-Curve", c3, "Expert", false, levyCCurve(5), 220);

  add("ziggurat", "Stepped Pyramid", c3, "Medium", true, [
    v(-1, 0.8), v(-1, 0.4), v(-0.7, 0.4), v(-0.7, 0.0), v(-0.4, 0.0), v(-0.4, -0.4),
    v(0.4, -0.4), v(0.4, 0.0), v(0.7, 0.0), v(0.7, 0.4), v(1, 0.4), v(1, 0.8)
  ]);

  add("hourglass_path", "Bowtie Crossing", c3, "Medium", true, [
    v(-0.85, -0.75), v(0.85, 0.75), v(0.85, -0.75), v(-0.85, 0.75)
  ]);

  add("rollercoaster", "Rollercoaster", c3, "Hard", false, [
    v(-1, 0.5), v(-0.65, -0.6), v(-0.3, 0.35),
    ...arc(120, -240, 32, 0.28, 0.28, 0.1, 0.05),
    v(0.45, 0.45), v(0.75, -0.25), v(1, 0.4)
  ]);

  add("labyrinth_u", "U-Maze Path", c3, "Hard", false, [
    v(-0.9, -0.9), v(-0.9, 0.9), v(0.9, 0.9), v(0.9, -0.9),
    v(0.3, -0.9), v(0.3, 0.3), v(-0.3, 0.3), v(-0.3, -0.4)
  ]);

  add("triangle_wave", "Triangle Wave", c3, "Easy", false, [
    v(-1, 0), v(-0.75, -0.6), v(-0.25, 0.6), v(0.25, -0.6), v(0.75, 0.6), v(1, 0)
  ]);

  add("step_pulse", "Digital Pulse", c3, "Easy", false, [
    v(-1, 0.4), v(-0.35, 0.4), v(-0.35, -0.6), v(0.35, -0.6), v(0.35, 0.4), v(1, 0.4)
  ]);

  // =========================================================================
  // 4. NATURE & CREATURES (36 shapes)
  // =========================================================================
  const c4 = "Nature & Creatures";

  const bfly = [];
  for (let i = 0; i < 180; i++) {
    const t = (TAU * i) / 180;
    const r = Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t) + Math.pow(Math.sin((2 * t - Math.PI) / 24), 5);
    bfly.push(v(Math.cos(t) * r, -Math.sin(t) * r));
  }
  add("butterfly", "Butterfly", c4, "Expert", true, bfly, 220);

  const fish = [];
  for (let i = 0; i < 40; i++) {
    const t = lerp(-0.8, 0.8, i / 39);
    fish.push(v(t, -0.55 * Math.cos(t * 1.9)));
  }
  fish.push(v(1.05, 0.45), v(1.05, -0.45));
  for (let i = 0; i < 40; i++) {
    const t = lerp(0.8, -0.8, i / 39);
    fish.push(v(t, 0.55 * Math.cos(t * 1.9)));
  }
  add("fish", "Fish", c4, "Medium", true, fish);

  add("cat_head", "Cat Head", c4, "Medium", true, [
    v(-0.8, -0.95), v(-0.3, -0.55), v(0.3, -0.55), v(0.8, -0.95),
    v(0.85, -0.1), v(0.65, 0.55), v(0.0, 0.85), v(-0.65, 0.55),
    v(-0.85, -0.1)
  ]);

  add("bunny_head", "Bunny Ears", c4, "Medium", true, [
    v(-0.55, -0.15), v(-0.65, -0.95), v(-0.35, -1.0), v(-0.18, -0.25),
    v(0.18, -0.25), v(0.35, -1.0), v(0.65, -0.95), v(0.55, -0.15),
    v(0.75, 0.35), v(0.45, 0.85), v(0, 0.95), v(-0.45, 0.85), v(-0.75, 0.35)
  ]);

  add("bat_wings", "Bat Silhouette", c4, "Hard", true, [
    v(0, -0.35), v(0.2, -0.6), v(0.3, -0.35), v(1.0, -0.55),
    v(0.7, 0.2), v(0.45, 0.05), v(0.25, 0.35), v(0, 0.55),
    v(-0.25, 0.35), v(-0.45, 0.05), v(-0.7, 0.2), v(-1.0, -0.55),
    v(-0.3, -0.35), v(-0.2, -0.6)
  ]);

  add("seagull", "Flying Bird", c4, "Easy", false, [
    ...arc(200, 355, 24, 0.5, 0.5, -0.5, 0.2),
    ...arc(185, 340, 24, 0.5, 0.5, 0.5, 0.2)
  ]);

  add("swan", "Swan", c4, "Hard", false, [
    v(0.45, -0.55), v(0.65, -0.75), v(0.45, -0.95), v(0.2, -0.8),
    v(0.25, -0.2), v(-0.1, 0.15), v(-0.85, 0.05), v(-0.55, 0.65),
    v(0.35, 0.7), v(0.75, 0.35), v(0.35, 0.05)
  ]);

  add("snail", "Snail", c4, "Hard", false, (() => {
    const p = [];
    for (let i = 0; i < 120; i++) {
      const t = i / 119;
      const a = t * TAU * 2.2;
      const r = 0.05 + 0.45 * t;
      p.push(v(-0.1 + Math.cos(a) * r, -0.05 + Math.sin(a) * r));
    }
    p.push(v(-0.85, 0.45), v(-0.6, 0.65), v(0.7, 0.65), v(0.9, 0.35), v(0.85, 0.15));
    return p;
  })());

  add("snake", "Coiled Snake", c4, "Medium", false, [
    v(-0.75, -0.7), v(-0.45, -0.85), v(0.15, -0.7), v(0.65, -0.3),
    v(0.2, 0.05), v(-0.55, 0.05), v(-0.7, 0.45), v(0.1, 0.7), v(0.85, 0.65)
  ]);

  add("whale", "Whale", c4, "Medium", true, [
    v(-0.9, 0.25), v(-0.75, -0.4), v(-0.2, -0.55), v(0.45, -0.25),
    v(0.85, -0.65), v(0.95, -0.35), v(0.65, 0.05), v(0.95, 0.35),
    v(0.75, 0.55), v(0.35, 0.2), v(-0.35, 0.45), v(-0.85, 0.45)
  ]);

  add("shark_fin", "Shark Fin Wave", c4, "Easy", false, [
    v(-1, 0.5), v(-0.35, 0.5), v(0.15, -0.65), v(0.15, 0.5), v(1, 0.5)
  ]);

  add("leaf", "Leaf", c4, "Easy", true, (() => {
    const l = [];
    for (let i = 0; i < 50; i++) {
      const t = i / 49;
      l.push(v(lerp(-0.9, 0.9, t), -0.65 * Math.sin(t * Math.PI)));
    }
    for (let i = 0; i < 50; i++) {
      const t = i / 49;
      l.push(v(lerp(0.9, -0.9, t), 0.65 * Math.sin(t * Math.PI)));
    }
    return l;
  })());

  add("tulip", "Tulip", c4, "Hard", true, [
    v(-0.65, -0.8), v(-0.25, -0.35), v(0.0, -0.95),
    v(0.25, -0.35), v(0.65, -0.8), v(0.55, 0.1),
    v(0.15, 0.4), v(0.0, 0.95), v(-0.15, 0.4), v(-0.55, 0.1)
  ]);

  add("pine_tree", "Pine Tree", c4, "Medium", true, [
    v(0, -1), v(0.45, -0.35), v(0.2, -0.35), v(0.68, 0.25),
    v(0.32, 0.25), v(0.85, 0.72), v(0.18, 0.72), v(0.18, 1.0),
    v(-0.18, 1.0), v(-0.18, 0.72), v(-0.85, 0.72), v(-0.32, 0.25),
    v(-0.68, 0.25), v(-0.2, -0.35), v(-0.45, -0.35)
  ]);

  add("cactus", "Saguaro Cactus", c4, "Hard", true, [
    v(-0.22, 1.0), v(-0.22, 0.2), v(-0.75, 0.2), v(-0.75, -0.35),
    v(-0.48, -0.35), v(-0.48, -0.05), v(-0.22, -0.05), v(-0.22, -0.95),
    v(0.22, -0.95), v(0.22, -0.2), v(0.48, -0.2), v(0.48, -0.55),
    v(0.75, -0.55), v(0.75, 0.05), v(0.22, 0.05), v(0.22, 1.0)
  ]);

  add("mushroom", "Mushroom", c4, "Medium", true, [
    ...arc(180, 360, 40, 0.9, 0.75, 0, 0.05),
    v(0.9, 0.1), v(0.3, 0.1), v(0.35, 0.95), v(-0.35, 0.95),
    v(-0.3, 0.1), v(-0.9, 0.1)
  ]);

  add("acorn", "Acorn", c4, "Medium", true, [
    v(-0.1, -0.95), v(0.1, -0.95), v(0.1, -0.7), v(0.75, -0.45),
    v(0.75, -0.2), v(0.55, -0.2), v(0.5, 0.45), v(0, 0.95),
    v(-0.5, 0.45), v(-0.55, -0.2), v(-0.75, -0.2), v(-0.75, -0.45), v(-0.1, -0.7)
  ]);

  add("cloud", "Fluffy Cloud", c4, "Hard", true, [
    ...arc(160, 290, 20, 0.4, 0.4, -0.55, 0.1),
    ...arc(190, 350, 24, 0.48, 0.48, -0.1, -0.25),
    ...arc(210, 380, 20, 0.38, 0.38, 0.5, -0.05),
    v(0.75, 0.45), v(-0.75, 0.45)
  ]);

  add("mountains", "Mountain Range", c4, "Easy", false, [
    v(-1, 0.65), v(-0.5, -0.35), v(-0.2, 0.25), v(0.15, -0.65),
    v(0.55, 0.2), v(0.75, -0.15), v(1, 0.65)
  ]);

  add("volcano", "Volcano", c4, "Medium", true, [
    v(-1, 0.7), v(-0.35, -0.4), v(-0.15, -0.3), v(0.15, -0.3),
    v(0.35, -0.4), v(1, 0.7)
  ]);

  add("tornado", "Tornado Funnel", c4, "Hard", false, (() => {
    const p = [];
    for (let i = 0; i < 160; i++) {
      const t = i / 159;
      const y = lerp(-0.9, 0.9, t);
      const w = 0.95 * (1 - 0.88 * t);
      p.push(v(Math.sin(t * TAU * 4.5) * w, y));
    }
    return p;
  })());

  add("tsunami", "Ocean Wave Curl", c4, "Hard", false, [
    v(-1, 0.6), v(-0.4, 0.4), v(0.2, -0.5), v(0.65, -0.45),
    v(0.75, -0.15), v(0.45, 0.05), v(0.3, -0.15), v(0.45, -0.25)
  ]);

  add("sun_rays", "Sunburst Circle", c4, "Expert", true, (() => {
    const p = [];
    const n = 16;
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 === 0 ? 1.0 : 0.62;
      const a = (TAU * i) / (n * 2);
      p.push(v(Math.cos(a) * r, Math.sin(a) * r));
    }
    return p;
  })());

  add("oak_leaf", "Oak Leaf", c4, "Hard", true, [
    v(0, 1), v(0.08, 0.65), v(0.45, 0.55), v(0.25, 0.25), v(0.7, 0.1),
    v(0.35, -0.2), v(0.65, -0.45), v(0.25, -0.65), v(0.0, -0.95),
    v(-0.25, -0.65), v(-0.65, -0.45), v(-0.35, -0.2), v(-0.7, 0.1),
    v(-0.25, 0.25), v(-0.45, 0.55), v(-0.08, 0.65)
  ]);

  add("maple_leaf", "Maple Leaf", c4, "Expert", true, [
    v(0, 1), v(0.06, 0.55), v(0.6, 0.6), v(0.45, 0.3), v(0.95, 0.1),
    v(0.5, -0.15), v(0.65, -0.55), v(0.25, -0.45), v(0, -0.95),
    v(-0.25, -0.45), v(-0.65, -0.55), v(-0.5, -0.15), v(-0.95, 0.1),
    v(-0.45, 0.3), v(-0.6, 0.6), v(-0.06, 0.55)
  ]);

  add("dolphin", "Jumping Dolphin", c4, "Hard", true, [
    v(-0.9, 0.45), v(-0.55, -0.25), v(-0.1, -0.65), v(0.15, -0.95),
    v(0.25, -0.55), v(0.75, -0.15), v(0.95, 0.15), v(0.65, 0.2),
    v(0.25, -0.1), v(-0.35, 0.15), v(-0.65, 0.65), v(-0.95, 0.7)
  ]);

  add("seahorse", "Seahorse", c4, "Expert", false, [
    v(0.45, -0.7), v(0.15, -0.95), v(-0.25, -0.8), v(-0.1, -0.45),
    v(-0.35, -0.05), v(-0.25, 0.4), v(0.1, 0.8), v(-0.2, 0.95),
    v(-0.45, 0.75), v(-0.25, 0.55)
  ]);

  add("dog_profile", "Dog Silhouette", c4, "Hard", true, [
    v(-0.8, 0.7), v(-0.8, -0.1), v(-0.35, -0.1), v(-0.1, -0.55),
    v(0.15, -0.85), v(0.3, -0.55), v(0.75, -0.45), v(0.75, -0.2),
    v(0.45, -0.15), v(0.45, 0.7), v(0.25, 0.7), v(0.25, 0.25),
    v(-0.55, 0.25), v(-0.55, 0.7)
  ]);

  add("duck", "Duck", c4, "Medium", true, [
    v(0.65, -0.55), v(0.95, -0.45), v(0.65, -0.35), v(0.45, -0.1),
    v(0.15, 0.05), v(-0.65, -0.05), v(-0.9, -0.3), v(-0.75, 0.4),
    v(0.2, 0.55), v(0.55, 0.25), v(0.45, -0.45), v(0.25, -0.75), v(0.5, -0.8)
  ]);

  add("owl", "Owl Silhouette", c4, "Medium", true, [
    v(-0.6, -0.85), v(-0.3, -0.65), v(0.3, -0.65), v(0.6, -0.85),
    v(0.75, -0.2), v(0.65, 0.65), v(0.3, 0.9), v(-0.3, 0.9),
    v(-0.65, 0.65), v(-0.75, -0.2)
  ]);

  add("snowflake_6", "Crystal Snowflake", c4, "Expert", true, (() => {
    const p = [];
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      const aL = a - 0.12, aR = a + 0.12;
      p.push(
        v(Math.cos(aL) * 0.3, Math.sin(aL) * 0.3),
        v(Math.cos(a - 0.25) * 0.65, Math.sin(a - 0.25) * 0.65),
        v(Math.cos(a) * 1.0, Math.sin(a) * 1.0),
        v(Math.cos(a + 0.25) * 0.65, Math.sin(a + 0.25) * 0.65),
        v(Math.cos(aR) * 0.3, Math.sin(aR) * 0.3)
      );
    }
    return p;
  })(), 240);

  add("spider_web", "Spiral Web", c4, "Hard", false, (() => {
    const p = [];
    for (let i = 0; i < 180; i++) {
      const t = i / 179;
      const a = t * TAU * 3.5;
      const r = 0.08 + 0.92 * t;
      const wobble = 1 - 0.08 * Math.abs(Math.sin(a * 4));
      p.push(v(Math.cos(a) * r * wobble, Math.sin(a) * r * wobble));
    }
    return p;
  })());

  add("carrot", "Carrot", c4, "Medium", true, [
    v(-0.35, -0.45), v(-0.45, -0.9), v(-0.15, -0.6), v(0, -0.95),
    v(0.15, -0.6), v(0.45, -0.9), v(0.35, -0.45), v(0.5, -0.15),
    v(0, 0.95), v(-0.5, -0.15)
  ]);

  add("cherry_stem", "Double Cherry Arc", c4, "Medium", false, [
    ...arc(90, 440, 28, 0.32, 0.32, -0.5, 0.55),
    v(-0.5, 0.23), v(0, -0.85), v(0.5, 0.23),
    ...arc(-90, 260, 28, 0.32, 0.32, 0.5, 0.55)
  ]);

  add("bamboo_wave", "Vine Tendril", c4, "Medium", false, [
    v(-0.8, 0.8), v(-0.3, 0.2), v(-0.7, -0.2), v(-0.2, -0.5),
    v(0.3, -0.1), v(0.8, -0.6), v(0.5, -0.9)
  ]);

  add("flame", "Campfire Flame", c4, "Medium", true, [
    v(0, -1), v(0.35, -0.35), v(0.65, -0.55), v(0.8, 0.25),
    v(0.45, 0.85), v(0, 0.95), v(-0.45, 0.85), v(-0.8, 0.25),
    v(-0.55, -0.25), v(-0.25, -0.1)
  ]);

  // =========================================================================
  // 5. SYMBOLS & ICONS (46 shapes)
  // =========================================================================
  const c5 = "Symbols & Icons";

  add("shield", "Knight Shield", c5, "Medium", true, [
    v(-0.85, -0.9), v(0.0, -1.0), v(0.85, -0.9),
    v(0.85, -0.1), v(0.55, 0.55), v(0.0, 1.0),
    v(-0.55, 0.55), v(-0.85, -0.1)
  ]);

  add("crown", "Royal Crown", c5, "Medium", true, [
    v(-0.9, 0.6), v(-1.0, -0.5), v(-0.45, 0.05),
    v(0.0, -0.7), v(0.45, 0.05), v(1.0, -0.5), v(0.9, 0.6)
  ]);

  add("crown_5", "5-Peak Crown", c5, "Hard", true, [
    v(-0.9, 0.65), v(-1.0, -0.45), v(-0.55, 0.05), v(-0.4, -0.65),
    v(-0.15, 0.05), v(0.0, -0.8), v(0.15, 0.05), v(0.4, -0.65),
    v(0.55, 0.05), v(1.0, -0.45), v(0.9, 0.65)
  ]);

  add("house", "House", c5, "Easy", true, [
    v(0, -1.0), v(1.0, -0.1), v(0.72, -0.1),
    v(0.72, 0.9), v(-0.72, 0.9), v(-0.72, -0.1), v(-1.0, -0.1)
  ]);

  add("gem", "Cut Gemstone", c5, "Medium", true, [
    v(-0.55, -0.7), v(0.55, -0.7), v(1.0, -0.15),
    v(0.0, 0.95), v(-1.0, -0.15)
  ]);

  add("hourglass", "Hourglass", c5, "Medium", true, [
    v(-0.8, -1.0), v(0.8, -1.0), v(0.15, 0.0),
    v(0.8, 1.0), v(-0.8, 1.0), v(-0.15, 0.0)
  ]);

  add("bowtie", "Bowtie", c5, "Medium", true, [
    v(-1.0, -0.65), v(-0.15, -0.15), v(0.15, -0.15), v(1.0, -0.65),
    v(1.0, 0.65), v(0.15, 0.15), v(-0.15, 0.15), v(-1.0, 0.65)
  ]);

  const ghost = [
    ...arc(180, 360, 32, 0.75, 0.75, 0, -0.2),
    v(0.75, 0.85), v(0.45, 0.6), v(0.15, 0.85),
    v(-0.15, 0.6), v(-0.45, 0.85), v(-0.75, 0.6)
  ];
  add("ghost", "Friendly Ghost", c5, "Medium", true, ghost);

  add("bell", "Bell", c5, "Medium", true, [
    v(-0.2, -0.95), v(0.2, -0.95), v(0.48, -0.7),
    v(0.65, 0.1), v(0.9, 0.55), v(0.9, 0.75),
    v(-0.9, 0.75), v(-0.9, 0.55), v(-0.65, 0.1), v(-0.48, -0.7)
  ]);

  add("speech_bubble", "Speech Bubble", c5, "Medium", true, [
    v(-0.85, -0.75), v(0.85, -0.75), v(0.95, -0.55),
    v(0.95, 0.35), v(0.85, 0.5), v(-0.15, 0.5),
    v(-0.55, 0.95), v(-0.45, 0.5), v(-0.85, 0.5),
    v(-0.95, 0.35), v(-0.95, -0.55)
  ]);

  add("trophy", "Trophy Cup", c5, "Hard", true, [
    v(-0.75, -0.9), v(0.75, -0.9), v(0.55, -0.1),
    v(0.18, 0.25), v(0.18, 0.7), v(0.55, 0.9),
    v(-0.55, 0.9), v(-0.18, 0.7), v(-0.18, 0.25), v(-0.55, -0.1)
  ]);

  const keyhole = [
    ...arc(-60, 240, 48, 0.52, 0.52, 0, -0.35),
    v(-0.42, 0.9), v(0.42, 0.9)
  ];
  add("keyhole", "Keyhole", c5, "Medium", true, keyhole);

  add("rocket", "Rocket Ship", c5, "Hard", true, [
    v(0, -1.0), v(0.38, -0.45), v(0.38, 0.35),
    v(0.75, 0.75), v(0.32, 0.65), v(0.18, 0.95),
    v(-0.18, 0.95), v(-0.32, 0.65), v(-0.75, 0.75),
    v(-0.38, 0.35), v(-0.38, -0.45)
  ]);

  const gear = [];
  const teeth = 8;
  for (let i = 0; i < teeth * 4; i++) {
    const seg = i % 4;
    const r = seg === 1 || seg === 2 ? 1.0 : 0.74;
    const a = (TAU * i) / (teeth * 4);
    gear.push(v(Math.cos(a) * r, Math.sin(a) * r));
  }
  add("gear", "Cogwheel Gear", c5, "Expert", true, gear, 220);

  add("checkmark", "Checkmark", c5, "Easy", false, [
    v(-0.85, 0.05), v(-0.25, 0.75), v(0.9, -0.75)
  ]);

  add("music_note", "Eighth Note", c5, "Medium", false, [
    ...arc(0, 360, 28, 0.28, 0.22, -0.25, 0.65),
    v(0.03, 0.65), v(0.03, -0.9), v(0.65, -0.55), v(0.55, -0.2)
  ]);

  add("treble_clef", "Treble Clef", c5, "Expert", false, [
    v(0.15, 0.15), v(0.35, -0.05), v(0.25, -0.3), v(-0.15, -0.25),
    v(-0.35, 0.1), v(0.0, 0.45), v(0.45, 0.25), v(0.35, -0.35),
    v(-0.15, -0.7), v(-0.1, -1.0), v(0.15, -0.85), v(-0.05, 0.85),
    v(-0.3, 0.95), v(-0.45, 0.75)
  ]);

  add("anchor", "Anchor", c5, "Hard", false, [
    ...arc(180, 540, 24, 0.18, 0.18, 0, -0.78),
    v(0, -0.6), v(0, 0.85),
    ...arc(150, 30, 32, 0.75, 0.55, 0, 0.35)
  ]);

  add("umbrella", "Umbrella", c5, "Medium", false, [
    ...arc(180, 360, 36, 0.9, 0.7, 0, 0.05),
    v(-0.9, 0.05), v(0, 0.05), v(0, 0.75),
    ...arc(0, 180, 16, 0.22, 0.22, -0.22, 0.75)
  ]);

  add("lightbulb", "Lightbulb", c5, "Medium", true, [
    ...arc(135, 405, 40, 0.65, 0.65, 0, -0.25),
    v(0.35, 0.35), v(0.3, 0.7), v(0.2, 0.9),
    v(-0.2, 0.9), v(-0.3, 0.7), v(-0.35, 0.35)
  ]);

  add("goblet", "Wine Goblet", c5, "Medium", false, [
    v(-0.55, -0.9), v(-0.45, -0.1), v(0, 0.15), v(0.45, -0.1), v(0.55, -0.9),
    v(0.45, -0.1), v(0, 0.15), v(0, 0.85), v(0.45, 0.9), v(-0.45, 0.9)
  ]);

  add("coffee_mug", "Coffee Mug", c5, "Medium", true, [
    v(-0.7, -0.65), v(0.45, -0.65), v(0.45, -0.35),
    ...arc(-90, 90, 20, 0.4, 0.35, 0.45, 0.0),
    v(0.45, 0.35), v(0.45, 0.75), v(-0.7, 0.75)
  ]);

  add("ice_cream", "Ice Cream Cone", c5, "Medium", true, [
    v(-0.55, -0.1), ...arc(180, 360, 32, 0.55, 0.6, 0, -0.1),
    v(0.55, -0.1), v(0, 1.0)
  ]);

  add("pizza_slice", "Pizza Slice", c5, "Easy", true, [
    ...arc(-125, -55, 24, 1.1, 0.45, 0, -0.45),
    v(0.63, -0.82), v(0, 0.95), v(-0.63, -0.82)
  ]);

  add("paper_plane", "Paper Airplane", c5, "Medium", true, [
    v(-0.95, -0.2), v(0.95, -0.75), v(0.15, 0.85),
    v(-0.15, 0.15), v(0.95, -0.75), v(-0.35, 0.05)
  ]);

  add("sailboat", "Sailboat", c5, "Medium", true, [
    v(-0.9, 0.35), v(0.9, 0.35), v(0.55, 0.85), v(-0.55, 0.85),
    v(-0.9, 0.35), v(0, 0.35), v(0, -0.9), v(0.65, 0.25), v(0, 0.25)
  ]);

  add("car_profile", "Car Silhouette", c5, "Hard", true, [
    v(-0.95, 0.45), v(-0.95, 0.0), v(-0.6, -0.05), v(-0.35, -0.55),
    v(0.35, -0.55), v(0.65, -0.05), v(0.95, 0.05), v(0.95, 0.45),
    v(0.65, 0.45), ...arc(0, 180, 14, 0.2, 0.2, 0.45, 0.45),
    v(-0.25, 0.45), ...arc(0, 180, 14, 0.2, 0.2, -0.45, 0.45)
  ]);

  add("sword", "Knight Sword", c5, "Medium", true, [
    v(0, -1), v(0.18, -0.7), v(0.15, 0.35), v(0.6, 0.35), v(0.6, 0.52),
    v(0.12, 0.52), v(0.12, 0.95), v(-0.12, 0.95), v(-0.12, 0.52),
    v(-0.6, 0.52), v(-0.6, 0.35), v(-0.15, 0.35), v(-0.18, -0.7)
  ]);

  add("wrench", "Wrench", c5, "Hard", true, [
    v(-0.3, -0.9), v(-0.45, -0.55), v(-0.2, -0.35), v(0.2, -0.35),
    v(0.45, -0.55), v(0.3, -0.9), v(0.55, -0.7), v(0.55, -0.2),
    v(0.18, 0.05), v(0.18, 0.9), v(-0.18, 0.9), v(-0.18, 0.05),
    v(-0.55, -0.2), v(-0.55, -0.7)
  ]);

  add("hammer", "Hammer", c5, "Medium", true, [
    v(-0.8, -0.85), v(0.55, -0.85), v(0.85, -0.45), v(0.18, -0.45),
    v(0.18, 0.95), v(-0.18, 0.95), v(-0.18, -0.45), v(-0.8, -0.45)
  ]);

  add("paperclip", "Paperclip", c5, "Medium", false, [
    v(-0.25, 0.6), v(-0.25, -0.5), ...arc(180, 360, 20, 0.35, 0.35, 0.1, -0.5),
    v(0.45, 0.65), ...arc(0, 180, 20, 0.45, 0.35, 0.0, 0.65),
    v(-0.45, -0.65), ...arc(180, 360, 20, 0.22, 0.22, -0.23, -0.65),
    v(-0.01, 0.45)
  ]);

  add("mustache", "Handlebar Mustache", c5, "Hard", true, [
    v(0, -0.15), v(0.45, -0.35), v(0.85, -0.05), v(0.95, -0.3),
    v(1.0, 0.1), v(0.55, 0.35), v(0, 0.1), v(-0.55, 0.35),
    v(-1.0, 0.1), v(-0.95, -0.3), v(-0.85, -0.05), v(-0.45, -0.35)
  ]);

  add("lips", "Lips Outline", c5, "Medium", true, [
    v(-0.95, 0.0), v(-0.35, -0.45), v(0, -0.25), v(0.35, -0.45),
    v(0.95, 0.0), v(0.4, 0.48), v(-0.4, 0.48)
  ]);

  add("bookmark", "Bookmark Ribbon", c5, "Easy", true, [
    v(-0.55, -0.95), v(0.55, -0.95), v(0.55, 0.95), v(0, 0.45), v(-0.55, 0.95)
  ]);

  add("waving_flag", "Waving Flag", c5, "Medium", false, [
    v(-0.7, 0.95), v(-0.7, -0.9),
    v(-0.2, -0.95), v(0.3, -0.75), v(0.8, -0.85),
    v(0.8, -0.15), v(0.3, -0.05), v(-0.2, -0.25), v(-0.7, -0.2)
  ]);

  add("megaphone", "Megaphone", c5, "Medium", true, [
    v(-0.85, -0.25), v(0.65, -0.75), v(0.65, 0.55),
    v(-0.3, 0.25), v(-0.2, 0.75), v(-0.5, 0.75), v(-0.6, 0.15), v(-0.85, 0.1)
  ]);

  add("puzzle_piece", "Puzzle Piece", c5, "Expert", true, [
    v(-0.7, -0.7), v(-0.2, -0.7), ...arc(180, 360, 16, 0.2, 0.2, 0, -0.7),
    v(0.2, -0.7), v(0.7, -0.7), v(0.7, -0.2), ...arc(-90, 90, 16, 0.2, 0.2, 0.7, 0),
    v(0.7, 0.2), v(0.7, 0.7), v(-0.7, 0.7), v(-0.7, 0.2),
    ...arc(90, -90, 16, 0.2, 0.2, -0.7, 0), v(-0.7, -0.2)
  ]);

  add("candy", "Wrapped Candy", c5, "Medium", true, [
    v(-0.95, -0.45), v(-0.5, -0.1), ...arc(200, 340, 20, 0.55, 0.45, 0, 0),
    v(0.5, -0.1), v(0.95, -0.45), v(0.95, 0.45), v(0.5, 0.1),
    ...arc(20, 160, 20, 0.55, 0.45, 0, 0), v(-0.5, 0.1), v(-0.95, 0.45)
  ]);

  add("key_skeleton", "Skeleton Key", c5, "Hard", false, [
    ...arc(90, 450, 28, 0.35, 0.35, -0.6, 0),
    v(-0.25, 0), v(0.85, 0), v(0.85, 0.4), v(0.65, 0.4), v(0.65, 0.15), v(0.45, 0.15), v(0.45, 0.4)
  ]);

  add("microphone", "Microphone", c5, "Medium", false, [
    ...arc(180, 360, 24, 0.35, 0.4, 0, -0.45),
    v(0.35, -0.1), ...arc(0, 180, 24, 0.35, 0.35, 0, -0.1),
    v(-0.35, -0.45), ...arc(180, 0, 24, 0.55, 0.5, 0, 0.15),
    v(0, 0.65), v(0, 0.95), v(-0.4, 0.95), v(0.4, 0.95)
  ]);

  add("diamond_ring", "Diamond Ring", c5, "Hard", true, [
    ...arc(-65, 245, 48, 0.65, 0.65, 0, 0.28),
    v(-0.28, -0.3), v(-0.45, -0.65), v(-0.25, -0.9), v(0.25, -0.9),
    v(0.45, -0.65), v(0.28, -0.3)
  ]);

  add("boots", "Boot Silhouette", c5, "Medium", true, [
    v(-0.5, -0.9), v(0.2, -0.9), v(0.2, 0.2), v(0.8, 0.45),
    v(0.8, 0.85), v(-0.5, 0.85)
  ]);

  add("mittens", "Winter Mitten", c5, "Medium", true, [
    v(-0.45, 0.85), v(-0.45, 0.1), ...arc(180, 360, 24, 0.45, 0.5, 0, -0.35),
    v(0.45, 0.1), v(0.85, -0.05), v(0.9, 0.25), v(0.45, 0.45), v(0.45, 0.85)
  ]);

  add("crown_minimal", "3-Point Tiara", c5, "Easy", false, [
    v(-0.9, 0.45), v(-0.55, -0.4), v(-0.25, 0.15), v(0, -0.65),
    v(0.25, 0.15), v(0.55, -0.4), v(0.9, 0.45)
  ]);

  add("hook", "Pirate Hook", c5, "Easy", false, [
    v(-0.4, 0.9), v(0.4, 0.9), v(0, 0.9), v(0, 0.2),
    ...arc(90, -160, 32, 0.55, 0.55, 0, -0.35)
  ]);

  add("clover_stem", "Heart on Stem", c5, "Medium", false, [
    v(0, 0.95), v(0, 0.25), v(-0.65, -0.25), v(-0.35, -0.75),
    v(0, -0.45), v(0.35, -0.75), v(0.65, -0.25), v(0, 0.25)
  ]);

  // =========================================================================
  // 6. LETTERS & MATH (44 shapes)
  // =========================================================================
  const c6 = "Letters & Math";

  add("letter_b", "Letter B", c6, "Medium", false, [
    v(-0.55, 0.95), v(-0.55, -0.95),
    ...arc(-90, 90, 24, 0.55, 0.45, -0.1, -0.5),
    v(-0.55, -0.05),
    ...arc(-90, 90, 24, 0.65, 0.5, -0.1, 0.45),
    v(-0.55, 0.95)
  ]);
  add("letter_c", "Letter C", c6, "Easy", false, arc(40, 320, 64, 0.85, 1.0));
  add("letter_d", "Letter D", c6, "Easy", true, [
    v(-0.55, -0.95), ...arc(-90, 90, 32, 0.85, 0.95, -0.25, 0), v(-0.55, 0.95)
  ]);
  add("letter_e", "Letter E (Curvy)", c6, "Easy", false, [
    ...arc(330, 180, 24, 0.6, 0.48, 0, -0.48),
    ...arc(180, 30, 24, 0.6, 0.48, 0, 0.48)
  ]);
  add("letter_g", "Letter G", c6, "Medium", false, [
    ...arc(-40, -355, 48, 0.75, 0.9, 0, 0),
    v(0.75, 0.05), v(0.15, 0.05)
  ]);
  add("letter_j", "Letter J", c6, "Easy", false, [
    v(-0.35, -0.95), v(0.65, -0.95), v(0.25, -0.95), v(0.25, 0.45),
    ...arc(0, 175, 24, 0.45, 0.45, -0.2, 0.45)
  ]);
  add("letter_l", "Letter L", c6, "Easy", false, [v(-0.6, -1.0), v(-0.6, 1.0), v(0.6, 1.0)]);
  add("letter_m", "Letter M", c6, "Medium", false, [
    v(-0.85, 1.0), v(-0.85, -1.0), v(0.0, 0.15), v(0.85, -1.0), v(0.85, 1.0)
  ]);
  add("letter_n", "Letter N", c6, "Easy", false, [
    v(-0.75, 1.0), v(-0.75, -1.0), v(0.75, 1.0), v(0.75, -1.0)
  ]);
  add("letter_p", "Letter P", c6, "Easy", false, [
    v(-0.5, 0.95), v(-0.5, -0.95),
    ...arc(-90, 90, 24, 0.65, 0.5, -0.1, -0.45),
    v(-0.5, 0.05)
  ]);
  add("letter_r", "Letter R", c6, "Medium", false, [
    v(-0.55, 0.95), v(-0.55, -0.95),
    ...arc(-90, 90, 24, 0.6, 0.45, -0.1, -0.5),
    v(-0.55, -0.05), v(0.55, 0.95)
  ]);
  add("letter_s", "Letter S", c6, "Medium", false, [
    v(0.65, -0.75), v(0.25, -1.0), v(-0.35, -1.0), v(-0.7, -0.65),
    v(-0.6, -0.2), v(0.6, 0.2), v(0.7, 0.65), v(0.35, 1.0),
    v(-0.25, 1.0), v(-0.65, 0.75)
  ]);
  add("letter_u", "Letter U", c6, "Easy", false, [
    v(-0.75, -1.0), v(-0.75, 0.35), v(-0.45, 0.85),
    v(0.0, 1.0), v(0.45, 0.85), v(0.75, 0.35), v(0.75, -1.0)
  ]);
  add("letter_v", "Letter V", c6, "Easy", false, [v(-0.8, -1.0), v(0.0, 1.0), v(0.8, -1.0)]);
  add("letter_w", "Letter W", c6, "Medium", false, [
    v(-1.0, -1.0), v(-0.5, 1.0), v(0.0, -0.25), v(0.5, 1.0), v(1.0, -1.0)
  ]);
  add("letter_z", "Letter Z", c6, "Easy", false, [
    v(-0.75, -1.0), v(0.75, -1.0), v(-0.75, 1.0), v(0.75, 1.0)
  ]);
  add("cursive_e", "Cursive 'e'", c6, "Medium", false, [
    v(-0.8, 0.45), v(-0.1, 0.05), v(0.45, -0.55), v(0.15, -0.9),
    v(-0.3, -0.6), v(-0.35, 0.35), v(0.1, 0.85), v(0.75, 0.55)
  ]);
  add("cursive_f", "Cursive 'f'", c6, "Hard", false, [
    v(-0.6, 0.1), v(0.2, -0.6), v(0.4, -0.95), v(0.05, -0.9),
    v(-0.1, 0.8), v(-0.35, 0.95), v(-0.45, 0.65), v(0.1, 0.15), v(0.6, 0.0)
  ]);
  add("cursive_g", "Cursive 'g'", c6, "Hard", false, [
    v(0.4, -0.5), v(-0.2, -0.65), v(-0.55, -0.25), v(-0.2, 0.15),
    v(0.35, -0.4), v(0.25, 0.75), v(-0.1, 0.95), v(-0.35, 0.7), v(0.65, 0.1)
  ]);
  add("number_2", "Number 2", c6, "Medium", false, [
    v(-0.65, -0.55), v(-0.3, -0.95), v(0.35, -0.95), v(0.7, -0.55),
    v(0.6, -0.1), v(-0.7, 1.0), v(0.75, 1.0)
  ]);
  add("number_3", "Number 3", c6, "Medium", false, [
    v(-0.6, -0.75), v(-0.1, -1.0), v(0.5, -0.85), v(0.65, -0.45),
    v(0.35, -0.05), v(-0.15, 0.0), v(0.45, 0.12), v(0.7, 0.55),
    v(0.4, 0.95), v(-0.2, 1.0), v(-0.65, 0.75)
  ]);
  add("number_4", "Number 4 (Closed)", c6, "Easy", false, [
    v(0.35, 0.95), v(0.35, -0.95), v(-0.65, 0.3), v(0.75, 0.3)
  ]);
  add("number_5", "Number 5", c6, "Medium", false, [
    v(0.6, -0.95), v(-0.45, -0.95), v(-0.5, -0.15),
    ...arc(-130, 145, 28, 0.6, 0.55, -0.05, 0.38)
  ]);
  add("number_6", "Number 6", c6, "Medium", false, [
    v(0.45, -0.75), v(0.0, -0.95), v(-0.5, -0.55), v(-0.55, 0.35),
    ...arc(180, -180, 32, 0.5, 0.48, -0.05, 0.45)
  ]);
  add("number_7", "Number 7", c6, "Easy", false, [
    v(-0.7, -1.0), v(0.75, -1.0), v(-0.25, 1.0)
  ]);
  add("number_9", "Number 9", c6, "Medium", false, [
    ...arc(0, 360, 32, 0.5, 0.48, 0.05, -0.45),
    v(0.55, -0.45), v(0.5, 0.55), v(0.0, 0.95), v(-0.45, 0.75)
  ]);
  add("alpha", "Alpha (α)", c6, "Medium", false, [
    v(0.7, -0.55), v(0.25, 0.15), v(-0.2, 0.55), v(-0.65, 0.45),
    v(-0.75, 0.0), v(-0.55, -0.45), v(-0.15, -0.55), v(0.25, -0.15),
    v(0.55, 0.45), v(0.8, 0.55)
  ]);
  add("beta", "Beta (β)", c6, "Hard", false, [
    v(-0.45, 0.95), v(-0.45, -0.65), ...arc(180, 440, 24, 0.4, 0.35, -0.05, -0.6),
    ...arc(-90, 120, 28, 0.55, 0.45, -0.05, 0.25)
  ]);
  add("gamma", "Gamma (γ)", c6, "Medium", false, [
    v(-0.7, -0.55), v(-0.25, -0.55), v(0.1, 0.25), v(0.0, 0.85),
    v(-0.2, 0.85), v(-0.1, 0.25), v(0.65, -0.75)
  ]);
  add("epsilon", "Epsilon (ε)", c6, "Medium", false, [
    ...arc(320, 160, 24, 0.5, 0.45, 0, -0.45),
    ...arc(200, 40, 24, 0.5, 0.45, 0, 0.45)
  ]);
  add("zeta", "Zeta (ζ)", c6, "Hard", false, [
    v(-0.5, -0.9), v(0.5, -0.9), v(-0.1, -0.4), v(-0.45, 0.2),
    v(-0.15, 0.65), v(0.45, 0.7), v(0.25, 1.0)
  ]);
  add("lambda", "Lambda (λ)", c6, "Easy", false, [
    v(-0.75, 0.95), v(0.0, -0.15), v(-0.35, -0.95), v(0.0, -0.15), v(0.75, 0.95)
  ]);
  add("mu", "Mu (μ)", c6, "Medium", false, [
    v(-0.65, 0.95), v(-0.55, -0.65), v(-0.55, 0.25), v(-0.15, 0.55),
    v(0.35, 0.25), v(0.45, -0.65), v(0.45, 0.45), v(0.75, 0.55)
  ]);
  add("sigma", "Sigma (Σ)", c6, "Easy", false, [
    v(0.7, -0.95), v(-0.7, -0.95), v(0.15, 0.0), v(-0.7, 0.95), v(0.7, 0.95)
  ]);
  add("omega", "Omega (Ω)", c6, "Hard", false, [
    v(-0.85, 0.9), v(-0.35, 0.9), v(-0.75, 0.3), v(-0.85, -0.25),
    v(-0.55, -0.8), v(0.0, -1.0), v(0.55, -0.8), v(0.85, -0.25),
    v(0.75, 0.3), v(0.35, 0.9), v(0.85, 0.9)
  ]);
  add("integral", "Integral (∫)", c6, "Medium", false, [
    v(0.55, -0.85), v(0.25, -1.0), v(0.05, -0.75),
    v(-0.05, 0.75), v(-0.25, 1.0), v(-0.55, 0.85)
  ]);
  add("sqrt", "Square Root (√)", c6, "Easy", false, [
    v(-0.95, 0.15), v(-0.7, 0.05), v(-0.4, 0.85), v(0.0, -0.75), v(0.95, -0.75)
  ]);
  add("at_sign", "At Symbol (@)", c6, "Expert", false, [
    ...arc(20, 340, 32, 0.4, 0.4, -0.05, 0.05),
    v(0.35, -0.35), v(0.35, 0.35), v(0.65, 0.35),
    ...arc(15, -290, 48, 0.85, 0.85, 0, 0)
  ]);
  add("ampersand", "Ampersand (&)", c6, "Expert", false, [
    v(0.7, 0.85), v(-0.45, -0.35), ...arc(150, 390, 24, 0.35, 0.3, -0.1, -0.6),
    v(-0.55, 0.35), ...arc(180, 30, 24, 0.5, 0.45, -0.05, 0.45), v(0.75, 0.1)
  ]);
  add("question_hook", "Question Hook", c6, "Easy", false, [
    ...arc(190, 450, 32, 0.55, 0.48, 0, -0.45),
    v(0, 0.03), v(0, 0.65)
  ]);
  add("pill", "Stadium / Pill", c6, "Easy", true, [
    ...arc(90, 270, 32, 0.5, 0.5, -0.5, 0),
    ...arc(-90, 90, 32, 0.5, 0.5, 0.5, 0)
  ]);
  add("angle_bracket", "Angle Brackets <>", c6, "Easy", false, [
    v(-0.2, -0.85), v(-0.85, 0), v(-0.2, 0.85)
  ]);
  add("curly_brace", "Curly Brace ({)", c6, "Medium", false, [
    v(0.35, -0.95), v(0.05, -0.85), v(0.05, -0.15), v(-0.35, 0),
    v(0.05, 0.15), v(0.05, 0.85), v(0.35, 0.95)
  ]);
  add("dollar_s", "Dollar S-Curve", c6, "Medium", false, [
    v(0, -1.0), v(0, 1.0), v(0, 0.7), v(0.5, 0.45), v(0.45, 0.1),
    v(-0.45, -0.1), v(-0.5, -0.45), v(0, -0.7), v(0.45, -0.55)
  ]);

  const api = {
    CATEGORIES,
    getAllShapes: () => shapes,
    getShapeCount: () => shapes.length,
    getShape: (index) => shapes[((index % shapes.length) + shapes.length) % shapes.length]
  };

  if (typeof window !== "undefined") {
    window.ShapeLibrary = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
