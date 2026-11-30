import { Application } from "https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs";
import { Game } from "./game.js?v=12";
import { UI } from "./ui.js?v=10";
import { PixiRenderer } from "./renderer/pixi-renderer.js?v=9";
import { GameScheduler, GAME_TIMING } from "./engine/scheduler.js?v=7";

const game = new Game();
game.resize();

const app = new Application();
// Keep PixiJS resize automation disabled; its queued resize path uses RAF.
await app.init({
  autoStart: false,
  sharedTicker: false,
  antialias: true,
  autoDensity: true,
  resolution: Math.min(devicePixelRatio || 1, 2),
  preference: "webgl",
  background: 0x4caf50
});

const previousCanvas = document.querySelector("#game");
app.canvas.id = "game";
app.canvas.setAttribute("aria-label", "Game board");
app.canvas.style.touchAction = "none";
previousCanvas.replaceWith(app.canvas);

const renderer = new PixiRenderer(app, game);
const ui = new UI(game);
game.onChange = () => ui.refresh();

await renderer.loadAssets();
ui.refresh();

function pointerPosition(event) {
  const rect = app.canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / game.scale,
    y: (event.clientY - rect.top) / game.scale
  };
}

app.canvas.addEventListener("pointermove", (event) => {
  const { x, y } = pointerPosition(event);
  game.pointer = [x, y];
});

app.canvas.addEventListener("pointerdown", (event) => {
  const { x, y } = pointerPosition(event);
  if (game.state !== "playing") return;

  const tower = [...game.towers].reverse().find((item) => Math.hypot(item.x - x, item.y - y) < 25);
  if (tower) {
    game.selectAt(x, y);
    return;
  }

  if (game.placing) {
    if (!game.place(game.placing, x, y)) {
      if (game.money < ({ dart: 200, bomb: 400, ice: 300 }[game.placing])) {
        ui.message.textContent = "Not enough cash";
      } else {
        ui.message.textContent = "Can't place a tower there";
      }
    }
    return;
  }

  game.clearSelection();
});

window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.repeat) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
  if (game.togglePause()) event.preventDefault();
});

window.addEventListener("resize", () => renderer.resize());

let uiClock = 0;
const scheduler = new GameScheduler({
  ...GAME_TIMING,
  onTick: (step) => game.update(step),
  onFrame: (alpha, elapsed) => {
    renderer.render(alpha);
    uiClock += elapsed;
    if (uiClock >= 0.15) {
      uiClock = 0;
      ui.refresh();
    }
  }
});
scheduler.start();
