(function () {
  const STORAGE_KEY = "perfect_shape_100_v1";
  const MIN_MEMORY_RADIUS = 45.0;
  const GuideMode = { FAINT: 0, BRIGHT: 1, BLIND: 2 };
  const State = { READY: 0, DRAWING: 1, FINISHED: 2 };

  // Persistent state
  let currentShapeIndex = 0;
  let guideMode = GuideMode.FAINT;
  let memoryMode = false;
  let bestScores = {};
  let memoryScores = {};

  function loadStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (parsed.scores) bestScores = parsed.scores;
        if (parsed.memoryScores) memoryScores = parsed.memoryScores;
        if (typeof parsed.guideMode === "number") guideMode = parsed.guideMode % 3;
        if (typeof parsed.memoryMode === "boolean") memoryMode = parsed.memoryMode;
      }
    } catch (_) {}
  }

  function saveStorage() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          guideMode,
          memoryMode,
          scores: bestScores,
          memoryScores
        })
      );
    } catch (_) {}
  }

  function activeDict() {
    return memoryMode ? memoryScores : bestScores;
  }

  function getBestScore(shapeId) {
    const entry = activeDict()[shapeId];
    return entry && typeof entry.score === "number" ? entry.score : -1;
  }

  function getBestGrade(shapeId) {
    const entry = activeDict()[shapeId];
    return entry && entry.grade ? entry.grade : "";
  }

  function getGrade(score) {
    if (score >= 97.5) return "S+";
    if (score >= 94.0) return "S";
    if (score >= 88.0) return "A";
    if (score >= 78.0) return "B";
    if (score >= 65.0) return "C";
    if (score >= 50.0) return "D";
    return "F";
  }

  function getGradeColor(grade) {
    switch (grade) {
      case "S+":
      case "S":
        return "#22ff88";
      case "A":
        return "#55ddff";
      case "B":
        return "#ffdd44";
      case "C":
        return "#ff9933";
      default:
        return "#ff4455";
    }
  }

  function getDifficultyColor(diff) {
    switch (diff) {
      case "Easy":
        return "#44ee88";
      case "Medium":
        return "#ffdd44";
      case "Hard":
        return "#ff9933";
      case "Expert":
        return "#ff4466";
      default:
        return "#aabbcc";
    }
  }

  function recordScore(shapeId, score) {
    const prev = getBestScore(shapeId);
    if (score > prev) {
      activeDict()[shapeId] = {
        score: Math.round(score * 10) / 10,
        grade: getGrade(score)
      };
      saveStorage();
      return true;
    }
    return false;
  }

  // DOM References
  const menuView = document.getElementById("menu-view");
  const gameView = document.getElementById("game-view");
  const statsLabel = document.getElementById("stats-label");
  const searchInput = document.getElementById("search-input");
  const menuMemoryBtn = document.getElementById("menu-memory-btn");
  const randomBtn = document.getElementById("random-btn");
  const categoryBar = document.getElementById("category-bar");
  const shapeGrid = document.getElementById("shape-grid");

  const backMenuBtn = document.getElementById("back-menu-btn");
  const prevShapeBtn = document.getElementById("prev-shape-btn");
  const nextShapeBtn = document.getElementById("next-shape-btn");
  const shapeTitleEl = document.getElementById("shape-title");
  const shapeMetaEl = document.getElementById("shape-meta");
  const bestLabel = document.getElementById("best-label");
  const gameMemoryBtn = document.getElementById("game-memory-btn");
  const guideBtn = document.getElementById("guide-btn");

  const canvasStage = document.getElementById("canvas-stage");
  const canvas = document.getElementById("draw-canvas");
  const ctx = canvas.getContext("2d");

  const liveHud = document.getElementById("live-hud");
  const liveScoreEl = document.getElementById("live-score");
  const liveSubEl = document.getElementById("live-sub");

  const resultPanel = document.getElementById("result-panel");
  const newBestBadge = document.getElementById("new-best-badge");
  const resultGradeEl = document.getElementById("result-grade");
  const resultScoreEl = document.getElementById("result-score");
  const resultCommentEl = document.getElementById("result-comment");
  const resultDetailsEl = document.getElementById("result-details");
  const retryBtn = document.getElementById("retry-btn");
  const resultNextBtn = document.getElementById("result-next-btn");
  const resultMenuBtn = document.getElementById("result-menu-btn");

  let activeCategory = "All";
  let cardButtons = [];

  // =========================================================================
  // MENU LOGIC
  // =========================================================================
  function buildCategories() {
    categoryBar.innerHTML = "";
    for (const cat of ShapeLibrary.CATEGORIES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-btn" + (cat === activeCategory ? " active" : "");
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        activeCategory = cat;
        for (const b of categoryBar.querySelectorAll(".cat-btn")) {
          b.classList.toggle("active", b.textContent === cat);
        }
        populateGrid();
      });
      categoryBar.appendChild(btn);
    }
  }

  function updateStats() {
    const total = ShapeLibrary.getShapeCount();
    const d = activeDict();
    const keys = Object.keys(d);
    const completed = keys.length;
    const avg = completed
      ? keys.reduce((acc, k) => acc + (d[k].score || 0), 0) / completed
      : 0;
    const modeTag = memoryMode ? "Memory Mode (No Guide)" : "Guided Mode";
    statsLabel.textContent = `${modeTag}  •  ${completed} / ${total} Completed  •  Avg Score: ${avg.toFixed(1)}%`;
  }

  function syncMemoryButtons() {
    menuMemoryBtn.classList.toggle("active", memoryMode);
    menuMemoryBtn.textContent = memoryMode ? "Memory Mode: ON" : "Memory Mode: OFF";

    gameMemoryBtn.classList.toggle("active", memoryMode);
    gameMemoryBtn.textContent = memoryMode ? "Memory: ON (M)" : "Memory: OFF (M)";

    if (memoryMode) {
      guideBtn.disabled = true;
      guideBtn.textContent = "No Guide";
    } else {
      guideBtn.disabled = false;
      updateGuideButtonText();
    }
  }

  function updateGuideButtonText() {
    if (guideMode === GuideMode.FAINT) guideBtn.textContent = "Guide: Faint (G)";
    else if (guideMode === GuideMode.BRIGHT) guideBtn.textContent = "Guide: Bright (G)";
    else guideBtn.textContent = "Guide: Off (G)";
  }

  function drawPreviewCanvas(cv, shape, color) {
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth || 180;
    const h = cv.clientHeight || 92;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const pctx = cv.getContext("2d");
    pctx.scale(dpr, dpr);
    pctx.clearRect(0, 0, w, h);

    const pts = shape.points;
    if (!pts || pts.length < 2) return;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.38;

    pctx.beginPath();
    pctx.moveTo(cx + pts[0].x * r, cy + pts[0].y * r);
    for (let i = 1; i < pts.length; i++) {
      pctx.lineTo(cx + pts[i].x * r, cy + pts[i].y * r);
    }
    if (shape.isClosed) pctx.closePath();
    pctx.strokeStyle = color;
    pctx.lineWidth = 2.4;
    pctx.lineJoin = "round";
    pctx.lineCap = "round";
    pctx.stroke();

    pctx.beginPath();
    pctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
    pctx.fillStyle = "rgba(255,255,255,0.35)";
    pctx.fill();
  }

  function populateGrid() {
    shapeGrid.innerHTML = "";
    cardButtons = [];
    const all = ShapeLibrary.getAllShapes();
    const query = searchInput.value.trim().toLowerCase();

    all.forEach((shape, idx) => {
      if (activeCategory !== "All" && shape.category !== activeCategory) return;
      if (query) {
        const hay = `${shape.name} ${shape.category} ${shape.difficulty}`.toLowerCase();
        if (!hay.includes(query)) return;
      }

      const card = document.createElement("button");
      card.type = "button";
      card.className = "shape-card";

      const top = document.createElement("div");
      top.className = "card-top";
      const num = document.createElement("span");
      num.className = "card-num";
      num.textContent = `#${String(idx + 1).padStart(3, "0")}`;
      const diff = document.createElement("span");
      diff.textContent = shape.difficulty;
      diff.style.color = getDifficultyColor(shape.difficulty);
      top.append(num, diff);

      const preview = document.createElement("canvas");
      preview.className = "card-preview";

      const best = getBestScore(shape.id);
      const grade = getBestGrade(shape.id);
      const strokeColor = best < 0 ? "#6ce5ff" : getGradeColor(grade);

      const name = document.createElement("div");
      name.className = "card-name";
      name.textContent = shape.name;

      const scoreEl = document.createElement("div");
      scoreEl.className = "card-score";
      if (best >= 0) {
        scoreEl.textContent = `Best: ${best.toFixed(1)}% [${grade}]`;
        scoreEl.style.color = getGradeColor(grade);
      } else {
        scoreEl.textContent = "Not Attempted";
      }

      card.append(top, preview, name, scoreEl);
      card.addEventListener("click", () => startShape(idx));
      shapeGrid.appendChild(card);
      cardButtons.push(card);

      requestAnimationFrame(() => drawPreviewCanvas(preview, shape, strokeColor));
    });
  }

  function showMenu() {
    gameView.classList.remove("active");
    menuView.classList.add("active");
    syncMemoryButtons();
    updateStats();
    populateGrid();
  }

  function startShape(index) {
    currentShapeIndex = ((index % ShapeLibrary.getShapeCount()) + ShapeLibrary.getShapeCount()) % ShapeLibrary.getShapeCount();
    menuView.classList.remove("active");
    gameView.classList.add("active");
    resizeCanvas();
    loadCurrentShape();
  }

  // =========================================================================
  // GAMEPLAY & SCORING
  // =========================================================================
  let state = State.READY;
  let currentShape = null;
  let targetPts = [];
  let isClosed = true;
  let targetPerimeter = 1;

  let viewW = 800;
  let viewH = 600;
  let canvasCenter = { x: 400, y: 300 };
  let guideRadius = 220;
  let activeRadius = 220;

  let strokePts = [];
  let strokeColors = [];
  let strokeErrors = [];
  let covered = [];
  let totalDrawnLen = 0;
  let maxExtentFromCenter = 0;

  let inputMode = "mouse";
  let cursorPos = { x: 400, y: 300 };
  let pointerDrawing = false;
  let gamepadDrawing = false;

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    viewW = canvasStage.clientWidth || window.innerWidth;
    viewH = canvasStage.clientHeight || window.innerHeight - 100;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    canvasCenter = { x: viewW * 0.5, y: viewH * 0.5 };
    guideRadius = Math.min(viewW, viewH) * 0.34;
    if (state === State.READY && !memoryMode) {
      activeRadius = guideRadius;
    }
    if (cursorPos.x === 400 && cursorPos.y === 300) {
      cursorPos = { x: canvasCenter.x + guideRadius, y: canvasCenter.y };
    }
    drawCanvas();
  }

  function loadCurrentShape() {
    currentShape = ShapeLibrary.getShape(currentShapeIndex);
    targetPts = currentShape.points;
    isClosed = currentShape.isClosed;

    shapeTitleEl.textContent = `#${String(currentShapeIndex + 1).padStart(3, "0")}  ${currentShape.name}`;
    shapeMetaEl.textContent = `${currentShape.category}  •  ${currentShape.difficulty}`;
    refreshBestLabel();
    resetAttempt();
  }

  function refreshBestLabel() {
    const best = getBestScore(currentShape.id);
    if (best >= 0) {
      const grade = getBestGrade(currentShape.id);
      bestLabel.textContent = `Best: ${best.toFixed(1)}% [${grade}]`;
      bestLabel.style.color = getGradeColor(grade);
    } else {
      bestLabel.textContent = "Best: --";
      bestLabel.style.color = "#7b829c";
    }
  }

  function resetAttempt() {
    state = State.READY;
    strokePts = [];
    strokeColors = [];
    strokeErrors = [];
    totalDrawnLen = 0;
    maxExtentFromCenter = 0;
    activeRadius = guideRadius;
    pointerDrawing = false;
    gamepadDrawing = false;
    covered = new Array(targetPts.length).fill(false);

    resultPanel.classList.add("hidden");
    liveHud.classList.remove("hidden");
    liveScoreEl.textContent = "0.0%";
    liveScoreEl.style.color = "#eef2ff";
    liveSubEl.textContent = memoryMode
      ? "Memory Mode: Draw from memory (any size!)"
      : "Click & Drag or Hold A / RT to draw";
    drawCanvas();
  }

  function distToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const projX = a.x + t * dx;
    const projY = a.y + t * dy;
    return Math.hypot(p.x - projX, p.y - projY);
  }

  function computeTargetPerimeter(radius) {
    if (targetPts.length < 2) return 1;
    let perim = 0;
    const count = targetPts.length;
    const segs = isClosed ? count : count - 1;
    for (let i = 0; i < segs; i++) {
      const a = targetPts[i];
      const b = targetPts[(i + 1) % count];
      perim += Math.hypot((b.x - a.x) * radius, (b.y - a.y) * radius);
    }
    return Math.max(perim, 1);
  }

  function evaluatePointError(pos, radius = activeRadius, markCoverage = true) {
    if (targetPts.length < 2) return 0;
    const local = {
      x: (pos.x - canvasCenter.x) / radius,
      y: (pos.y - canvasCenter.y) / radius
    };
    let minD = Infinity;
    let closestIdx = 0;
    const count = targetPts.length;
    const segs = isClosed ? count : count - 1;

    for (let i = 0; i < segs; i++) {
      const d = distToSegment(local, targetPts[i], targetPts[(i + 1) % count]);
      if (d < minD) {
        minD = d;
        closestIdx = i;
      }
    }

    const tolerance = 0.145;
    if (markCoverage && minD <= tolerance * 1.45) {
      for (let offset = -2; offset <= 2; offset++) {
        const idx = isClosed
          ? ((closestIdx + offset) % count + count) % count
          : Math.max(0, Math.min(count - 1, closestIdx + offset));
        covered[idx] = true;
      }
    }
    return minD / tolerance;
  }

  function lerpColor(hexA, hexB, t) {
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const r1 = (a >> 16) & 255, g1 = (a >> 8) & 255, b1 = a & 255;
    const r2 = (b >> 16) & 255, g2 = (b >> 8) & 255, b2 = b & 255;
    const r = Math.round(r1 + (r2 - r1) * t);
    const g = Math.round(g1 + (g2 - g1) * t);
    const bl = Math.round(b1 + (b2 - b1) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  function errorToColor(normErr) {
    if (normErr <= 0.18) return "#22ff66";
    if (normErr <= 0.55) return lerpColor("#22ff66", "#ffbb22", (normErr - 0.18) / (0.55 - 0.18));
    return lerpColor("#ffbb22", "#ff2244", Math.min(1, (normErr - 0.55) / 0.45));
  }

  function getMeanError() {
    if (!strokeErrors.length) return 0;
    let sum = 0;
    for (const e of strokeErrors) sum += e;
    return sum / strokeErrors.length;
  }

  function getCoverageRatio() {
    if (!covered.length) return 0;
    let hits = 0;
    for (const c of covered) if (c) hits++;
    return hits / covered.length;
  }

  function updateLiveHud() {
    const meanErr = getMeanError();
    const livePct = Math.max(0, Math.min(100, 100 * Math.exp(-1.9 * Math.pow(meanErr, 1.45))));
    liveScoreEl.textContent = `${livePct.toFixed(1)}%`;
    liveScoreEl.style.color = errorToColor(meanErr);

    const cov = getCoverageRatio();
    if (currentShape.id === "circle" && strokePts.length) {
      const last = strokePts[strokePts.length - 1];
      if (Math.hypot(last.x - canvasCenter.x, last.y - canvasCenter.y) < 28) {
        liveSubEl.textContent = "Too close to center!";
        return;
      }
    }
    liveSubEl.textContent = `Coverage: ${Math.round(cov * 100)}%`;
  }

  function beginStroke(pos) {
    state = State.DRAWING;
    strokePts = [];
    strokeColors = [];
    strokeErrors = [];
    totalDrawnLen = 0;
    maxExtentFromCenter = Math.max(Math.abs(pos.x - canvasCenter.x), Math.abs(pos.y - canvasCenter.y));
    covered.fill(false);
    resultPanel.classList.add("hidden");

    if (memoryMode || currentShape.id === "circle") {
      const startR = Math.hypot(pos.x - canvasCenter.x, pos.y - canvasCenter.y);
      const maxR = Math.min(viewW, viewH) * 0.48;
      activeRadius = Math.max(MIN_MEMORY_RADIUS, Math.min(maxR, startR));
    } else {
      activeRadius = guideRadius;
    }

    targetPerimeter = computeTargetPerimeter(activeRadius);
    appendPoint(pos);
  }

  function extendStroke(pos) {
    if (state !== State.DRAWING) return;
    if (!strokePts.length) {
      appendPoint(pos);
      return;
    }
    const last = strokePts[strokePts.length - 1];
    const d = Math.hypot(pos.x - last.x, pos.y - last.y);
    if (d >= 3.5) {
      totalDrawnLen += d;
      const ext = Math.max(Math.abs(pos.x - canvasCenter.x), Math.abs(pos.y - canvasCenter.y));
      if (ext > maxExtentFromCenter) {
        maxExtentFromCenter = ext;
        if (memoryMode && maxExtentFromCenter > activeRadius) {
          activeRadius = maxExtentFromCenter;
        }
      }
      appendPoint(pos);
    }
  }

  function appendPoint(pos) {
    const err = evaluatePointError(pos, activeRadius, true);
    strokePts.push({ x: pos.x, y: pos.y });
    strokeErrors.push(err);
    strokeColors.push(errorToColor(err));
    updateLiveHud();
    drawCanvas();
  }

  function getStrokeBboxMax() {
    if (!strokePts.length) return 0;
    let minX = strokePts[0].x, maxX = strokePts[0].x;
    let minY = strokePts[0].y, maxY = strokePts[0].y;
    for (const p of strokePts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return Math.max(maxX - minX, maxY - minY);
  }

  function fitBestMemoryScale(halfBbox) {
    const maxR = Math.min(viewW, viewH) * 0.49;
    const baseR = Math.max(MIN_MEMORY_RADIUS, Math.min(maxR, halfBbox));
    const minCand = Math.max(MIN_MEMORY_RADIUS, baseR * 0.78);
    const maxCand = Math.min(maxR, baseR * 1.18);

    let bestR = baseR;
    let bestMeanErr = Infinity;
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const candR = minCand + ((maxCand - minCand) * s) / steps;
      let sumErr = 0;
      for (const p of strokePts) {
        sumErr += evaluatePointError(p, candR, false);
      }
      const meanErr = sumErr / strokePts.length;
      if (meanErr < bestMeanErr) {
        bestMeanErr = meanErr;
        bestR = candR;
      }
    }
    activeRadius = bestR;
    targetPerimeter = computeTargetPerimeter(activeRadius);
  }

  function reEvaluateStroke() {
    covered.fill(false);
    for (let i = 0; i < strokePts.length; i++) {
      const err = evaluatePointError(strokePts[i], activeRadius, true);
      strokeErrors[i] = err;
      strokeColors[i] = errorToColor(err);
    }
  }

  function computeFinalScore() {
    const meanErr = getMeanError();
    const precision = Math.max(0, Math.min(100, 100 * Math.exp(-1.9 * Math.pow(meanErr, 1.45))));
    const coverage = getCoverageRatio();
    let score = precision;
    if (coverage < 0.85) {
      score *= Math.pow(coverage / 0.85, 1.35);
    }
    const lenRatio = totalDrawnLen / targetPerimeter;
    if (lenRatio > 1.35) {
      score *= Math.max(0.35, Math.min(1, 1 - (lenRatio - 1.35) * 0.45));
    }
    return {
      score: Math.max(0, Math.min(100, score)),
      precision,
      coverage
    };
  }

  function getComment(score, coverage) {
    if (coverage < 0.65) return "Finish drawing the whole shape!";
    if (score >= 97.5) return "Are you a human compass?!";
    if (score >= 94.0) return "Incredible precision!";
    if (score >= 88.0) return "Super clean!";
    if (score >= 78.0) return "Pretty solid!";
    if (score >= 65.0) return "Not bad, a bit wobbly.";
    if (score >= 50.0) return "Room for improvement!";
    return "Did you draw with your elbow?";
  }

  function finishStroke() {
    if (state !== State.DRAWING) return;
    if (totalDrawnLen < 45 || strokePts.length < 6) {
      resetAttempt();
      liveSubEl.textContent = "Draw a longer stroke!";
      return;
    }

    if (memoryMode) {
      const bboxMax = getStrokeBboxMax();
      if (bboxMax < MIN_MEMORY_RADIUS * 2) {
        resetAttempt();
        liveSubEl.textContent = "Too small! Draw a bigger shape.";
        return;
      }
      fitBestMemoryScale(bboxMax * 0.5);
      reEvaluateStroke();
    }

    state = State.FINISHED;
    const { score, precision, coverage } = computeFinalScore();
    const grade = getGrade(score);
    const isNewBest = recordScore(currentShape.id, score);

    refreshBestLabel();
    liveHud.classList.add("hidden");

    resultGradeEl.textContent = grade;
    resultGradeEl.style.color = getGradeColor(grade);
    resultScoreEl.textContent = `${score.toFixed(1)}%`;
    resultCommentEl.textContent = getComment(score, coverage);
    resultDetailsEl.textContent = `Precision: ${precision.toFixed(1)}%   •   Coverage: ${Math.round(coverage * 100)}%`;
    newBestBadge.classList.toggle("hidden", !isNewBest);
    resultPanel.classList.remove("hidden");

    if (inputMode === "gamepad") retryBtn.focus();
    drawCanvas();
  }

  function drawCanvas() {
    ctx.clearRect(0, 0, viewW, viewH);

    // 1. Center crosshair
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(canvasCenter.x - 14, canvasCenter.y);
    ctx.lineTo(canvasCenter.x + 14, canvasCenter.y);
    ctx.moveTo(canvasCenter.x, canvasCenter.y - 14);
    ctx.lineTo(canvasCenter.x, canvasCenter.y + 14);
    ctx.stroke();

    // 2. Guide outline (hidden in Memory Mode or Blind Guide Mode)
    if (!memoryMode && guideMode !== GuideMode.BLIND && targetPts.length >= 2) {
      const alpha = guideMode === GuideMode.FAINT ? 0.14 : 0.42;
      ctx.strokeStyle = `rgba(140, 200, 255, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(canvasCenter.x + targetPts[0].x * activeRadius, canvasCenter.y + targetPts[0].y * activeRadius);
      for (let i = 1; i < targetPts.length; i++) {
        ctx.lineTo(canvasCenter.x + targetPts[i].x * activeRadius, canvasCenter.y + targetPts[i].y * activeRadius);
      }
      if (isClosed) ctx.closePath();
      ctx.stroke();

      if (state === State.READY) {
        ctx.beginPath();
        ctx.arc(
          canvasCenter.x + targetPts[0].x * activeRadius,
          canvasCenter.y + targetPts[0].y * activeRadius,
          6,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = "rgba(90, 217, 255, 0.55)";
        ctx.fill();
      }
    }

    // 3. Center dot
    ctx.beginPath();
    ctx.arc(canvasCenter.x, canvasCenter.y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    // 4. User stroke with per-segment accuracy colors
    if (strokePts.length >= 2) {
      ctx.lineWidth = 6.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 0; i < strokePts.length - 1; i++) {
        ctx.beginPath();
        ctx.moveTo(strokePts[i].x, strokePts[i].y);
        ctx.lineTo(strokePts[i + 1].x, strokePts[i + 1].y);
        ctx.strokeStyle = strokeColors[i + 1];
        ctx.stroke();
      }
    }

    // 5. Gamepad virtual cursor
    if (inputMode === "gamepad" && state !== State.FINISHED) {
      const col = gamepadDrawing ? "#22ff88" : "#6ce5ff";
      ctx.beginPath();
      ctx.arc(cursorPos.x, cursorPos.y, 12, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cursorPos.x, cursorPos.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }
  }

  // =========================================================================
  // POINTER (MOUSE & TOUCH) + KEYBOARD EVENTS
  // =========================================================================
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state === State.FINISHED) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    inputMode = "mouse";
    canvas.setPointerCapture(e.pointerId);
    const p = getCanvasPos(e);
    cursorPos = p;
    pointerDrawing = true;
    beginStroke(p);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state === State.FINISHED) return;
    inputMode = "mouse";
    const p = getCanvasPos(e);
    cursorPos = p;
    if (pointerDrawing) extendStroke(p);
    else drawCanvas();
  });

  function onPointerEnd() {
    if (pointerDrawing) {
      pointerDrawing = false;
      finishStroke();
    }
  }
  canvas.addEventListener("pointerup", onPointerEnd);
  canvas.addEventListener("pointercancel", onPointerEnd);

  window.addEventListener("keydown", (e) => {
    if (!gameView.classList.contains("active")) return;
    if (e.key === "Escape") showMenu();
    else if (e.key === "r" || e.key === "R") resetAttempt();
    else if (e.key === "g" || e.key === "G") cycleGuide();
    else if (e.key === "m" || e.key === "M") toggleMemoryMode();
    else if (e.key === "ArrowLeft" || e.key === "[") switchShape(-1);
    else if (e.key === "ArrowRight" || e.key === "]") switchShape(1);
  });

  function cycleGuide() {
    if (memoryMode) return;
    guideMode = (guideMode + 1) % 3;
    saveStorage();
    updateGuideButtonText();
    drawCanvas();
  }

  function toggleMemoryMode() {
    memoryMode = !memoryMode;
    saveStorage();
    syncMemoryButtons();
    if (menuView.classList.contains("active")) {
      updateStats();
      populateGrid();
    } else {
      refreshBestLabel();
      resetAttempt();
    }
  }

  function switchShape(delta) {
    currentShapeIndex = ((currentShapeIndex + delta) % ShapeLibrary.getShapeCount() + ShapeLibrary.getShapeCount()) % ShapeLibrary.getShapeCount();
    loadCurrentShape();
  }

  // =========================================================================
  // GAMEPAD LOOP
  // =========================================================================
  let lastTime = performance.now();
  let prevButtons = [];
  let menuNavCooldown = 0;

  function pollGamepad(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (menuNavCooldown > 0) menuNavCooldown -= dt;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[0] || pads.find?.((p) => p && p.connected);

    if (gp) {
      const pressed = (idx) => Boolean(gp.buttons[idx]?.pressed);
      const justPressed = (idx) => pressed(idx) && !prevButtons[idx];

      if (menuView.classList.contains("active")) {
        // Menu navigation
        const dx = (pressed(15) ? 1 : 0) - (pressed(14) ? 1 : 0) + (Math.abs(gp.axes[0] || 0) > 0.5 ? Math.sign(gp.axes[0]) : 0);
        const dy = (pressed(13) ? 1 : 0) - (pressed(12) ? 1 : 0) + (Math.abs(gp.axes[1] || 0) > 0.5 ? Math.sign(gp.axes[1]) : 0);

        if ((dx !== 0 || dy !== 0) && menuNavCooldown <= 0 && cardButtons.length) {
          menuNavCooldown = 0.16;
          const activeEl = document.activeElement;
          let idx = cardButtons.indexOf(activeEl);
          if (idx < 0) idx = 0;
          else {
            const cols = Math.max(1, Math.floor(shapeGrid.clientWidth / 209));
            idx = Math.max(0, Math.min(cardButtons.length - 1, idx + dx + dy * cols));
          }
          cardButtons[idx].focus();
          cardButtons[idx].scrollIntoView({ block: "nearest", behavior: "smooth" });
        }

        if (justPressed(0)) {
          const activeEl = document.activeElement;
          if (cardButtons.includes(activeEl)) activeEl.click();
          else if (cardButtons.length) cardButtons[0].click();
        }
        if (justPressed(2)) toggleMemoryMode();
      } else if (gameView.classList.contains("active")) {
        // Game cursor & actions
        let sx = gp.axes[0] || 0;
        let sy = gp.axes[1] || 0;
        if (Math.hypot(sx, sy) < 0.14) {
          sx = gp.axes[2] || 0;
          sy = gp.axes[3] || 0;
        }
        const len = Math.hypot(sx, sy);
        if (len >= 0.14) {
          inputMode = "gamepad";
          const mag = Math.min(1, (len - 0.14) / 0.86);
          const precisionHold = (gp.buttons[6]?.value || 0) > 0.35;
          const speed = precisionHold ? 210 : 480;
          cursorPos.x = Math.max(16, Math.min(viewW - 16, cursorPos.x + (sx / len) * mag * speed * dt));
          cursorPos.y = Math.max(16, Math.min(viewH - 16, cursorPos.y + (sy / len) * mag * speed * dt));
          drawCanvas();
        }

        if (justPressed(2)) toggleMemoryMode(); // X
        if (justPressed(3)) resetAttempt(); // Y
        if (justPressed(4)) switchShape(-1); // LB
        if (justPressed(5)) switchShape(1); // RB
        if (justPressed(1)) {
          // B
          if (state === State.FINISHED) resetAttempt();
          else showMenu();
        }

        if (state !== State.FINISHED) {
          const wantsDraw = pressed(0) || (gp.buttons[7]?.value || 0) > 0.35; // A or RT
          if (wantsDraw && !gamepadDrawing && !pointerDrawing) {
            inputMode = "gamepad";
            gamepadDrawing = true;
            beginStroke(cursorPos);
          } else if (wantsDraw && gamepadDrawing) {
            extendStroke(cursorPos);
          } else if (!wantsDraw && gamepadDrawing) {
            gamepadDrawing = false;
            finishStroke();
          }
        }
      }

      prevButtons = gp.buttons.map((b) => Boolean(b.pressed));
    }

    requestAnimationFrame(pollGamepad);
  }

  // =========================================================================
  // WIRE UI & INIT
  // =========================================================================
  searchInput.addEventListener("input", populateGrid);
  menuMemoryBtn.addEventListener("click", toggleMemoryMode);
  gameMemoryBtn.addEventListener("click", toggleMemoryMode);
  guideBtn.addEventListener("click", cycleGuide);
  randomBtn.addEventListener("click", () => startShape(Math.floor(Math.random() * ShapeLibrary.getShapeCount())));

  backMenuBtn.addEventListener("click", showMenu);
  prevShapeBtn.addEventListener("click", () => switchShape(-1));
  nextShapeBtn.addEventListener("click", () => switchShape(1));
  retryBtn.addEventListener("click", resetAttempt);
  resultNextBtn.addEventListener("click", () => switchShape(1));
  resultMenuBtn.addEventListener("click", showMenu);
  window.addEventListener("resize", () => {
    if (gameView.classList.contains("active")) resizeCanvas();
  });

  loadStorage();
  const totalCount = ShapeLibrary.getShapeCount();
  const titleEl = document.getElementById("menu-title");
  if (titleEl) titleEl.textContent = `PERFECT SHAPE ${totalCount}`;
  searchInput.placeholder = `Search ${totalCount} single-stroke shapes...`;
  buildCategories();
  showMenu();
  requestAnimationFrame(pollGamepad);
})();
