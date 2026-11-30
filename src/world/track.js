const TRACK_LAYOUT = Object.freeze([
  [-0.08, 0.04], [0.82, 0.04], [0.82, 0.26], [0.18, 0.26],
  [0.18, 0.48], [0.82, 0.48], [0.82, 0.70], [0.18, 0.70],
  [0.18, 0.94], [1.08, 0.94]
]);

export class Track {
  constructor() {
    this.points = [];
    this.cumulative = [];
    this.length = 0;
    this.top = 105;
    this.bottom = 614;
  }

  resize(width, height, top = 105, bottomOffset = 230) {
    this.top = top;
    this.bottom = height - bottomOffset;
    this.points = TRACK_LAYOUT.map(([x, y]) => [
      x * width,
      this.top + y * (this.bottom - this.top)
    ]);

    this.cumulative = [0];
    for (let i = 1; i < this.points.length; i++) {
      const [ax, ay] = this.points[i - 1];
      const [bx, by] = this.points[i];
      this.cumulative[i] = this.cumulative[i - 1] + Math.hypot(bx - ax, by - ay);
    }
    this.length = this.cumulative.at(-1) ?? 0;
    return this;
  }

  positionAt(distance) {
    if (this.points.length < 2) return [0, 0];
    const target = Math.max(0, Math.min(distance, this.length));
    let i = 1;
    while (i < this.points.length - 1 && this.cumulative[i] < target) i++;

    const span = this.cumulative[i] - this.cumulative[i - 1];
    const t = span ? (target - this.cumulative[i - 1]) / span : 0;
    const [ax, ay] = this.points[i - 1];
    const [bx, by] = this.points[i];
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  }

  distanceFrom(x, y) {
    let minimum = Infinity;
    for (let i = 1; i < this.points.length; i++) {
      const [ax, ay] = this.points[i - 1];
      const [bx, by] = this.points[i];
      const dx = bx - ax;
      const dy = by - ay;
      const lengthSquared = dx * dx + dy * dy;
      const projection = lengthSquared
        ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSquared))
        : 0;
      minimum = Math.min(minimum, Math.hypot(x - ax - dx * projection, y - ay - dy * projection));
    }
    return minimum;
  }
}
