import { Assets, Container, Graphics, Sprite } from "https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs";
import { BLOONS } from "../bloons.js?v=9";
import { TOWERS, getTowerAsset } from "../towers.js?v=9";

const ASSETS = [
  ["dart-monkey", "towers/dart-monkey"],
  ["dart-green-headband", "towers/dart-green-headband"],
  ["dart-red-headband", "towers/dart-red-headband"],
  ["dart-spike-o-pult", "towers/dart-spike-o-pult"],
  ["dart-juggernaut", "towers/dart-juggernaut"],
  ["dart-triple-darts", "towers/dart-triple-darts"],
  ["dart-super-monkey-fan-club", "towers/dart-super-monkey-fan-club"],
  ["bomb-tower", "towers/bomb-tower"],
  ["ice-tower", "towers/ice-tower"],
  ["castle", "towers/castle"],
  ...BLOONS.map((bloon) => [bloon.name.toLowerCase(), "bloons/" + bloon.name.toLowerCase()])
];

export class PixiRenderer {
  constructor(app, game) {
    this.app = app;
    this.game = game;
    this.textures = new Map();
    this.root = new Container();
    this.background = new Graphics();
    this.track = new Graphics();
    this.castleLayer = new Container();
    this.shadowLayer = new Graphics();
    this.towerLayer = new Container();
    this.bloonShadowLayer = new Graphics();
    this.bloonLayer = new Container();
    this.projectileLayer = new Graphics();
    this.overlay = new Graphics();
    this.root.addChild(
      this.background, this.track, this.castleLayer, this.shadowLayer,
      this.towerLayer, this.bloonShadowLayer, this.bloonLayer,
      this.projectileLayer, this.overlay
    );
    this.app.stage.addChild(this.root);
    this.towerSprites = new Map();
    this.bloonSprites = new Map();
    this.castle = null;
    this.lastWidth = 0;
    this.lastHeight = 0;
  }

  async loadAssets() {
    await Promise.all(ASSETS.map(async ([name, path]) => {
      const texture = await Assets.load("assets/" + path + ".svg?v=11");
      this.textures.set(name, texture);
    }));
    const castleTexture = this.textures.get("castle");
    if (castleTexture) {
      this.castle = new Sprite(castleTexture);
      this.castle.anchor.set(0.5);
      this.castleLayer.addChild(this.castle);
    }
    this.resize();
  }

  resize() {
    this.app.renderer.resize(window.innerWidth, window.innerHeight);
    this.game.resize();
    this.root.scale.set(this.game.scale);
    this.lastWidth = this.game.width;
    this.lastHeight = this.game.height;
    this.drawStaticWorld();
  }

  drawStaticWorld() {
    const g = this.background;
    g.clear();
    g.rect(0, 0, this.game.width, this.game.height).fill(0x4caf50);
    for (let i = 0; i < 70; i++) {
      g.rect((i * 97) % this.game.width, (i * 151) % this.game.height, 18, 6)
        .fill(i % 3 ? 0x58b95c : 0x43a047);
    }

    const track = this.track;
    track.clear();
    const points = this.game.track;
    for (const [width, color] of [[48, 0x7a5a2e], [40, 0xd2a96a], [30, 0xe3c08a]]) {
      track.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) track.lineTo(points[i][0], points[i][1]);
      track.stroke({ width, color });
    }

    if (this.castle) {
      const point = points.at(-2);
      this.castle.position.set(point[0], point[1] - 30);
      this.castle.width = 68;
      this.castle.height = 68;
    }
  }

  syncSprites(entities, spriteMap, layer, assetName, position, size) {
    const live = new Set();
    for (const entity of entities) {
      const name = assetName(entity);
      const texture = this.textures.get(name);
      if (!texture) continue;
      live.add(entity);
      let sprite = spriteMap.get(entity);
      if (!sprite) {
        sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
        spriteMap.set(entity, sprite);
        layer.addChild(sprite);
      } else if (sprite.texture !== texture) {
        sprite.texture = texture;
      }
      const [x, y] = position(entity);
      const dimensions = size(entity);
      sprite.position.set(x, y);
      sprite.width = dimensions;
      sprite.height = dimensions;
      sprite.visible = true;
    }
    for (const [entity, sprite] of spriteMap) {
      if (!live.has(entity)) {
        layer.removeChild(sprite);
        sprite.destroy();
        spriteMap.delete(entity);
      }
    }
  }

  render(alpha = 0) {
    const game = this.game;
    if (game.width !== this.lastWidth || game.height !== this.lastHeight) this.resize();

    this.shadowLayer.clear();
    this.bloonShadowLayer.clear();
    this.projectileLayer.clear();
    this.overlay.clear();

    for (const tower of game.towers) {
      this.shadowLayer.ellipse(tower.x, tower.y + 13, 18, 6).fill({ color: 0x000000, alpha: 0.18 });
      if (tower.type !== "dart") {
        this.shadowLayer.circle(tower.x, tower.y, 19)
          .fill({ color: TOWERS[tower.type].color })
          .stroke({ color: 0x263238, width: 2 });
      }
      if (game.selected === tower) {
        this.overlay.circle(tower.x, tower.y, tower.range).stroke({ color: 0xffffff, width: 2 });
      }
    }

    this.syncSprites(
      game.towers, this.towerSprites, this.towerLayer,
      getTowerAsset,
      (tower) => [tower.x, tower.y + (tower.type === "dart" ? 0 : -3)],
      (tower) => (tower.type === "dart" ? 52 : 40) * tower.scale
    );

    const renderedBloonPositions = new Map();
    for (const bloon of game.bloons) {
      const x = (bloon.prevX ?? bloon.x) + (bloon.x - (bloon.prevX ?? bloon.x)) * alpha;
      const y = (bloon.prevY ?? bloon.y) + (bloon.y - (bloon.prevY ?? bloon.y)) * alpha;
      renderedBloonPositions.set(bloon, [x, y]);
      this.bloonShadowLayer.ellipse(x + 3, y + 14, 9, 4).fill({ color: 0x000000, alpha: 0.18 });
      const assetName = (bloon.name ?? BLOONS[bloon.tier]?.name ?? "Red").toLowerCase();
      if (!this.textures.has(assetName)) {
        const color = Number.parseInt(String(bloon.color ?? "#e53935").replace("#", ""), 16);
        this.overlay.circle(x, y, 12).fill(Number.isFinite(color) ? color : 0xe53935);
      }
      if (bloon.slow > 0) {
        this.overlay.ellipse(x, y, 15, 17).stroke({ color: 0xb3e5fc, width: 3 });
      }
    }

    this.syncSprites(
      game.bloons, this.bloonSprites, this.bloonLayer,
      (bloon) => (bloon.name ?? BLOONS[bloon.tier]?.name ?? "Red").toLowerCase(),
      (bloon) => renderedBloonPositions.get(bloon) ?? [bloon.x, bloon.y],
      () => 28
    );

    for (const projectile of game.projectiles) {
      const x = (projectile.prevX ?? projectile.x) + (projectile.x - (projectile.prevX ?? projectile.x)) * alpha;
      const y = (projectile.prevY ?? projectile.y) + (projectile.y - (projectile.prevY ?? projectile.y)) * alpha;
      this.projectileLayer.circle(x, y, projectile.bomb ? 6 : 3)
        .fill(projectile.bomb ? 0x212121 : 0xffffff);
    }

    if (game.placing && !game.selected && game.pointer) {
      const [x, y] = game.pointer;
      this.overlay.circle(x, y, TOWERS[game.placing].range)
        .stroke({ color: game.canPlace(x, y) ? 0xffffff : 0xff4444, width: 2 });
    }

    this.app.render();
  }
}