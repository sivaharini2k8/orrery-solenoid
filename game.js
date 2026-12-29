(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const hud = document.getElementById("hud");
  const puzzleBanner = document.getElementById("puzzle-banner");
  const puzzleLabelA = document.getElementById("puzzle-label-a");
  const puzzleLaneB = document.getElementById("puzzle-lane-b");
  const puzzleStep0 = document.getElementById("puzzle-step-0");
  const puzzleStep1 = document.getElementById("puzzle-step-1");
  const puzzleBStep0 = document.getElementById("puzzle-b-step-0");
  const puzzleBStep1 = document.getElementById("puzzle-b-step-1");
  const puzzleHint = document.getElementById("puzzle-hint");
  const ingameInstructions = document.getElementById("ingame-instructions");
  const touchControls = document.getElementById("touch-controls");
  const startOverlay = document.getElementById("start-overlay");
  const howtoOverlay = document.getElementById("howto-overlay");
  const levelOverlay = document.getElementById("level-overlay");
  const levelCompleteOverlay = document.getElementById("level-complete-overlay");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const clearScoreEl = document.getElementById("clear-score");
  const clearTimeEl = document.getElementById("clear-time");
  const replayLevelBtn = document.getElementById("replay-level-btn");
  const clearMenuBtn = document.getElementById("clear-menu-btn");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const selectedLevelLabel = document.getElementById("selected-level-label");
  const levelCards = Array.from(document.querySelectorAll(".level-card"));

  const levelEl = document.getElementById("level-value");
  const scoreEl = document.getElementById("score-value");
  const bestEl = document.getElementById("best-value");
  const comboEl = document.getElementById("combo-value");
  const timerEl = document.getElementById("timer-value");
  const fluxFillEl = document.getElementById("flux-fill");
  const progressFillEl = document.getElementById("progress-fill");
  const progressPctEl = document.getElementById("progress-pct");
  const hintBtn = document.getElementById("hint-btn");
  const hudRestartBtn = document.getElementById("hud-restart-btn");
  const balancePipEl = document.getElementById("balance-pip");
  const balanceStatusEl = document.getElementById("balance-status");
  const integrityPipsEl = document.getElementById("integrity-pips");
  const polarityBtn = document.getElementById("polarity-btn");
  const polarityLabel = document.getElementById("polarity-label");
  const soundBtn = document.getElementById("sound-btn");

  const btnAttract = document.getElementById("btn-attract");
  const btnRepel = document.getElementById("btn-repel");
  const btnPulse = document.getElementById("btn-pulse");

  const startBtn = document.getElementById("start-btn");
  const howtoBtn = document.getElementById("howto-btn");
  const howtoBackBtn = document.getElementById("howto-back-btn");
  const levelsBtn = document.getElementById("levels-btn");
  const levelsBackBtn = document.getElementById("levels-back-btn");
  const levelsPlayBtn = document.getElementById("levels-play-btn");
  const menuBtn = document.getElementById("menu-btn");
  const restartBtn = document.getElementById("restart-btn");
  const finalScoreEl = document.getElementById("final-score");
  const finalBestEl = document.getElementById("final-best");
  const finalWaveEl = document.getElementById("final-wave");
  const finalTimeEl = document.getElementById("final-time");

  // Persistent best score
  const BEST_KEY = "orrery_solenoid_best_v1";
  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);

  // Sound synthesis (Web Audio API, no external assets)
  let audioCtx = null;
  let soundEnabled = true;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration = 0.12, type = "sine", volume = 0.08, slideTo = null) {
    if (!soundEnabled || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  let lastCrystalSoundTime = 0;

  function playClickSound() {
    ensureAudio();
    playTone(320, 0.055, "triangle", 0.055, 220);
  }

  function playCrystalMoveSound(vel) {
    const now = performance.now();
    if (!soundEnabled || !audioCtx || now - lastCrystalSoundTime < 220) return;
    const speed = Math.abs(vel);
    if (speed < 1.1) return;
    lastCrystalSoundTime = now;
    const freq = 520 + Math.min(340, speed * 90);
    playTone(freq, 0.08, "sine", 0.025, freq + 120);
  }

  function playWinSound() {
    ensureAudio();
    playTone(523.25, 0.16, "triangle", 0.08, 523.25); // C5
    setTimeout(() => playTone(659.25, 0.16, "triangle", 0.08, 659.25), 110); // E5
    setTimeout(() => playTone(783.99, 0.28, "sine", 0.09, 1046.5), 220); // G5 -> C6
  }

  // Canvas sizing
  let width = 0;
  let height = 0;
  let cx = 0;
  let cy = 0;
  let maxRadius = 260;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width / 2;
    cy = height / 2;
    maxRadius = Math.max(150, Math.min(width, height) * 0.42);
  }
  window.addEventListener("resize", resize);
  resize();

  // Stars background (normal + bright sparkle stars + constellations)
  const stars = Array.from({ length: 150 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.5 + Math.random() * 1.5,
    phase: Math.random() * Math.PI * 2,
    speed: 0.35 + Math.random() * 1.3,
    tint: Math.random() < 0.25 ? "255, 224, 150" : Math.random() < 0.45 ? "180, 240, 255" : "243, 239, 230",
    sparkle: Math.random() < 0.14,
  }));

  const constellationPairs = [];
  for (let i = 0; i < 18; i++) {
    const a = stars[i];
    let nearest = -1;
    let bestD = 0.18;
    for (let j = i + 1; j < 40; j++) {
      const b = stars[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < bestD && d > 0.04) {
        bestD = d;
        nearest = j;
      }
    }
    if (nearest !== -1) constellationPairs.push([a, stars[nearest]]);
  }

  // Fantasy golden clockwork gears behind the orrery
  const bgGears = [
    { ox: -0.78, oy: -0.48, radius: 0.34, teeth: 18, speed: 0.09, alpha: 0.22 },
    { ox: -0.44, oy: -0.72, radius: 0.20, teeth: 12, speed: -0.15, alpha: 0.18 },
    { ox: 0.78, oy: 0.46, radius: 0.38, teeth: 20, speed: -0.075, alpha: 0.22 },
    { ox: 0.46, oy: 0.74, radius: 0.22, teeth: 14, speed: 0.13, alpha: 0.18 },
    { ox: 0.76, oy: -0.58, radius: 0.24, teeth: 14, speed: 0.11, alpha: 0.16 },
    { ox: -0.74, oy: 0.56, radius: 0.26, teeth: 16, speed: -0.10, alpha: 0.17 },
    { ox: 0, oy: 0, radius: 1.09, teeth: 48, speed: 0.025, alpha: 0.12 },
  ];

  // Game State
  const RING_COUNT = 4;
  let ringRadii = [];
  let state = "menu"; // "menu" | "playing" | "gameover"
  let score = 0;
  let combo = 1;
  let comboTimer = 0;
  let integrity = 3;
  let maxIntegrity = 3;
  let flux = 0;
  let wave = 1;
  let elapsed = 0;
  let shake = 0;
  let hitFlash = 0;
  let pulseWave = null; // { r, maxR, alpha }

  // Input state
  let attractHeld = false;
  let repelHeld = false;
  let defaultPolarity = "attract"; // used for touch/toggle feedback

  // Player orb
  const player = {
    angle: -Math.PI / 2,
    radiusNorm: 0.56, // normalized between inner and outer ring
    radialVel: 0,
    angularSpeed: 1.55,
    trail: [],
    invuln: 0,
  };

  // Entities
  let nodes = []; // harmonic collectibles
  let hazards = []; // crimson static anomalies
  let particles = [];
  let popups = [];
  let nodeSpawnTimer = 0;
  let hazardSpawnTimer = 0;

  function computeRingRadii() {
    ringRadii = [];
    const inner = maxRadius * 0.30;
    const outer = maxRadius * 0.96;
    for (let i = 0; i < RING_COUNT; i++) {
      const t = i / (RING_COUNT - 1);
      ringRadii.push(inner + (outer - inner) * t);
    }
  }

  function getRadiusFromNorm(norm) {
    const inner = maxRadius * 0.30;
    const outer = maxRadius * 0.96;
    return inner + (outer - inner) * norm;
  }

  function formatTime(sec) {
    const total = Math.max(0, Math.floor(sec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateHUD() {
    if (levelEl) levelEl.textContent = ["I", "II", "III", "IV"][selectedLevel - 1] || String(selectedLevel);
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(Math.floor(bestScore));
    comboEl.textContent = `x${combo}`;
    if (timerEl) timerEl.textContent = formatTime(elapsed);
    const waveProg = Math.min(100, Math.round(((elapsed % 18) / 18) * 100));
    if (progressFillEl) progressFillEl.style.width = `${waveProg}%`;
    if (progressPctEl) progressPctEl.textContent = `${waveProg}%`;
    fluxFillEl.style.width = `${Math.min(100, Math.round(flux))}%`;
    fluxFillEl.classList.toggle("ready", flux >= 100);
    btnPulse.disabled = flux < 100;

    integrityPipsEl.innerHTML = "";
    for (let i = 0; i < maxIntegrity; i++) {
      const pip = document.createElement("span");
      pip.className = i < integrity ? "pip" : "pip lost";
      integrityPipsEl.appendChild(pip);
    }

    btnAttract.classList.toggle("active", attractHeld);
    btnRepel.classList.toggle("active", repelHeld);
    polarityLabel.textContent = repelHeld ? "REPEL" : "ATTRACT";
  }

  // Level definitions
  const LEVELS = {
    1: { label: "I. Brass Ignition", speedMult: 0.85, hazardRate: 1.25, scoreMult: 1.0, startWave: 1, easyGuided: true, lanes: 1 },
    2: { label: "II. Harmonic Drift", speedMult: 1.24, hazardRate: 0.78, scoreMult: 1.35, startWave: 2, easyGuided: false, lanes: 2, simpleSeq: true },
    3: { label: "III. Coil Tempest", speedMult: 1.32, hazardRate: 0.72, scoreMult: 1.5, startWave: 3, easyGuided: false, lanes: 2 },
    4: { label: "IV. Sovereign Core", speedMult: 1.48, hazardRate: 0.6, scoreMult: 2.0, startWave: 4, easyGuided: false, lanes: 2 },
  };
  let selectedLevel = 1;

  function selectLevel(levelNum) {
    if (!LEVELS[levelNum]) return;
    selectedLevel = levelNum;
    selectedLevelLabel.textContent = LEVELS[levelNum].label;
    levelCards.forEach((card) => {
      card.classList.toggle("active", Number(card.dataset.level) === levelNum);
    });
  }

  // Two-step solenoid sequence puzzle (with dual lanes on Level 2+)
  let puzzleSeq = [1, 3]; // Lane A: 1 = S1 (Attract), 3 = S3 (Repel)
  let puzzleProgress = 0;
  let puzzleSeqB = [3, 1]; // Lane B (active on Level 2+)
  let puzzleProgressB = 0;

  function rollPuzzle() {
    const cfg = LEVELS[selectedLevel] || LEVELS[1];
    if (cfg.easyGuided || cfg.simpleSeq) {
      // Simple guided sequences: Level 1 (S1 -> S3), Level 2 (Lane A: S1 -> S3, Lane B: S3 -> S1)
      puzzleSeq = [1, 3];
      puzzleSeqB = [3, 1];
    } else {
      const options = [
        [1, 3],
        [3, 1],
        [1, 1],
        [3, 3],
      ];
      puzzleSeq = options[Math.floor(Math.random() * options.length)];
      puzzleSeqB = options[Math.floor(Math.random() * options.length)];
    }
    puzzleProgress = 0;
    puzzleProgressB = 0;
    updatePuzzleUI();
  }

  function updatePuzzleUI() {
    const cfg = LEVELS[selectedLevel] || LEVELS[1];
    const dualLane = cfg.lanes === 2;
    if (puzzleLabelA) puzzleLabelA.textContent = dualLane ? "LANE A" : "SEQUENCE";
    if (puzzleLaneB) puzzleLaneB.classList.toggle("hidden", !dualLane);

    const elsA = [puzzleStep0, puzzleStep1];
    elsA.forEach((el, idx) => {
      el.textContent = puzzleSeq[idx] === 1 ? "S1" : "S3";
      el.classList.toggle("done", idx < puzzleProgress);
      el.classList.toggle("active", idx === puzzleProgress && puzzleProgress < puzzleSeq.length);
    });

    if (dualLane && puzzleBStep0 && puzzleBStep1) {
      const elsB = [puzzleBStep0, puzzleBStep1];
      elsB.forEach((el, idx) => {
        el.textContent = puzzleSeqB[idx] === 1 ? "S1" : "S3";
        el.classList.toggle("done", idx < puzzleProgressB);
        el.classList.toggle("active", puzzleProgress >= puzzleSeq.length && idx === puzzleProgressB);
      });
    }

    const activeSeq = dualLane && puzzleProgress >= puzzleSeq.length ? puzzleSeqB : puzzleSeq;
    const activeIdx = dualLane && puzzleProgress >= puzzleSeq.length ? puzzleProgressB : puzzleProgress;
    const expected = activeSeq[activeIdx];
    const stepNum = activeIdx + 1;
    if (cfg.easyGuided) {
      puzzleHint.textContent = expected === 1
        ? `Step ${stepNum}/2: Press 1 (Attract)`
        : `Step ${stepNum}/2: Press 3 (Repel)`;
    } else if (dualLane) {
      const laneTag = puzzleProgress >= puzzleSeq.length ? "B" : "A";
      puzzleHint.textContent = expected === 1 ? `Lane ${laneTag}: Press 1` : `Lane ${laneTag}: Press 3`;
    } else {
      puzzleHint.textContent = expected === 1 ? "Hint: Press 1" : "Hint: Press 3";
    }
    btnAttract.classList.toggle("hint-glow", state === "playing" && expected === 1);
    btnRepel.classList.toggle("hint-glow", state === "playing" && expected === 3);
  }

  function completeLevel1() {
    state = "levelcomplete";
    if (score > bestScore) {
      bestScore = Math.floor(score);
      localStorage.setItem(BEST_KEY, String(bestScore));
    }
    if (clearScoreEl) clearScoreEl.textContent = String(Math.floor(score));
    if (clearTimeEl) clearTimeEl.textContent = formatTime(elapsed);
    levelCompleteOverlay.classList.remove("hidden");
    puzzleBanner.classList.add("hidden");
    ingameInstructions.classList.add("hidden");
    touchControls.classList.add("hidden");
    playWinSound();
    updateHUD();
  }

  function handlePuzzleInput(coilNum) {
    if (state !== "playing") return;
    const cfg = LEVELS[selectedLevel] || LEVELS[1];
    const dualLane = cfg.lanes === 2;

    if (dualLane && puzzleProgress >= puzzleSeq.length) {
      // Solving Lane B
      if (coilNum === puzzleSeqB[puzzleProgressB]) {
        puzzleProgressB += 1;
        if (puzzleProgressB >= puzzleSeqB.length) {
          const bonus = Math.round(450 * combo * cfg.scoreMult);
          score += bonus;
          flux = Math.min(100, flux + 40);
          popups.push({ x: cx, y: cy - maxRadius * 0.52, text: `DUAL LANE +${bonus}`, color: "#a6ffcb", life: 1.1 });
          burstParticles(cx, cy - maxRadius * 0.72, "#a6ffcb", 18);
          playWinSound();
          rollPuzzle();
        } else {
          playTone(480, 0.09, "sine", 0.06);
          updatePuzzleUI();
        }
        updateHUD();
      } else {
        puzzleProgressB = 0;
        playTone(190, 0.12, "square", 0.04, 140);
        updatePuzzleUI();
      }
      return;
    }

    if (coilNum === puzzleSeq[puzzleProgress]) {
      puzzleProgress += 1;
      if (puzzleProgress >= puzzleSeq.length) {
        if (dualLane) {
          const bonus = Math.round(200 * combo * cfg.scoreMult);
          score += bonus;
          flux = Math.min(100, flux + 20);
          popups.push({ x: cx, y: cy - maxRadius * 0.52, text: `LANE A +${bonus}`, color: "#ffe4a3", life: 0.9 });
          playTone(520, 0.14, "triangle", 0.07, 740);
          updatePuzzleUI();
        } else {
          const bonus = 250 * combo;
          score += bonus;
          flux = Math.min(100, flux + 30);
          popups.push({ x: cx, y: cy - maxRadius * 0.52, text: `SEQ +${bonus}`, color: "#ffe4a3", life: 1.0 });
          burstParticles(cx, cy - maxRadius * 0.72, "#ffe4a3", 14);
          playTone(520, 0.16, "triangle", 0.08, 780);
          if (cfg.easyGuided) {
            completeLevel1();
            return;
          }
          rollPuzzle();
        }
      } else {
        playTone(440, 0.09, "sine", 0.06);
        updatePuzzleUI();
      }
      updateHUD();
    } else if (puzzleProgress > 0) {
      puzzleProgress = 0;
      playTone(190, 0.12, "square", 0.04, 140);
      updatePuzzleUI();
    }
  }

  function showMenu() {
    state = "menu";
    attractHeld = false;
    repelHeld = false;
    btnAttract.classList.remove("hint-pulse");
    btnRepel.classList.remove("hint-pulse");
    startOverlay.classList.remove("hidden");
    howtoOverlay.classList.add("hidden");
    levelOverlay.classList.add("hidden");
    levelCompleteOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    hud.classList.add("hidden");
    puzzleBanner.classList.add("hidden");
    ingameInstructions.classList.add("hidden");
    touchControls.classList.add("hidden");
  }

  function resetGame() {
    const cfg = LEVELS[selectedLevel] || LEVELS[1];
    score = 0;
    combo = 1;
    comboTimer = 0;
    integrity = maxIntegrity;
    flux = 0;
    wave = cfg.startWave;
    elapsed = 0;
    shake = 0;
    hitFlash = 0;
    pulseWave = null;

    player.angle = -Math.PI / 2;
    player.radiusNorm = 0.55;
    player.radialVel = 0;
    player.angularSpeed = 1.55 * cfg.speedMult;
    player.trail = [];
    player.invuln = 0;

    nodes = [];
    hazards = [];
    particles = [];
    popups = [];
    nodeSpawnTimer = 0.4;
    hazardSpawnTimer = 1.8 * cfg.hazardRate;

    spawnNode();
    spawnNode();
    rollPuzzle();
    updateHUD();
  }

  function startGame() {
    ensureAudio();
    resetGame();
    state = "playing";
    startOverlay.classList.add("hidden");
    howtoOverlay.classList.add("hidden");
    levelOverlay.classList.add("hidden");
    levelCompleteOverlay.classList.add("hidden");
    gameoverOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    puzzleBanner.classList.remove("hidden");
    ingameInstructions.classList.remove("hidden");
    touchControls.classList.remove("hidden");
    updatePuzzleUI();
    playTone(260, 0.25, "triangle", 0.08, 520);
  }

  function endGame() {
    state = "gameover";
    if (score > bestScore) {
      bestScore = Math.floor(score);
      localStorage.setItem(BEST_KEY, String(bestScore));
    }
    finalScoreEl.textContent = String(Math.floor(score));
    finalBestEl.textContent = String(Math.floor(bestScore));
    finalWaveEl.textContent = String(wave);
    if (finalTimeEl) finalTimeEl.textContent = formatTime(elapsed);
    gameoverOverlay.classList.remove("hidden");
    puzzleBanner.classList.add("hidden");
    ingameInstructions.classList.add("hidden");
    touchControls.classList.add("hidden");
    updateHUD();
    playTone(180, 0.45, "sawtooth", 0.09, 55);
  }

  function triggerPulse() {
    if (state !== "playing" || flux < 100) return;
    flux = 0;
    pulseWave = { r: 24, maxR: maxRadius * 1.15, alpha: 1 };
    shake = Math.max(shake, 10);

    const cleared = hazards.length;
    for (const h of hazards) {
      const hr = getRadiusFromNorm(h.radiusNorm);
      const hx = cx + Math.cos(h.angle) * hr;
      const hy = cy + Math.sin(h.angle) * hr;
      burstParticles(hx, hy, "#38e8ff", 10);
    }
    hazards = [];
    const bonus = cleared * 75 * combo;
    if (bonus > 0) {
      score += bonus;
      popups.push({ x: cx, y: cy - 42, text: `PULSE +${bonus}`, color: "#a6ffcb", life: 1.1 });
    } else {
      popups.push({ x: cx, y: cy - 42, text: "FLUX PULSE!", color: "#a6ffcb", life: 1.0 });
    }
    playTone(320, 0.35, "sine", 0.1, 880);
    updateHUD();
  }

  function spawnNode() {
    const ringIdx = Math.floor(Math.random() * RING_COUNT);
    const radiusNorm = ringIdx / (RING_COUNT - 1);
    const angle = Math.random() * Math.PI * 2;
    const dir = Math.random() < 0.5 ? 1 : -1;
    nodes.push({
      radiusNorm,
      angle,
      speed: dir * (0.28 + Math.random() * 0.25 + wave * 0.03),
      pulse: Math.random() * Math.PI * 2,
      life: 14,
      value: 100 + ringIdx * 20,
    });
  }

  function spawnHazard() {
    const ringIdx = Math.floor(Math.random() * RING_COUNT);
    const radiusNorm = ringIdx / (RING_COUNT - 1);
    // Spawn away from player angle
    const angle = player.angle + Math.PI * (0.65 + Math.random() * 0.7);
    const dir = Math.random() < 0.5 ? 1 : -1;
    hazards.push({
      radiusNorm,
      angle,
      speed: dir * (0.55 + Math.random() * 0.45 + wave * 0.08),
      pulse: Math.random() * Math.PI * 2,
      life: 12,
    });
  }

  function burstParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const sp = 55 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2 + Math.random() * 2.5,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  // Input listeners
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "Digit1" || e.code === "Numpad1") {
      e.preventDefault();
      if (state === "menu") startGame();
      else {
        if (!e.repeat) handlePuzzleInput(1);
        ensureAudio();
        attractHeld = true;
      }
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Digit3" || e.code === "Numpad3") {
      if (!e.repeat) handlePuzzleInput(3);
      ensureAudio();
      repelHeld = true;
    } else if (e.code === "KeyE" || e.code === "Digit2" || e.code === "Numpad2") {
      ensureAudio();
      triggerPulse();
    } else if (e.code === "Enter" && state === "gameover") {
      startGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "Space" || e.code === "Digit1" || e.code === "Numpad1") attractHeld = false;
    else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Digit3" || e.code === "Numpad3") repelHeld = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "playing") return;
    ensureAudio();
    if (e.button === 2) {
      repelHeld = true;
    } else {
      if (defaultPolarity === "repel") repelHeld = true;
      else attractHeld = true;
    }
  });

  window.addEventListener("pointerup", () => {
    attractHeld = false;
    repelHeld = false;
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Buttons
  startBtn.addEventListener("click", () => { playClickSound(); startGame(); });
  restartBtn.addEventListener("click", () => { playClickSound(); startGame(); });
  if (hudRestartBtn) hudRestartBtn.addEventListener("click", () => { playClickSound(); startGame(); });
  let hintTimer = null;
  if (hintBtn) {
    hintBtn.addEventListener("click", () => {
      if (state !== "playing") return;
      ensureAudio();
      const cfg = LEVELS[selectedLevel] || LEVELS[1];
      const dualLane = cfg.lanes === 2;
      const inLaneB = dualLane && puzzleProgress >= puzzleSeq.length;
      const expected = inLaneB ? puzzleSeqB[puzzleProgressB] : puzzleSeq[puzzleProgress];
      const targetBtn = expected === 1 ? btnAttract : btnRepel;
      btnAttract.classList.remove("hint-pulse");
      btnRepel.classList.remove("hint-pulse");
      targetBtn.classList.add("hint-pulse");
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        btnAttract.classList.remove("hint-pulse");
        btnRepel.classList.remove("hint-pulse");
      }, 2500);
      const laneTag = dualLane ? (inLaneB ? "LANE B: " : "LANE A: ") : "";
      const msg = expected === 1 ? `${laneTag}HINT: PRESS S1 (KEY 1)` : `${laneTag}HINT: PRESS S3 (KEY 3)`;
      popups.push({ x: cx, y: cy - maxRadius * 0.48, text: msg, color: "#ffe4a3", life: 1.4 });
      playTone(540, 0.12, "sine", 0.06, 680);
      updatePuzzleUI();
    });
  }
  menuBtn.addEventListener("click", showMenu);
  if (replayLevelBtn) {
    replayLevelBtn.addEventListener("click", () => {
      playClickSound();
      startGame();
    });
  }
  if (clearMenuBtn) clearMenuBtn.addEventListener("click", () => { playClickSound(); showMenu(); });
  if (nextLevelBtn) {
    nextLevelBtn.addEventListener("click", () => {
      playClickSound();
      selectLevel(2);
      startGame();
    });
  }
  howtoBtn.addEventListener("click", () => {
    startOverlay.classList.add("hidden");
    howtoOverlay.classList.remove("hidden");
  });
  howtoBackBtn.addEventListener("click", () => {
    howtoOverlay.classList.add("hidden");
    startOverlay.classList.remove("hidden");
  });
  levelsBtn.addEventListener("click", () => {
    startOverlay.classList.add("hidden");
    levelOverlay.classList.remove("hidden");
  });
  levelsBackBtn.addEventListener("click", () => {
    levelOverlay.classList.add("hidden");
    startOverlay.classList.remove("hidden");
  });
  levelsPlayBtn.addEventListener("click", startGame);
  levelCards.forEach((card) => {
    card.addEventListener("click", () => {
      selectLevel(Number(card.dataset.level));
      playTone(360 + Number(card.dataset.level) * 55, 0.08, "sine", 0.05);
    });
  });
  btnPulse.addEventListener("click", triggerPulse);

  polarityBtn.addEventListener("click", () => {
    defaultPolarity = defaultPolarity === "attract" ? "repel" : "attract";
    polarityLabel.textContent = defaultPolarity.toUpperCase();
  });

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "SFX: ON" : "MUTED";
    if (soundEnabled) {
      ensureAudio();
      playClickSound();
    }
  });

  function bindHoldButton(btn, onChange) {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      playClickSound();
      onChange(true);
    });
    const release = () => onChange(false);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  }
  bindHoldButton(btnAttract, (v) => {
    if (v && !attractHeld) handlePuzzleInput(1);
    attractHeld = v;
  });
  bindHoldButton(btnRepel, (v) => {
    if (v && !repelHeld) handlePuzzleInput(3);
    repelHeld = v;
  });

  // Update loop
  function update(dt) {
    elapsed += dt;
    computeRingRadii();

    if (state !== "playing") {
      // Gentle idle animation in menu/gameover
      player.angle += dt * 0.55;
      return;
    }

    // Wave progression
    wave = 1 + Math.floor(elapsed / 18);

    // Solenoid magnetic force
    let force = 0;
    if (attractHeld && !repelHeld) force = -2.25;
    else if (repelHeld && !attractHeld) force = 2.25;

    player.radialVel += force * dt;
    player.radialVel *= Math.pow(0.06, dt); // smooth magnetic damping
    player.radiusNorm += player.radialVel * dt;

    if (player.radiusNorm < 0) {
      player.radiusNorm = 0;
      player.radialVel = Math.max(0, player.radialVel);
    } else if (player.radiusNorm > 1) {
      player.radiusNorm = 1;
      player.radialVel = Math.min(0, player.radialVel);
    }

    // Angular velocity: faster on inner rings (conservation of angular momentum feel!)
    const speedFactor = 1.65 - player.radiusNorm * 0.65;
    player.angularSpeed = (1.35 + wave * 0.06) * speedFactor;
    player.angle += player.angularSpeed * dt;

    const pr = getRadiusFromNorm(player.radiusNorm);
    const px = cx + Math.cos(player.angle) * pr;
    const py = cy + Math.sin(player.angle) * pr;

    // Trail
    player.trail.push({ x: px, y: py, alpha: 0.75 });
    if (player.trail.length > 18) player.trail.shift();
    for (const t of player.trail) t.alpha *= 0.92;

    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 3);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    // Pulse wave
    if (pulseWave) {
      pulseWave.r += maxRadius * 2.1 * dt;
      pulseWave.alpha = 1 - pulseWave.r / pulseWave.maxR;
      if (pulseWave.alpha <= 0) pulseWave = null;
    }

    // Spawners
    nodeSpawnTimer -= dt;
    if (nodeSpawnTimer <= 0 && nodes.length < 5) {
      spawnNode();
      nodeSpawnTimer = Math.max(1.2, 2.5 - wave * 0.1);
    }

    hazardSpawnTimer -= dt;
    if (hazardSpawnTimer <= 0 && hazards.length < 3 + Math.min(5, wave)) {
      spawnHazard();
      hazardSpawnTimer = Math.max(1.3, 3.0 - wave * 0.18);
    }

    // Nodes
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      n.angle += n.speed * dt;
      n.pulse += dt * 4.5;
      n.life -= dt;
      const nr = getRadiusFromNorm(n.radiusNorm);
      const nx = cx + Math.cos(n.angle) * nr;
      const ny = cy + Math.sin(n.angle) * nr;

      const dist = Math.hypot(px - nx, py - ny);
      if (dist < 26) {
        const gained = n.value * combo;
        score += gained;
        flux = Math.min(100, flux + 22);
        combo = Math.min(8, combo + 1);
        comboTimer = 4.2;
        if (score > bestScore) {
          bestScore = Math.floor(score);
          localStorage.setItem(BEST_KEY, String(bestScore));
        }
        burstParticles(nx, ny, "#38e8ff", 14);
        popups.push({ x: nx, y: ny - 14, text: `+${gained}`, color: "#38e8ff", life: 0.9 });
        playTone(440 + combo * 55, 0.14, "sine", 0.08, 660 + combo * 65);
        nodes.splice(i, 1);
        continue;
      }
      if (n.life <= 0) nodes.splice(i, 1);
    }

    // Hazards
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      h.angle += h.speed * dt;
      h.pulse += dt * 6.5;
      h.life -= dt;
      const hr = getRadiusFromNorm(h.radiusNorm);
      const hx = cx + Math.cos(h.angle) * hr;
      const hy = cy + Math.sin(h.angle) * hr;

      const dist = Math.hypot(px - hx, py - hy);
      if (dist < 23 && player.invuln <= 0) {
        integrity -= 1;
        combo = 1;
        comboTimer = 0;
        player.invuln = 1.6;
        shake = 12;
        hitFlash = 0.85;
        burstParticles(hx, hy, "#ff4757", 18);
        popups.push({ x: px, y: py - 18, text: "SHIELD HIT", color: "#ff4757", life: 0.9 });
        playTone(150, 0.28, "sawtooth", 0.09, 65);
        hazards.splice(i, 1);
        if (integrity <= 0) {
          endGame();
          return;
        }
        continue;
      }
      if (h.life <= 0) hazards.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 34 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    // Subtle passive score for surviving
    score += dt * 4 * wave;
    updateHUD();
  }

  // Draw helpers
  function drawStars() {
    // Subtle constellation lines
    ctx.lineWidth = 0.8;
    for (const [a, b] of constellationPairs) {
      ctx.strokeStyle = "rgba(212, 163, 89, 0.11)";
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }

    for (const s of stars) {
      const twinkle = 0.38 + 0.62 * Math.abs(Math.sin(elapsed * s.speed + s.phase));
      const sx = s.x * width;
      const sy = s.y * height;

      ctx.fillStyle = `rgba(${s.tint}, ${twinkle * (s.sparkle ? 0.85 : 0.52)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.sparkle) {
        const len = s.r * (3.2 + twinkle * 2.2);
        ctx.strokeStyle = `rgba(${s.tint}, ${twinkle * 0.48})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx + len, sy);
        ctx.moveTo(sx, sy - len);
        ctx.lineTo(sx, sy + len);
        ctx.stroke();
      }
    }
  }

  function drawGoldenGear(x, y, r, teeth, rotation, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = alpha;

    const outerR = r;
    const rootR = r * 0.88;
    const innerRimR = r * 0.68;
    const hubR = r * 0.22;

    const brassGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, outerR);
    brassGrad.addColorStop(0, "#ffe4a3");
    brassGrad.addColorStop(0.55, "#d4a359");
    brassGrad.addColorStop(1, "#7d5324");

    // Gear teeth silhouette
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.48;
      const a3 = a0 + step * 0.70;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * rootR, Math.sin(a3) * rootR);
    }
    ctx.closePath();
    ctx.strokeStyle = brassGrad;
    ctx.lineWidth = Math.max(1.5, r * 0.045);
    ctx.stroke();

    // Inner rim
    ctx.beginPath();
    ctx.arc(0, 0, innerRimR, 0, Math.PI * 2);
    ctx.strokeStyle = brassGrad;
    ctx.lineWidth = Math.max(1.4, r * 0.035);
    ctx.stroke();

    // Spokes
    const spokes = 6;
    ctx.lineWidth = Math.max(1.4, r * 0.035);
    for (let i = 0; i < spokes; i++) {
      const a = (i * Math.PI * 2) / spokes;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * hubR, Math.sin(a) * hubR);
      ctx.lineTo(Math.cos(a) * innerRimR, Math.sin(a) * innerRimR);
      ctx.stroke();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 22, 36, 0.85)";
    ctx.fill();
    ctx.strokeStyle = brassGrad;
    ctx.lineWidth = Math.max(1.2, r * 0.03);
    ctx.stroke();

    ctx.restore();
  }

  function drawBackgroundGears() {
    for (const g of bgGears) {
      drawGoldenGear(
        cx + g.ox * maxRadius,
        cy + g.oy * maxRadius,
        g.radius * maxRadius,
        g.teeth,
        elapsed * g.speed,
        g.alpha
      );
    }
  }

  function drawOrreryRings() {
    // Soft golden nebula halo around the orrery
    const halo = ctx.createRadialGradient(cx, cy, maxRadius * 0.15, cx, cy, maxRadius * 1.15);
    halo.addColorStop(0, "rgba(212, 163, 89, 0.10)");
    halo.addColorStop(0.55, "rgba(212, 163, 89, 0.04)");
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, maxRadius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Outer brass compass tick marks
    const tickR = maxRadius * 1.03;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(elapsed * 0.03);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const major = i % 4 === 0;
      const len = major ? 12 : 5;
      ctx.strokeStyle = major ? "rgba(245, 211, 147, 0.55)" : "rgba(212, 163, 89, 0.22)";
      ctx.lineWidth = major ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * tickR, Math.sin(a) * tickR);
      ctx.lineTo(Math.cos(a) * (tickR + len), Math.sin(a) * (tickR + len));
      ctx.stroke();
    }
    ctx.restore();

    // Decorative astrolabe cross-arcs
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-elapsed * 0.015);
    ctx.strokeStyle = "rgba(245, 211, 147, 0.12)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, maxRadius * 0.99, maxRadius * 0.42, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, maxRadius * 0.99, maxRadius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Concentric orbital rings
    ringRadii.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = idx % 2 === 0 ? "rgba(245, 211, 147, 0.36)" : "rgba(212, 163, 89, 0.22)";
      ctx.lineWidth = idx === 0 || idx === ringRadii.length - 1 ? 1.7 : 1.15;
      ctx.stroke();
    });
  }

  function drawSolenoidCore() {
    const coreR = Math.max(24, maxRadius * 0.13);
    const activeAttract = attractHeld && !repelHeld;
    const activeRepel = repelHeld && !attractHeld;

    // Magnetic field glow
    let glowColor = "rgba(212, 163, 89, 0.22)";
    if (activeAttract) glowColor = "rgba(56, 232, 255, 0.42)";
    else if (activeRepel) glowColor = "rgba(255, 95, 162, 0.42)";

    const grad = ctx.createRadialGradient(cx, cy, coreR * 0.2, cx, cy, coreR * 2.9);
    grad.addColorStop(0, glowColor);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 2.9, 0, Math.PI * 2);
    ctx.fill();

    // Animated magnetic field arcs when energized
    if (activeAttract || activeRepel) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * (activeAttract ? -1.8 : 1.8));
      ctx.strokeStyle = activeAttract ? "rgba(56, 232, 255, 0.55)" : "rgba(255, 95, 162, 0.55)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        const startA = (i * Math.PI) / 3;
        ctx.arc(0, 0, coreR + 18 + Math.sin(elapsed * 8 + i) * 6, startA, startA + 0.6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Copper coil windings
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fillStyle = "#1a1f2e";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = activeAttract ? "#38e8ff" : activeRepel ? "#ff5fa2" : "#d4a359";
    ctx.stroke();

    // Horizontal coil bands
    ctx.clip();
    for (let y = -coreR; y <= coreR; y += 7) {
      ctx.fillStyle = (Math.floor(y / 7) % 2 === 0) ? "#c86d44" : "#8c4627";
      ctx.fillRect(cx - coreR, cy + y - 2, coreR * 2, 4);
    }
    ctx.restore();

    // Inner bright core
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = activeAttract ? "#38e8ff" : activeRepel ? "#ff5fa2" : "#f5d393";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawBrassMachineAndBeam() {
    const baseW = Math.min(340, maxRadius * 1.18);
    const baseY = cy + maxRadius * 0.90;
    const pivotY = cy - maxRadius * 0.72;
    const beamHalf = Math.min(185, maxRadius * 0.68);

    // Smooth beam tilt driven by active solenoid polarity
    const targetTilt = attractHeld && !repelHeld ? -0.22 : repelHeld && !attractHeld ? 0.22 : Math.sin(elapsed * 1.2) * 0.04;
    if (typeof drawBrassMachineAndBeam.tilt !== "number") drawBrassMachineAndBeam.tilt = 0;
    drawBrassMachineAndBeam.tilt += (targetTilt - drawBrassMachineAndBeam.tilt) * 0.12;
    const tilt = drawBrassMachineAndBeam.tilt;

    // --- Brass Machine Pedestal (bottom behind rings) ---
    ctx.save();
    const pedGrad = ctx.createLinearGradient(cx - baseW / 2, baseY - 26, cx + baseW / 2, baseY + 26);
    pedGrad.addColorStop(0, "#5e3e1b");
    pedGrad.addColorStop(0.5, "#d4a359");
    pedGrad.addColorStop(1, "#5e3e1b");

    // Vertical brass support pillar connecting pedestal to the solenoid core
    ctx.fillStyle = "rgba(212, 163, 89, 0.22)";
    ctx.fillRect(cx - 10, cy, 20, Math.max(0, baseY - cy));
    ctx.strokeStyle = "rgba(245, 211, 147, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - 10, cy, 20, Math.max(0, baseY - cy));

    // Pedestal trapezoid base
    ctx.beginPath();
    ctx.moveTo(cx - baseW * 0.34, baseY - 14);
    ctx.lineTo(cx + baseW * 0.34, baseY - 14);
    ctx.lineTo(cx + baseW * 0.44, baseY + 14);
    ctx.lineTo(cx - baseW * 0.44, baseY + 14);
    ctx.closePath();
    ctx.fillStyle = pedGrad;
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#f5d393";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Brass rivets on pedestal
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx + i * (baseW * 0.095), baseY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffe4a3";
      ctx.fill();
    }
    ctx.restore();

    // --- Overhead Balance Beam & Glowing Crystal ---
    ctx.save();
    // Fulcrum bracket
    ctx.strokeStyle = "rgba(212, 163, 89, 0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, pivotY - 24);
    ctx.lineTo(cx, pivotY);
    ctx.stroke();

    // Tilted brass balance beam
    ctx.translate(cx, pivotY);
    ctx.rotate(tilt);

    const beamGrad = ctx.createLinearGradient(-beamHalf, 0, beamHalf, 0);
    beamGrad.addColorStop(0, "#8c5c26");
    beamGrad.addColorStop(0.5, "#ffe4a3");
    beamGrad.addColorStop(1, "#8c5c26");
    ctx.strokeStyle = beamGrad;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-beamHalf, 0);
    ctx.lineTo(beamHalf, 0);
    ctx.stroke();

    // Beam end weights (hanging brass spheres)
    const activeLeft = attractHeld && !repelHeld;
    const activeRight = repelHeld && !attractHeld;

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(245, 211, 147, 0.55)";
    ctx.beginPath();
    ctx.moveTo(-beamHalf, 0);
    ctx.lineTo(-beamHalf, 22);
    ctx.moveTo(beamHalf, 0);
    ctx.lineTo(beamHalf, 22);
    ctx.stroke();

    // Left weight (cyan attract coil)
    ctx.beginPath();
    ctx.arc(-beamHalf, 26, 8, 0, Math.PI * 2);
    ctx.fillStyle = activeLeft ? "#38e8ff" : "#c86d44";
    ctx.shadowColor = activeLeft ? "#38e8ff" : "transparent";
    ctx.shadowBlur = activeLeft ? 16 : 0;
    ctx.fill();

    // Right weight (magenta repel coil)
    ctx.beginPath();
    ctx.arc(beamHalf, 26, 8, 0, Math.PI * 2);
    ctx.fillStyle = activeRight ? "#ff5fa2" : "#c86d44";
    ctx.shadowColor = activeRight ? "#ff5fa2" : "transparent";
    ctx.shadowBlur = activeRight ? 16 : 0;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Fulcrum pivot nut
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe4a3";
    ctx.fill();
    ctx.strokeStyle = "#5e3e1b";
    ctx.lineWidth = 2;
    ctx.stroke();

    // --- Smoothly Sliding Harmonic Crystal on the Balance Beam ---
    const maxSlide = beamHalf * 0.76;
    const cfg = LEVELS[selectedLevel] || LEVELS[1];
    const dualLane = cfg.lanes === 2 && state === "playing";
    const laneBias = dualLane ? (puzzleProgress >= puzzleSeq.length ? maxSlide * 0.35 : -maxSlide * 0.35) : 0;
    const targetSlide = attractHeld && !repelHeld
      ? -maxSlide
      : repelHeld && !attractHeld
      ? maxSlide
      : laneBias + Math.sin(elapsed * (dualLane ? 1.6 : 0.9)) * (maxSlide * 0.24);

    if (typeof drawBrassMachineAndBeam.crystalX !== "number") {
      drawBrassMachineAndBeam.crystalX = 0;
      drawBrassMachineAndBeam.crystalVel = 0;
    }
    // Spring-damped smooth motion along the beam with safe end-stop bumpers
    const springForce = (targetSlide - drawBrassMachineAndBeam.crystalX) * 6.5;
    drawBrassMachineAndBeam.crystalVel = (drawBrassMachineAndBeam.crystalVel + springForce * 0.016) * 0.86;
    drawBrassMachineAndBeam.crystalX += drawBrassMachineAndBeam.crystalVel;
    if (state === "playing") playCrystalMoveSound(drawBrassMachineAndBeam.crystalVel);

    // Prevent the crystal from falling off either end of the beam
    let hitStop = false;
    if (drawBrassMachineAndBeam.crystalX < -maxSlide) {
      drawBrassMachineAndBeam.crystalX = -maxSlide;
      drawBrassMachineAndBeam.crystalVel = Math.abs(drawBrassMachineAndBeam.crystalVel) * 0.35;
      hitStop = true;
    } else if (drawBrassMachineAndBeam.crystalX > maxSlide) {
      drawBrassMachineAndBeam.crystalX = maxSlide;
      drawBrassMachineAndBeam.crystalVel = -Math.abs(drawBrassMachineAndBeam.crystalVel) * 0.35;
      hitStop = true;
    }

    // Update live Crystal Balance Indicator in HUD
    if (balancePipEl && balanceStatusEl) {
      const norm = drawBrassMachineAndBeam.crystalX / maxSlide; // -1..1
      const pct = 50 + norm * 42;
      balancePipEl.style.left = `${pct.toFixed(1)}%`;
      if (hitStop) {
        balanceStatusEl.textContent = "SAFE STOP";
      } else if (Math.abs(norm) < 0.16) {
        balanceStatusEl.textContent = "BALANCED";
      } else {
        balanceStatusEl.textContent = norm < 0 ? "LEFT" : "RIGHT";
      }
    }

    // Brass safety end-stop bumpers on the balance beam
    ctx.fillStyle = "#ffe4a3";
    ctx.strokeStyle = "#5e3e1b";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-maxSlide - 10, -14, 6, 16);
    ctx.strokeRect(-maxSlide - 10, -14, 6, 16);
    ctx.fillRect(maxSlide + 4, -14, 6, 16);
    ctx.strokeRect(maxSlide + 4, -14, 6, 16);

    const cxLocal = drawBrassMachineAndBeam.crystalX;
    const bob = Math.sin(elapsed * 3.0) * 2.5;
    const cryY = -20 + bob;
    const cryColor = attractHeld && !repelHeld ? "#38e8ff" : repelHeld && !attractHeld ? "#ff5fa2" : "#7bf5ff";

    // Soft glow on the beam directly beneath the crystal
    const railGlow = ctx.createRadialGradient(cxLocal, 0, 1, cxLocal, 0, 26);
    railGlow.addColorStop(0, cryColor);
    railGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = railGlow;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(cxLocal, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.translate(cxLocal, cryY);
    ctx.shadowColor = cryColor;
    ctx.shadowBlur = 22;

    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, -3);
    ctx.lineTo(7, 13);
    ctx.lineTo(0, 18);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-11, -3);
    ctx.closePath();

    const cGrad = ctx.createLinearGradient(-10, -16, 10, 16);
    cGrad.addColorStop(0, "#ffffff");
    cGrad.addColorStop(0.45, cryColor);
    cGrad.addColorStop(1, "#1c4b6e");
    ctx.fillStyle = cGrad;
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Inner facet highlight
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    ctx.moveTo(-11, -3);
    ctx.lineTo(11, -3);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      const sx = (Math.random() - 0.5) * shake;
      const sy = (Math.random() - 0.5) * shake;
      ctx.translate(sx, sy);
    }

    // Background clear
    ctx.clearRect(-20, -20, width + 40, height + 40);
    drawStars();
    drawBackgroundGears();
    drawBrassMachineAndBeam();
    drawOrreryRings();

    // Pulse wave
    if (pulseWave) {
      ctx.beginPath();
      ctx.arc(cx, cy, pulseWave.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(166, 255, 203, ${pulseWave.alpha * 0.85})`;
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    drawSolenoidCore();

    // Harmonic nodes
    for (const n of nodes) {
      const nr = getRadiusFromNorm(n.radiusNorm);
      const nx = cx + Math.cos(n.angle) * nr;
      const ny = cy + Math.sin(n.angle) * nr;
      const s = 8 + Math.sin(n.pulse) * 2.2;

      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(n.pulse * 0.4);
      ctx.shadowColor = "#38e8ff";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#38e8ff";
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e8fdff";
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Hazards
    for (const h of hazards) {
      const hr = getRadiusFromNorm(h.radiusNorm);
      const hx = cx + Math.cos(h.angle) * hr;
      const hy = cy + Math.sin(h.angle) * hr;
      const r = 10 + Math.sin(h.pulse) * 1.8;

      ctx.save();
      ctx.translate(hx, hy);
      ctx.shadowColor = "#ff4757";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ff4757";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffd1d6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(r * 0.6, 0);
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(0, r * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    // Player trail
    for (let i = 0; i < player.trail.length; i++) {
      const t = player.trail[i];
      const frac = i / player.trail.length;
      ctx.fillStyle = `rgba(245, 211, 147, ${t.alpha * frac * 0.45})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4 + frac * 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player orb
    const pr = getRadiusFromNorm(player.radiusNorm);
    const px = cx + Math.cos(player.angle) * pr;
    const py = cy + Math.sin(player.angle) * pr;

    if (!(player.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0)) {
      ctx.save();
      ctx.shadowColor = "#f5d393";
      ctx.shadowBlur = 20;
      const pGrad = ctx.createRadialGradient(px - 3, py - 3, 2, px, py, 13);
      pGrad.addColorStop(0, "#ffffff");
      pGrad.addColorStop(0.5, "#f5d393");
      pGrad.addColorStop(1, "#c86d44");
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Popups
    ctx.textAlign = "center";
    ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    // Hit flash
    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 71, 87, ${hitFlash * 0.22})`;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  // Main loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Initialize
  computeRingRadii();
  bestEl.textContent = String(bestScore);
  updateHUD();
  requestAnimationFrame(loop);
})();
