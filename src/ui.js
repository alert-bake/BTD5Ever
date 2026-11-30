import { TOWERS, upgradeCost, getUpgrade, canUpgrade } from "./towers.js?v=9";

export class UI {
  constructor(game) {
    this.game = game;
    this.lives = document.querySelector("#lives");
    this.cash = document.querySelector("#cash");
    this.round = document.querySelector("#round");
    this.best = document.querySelector("#best");
    this.buttons = document.querySelector("#tower-buttons");
    this.info = document.querySelector("#selected-info");
    this.go = document.querySelector("#go-button");
    this.message = document.querySelector("#message");
    this.over = document.querySelector("#game-over");
    this.overDetail = document.querySelector("#game-over-detail");
    this.menu = document.querySelector("#main-menu");
    this.pauseScreen = document.querySelector("#pause-screen");
    this.pauseButton = document.querySelector("#pause-button");
    this.buildButtons();
    this.go.addEventListener("click", () => {
      if (game.state !== "playing") return;
      if (game.active) game.speed = game.speed === 1 ? 2 : game.speed === 2 ? 3 : 1;
      else game.nextRoundTimer = 0;
      this.refresh();
    });
    document.querySelector("#play-button").addEventListener("click", () => {
      game.start();
      this.refresh();
    });
    document.querySelector("#resume-button").addEventListener("click", () => {
      game.togglePause();
      this.refresh();
    });
    this.pauseButton.addEventListener("click", () => {
      game.togglePause();
      this.refresh();
    });
    document.querySelector("#restart-button").addEventListener("click", () => {
      game.restart();
      this.refresh();
    });
  }

  buildButtons() {
    for (const [type, def] of Object.entries(TOWERS)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tower-button";
      button.dataset.type = type;
      button.innerHTML = '<img src="assets/towers/' + def.asset + '.svg?v=11" alt=""><span>' +
        def.shortName + '</span><small>$' + def.cost + '</small>';
      button.addEventListener("click", () => {
        if (this.game.state !== "playing") return;
        this.game.placing = type;
        this.game.selected = null;
        this.refresh();
      });
      this.buttons.append(button);
    }
  }

  refresh() {
    const g = this.game;
    this.lives.textContent = g.lives;
    this.cash.textContent = g.money;
    this.round.textContent = g.round;
    this.best.textContent = g.best;
    this.go.textContent = g.active ? g.speed + "×" : "GO";
    this.go.disabled = g.state !== "playing";
    this.pauseButton.disabled = !["playing", "paused"].includes(g.state);
    this.pauseButton.textContent = g.state === "paused" ? "▶" : "Ⅱ";
    this.pauseButton.setAttribute("aria-label", g.state === "paused" ? "Resume game" : "Pause game");
    this.menu.hidden = g.state !== "menu";
    this.pauseScreen.hidden = g.state !== "paused";
    this.over.hidden = g.state !== "gameOver";
    this.buttons.querySelectorAll("button").forEach((button) => {
      const type = button.dataset.type;
      button.classList.toggle("active", g.placing === type);
      button.disabled = g.state !== "playing" || g.money < TOWERS[type].cost;
    });

    const tower = g.selected;
    this.info.hidden = !tower || g.state !== "playing";
    if (tower && g.state === "playing") {
      if (tower.type === "dart") {
        const paths = [1, 2].map((path) => {
          const next = getUpgrade(tower, path);
          const allowed = canUpgrade(tower, path);
          const cost = upgradeCost(tower, path);
          const label = next ? next.name : "PATH MAX";
          return '<button class="path-upgrade" data-path="' + path + '" ' +
            (!allowed || g.money < cost ? "disabled" : "") + '><strong>' +
            (path === 1 ? "Top" : "Bottom") + " " + tower.path[path - 1] +
            '/4</strong><span>' + label + '</span><small>' +
            (next ? "$" + cost : "MAX") + "</small></button>";
        }).join("");
        this.info.innerHTML = '<div class="selected-copy"><strong>Dart Monkey · ' +
          tower.path.join("-") + '</strong>Range ' +
          Math.round(tower.range) + " · Damage " + tower.damage + " · Burst " +
          tower.burstCount + "×" + tower.projectileCount + '</div><div class="upgrade-paths">' +
          paths + '</div><button class="sell" id="sell">Sell $' +
          Math.round(tower.spent * .7) + "</button>";
        this.info.querySelectorAll("[data-path]").forEach((button) =>
          button.addEventListener("click", () => {
            g.upgrade(tower, Number(button.dataset.path));
            this.refresh();
          })
        );
      } else {
        const cost = upgradeCost(tower);
        const max = tower.level >= 3;
        this.info.innerHTML = '<div class="selected-copy"><strong>' +
          TOWERS[tower.type].name + " · Lv " + tower.level +
          "</strong>Range " + Math.round(tower.range) + " · Damage " + tower.damage +
          '</div><button id="upgrade">' + (max ? "MAX" : "Upgrade $" + cost) +
          '</button><button class="sell" id="sell">Sell $' +
          Math.round(tower.spent * .7) + "</button>";
        const upgrade = this.info.querySelector("#upgrade");
        upgrade.disabled = max || g.money < cost;
        upgrade.addEventListener("click", () => {
          g.upgrade(tower);
          this.refresh();
        });
      }
      this.info.querySelector("#sell").addEventListener("click", () => {
        g.sell(tower);
        this.refresh();
      });
    }
    this.message.textContent = g.message;
    if (g.state === "gameOver") this.overDetail.textContent = "Reached round " + g.round + ". Best: " + g.best + ".";
  }
}
