(() => {
  class GameAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.ambientOsc = null;
      this.ambientGain = null;
    }

    ensureCtx() {
      if (!this.enabled) return null;
      try {
        if (!this.ctx) {
          this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume();
        }
        return this.ctx;
      } catch {
        return null;
      }
    }

    playTone(freq, duration = 0.08, type = "triangle", volume = 0.05, slideTo = null) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      }
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    }

    startAmbience() {
      const ctx = this.ensureCtx();
      if (!ctx || this.ambientOsc) return;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 55;
      filter.type = "lowpass";
      filter.frequency.value = 140;
      gain.gain.value = 0.025;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.ambientOsc = osc;
      this.ambientGain = gain;
    }

    stopAmbience() {
      if (this.ambientOsc) {
        try {
          this.ambientOsc.stop();
        } catch {}
        this.ambientOsc = null;
        this.ambientGain = null;
      }
    }

    setEnabled(enabled) {
      this.enabled = enabled;
      if (!enabled) this.stopAmbience();
    }

    playMove() {
      this.playTone(210, 0.09, "sine", 0.04, 260);
    }

    playRotate() {
      this.playTone(320, 0.06, "square", 0.035, 420);
    }

    playChainLink() {
      this.playTone(523.25, 0.14, "triangle", 0.05, 659.25);
    }

    playBlocked() {
      this.playTone(130, 0.12, "sawtooth", 0.04, 95);
    }

    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.18, "triangle", 0.055), i * 85);
      });
    }

  const TILE = {
    VOID: ".",
    PATH: "~",
    OBSTACLE: "#",
    SPORE_DEAD_END: "X",
    BARRIER_RED: "1",
    BARRIER_AMBER: "2",
    BARRIER_CYAN: "3",
    ANCHOR: "A",
    CAPSTAN: "C",
    BARRIER_OPEN: "O",
    BARGE_START: "B",
    DESTINATION: "D",
  };

  const BARRIER_PHASES = [
    { name: "RED", tile: TILE.BARRIER_RED, color: "#ff5c7a" },
    { name: "AMBER", tile: TILE.BARRIER_AMBER, color: "#f5b841" },
    { name: "CYAN", tile: TILE.BARRIER_CYAN, color: "#38f6d2" },
  ];

  const LEVELS = {
    1: {
      depth: "DEPTH 01",
      name: "THE FIRST ANCHOR",
      maxMoves: 25,
      hint: "Tutorial: Move (WASD/Arrows) to Capstan (C), press R/Space to align with Anchor (A), E/Enter to haul, and avoid Spore Dead-Ends (X)!",
      grid: [
        "............",
        ".B~~C~~A~~D.",
        ".~#~~~~~~#~.",
        ".~~~A~~X~~~.",
        ".~~~~#~~~~~.",
        "............",
      ],
    },
    2: {
      depth: "DEPTH 02",
      name: "THE SPLIT CURRENTS",
      maxMoves: 40,
      hint: "Dual-Lane Puzzle: Press TAB or click a barge to switch. Align both Capstans (C) and time Red/Amber/Cyan barriers to dock both barges!",
      grid: [
        "............",
        ".B~1C~~A~3D.",
        ".~#~~X~~~#~.",
        ".~A~~2~~C~A.",
        ".~X~~~#~~~~.",
        ".B~3~C~A~1D.",
        "............",
      ],
    },
    3: {
      depth: "DEPTH 03",
      name: "The Mycelial Loom",
      grid: [
        "............",
        ".B~A~1#~~3D.",
        ".~~~C~~~X~~.",
        ".~#~2~A~~~~.",
        ".~~~#~~~C~#.",
        ".~A~~~X~~~~.",
        "............",
      ],
    },
  };

  const DIRS = [
    { name: "N", dr: -1, dc: 0 },
    { name: "E", dr: 0, dc: 1 },
    { name: "S", dr: 1, dc: 0 },
    { name: "W", dr: 0, dc: -1 },
  ];

  class HyphaeNetwork {
    constructor(grid) {
      this.grid = grid;
      this.capstans = new Map();
      this.initCapstans();
    }

    key(r, c) {
      return `${r},${c}`;
    }

    initCapstans() {
      for (let r = 0; r < this.grid.length; r++) {
        for (let c = 0; c < this.grid[r].length; c++) {
          if (this.grid[r][c] === TILE.CAPSTAN) {
            const allowedDirs = this.computeAllowedDirs(r, c);
            this.capstans.set(this.key(r, c), {
              r,
              c,
              dirIndex: allowedDirs[0] ?? 1,
              allowedDirs,
            });
          }
        }
      }
    }

    computeAllowedDirs(r, c) {
      const valid = [];
      for (let i = 0; i < DIRS.length; i++) {
        const nr = r + DIRS[i].dr;
        const nc = c + DIRS[i].dc;
        const ch = this.grid[nr]?.[nc];
        if (ch && ch !== TILE.VOID && ch !== TILE.OBSTACLE && ch !== TILE.SPORE_DEAD_END) {
          valid.push(i);
        }
      }
      return valid.length > 0 ? valid : [0, 1, 2, 3];
    }

    getCapstan(r, c) {
      return this.capstans.get(this.key(r, c)) || null;
    }

    rotateCapstan(r, c) {
      const cap = this.getCapstan(r, c);
      if (!cap || cap.allowedDirs.length <= 1) return null;
      const idx = cap.allowedDirs.indexOf(cap.dirIndex);
      cap.dirIndex = cap.allowedDirs[(idx + 1) % cap.allowedDirs.length];
      return cap;
    }

    getChain(cap) {
      const dir = DIRS[cap.dirIndex];
      const cells = [];
      let r = cap.r + dir.dr;
      let c = cap.c + dir.dc;
      let connectedAnchor = null;

      while (r >= 0 && r < this.grid.length && c >= 0 && c < this.grid[0].length) {
        const ch = this.grid[r][c];
        if (
          ch === TILE.VOID ||
          ch === TILE.OBSTACLE ||
          ch === TILE.SPORE_DEAD_END ||
          (isBarrierTile(ch) && !isBarrierOpen(ch))
        ) {
          break;
        }
        cells.push({ r, c });
        if (ch === TILE.ANCHOR || ch === TILE.DESTINATION) {
          connectedAnchor = { r, c, type: ch };
          break;
        }
        r += dir.dr;
        c += dir.dc;
      }
      return { cells, connectedAnchor };
    }

    getNetworkStatus() {
      const connectedAnchors = new Set();
      let linkedCapstans = 0;
      let totalAnchors = 0;

      for (let r = 0; r < this.grid.length; r++) {
        for (let c = 0; c < this.grid[r].length; c++) {
          if (this.grid[r][c] === TILE.ANCHOR) totalAnchors++;
        }
      }

      for (const cap of this.capstans.values()) {
        const { connectedAnchor } = this.getChain(cap);
        if (connectedAnchor) {
          linkedCapstans++;
          if (connectedAnchor.type === TILE.ANCHOR) {
            connectedAnchors.add(this.key(connectedAnchor.r, connectedAnchor.c));
          }
        }
      }

      return {
        connectedAnchors,
        totalAnchors,
        linkedCapstans,
        totalCapstans: this.capstans.size,
        isNetworkValid:
          this.capstans.size > 0 && linkedCapstans === this.capstans.size,
      };
    if (hudBarrierStatus) {
      const phase = BARRIER_PHASES[barrierPhaseIndex];
      hudBarrierStatus.textContent = phase.name;
      hudBarrierStatus.style.color = phase.color;
    }
  }
  class GridRenderer {
    constructor(canvas, tileSize = 48) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.tileSize = tileSize;
    }

    resizeForGrid(rows, cols) {
      this.canvas.width = cols * this.tileSize;
      this.canvas.height = rows * this.tileSize;
    }

    render(grid, time, barges, activeBargeIndex, hoverTile, selectedTile, network) {
      const ctx = this.ctx;
      const s = this.tileSize;
      const rows = grid.length;
      const cols = grid[0].length;

      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ch = grid[r][c];
          const x = c * s;
          const y = r * s;
          this.drawBaseTile(ctx, ch, x, y, s, time, r, c);
          this.drawObject(ctx, ch, x, y, s, time);
        }
      }

      if (network) {
        this.drawHyphaeChains(ctx, network, s, time);
      }

      if (hoverTile) {
        this.drawTileHighlight(ctx, grid, hoverTile, s, time, false);
      }
      if (selectedTile) {
        this.drawTileHighlight(ctx, grid, selectedTile, s, time, true);
      }

      if (Array.isArray(barges)) {
        barges.forEach((b, idx) => {
          this.drawBarge(ctx, b.renderPos.c * s, b.renderPos.r * s, s, time, idx === activeBargeIndex);
        });
      }
    }

    drawHyphaeChains(ctx, network, s, time) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 4);
      const status = network.getNetworkStatus();

      // Highlight connected vs disconnected anchors
      for (let r = 0; r < network.grid.length; r++) {
        for (let c = 0; c < network.grid[r].length; c++) {
          if (network.grid[r][c] === TILE.ANCHOR) {
            const isLinked = status.connectedAnchors.has(network.key(r, c));
            ctx.save();
            ctx.strokeStyle = isLinked
              ? `rgba(56, 246, 210, ${0.9 * pulse})`
              : "rgba(181, 101, 255, 0.45)";
            ctx.lineWidth = isLinked ? 2.5 : 1.5;
            ctx.strokeRect(c * s + 6, r * s + 6, s - 12, s - 12);
            ctx.restore();
          }
        }
      }

      for (const cap of network.capstans.values()) {
        const { cells, connectedAnchor } = network.getChain(cap);
        const startX = cap.c * s + s / 2;
        const startY = cap.r * s + s / 2;

        if (cells.length > 0) {
          const last = cells[cells.length - 1];
          const endX = last.c * s + s / 2;
          const endY = last.r * s + s / 2;

          ctx.save();
          ctx.strokeStyle = connectedAnchor
            ? `rgba(56, 246, 210, ${0.88 * pulse})`
            : `rgba(255, 92, 122, ${0.65 * pulse})`;
          ctx.lineWidth = connectedAnchor ? 3 : 2;
          ctx.setLineDash([6, 4]);
          ctx.lineDashOffset = -time * 18;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.stroke();
          ctx.restore();
        }

        // Direction indicator on capstan
        const dir = DIRS[cap.dirIndex];
        ctx.fillStyle = connectedAnchor ? "#38f6d2" : "#ff5c7a";
        ctx.fillRect(
          startX + dir.dc * 12 - 3,
          startY + dir.dr * 12 - 3,
          6,
          6
        );
      }
    }

    drawTileHighlight(ctx, grid, tile, s, time, isSelected) {
      const { r, c } = tile;
      const ch = grid[r]?.[c];
      if (!ch) return;

      const x = c * s;
      const y = r * s;
      const isInteractive =
        ch === TILE.ANCHOR || ch === TILE.CAPSTAN || ch === TILE.DESTINATION;
      const isBlocked =
        ch === TILE.VOID || ch === TILE.OBSTACLE || ch === TILE.SPORE_DEAD_END;

      const pulse = 0.7 + 0.3 * Math.sin(time * 5);
      ctx.save();
      if (isSelected) {
        ctx.strokeStyle = `rgba(245, 184, 65, ${pulse})`;
        ctx.lineWidth = 2.5;
      } else if (isInteractive) {
        ctx.strokeStyle = `rgba(56, 246, 210, ${pulse})`;
        ctx.lineWidth = 2;
      } else if (isBlocked) {
        ctx.strokeStyle = "rgba(255, 92, 122, 0.45)";
        ctx.lineWidth = 1.5;
      } else {
        ctx.strokeStyle = "rgba(56, 246, 210, 0.4)";
        ctx.lineWidth = 1.5;
      }
      ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
      ctx.restore();
    }

    drawBaseTile(ctx, ch, x, y, s, time, r, c) {
      if (ch === TILE.VOID) {
        ctx.fillStyle = "#060913";
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = "#0b1120";
        if ((r + c) % 2 === 0) {
          ctx.fillRect(x + 6, y + 6, 4, 4);
        }
        return;
      }

      // Navigable subterranean fungal channel / path
      ctx.fillStyle = "#0e2439";
      ctx.fillRect(x, y, s, s);

      // Subtle animated water/mycelium ripple
      const ripple = Math.sin(time * 2 + r * 0.8 + c * 0.6);
      ctx.fillStyle = ripple > 0.2 ? "rgba(56, 246, 210, 0.12)" : "rgba(56, 246, 210, 0.05)";
      ctx.fillRect(x + 6, y + Math.floor(s * 0.45), s - 12, 3);

      // Animated shifting current indicator
      const current = getTileCurrent(r, c);
      if (current) {
        const flow = ((time * 18) % 12) - 6;
        ctx.fillStyle = "rgba(56, 246, 210, 0.38)";
        ctx.fillRect(
          x + s / 2 + current.dc * flow - 3,
          y + s / 2 + current.dr * flow - 3,
          6,
          6
        );
      }

      // Crisp grid border
      ctx.strokeStyle = "rgba(56, 246, 210, 0.12)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }

    drawObject(ctx, ch, x, y, s, time) {
      const cx = x + s / 2;
      const cy = y + s / 2;

      if (ch === TILE.OBSTACLE) {
        // Rocky outcrop + glowing fungal cluster
        ctx.fillStyle = "#1b1629";
        ctx.fillRect(x + 6, y + 10, s - 12, s - 14);
        ctx.fillStyle = "#2b233f";
        ctx.fillRect(x + 10, y + 12, s - 20, s - 20);
        // Small bioluminescent mushroom cap on obstacle
        ctx.fillStyle = "#b565ff";
        ctx.fillRect(cx - 7, cy - 8, 14, 5);
        ctx.fillRect(cx - 5, cy - 11, 10, 3);
      } else if (ch === TILE.SPORE_DEAD_END) {
        // Dormant spore dead-end pod with pulsing warning aura
        const pulse = 0.55 + 0.45 * Math.sin(time * 2.8);
        ctx.fillStyle = `rgba(255, 92, 122, ${0.22 * pulse})`;
        ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
        ctx.fillStyle = "#2a1222";
        ctx.fillRect(x + 9, y + 11, s - 18, s - 18);
        ctx.fillStyle = "#ff5c7a";
        ctx.fillRect(cx - 5, cy - 6, 10, 6);
        ctx.fillRect(cx - 3, cy - 9, 6, 3);
        ctx.fillStyle = `rgba(255, 180, 195, ${pulse})`;
        ctx.fillRect(cx - 2, cy - 4, 2, 2);
      } else if (isBarrierTile(ch)) {
        const phase = BARRIER_PHASES.find((p) => p.tile === ch);
        const open = isBarrierOpen(ch);
        ctx.save();
        ctx.strokeStyle = phase.color;
        ctx.lineWidth = open ? 1.5 : 3;
        if (open) {
          ctx.globalAlpha = 0.28;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(x + 6, y + 6, s - 12, s - 12);
        } else {
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = phase.color;
          ctx.fillRect(x + 8, y + 8, s - 16, s - 16);
          ctx.globalAlpha = 1;
          ctx.strokeRect(x + 6, y + 6, s - 12, s - 12);
        }
        ctx.restore();
      } else if (ch === TILE.ANCHOR) {
        const pulse = 0.65 + 0.35 * Math.sin(time * 3);
        ctx.fillStyle = `rgba(181, 101, 255, ${0.22 * pulse})`;
        ctx.fillRect(x + 8, y + 8, s - 16, s - 16);
        ctx.fillStyle = "#b565ff";
        ctx.fillRect(cx - 5, cy - 5, 10, 10);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(cx - 2, cy - 2, 4, 4);
      } else if (ch === TILE.CAPSTAN) {
        // Rotating capstan winch
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * 0.8);
        ctx.fillStyle = "#f5b841";
        ctx.fillRect(-10, -2, 20, 4);
        ctx.fillRect(-2, -10, 4, 20);
        ctx.restore();
        ctx.fillStyle = "#3b2c1d";
        ctx.fillRect(cx - 5, cy - 5, 10, 10);
        ctx.fillStyle = "#f5b841";
        ctx.fillRect(cx - 2, cy - 2, 4, 4);
      } else if (ch === TILE.DESTINATION) {
        const pulse = 0.6 + 0.4 * Math.sin(time * 2.5);
        ctx.fillStyle = `rgba(77, 245, 155, ${0.25 * pulse})`;
        ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
        ctx.strokeStyle = "#4df59b";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 8, y + 8, s - 16, s - 16);
        ctx.fillStyle = "#4df59b";
        ctx.fillRect(cx - 4, cy - 4, 8, 8);
      }
    }

    drawBarge(ctx, x, y, s, time, isActive = true) {
      const bob = Math.sin(time * 3) * 2;
      if (isActive) {
        ctx.strokeStyle = "rgba(56, 246, 210, 0.75)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 9 + bob, s - 10, s - 16);
      }
      ctx.fillStyle = "#173c4d";
      ctx.fillRect(x + 8, y + 12 + bob, s - 16, s - 22);
      ctx.fillStyle = isActive ? "#38f6d2" : "#28a894";
      ctx.fillRect(x + 12, y + 15 + bob, s - 24, s - 28);
      // Spore lantern core
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + s / 2 - 3, y + s / 2 - 3 + bob, 6, 6);
    }
  }

  const gameView = document.getElementById("game-view");
  const mainMenu = document.getElementById("main-menu");
  const gameCanvas = document.getElementById("game-canvas");
  const hudDepth = document.getElementById("hud-depth");
  const hudLevelName = document.getElementById("hud-level-name");
  const hudHint = document.getElementById("hud-hint");
  const hudMoves = document.getElementById("hud-moves");
  const hudObjective = document.getElementById("hud-objective");
  const hudBargeStatus = document.getElementById("hud-barge-status");
  const hudCapstanStatus = document.getElementById("hud-capstan-status");
  const hudBarrierStatus = document.getElementById("hud-barrier-status");
  const pauseOverlay = document.getElementById("pause-overlay");
  const victoryOverlay = document.getElementById("victory-overlay");
  const victorySubtitle = document.getElementById("victory-subtitle");
  const victoryMoves = document.getElementById("victory-moves");
  const btnVictoryNext = document.getElementById("btn-victory-next");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const gameoverReason = document.getElementById("gameover-reason");
  const gameoverMoves = document.getElementById("gameover-moves");
  const btnPause = document.getElementById("btn-pause");
  const btnHudAudio = document.getElementById("btn-hud-audio");

  const renderer = new GridRenderer(gameCanvas, 48);
  let currentLevelId = 1;
  let currentGrid = [];
  let hyphaeNetwork = null;
  let barges = [];
  let activeBargeIndex = 0;
  let bargePos = null;
  let bargeRenderPos = null;
  let hoverTile = null;
  let selectedTile = null;
  let moveCount = 0;
  let isPaused = false;
  let isComplete = false;
  let isHauling = false;
  let haulQueue = [];
  let haulTimer = 0;
  let currentShiftPhase = 0;
  let currentShiftTimer = 0;
  let barrierPhaseIndex = 0;
  let barrierTimer = 0;
  let rafId = null;

  function isBarrierTile(ch) {
    return (
      ch === TILE.BARRIER_RED ||
      ch === TILE.BARRIER_AMBER ||
      ch === TILE.BARRIER_CYAN
    );
  }

  function isBarrierOpen(ch) {
    return BARRIER_PHASES[barrierPhaseIndex].tile === ch;
  }
  let startTime = performance.now();

  function isWalkable(r, c) {
    if (r < 0 || r >= currentGrid.length || c < 0 || c >= currentGrid[0].length) {
      return false;
    }
    const ch = currentGrid[r][c];
    if (isBarrierTile(ch)) return isBarrierOpen(ch);
    return ch !== TILE.VOID && ch !== TILE.OBSTACLE && ch !== TILE.SPORE_DEAD_END;
  }

  function isInteractive(r, c) {
    const ch = currentGrid[r]?.[c];
    return ch === TILE.ANCHOR || ch === TILE.CAPSTAN || ch === TILE.DESTINATION;
  }

  function updateHudStatuses() {
    const level = LEVELS[currentLevelId] || LEVELS[1];
    const maxMoves = level.maxMoves || 35;
    hudMoves.textContent = `${moveCount}/${maxMoves}`;
    if (!bargePos) return;
    const tile = currentGrid[bargePos.r]?.[bargePos.c];
    const dockedCount = barges.filter(
      (b) => currentGrid[b.pos.r]?.[b.pos.c] === TILE.DESTINATION
    ).length;

    if (areAllBargesDocked()) {
      hudBargeStatus.textContent = "All Extracted!";
      if (hudObjective) hudObjective.textContent = "Dock Reached!";
      triggerVictory();
    } else if (moveCount >= maxMoves) {
      hudBargeStatus.textContent = "Out of Moves!";
      triggerGameOver();
    } else if (barges.length > 1) {
      if (hudObjective) hudObjective.textContent = `${dockedCount}/${barges.length} Docked`;
      if (tile === TILE.DESTINATION) {
        hudBargeStatus.textContent = `Barge ${activeBargeIndex + 1} Docked`;
      } else if (barges[activeBargeIndex]?.isHauling) {
        hudBargeStatus.textContent = `Barge ${activeBargeIndex + 1} Hauling`;
      } else {
        hudBargeStatus.textContent = `Barge ${activeBargeIndex + 1} Active`;
      }
    } else if (tile === TILE.DESTINATION) {
      hudBargeStatus.textContent = "Hauling...";
    } else if (tile === TILE.ANCHOR) {
      hudBargeStatus.textContent = "Anchored";
      if (hudObjective) hudObjective.textContent = "Reach Dock";
    } else if (moveCount === 0) {
      hudBargeStatus.textContent = "Ready";
      if (hudObjective) hudObjective.textContent = "Reach Dock";
    } else {
      hudBargeStatus.textContent = "Navigating";
      if (hudObjective) hudObjective.textContent = "Reach Dock";
    }

    const selTile = selectedTile ? currentGrid[selectedTile.r]?.[selectedTile.c] : null;
    const activeCap =
      (tile === TILE.CAPSTAN && hyphaeNetwork?.getCapstan(bargePos.r, bargePos.c)) ||
      (selTile === TILE.CAPSTAN && hyphaeNetwork?.getCapstan(selectedTile.r, selectedTile.c));

    const netStatus = hyphaeNetwork ? hyphaeNetwork.getNetworkStatus() : null;
    if (activeCap) {
      const chain = hyphaeNetwork.getChain(activeCap);
      const linkText = chain.connectedAnchor ? "Valid" : "Invalid";
      hudCapstanStatus.textContent = `${DIRS[activeCap.dirIndex].name} • ${linkText} (${netStatus.connectedAnchors.size}/${netStatus.totalAnchors})`;
    } else if (netStatus) {
      hudCapstanStatus.textContent = netStatus.isNetworkValid
        ? `All Linked (${netStatus.connectedAnchors.size}/${netStatus.totalAnchors})`
        : `Idle (${netStatus.connectedAnchors.size}/${netStatus.totalAnchors})`;
    } else {
      hudCapstanStatus.textContent = "Idle";
    if (hudBarrierStatus) {
      const phase = BARRIER_PHASES[barrierPhaseIndex];
      hudBarrierStatus.textContent = phase.name;
      hudBarrierStatus.style.color = phase.color;
    }
  }

  function triggerVictory() {
    if (isComplete) return;
    isComplete = true;
    isHauling = false;
    haulQueue = [];
    const level = LEVELS[currentLevelId] || LEVELS[1];
    victorySubtitle.textContent = `${level.name} — Dock Reached!`;
    victoryMoves.textContent = String(moveCount);
    btnVictoryNext.hidden = !LEVELS[currentLevelId + 1];
    victoryOverlay.hidden = false;
    gameAudio.playVictory();
  }

  function triggerGameOver(reason = "Move limit reached — your spore-lanterns faded!") {
    if (isComplete) return;
    isComplete = true;
    for (const b of barges) {
      b.isHauling = false;
      b.haulQueue = [];
    }
    gameoverReason.textContent = reason;
    gameoverMoves.textContent = String(moveCount);
    gameoverOverlay.hidden = false;
    gameAudio.playGameOver();
  }

  function setPaused(paused) {
    if (isComplete) return;
    isPaused = paused;
    pauseOverlay.hidden = !paused;
    btnPause.setAttribute("aria-pressed", String(paused));
    btnPause.textContent = paused ? "Resume" : "Pause";
  }

  function getTileCurrent(r, c) {
    const ch = currentGrid[r]?.[c];
    if (ch !== TILE.PATH) return null;
    // Shifting subterranean currents on central channels
    if (r === 2 || r === 4) {
      return currentShiftPhase % 2 === 0 ? DIRS[1] : DIRS[3]; // E <-> W
    }
    if (c === 4 || c === 8) {
      return currentShiftPhase % 2 === 0 ? DIRS[2] : DIRS[0]; // S <-> N
    }
    return null;
  }

  function isCellCoveredByLinkedChain(r, c) {
    if (!hyphaeNetwork) return false;
    for (const cap of hyphaeNetwork.capstans.values()) {
      const chain = hyphaeNetwork.getChain(cap);
      if (chain.connectedAnchor && chain.cells.some((cell) => cell.r === r && cell.c === c)) {
        return true;
      }
    }
    return false;
  }

  function tryMove(dr, dc) {
    if (!bargePos || gameView.hidden || isPaused || isHauling || isComplete) return false;
    const nr = bargePos.r + dr;
    const nc = bargePos.c + dc;
    if (!isWalkable(nr, nc) || isOccupiedByOtherBarge(nr, nc, activeBargeIndex)) {
      const blockedCh = currentGrid[nr]?.[nc];
      if (blockedCh === TILE.SPORE_DEAD_END) {
        hudBargeStatus.textContent = "Spore Dead-End!";
      } else if (isBarrierTile(blockedCh)) {
        hudBargeStatus.textContent = "Barrier Closed!";
      }
      gameAudio.playBlocked();
      return false;
    }

    const current = getTileCurrent(nr, nc);
    if (current && current.dr === -dr && current.dc === -dc && !isCellCoveredByLinkedChain(nr, nc)) {
      hudBargeStatus.textContent = "Opposing Current!";
      gameAudio.playBlocked();
      return false;
    }

    bargePos = { r: nr, c: nc };
    if (barges[activeBargeIndex]) {
      barges[activeBargeIndex].pos = bargePos;
    }
    moveCount += 1;
    gameAudio.playMove();
    if (isInteractive(nr, nc)) {
      selectedTile = { r: nr, c: nc };
    }
    updateHudStatuses();
    return true;
  }

  function haulBargeAlongCapstan(cap) {
    const active = barges[activeBargeIndex];
    if (!cap || !hyphaeNetwork || !active || active.isHauling || isPaused) return false;
    const chain = hyphaeNetwork.getChain(cap);
    if (!chain.connectedAnchor || chain.cells.length === 0) {
      hudBargeStatus.textContent = "Route Blocked!";
      return false;
    }
    active.haulQueue = [...chain.cells];
    active.isHauling = true;
    active.haulTimer = 0;
    updateHudStatuses();
    return true;
  }

  function syncActiveBarge() {
    const active = barges[activeBargeIndex];
    if (active) {
      bargePos = active.pos;
      bargeRenderPos = active.renderPos;
    }
  }

  function findBargeStarts(grid) {
    const list = [];
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] === TILE.BARGE_START) {
          list.push({
            pos: { r, c },
            renderPos: { r, c },
            isHauling: false,
            haulQueue: [],
            haulTimer: 0,
          });
        }
      }
    }
    return list;
  }

  function isOccupiedByOtherBarge(r, c, selfIndex) {
    return barges.some(
      (b, idx) => idx !== selfIndex && b.pos.r === r && b.pos.c === c
    );
  }

  function areAllBargesDocked() {
    return (
      barges.length > 0 &&
      barges.every((b) => currentGrid[b.pos.r]?.[b.pos.c] === TILE.DESTINATION)
    );
  }

  function loadLevel(levelId) {
    const level = LEVELS[levelId] || LEVELS[1];
    currentLevelId = levelId;
    currentGrid = level.grid.map((row) => row.split(""));
    hyphaeNetwork = new HyphaeNetwork(currentGrid);
    barges = findBargeStarts(currentGrid);
    activeBargeIndex = 0;
    syncActiveBarge();
    hoverTile = null;
    selectedTile = null;
    moveCount = 0;
    isComplete = false;
    isHauling = false;
    haulQueue = [];
    victoryOverlay.hidden = true;
    gameoverOverlay.hidden = true;
    setPaused(false);
    hudDepth.textContent = level.depth;
    hudLevelName.textContent = level.name;
    if (hudHint) {
      hudHint.textContent =
        level.hint ||
        "Move: WASD / Arrows / Click adjacent tile • Rotate Capstan: R / Space • Haul: E / Enter";
    }
    updateHudStatuses();
    renderer.resizeForGrid(currentGrid.length, currentGrid[0].length);
  }

  let lastFrameTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    const time = (now - startTime) / 1000;

    if (!isPaused && !isComplete) {
      currentShiftTimer += dt;
      if (currentShiftTimer >= 6) {
        currentShiftTimer = 0;
        currentShiftPhase += 1;
      }
      barrierTimer += dt;
      if (barrierTimer >= 4.5) {
        barrierTimer = 0;
        barrierPhaseIndex = (barrierPhaseIndex + 1) % BARRIER_PHASES.length;
        updateHudStatuses();
      }
    }

    if (!isPaused && !isComplete) {
      for (let i = 0; i < barges.length; i++) {
        const b = barges[i];
        if (!b.isHauling) continue;
        b.haulTimer += dt;
        if (b.haulTimer >= 0.14) {
          b.haulTimer = 0;
          const nextCell = b.haulQueue.shift();
          if (nextCell && !isOccupiedByOtherBarge(nextCell.r, nextCell.c, i)) {
            b.pos = { r: nextCell.r, c: nextCell.c };
            if (i === activeBargeIndex) bargePos = b.pos;
            moveCount += 1;
            updateHudStatuses();
          }
          if (b.haulQueue.length === 0) {
            b.isHauling = false;
            updateHudStatuses();
          }
        }
      }
    }

    for (const b of barges) {
      b.renderPos.r += (b.pos.r - b.renderPos.r) * 0.24;
      b.renderPos.c += (b.pos.c - b.renderPos.c) * 0.24;
    }
    renderer.render(
      currentGrid,
      time,
      barges,
      activeBargeIndex,
      hoverTile,
      selectedTile,
      hyphaeNetwork
    );
    rafId = requestAnimationFrame(gameLoop);
  }

  function getTileFromMouse(e) {
    const rect = gameCanvas.getBoundingClientRect();
    const scaleX = gameCanvas.width / rect.width;
    const scaleY = gameCanvas.height / rect.height;
    const c = Math.floor(((e.clientX - rect.left) * scaleX) / renderer.tileSize);
    const r = Math.floor(((e.clientY - rect.top) * scaleY) / renderer.tileSize);
    if (r < 0 || r >= currentGrid.length || c < 0 || c >= currentGrid[0].length) {
      return null;
    }
    return { r, c };
  }

  gameCanvas.addEventListener("mousemove", (e) => {
    hoverTile = getTileFromMouse(e);
    if (hoverTile && (isWalkable(hoverTile.r, hoverTile.c) || isInteractive(hoverTile.r, hoverTile.c))) {
      gameCanvas.style.cursor = "pointer";
    } else {
      gameCanvas.style.cursor = "default";
    if (hudBarrierStatus) {
      const phase = BARRIER_PHASES[barrierPhaseIndex];
      hudBarrierStatus.textContent = phase.name;
      hudBarrierStatus.style.color = phase.color;
    }
  });

  gameCanvas.addEventListener("mouseleave", () => {
    hoverTile = null;
    gameCanvas.style.cursor = "default";
  });

  gameCanvas.addEventListener("click", (e) => {
    if (isPaused || isComplete) return;
    if (key === "tab" && barges.length > 1) {
      activeBargeIndex = (activeBargeIndex + 1) % barges.length;
      syncActiveBarge();
      updateHudStatuses();
      e.preventDefault();
      return;
    }
    const tile = getTileFromMouse(e);
    if (!tile || !bargePos) return;

    const clickedBargeIdx = barges.findIndex(
      (b) => b.pos.r === tile.r && b.pos.c === tile.c
    );
    if (clickedBargeIdx !== -1 && clickedBargeIdx !== activeBargeIndex) {
      activeBargeIndex = clickedBargeIdx;
      syncActiveBarge();
      updateHudStatuses();
      return;
    }

    const ch = currentGrid[tile.r]?.[tile.c];
    if (ch === TILE.CAPSTAN) {
      const alreadySelected =
        selectedTile && selectedTile.r === tile.r && selectedTile.c === tile.c;
      selectedTile = tile;
      if (alreadySelected && hyphaeNetwork) {
        const rotated = hyphaeNetwork.rotateCapstan(tile.r, tile.c);
        if (rotated) {
          gameAudio.playRotate();
          if (hyphaeNetwork.getChain(rotated).connectedAnchor) {
            gameAudio.playChainLink();
          }
        }
      }
      updateHudStatuses();
    } else if (isInteractive(tile.r, tile.c)) {
      selectedTile = tile;
      updateHudStatuses();
    }

    const dr = tile.r - bargePos.r;
    const dc = tile.c - bargePos.c;
    if (Math.abs(dr) + Math.abs(dc) === 1) {
      tryMove(dr, dc);
    if (hudBarrierStatus) {
      const phase = BARRIER_PHASES[barrierPhaseIndex];
      hudBarrierStatus.textContent = phase.name;
      hudBarrierStatus.style.color = phase.color;
    }
  });

  window.addEventListener("keydown", (e) => {
    if (gameView.hidden) return;
    const key = e.key.toLowerCase();
    if (key === "p" || key === "escape") {
      setPaused(!isPaused);
      return;
    }
    if (isPaused || isComplete) return;
    if (key === "tab" && barges.length > 1) {
      activeBargeIndex = (activeBargeIndex + 1) % barges.length;
      syncActiveBarge();
      updateHudStatuses();
      e.preventDefault();
      return;
    }
    if (key === "e" || key === "enter") {
      const activeCap =
        (currentGrid[bargePos?.r]?.[bargePos?.c] === TILE.CAPSTAN &&
          hyphaeNetwork?.getCapstan(bargePos.r, bargePos.c)) ||
        (selectedTile &&
          currentGrid[selectedTile.r]?.[selectedTile.c] === TILE.CAPSTAN &&
          hyphaeNetwork?.getCapstan(selectedTile.r, selectedTile.c));
      if (activeCap) {
        haulBargeAlongCapstan(activeCap);
        e.preventDefault();
      }
      return;
    }
    if (key === "r" || key === " ") {
      const target =
        (currentGrid[bargePos?.r]?.[bargePos?.c] === TILE.CAPSTAN && bargePos) ||
        (selectedTile && currentGrid[selectedTile.r]?.[selectedTile.c] === TILE.CAPSTAN && selectedTile);
      if (target && hyphaeNetwork) {
        const rotated = hyphaeNetwork.rotateCapstan(target.r, target.c);
        if (rotated) {
          gameAudio.playRotate();
          if (hyphaeNetwork.getChain(rotated).connectedAnchor) {
            gameAudio.playChainLink();
          }
        }
        updateHudStatuses();
        e.preventDefault();
      }
      return;
    }
    let moved = false;
    if (key === "arrowup" || key === "w") moved = tryMove(-1, 0);
    else if (key === "arrowdown" || key === "s") moved = tryMove(1, 0);
    else if (key === "arrowleft" || key === "a") moved = tryMove(0, -1);
    else if (key === "arrowright" || key === "d") moved = tryMove(0, 1);
    if (moved) e.preventDefault();
  });

  function start(levelId = 1) {
    loadLevel(levelId);
    mainMenu.hidden = true;
    gameView.hidden = false;
    if (!rafId) {
      startTime = performance.now();
      rafId = requestAnimationFrame(gameLoop);
    if (hudBarrierStatus) {
      const phase = BARRIER_PHASES[barrierPhaseIndex];
      hudBarrierStatus.textContent = phase.name;
      hudBarrierStatus.style.color = phase.color;
    }
  }

  function stop() {
    gameView.hidden = true;
    mainMenu.hidden = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    if (hudBarrierStatus) {
      const phase = BARRIER_PHASES[barrierPhaseIndex];
      hudBarrierStatus.textContent = phase.name;
      hudBarrierStatus.style.color = phase.color;
    }
  }

  document.getElementById("btn-reset-level").addEventListener("click", () => {
    loadLevel(currentLevelId);
  });

  btnPause.addEventListener("click", () => {
    setPaused(!isPaused);
  });

  document.getElementById("btn-resume").addEventListener("click", () => {
    setPaused(false);
  });

  document.getElementById("btn-pause-restart").addEventListener("click", () => {
    loadLevel(currentLevelId);
  });

  document.getElementById("btn-pause-menu").addEventListener("click", stop);

  btnVictoryNext.addEventListener("click", () => {
    if (LEVELS[currentLevelId + 1]) {
      loadLevel(currentLevelId + 1);
    if (hudBarrierStatus) {
      const phase = BARRIER_PHASES[barrierPhaseIndex];
      hudBarrierStatus.textContent = phase.name;
      hudBarrierStatus.style.color = phase.color;
    }
  });

  document.getElementById("btn-victory-replay").addEventListener("click", () => {
    loadLevel(currentLevelId);
  });

  document.getElementById("btn-victory-menu").addEventListener("click", stop);

  document.getElementById("btn-gameover-retry").addEventListener("click", () => {
    loadLevel(currentLevelId);
  });

  document.getElementById("btn-gameover-menu").addEventListener("click", stop);

  document.getElementById("btn-back-menu").addEventListener("click", stop);

  if (btnHudAudio) {
    btnHudAudio.addEventListener("click", () => {
      const next = !gameAudio.enabled;
      gameAudio.setEnabled(next);
      if (next && !gameView.hidden) gameAudio.startAmbience();
      btnHudAudio.textContent = next ? "SFX: ON" : "SFX: OFF";
      btnHudAudio.setAttribute("aria-pressed", String(!next));
    });
  }

  window.MyceliumGame = { start, stop, loadLevel };
})();
