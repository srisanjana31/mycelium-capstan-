(() => {
  const TILE = {
    VOID: ".",
    PATH: "~",
    OBSTACLE: "#",
    ANCHOR: "A",
    CAPSTAN: "C",
    BARGE_START: "B",
    DESTINATION: "D",
  };

  const LEVELS = {
    1: {
      depth: "DEPTH 01",
      name: "Glimmercap Grotto",
      grid: [
        "............",
        ".B~~~#~~~~D.",
        ".~#~~#~~#~~.",
        ".~A~~C~~A~~.",
        ".~~~~#~~~~~.",
        "..#~~~~~#...",
        "............",
      ],
    },
    2: {
      depth: "DEPTH 02",
      name: "Spore-Veil Chasm",
      grid: [
        "............",
        ".B~~#~~~A~D.",
        ".~~##~C~~~#.",
        ".~A~~~#~~~~.",
        ".~~~#~~~C~~.",
        ".#~~~~A~~~~.",
        "............",
      ],
    },
    3: {
      depth: "DEPTH 03",
      name: "The Mycelial Loom",
      grid: [
        "............",
        ".B~A~~#~~~D.",
        ".~~~C~~~#~~.",
        ".~#~~~A~~~~.",
        ".~~~#~~~C~#.",
        ".~A~~~#~~~~.",
        "............",
      ],
    },
  };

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

    render(grid, time, bargePos) {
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

      if (bargePos) {
        this.drawBarge(ctx, bargePos.c * s, bargePos.r * s, s, time);
      }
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

    drawBarge(ctx, x, y, s, time) {
      const bob = Math.sin(time * 3) * 2;
      ctx.fillStyle = "#173c4d";
      ctx.fillRect(x + 8, y + 12 + bob, s - 16, s - 22);
      ctx.fillStyle = "#38f6d2";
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

  const renderer = new GridRenderer(gameCanvas, 48);
  let currentLevelId = 1;
  let currentGrid = [];
  let bargePos = null;
  let rafId = null;
  let startTime = performance.now();

  function findBargeStart(grid) {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] === TILE.BARGE_START) {
          return { r, c };
        }
      }
    }
    return null;
  }

  function loadLevel(levelId) {
    const level = LEVELS[levelId] || LEVELS[1];
    currentLevelId = levelId;
    currentGrid = level.grid.map((row) => row.split(""));
    bargePos = findBargeStart(currentGrid);
    hudDepth.textContent = level.depth;
    hudLevelName.textContent = level.name;
    renderer.resizeForGrid(currentGrid.length, currentGrid[0].length);
  }

  function gameLoop(now) {
    const time = (now - startTime) / 1000;
    renderer.render(currentGrid, time, bargePos);
    rafId = requestAnimationFrame(gameLoop);
  }

  function start(levelId = 1) {
    loadLevel(levelId);
    mainMenu.hidden = true;
    gameView.hidden = false;
    if (!rafId) {
      startTime = performance.now();
      rafId = requestAnimationFrame(gameLoop);
    }
  }

  function stop() {
    gameView.hidden = true;
    mainMenu.hidden = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  document.getElementById("btn-reset-level").addEventListener("click", () => {
    loadLevel(currentLevelId);
  });

  document.getElementById("btn-back-menu").addEventListener("click", stop);

  window.MyceliumGame = { start, stop, loadLevel };
})();
