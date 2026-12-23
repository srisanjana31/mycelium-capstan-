(() => {
  const canvas = document.getElementById("bg-canvas");
  const ctx = canvas.getContext("2d");

  // Low-res pixel-art buffer for crisp retro aesthetic
  const PIXEL_SCALE = 3;
  let width = 0;
  let height = 0;
  let time = 0;

  // Scene entities
  const mushrooms = [];
  const spores = [];
  const tendrils = [];
  const lightShafts = [];

  const PALETTES = [
    { cap: "#38f6d2", glow: "rgba(56, 246, 210, 0.28)", stem: "#1a3c4a" },
    { cap: "#b565ff", glow: "rgba(181, 101, 255, 0.28)", stem: "#2b2045" },
    { cap: "#f5b841", glow: "rgba(245, 184, 65, 0.24)", stem: "#3b2c1d" },
  ];

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function initScene() {
    width = Math.max(240, Math.floor(window.innerWidth / PIXEL_SCALE));
    height = Math.max(160, Math.floor(window.innerHeight / PIXEL_SCALE));
    canvas.width = width;
    canvas.height = height;

    mushrooms.length = 0;
    spores.length = 0;
    tendrils.length = 0;
    lightShafts.length = 0;

    // Generate glowing mushrooms along the cavern floor
    const mushCount = Math.floor(width / 22);
    for (let i = 0; i < mushCount; i++) {
      const palette = PALETTES[i % PALETTES.length];
      mushrooms.push({
        x: Math.floor((i + 0.5) * (width / mushCount) + rand(-8, 8)),
        y: height - Math.floor(rand(10, 26)),
        stemH: Math.floor(rand(10, 26)),
        capW: Math.floor(rand(10, 20)),
        capH: Math.floor(rand(5, 9)),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.8, 1.6),
        palette,
      });
    }

    // Drifting bioluminescent spores
    const sporeCount = Math.floor((width * height) / 950);
    for (let i = 0; i < sporeCount; i++) {
      const palette = PALETTES[Math.floor(rand(0, PALETTES.length))];
      spores.push({
        x: rand(0, width),
        y: rand(0, height),
        vy: -rand(4, 11),
        vx: rand(-3, 3),
        phase: rand(0, Math.PI * 2),
        color: palette.cap,
        size: Math.random() > 0.8 ? 2 : 1,
      });
    }

    // Hanging mycelium tendrils from cavern ceiling
    const tendrilCount = Math.floor(width / 28);
    for (let i = 0; i < tendrilCount; i++) {
      tendrils.push({
        x: Math.floor(rand(8, width - 8)),
        len: Math.floor(rand(18, 52)),
        phase: rand(0, Math.PI * 2),
        hasBulb: Math.random() > 0.35,
        color: i % 2 === 0 ? "#38f6d2" : "#b565ff",
      });
    }

    // Mysterious diagonal light shafts
    for (let i = 0; i < 3; i++) {
      lightShafts.push({
        x: width * (0.2 + i * 0.3),
        w: rand(24, 42),
        phase: rand(0, Math.PI * 2),
      });
    }
  }

  function drawCavernBackdrop() {
    // Deep underground gradient
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#05070e");
    grad.addColorStop(0.55, "#0a1122");
    grad.addColorStop(1, "#0d1b2a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle volumetric light shafts
    for (const shaft of lightShafts) {
      const alpha = 0.035 + 0.02 * Math.sin(time * 0.5 + shaft.phase);
      ctx.fillStyle = `rgba(56, 246, 210, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(shaft.x, 0);
      ctx.lineTo(shaft.x + shaft.w, 0);
      ctx.lineTo(shaft.x + shaft.w + 35, height);
      ctx.lineTo(shaft.x + 15, height);
      ctx.closePath();
      ctx.fill();
    }

    // Distant stalagmite / fungal silhouette layer
    ctx.fillStyle = "#080e1c";
    for (let x = 0; x < width; x += 6) {
      const h = 26 + Math.floor(Math.sin(x * 0.06) * 10 + Math.cos(x * 0.14) * 6);
      ctx.fillRect(x, height - h, 6, h);
    }

    // Cavern ceiling jagged rock
    ctx.fillStyle = "#04060c";
    for (let x = 0; x < width; x += 5) {
      const h = 8 + Math.floor(Math.sin(x * 0.09 + 1.2) * 5 + Math.cos(x * 0.2) * 3);
      ctx.fillRect(x, 0, 5, h);
    }
  }

  function drawTendrils() {
    for (const t of tendrils) {
      const sway = Math.round(Math.sin(time * 0.9 + t.phase) * 2);
      ctx.fillStyle = "#16243b";
      for (let y = 0; y < t.len; y += 2) {
        const offset = Math.round((y / t.len) * sway);
        ctx.fillRect(t.x + offset, y, 1, 2);
      }
      if (t.hasBulb) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 2 + t.phase);
        ctx.fillStyle = t.color;
        ctx.globalAlpha = pulse;
        ctx.fillRect(t.x + sway - 1, t.len, 2, 2);
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawMushrooms() {
    for (const m of mushrooms) {
      const pulse = 0.65 + 0.35 * Math.sin(time * m.speed + m.phase);
      const capY = m.y - m.stemH;

      // Soft pixel aura
      ctx.fillStyle = m.palette.glow;
      ctx.globalAlpha = pulse * 0.85;
      ctx.fillRect(
        m.x - Math.floor(m.capW * 0.8),
        capY - m.capH - 3,
        Math.floor(m.capW * 1.6),
        m.capH + 8
      );
      ctx.globalAlpha = 1;

      // Stem
      ctx.fillStyle = m.palette.stem;
      ctx.fillRect(m.x - 1, capY, 3, m.stemH);

      // Pixel-art mushroom cap (stepped dome)
      ctx.fillStyle = m.palette.cap;
      const halfW = Math.floor(m.capW / 2);
      ctx.fillRect(m.x - halfW, capY - 2, m.capW, 3);
      ctx.fillRect(m.x - halfW + 2, capY - 4, m.capW - 4, 2);
      if (m.capW >= 14) {
        ctx.fillRect(m.x - halfW + 4, capY - 5, m.capW - 8, 1);
      }

      // Glowing spots on cap
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.4 + 0.4 * pulse;
      ctx.fillRect(m.x - halfW + 3, capY - 3, 2, 1);
      ctx.fillRect(m.x + 1, capY - 2, 1, 1);
      ctx.globalAlpha = 1;
    }
  }

  function drawSpores(dt) {
    for (const s of spores) {
      s.y += s.vy * dt;
      s.x += (s.vx + Math.sin(time * 1.5 + s.phase) * 2.5) * dt;

      if (s.y < -4) {
        s.y = height + 4;
        s.x = rand(0, width);
      }
      if (s.x < -4) s.x = width + 4;
      if (s.x > width + 4) s.x = -4;

      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 2 + s.phase));
      ctx.fillStyle = s.color;
      ctx.globalAlpha = twinkle;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawForegroundFloor() {
    ctx.fillStyle = "#060913";
    ctx.fillRect(0, height - 10, width, 10);
    ctx.fillStyle = "#101b2e";
    for (let x = 0; x < width; x += 4) {
      if ((x * 7) % 5 === 0) {
        ctx.fillRect(x, height - 11, 3, 1);
      }
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    time += dt;

    drawCavernBackdrop();
    drawTendrils();
    drawMushrooms();
    drawSpores(dt);
    drawForegroundFloor();

    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", initScene);
  initScene();
  requestAnimationFrame(loop);

  // Subtle Web Audio UI Synth (optional, toggleable)
  let audioCtx = null;
  let sfxEnabled = true;
  const audioBtn = document.getElementById("btn-audio");

  function playTone(freq, duration = 0.06, type = "triangle") {
    if (!sfxEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.045, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  audioBtn.addEventListener("click", () => {
    sfxEnabled = !sfxEnabled;
    audioBtn.textContent = sfxEnabled ? "SFX: ON" : "SFX: OFF";
    audioBtn.setAttribute("aria-pressed", String(!sfxEnabled));
    if (sfxEnabled) playTone(520, 0.07);
  });

  // Modal & Button Interactions
  const toast = document.getElementById("launch-toast");
  const toastMessage = document.getElementById("toast-message");
  let toastTimer = null;

  function showToast(msg) {
    toastMessage.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2800);
  }

  function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
      modal.hidden = false;
      playTone(440, 0.08);
    }
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
      modal.hidden = true;
      playTone(300, 0.06);
    }
  }

  document.getElementById("btn-play").addEventListener("click", () => {
    playTone(660, 0.12, "square");
    if (window.MyceliumGame) {
      window.MyceliumGame.start(1);
    } else {
      showToast("Descending into Depth 01: THE FIRST ANCHOR...");
    }
  });

  document.getElementById("btn-how-to-play").addEventListener("click", () => {
    openModal("modal-how-to-play");
  });

  document.getElementById("btn-level-select").addEventListener("click", () => {
    openModal("modal-level-select");
  });

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close")));
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) {
        closeModal(backdrop.id);
      }
    });
  });

  document.querySelectorAll(".level-card:not(:disabled)").forEach((card) => {
    card.addEventListener("click", () => {
      const levelNum = Number(card.getAttribute("data-level"));
      const levelName = card.querySelector(".level-name").textContent;
      playTone(620, 0.1, "square");
      closeModal("modal-level-select");
      showToast(`Selected Depth 0${levelNum}: ${levelName}`);
      if (window.MyceliumGame) {
        window.MyceliumGame.start(levelNum);
      }
    });
  });

  document.querySelectorAll(".menu-btn, .level-card:not(:disabled)").forEach((el) => {
    el.addEventListener("mouseenter", () => playTone(360, 0.03));
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-backdrop:not([hidden])").forEach((m) => {
        closeModal(m.id);
      });
    }
  });
})();
