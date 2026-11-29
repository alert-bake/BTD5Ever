import { TOWERS, createTower, upgradeCost, getUpgrade, canUpgrade, getTowerAsset } from "./towers.js";
import { BLOONS, createBloon } from "./bloons.js";

const TRACK = [[-.08,.04],[.82,.04],[.82,.26],[.18,.26],[.18,.48],[.82,.48],[.82,.70],[.18,.70],[.18,.94],[1.08,.94]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor() {
    this.width = 390; this.height = 844; this.dpr = 1;
    this.money = 650; this.lives = 40; this.round = 0;
    this.best = Number(localStorage.getItem("btd5ever.best") || 0);
    this.bloons = []; this.towers = []; this.projectiles = []; this.particles = [];
    this.active = false; this.queue = []; this.spawnTimer = 0; this.spawnGap = .7;
    this.nextRoundTimer = 4; this.speed = 1; this.selected = null; this.placing = "dart";
    this.gameOver = false; this.shake = 0; this.floaters = []; this.message = "";
    this.track = []; this.cumulative = []; this.trackLength = 0;
    this.assets = new Map(); this.onChange = () => {};
  }
  async loadAssets() {
    const names = ["dart-monkey","dart-green-headband","dart-red-headband","dart-spike-o-pult","dart-juggernaut","dart-triple-darts","dart-super-monkey-fan-club","bomb-tower","ice-tower","castle","red","blue","green","yellow","pink"];
    await Promise.all(names.map(async name => {
      const image = new Image();
      image.src = "assets/" + (name.includes("monkey") || name.startsWith("dart-") || name.includes("tower") || name === "castle" ? "towers" : "bloons") + "/" + name + ".svg?v=2";
      try { await image.decode(); this.assets.set(name, image); } catch { /* Canvas fallback remains available. */ }
    }));
  }
  resize() {
    const scale = innerWidth / 390;
    this.scale = scale; this.width = 390; this.height = innerHeight / scale;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(innerWidth * this.dpr);
    this.canvas.height = Math.round(innerHeight * this.dpr);
    this.canvas.style.width = innerWidth + "px"; this.canvas.style.height = innerHeight + "px";
    this.pathTop = 105; this.pathBottom = this.height - 230;
    const points = TRACK.map(([x,y]) => [x*this.width, this.pathTop+y*(this.pathBottom-this.pathTop)]);
    this.track = points; this.cumulative = [0];
    for (let i=1;i<points.length;i++) this.cumulative[i] = this.cumulative[i-1] + Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
    this.trackLength = this.cumulative.at(-1);
  }
  attachCanvas(canvas) { this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.resize(); }
  positionAt(distance) {
    let i=1; while(i<this.track.length-1 && this.cumulative[i]<distance) i++;
    const span=this.cumulative[i]-this.cumulative[i-1], t=span ? (distance-this.cumulative[i-1])/span : 0;
    const a=this.track[i-1], b=this.track[i];
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  }
  distanceFromTrack(x,y) {
    let min=Infinity;
    for(let i=1;i<this.track.length;i++){
      const [ax,ay]=this.track[i-1], [bx,by]=this.track[i], dx=bx-ax,dy=by-ay;
      const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
      min=Math.min(min,Math.hypot(x-ax-dx*t,y-ay-dy*t));
    }
    return min;
  }
  canPlace(x,y) {
    if(y<this.pathTop || y>this.pathBottom+20 || this.distanceFromTrack(x,y)<30) return false;
    return !this.towers.some(t=>Math.hypot(t.x-x,t.y-y)<34);
  }
  place(type,x,y) {
    const def=TOWERS[type]; if(!def || this.money<def.cost || !this.canPlace(x,y)) return false;
    this.money-=def.cost; this.towers.push(createTower(type,x,y)); this.selected=this.towers.at(-1); this.onChange(); return true;
  }
  selectAt(x,y) {
    this.selected=[...this.towers].reverse().find(t=>Math.hypot(t.x-x,t.y-y)<25) || null;
    this.onChange();
  }
  upgrade(tower=this.selected,path=0) {
    if(!tower) return false;
    if(tower.type==="dart") {
      if(!canUpgrade(tower,path)) return false;
      const upgrade=getUpgrade(tower,path), cost=upgradeCost(tower,path);
      if(this.money<cost) return false;
      this.money-=cost; tower.spent+=cost; tower.path[path-1]++;
      const effect=upgrade.effect;
      if(effect.range) tower.range+=effect.range;
      if(effect.rateMultiplier) tower.rate*=effect.rateMultiplier;
      if(effect.damage) tower.damage+=effect.damage;
      if(effect.projectiles) tower.projectiles=effect.projectiles;
      if(effect.pierce) tower.pierce=effect.pierce;
      if(effect.ability) tower.ability=effect.ability;
      tower.level=tower.path[0]+tower.path[1];
    } else {
      if(tower.level>=3) return false;
      const cost=upgradeCost(tower);
      if(this.money<cost) return false;
      this.money-=cost; tower.spent+=cost; tower.level++;
      tower.range*=1.12; tower.rate*=.82;
      if(tower.type!=="ice" && tower.level!==2) tower.damage++;
    }
    tower.scale=1.5; this.onChange(); return true;
  }
  sell(tower=this.selected) {
    if(!tower) return;
    this.money+=Math.round(tower.spent*.7);
    this.towers=this.towers.filter(t=>t!==tower); this.selected=null; this.onChange();
  }
  beginRound() {
    this.round++; this.active=true;
    const maxTier=Math.min(4,Math.floor((this.round-1)/3));
    const count=6+this.round*2;
    this.queue=Array.from({length:count},()=>Math.random()<.5?maxTier:Math.max(0,maxTier-1-(Math.random()<.3?1:0)));
    this.spawnGap=Math.max(.22,.7-.03*this.round); this.spawnTimer=0;
  }
  pop(bloon,damage) {
    if(bloon.dead) return;
    bloon.hp-=damage; this.money+=2;
    if(bloon.hp<=0) bloon.dead=true;
  }
  update(dt) {
    if(this.gameOver) return;
    const step=dt*this.speed;
    if(!this.active) {
      this.nextRoundTimer-=step;
      if(this.nextRoundTimer<=0) this.beginRound();
    } else {
      if(this.queue.length) {
        this.spawnTimer-=step;
        if(this.spawnTimer<=0) { this.bloons.push(createBloon(this.queue.shift(),this.track[0])); this.spawnTimer=this.spawnGap; }
      } else if(!this.bloons.length) {
        this.active=false; this.nextRoundTimer=4; this.money+=100+this.round*8;
        this.message="Round " + this.round + " cleared! +$" + (100+this.round*8);
        if(this.round>this.best){this.best=this.round;localStorage.setItem("btd5ever.best",String(this.best));}
      }
    }
    for(const b of this.bloons) {
      const speed=BLOONS[b.tier].speed*(b.slow>0?.5:1); b.slow=Math.max(0,b.slow-step); b.distance+=speed*step;
      if(b.distance>=this.trackLength){b.dead=true;this.lives-=b.tier+1;if(this.lives<=0){this.lives=0;this.gameOver=true;}}
      else [b.x,b.y]=this.positionAt(b.distance);
    }
    for(const t of this.towers) {
      t.cooldown-=step; t.scale+=(1-t.scale)*Math.min(1,step*10); if(t.cooldown>0) continue;
      const targets=this.bloons.filter(b=>!b.dead&&Math.hypot(b.x-t.x,b.y-t.y)<=t.range).sort((a,b)=>b.distance-a.distance);
      const target=targets[0]; if(!target) continue;
      t.cooldown=t.rate; t.scale=1.25;
      if(t.type==="ice") {
        for(const b of this.bloons) if(!b.dead&&Math.hypot(b.x-t.x,b.y-t.y)<=t.range){b.slow=1.5+t.level*.5;if(t.level>1)this.pop(b,1);}
      } else if(t.type==="dart") {
        for(const victim of targets.slice(0,t.projectiles)) {
          this.projectiles.push({x:t.x,y:t.y,target:victim,lx:victim.x,ly:victim.y,damage:t.damage,bomb:false,pierce:t.pierce});
        }
      } else {
        this.projectiles.push({x:t.x,y:t.y,target,lx:target.x,ly:target.y,damage:t.damage,bomb:true,pierce:1});
      }
    }
    for(const p of this.projectiles) {
      if(p.target&&!p.target.dead){p.lx=p.target.x;p.ly=p.target.y;}
      const dx=p.lx-p.x,dy=p.ly-p.y,d=Math.hypot(dx,dy),velocity=(p.bomb?300:480)*step;
      if(d<=velocity+6) {
        p.done=true;
        if(p.bomb){for(const b of this.bloons)if(Math.hypot(b.x-p.lx,b.y-p.ly)<48)this.pop(b,p.damage);}
        else {
          const victims=this.bloons.filter(b=>!b.dead&&Math.hypot(b.x-p.lx,b.y-p.ly)<30).sort((a,b)=>b.distance-a.distance).slice(0,p.pierce);
          if(!victims.length&&p.target&&!p.target.dead)victims.push(p.target);
          for(const b of victims)this.pop(b,p.damage);
        }
      } else if(d>0){p.x+=dx/d*velocity;p.y+=dy/d*velocity;}
    }
    this.projectiles=this.projectiles.filter(p=>!p.done);
    this.bloons=this.bloons.filter(b=>!b.dead);
    this.onChange();
  }
  draw() {
    const c=this.ctx;if(!c)return;
    c.setTransform(this.dpr*this.scale,0,0,this.dpr*this.scale,0,0);
    c.fillStyle="#4caf50";c.fillRect(0,0,this.width,this.height);
    for(let i=0;i<70;i++){c.fillStyle=i%3?"#58b95c":"#43a047";c.fillRect((i*97)%this.width,(i*151)%this.height,18,6);}
    c.lineCap="round";c.lineJoin="round";
    [[48,"#7a5a2e"],[40,"#d2a96a"],[30,"#e3c08a"]].forEach(([w,color])=>{
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();this.track.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();
    });
    this.drawAsset("castle",this.track.at(-2)[0],this.track.at(-2)[1]-30,68);
    for(const t of this.towers){
      if(t.type==="dart") {
        // Dart Monkeys are organic overhead sprites, not icons mounted on circular bases.
        c.fillStyle="rgba(0,0,0,.18)";c.beginPath();c.ellipse(t.x,t.y+13,18,6,0,0,Math.PI*2);c.fill();
        this.drawAsset(getTowerAsset(t),t.x,t.y,52*t.scale);
      } else {
        c.fillStyle="rgba(0,0,0,.22)";c.beginPath();c.ellipse(t.x,t.y+15,17,7,0,0,Math.PI*2);c.fill();
        c.fillStyle=TOWERS[t.type].color;c.strokeStyle="#263238";c.lineWidth=2;c.beginPath();c.arc(t.x,t.y,19,0,Math.PI*2);c.fill();c.stroke();
        this.drawAsset(getTowerAsset(t),t.x,t.y-3,40*t.scale);
      }
      if(this.selected===t){c.strokeStyle="#fff";c.lineWidth=2;c.beginPath();c.arc(t.x,t.y,t.range,0,Math.PI*2);c.stroke();}
    }
    if(this.placing&&!this.selected&&this.pointer){const [x,y]=this.pointer;c.strokeStyle=this.canPlace(x,y)?"#fff":"#f44";c.lineWidth=2;c.beginPath();c.arc(x,y,TOWERS[this.placing].range,0,Math.PI*2);c.stroke();}
    for(const b of this.bloons)this.drawBloon(b);
    for(const p of this.projectiles){c.fillStyle=p.bomb?"#212121":"#fff";c.beginPath();c.arc(p.x,p.y,p.bomb?6:3,0,Math.PI*2);c.fill();}
    if(this.message){c.font="bold 18px system-ui";c.textAlign="center";c.lineWidth=4;c.strokeStyle="#000";c.strokeText(this.message,this.width/2,this.pathTop+35);c.fillStyle="#fff59d";c.fillText(this.message,this.width/2,this.pathTop+35);}
  }
  drawAsset(name,x,y,size) {
    const img=this.assets.get(name);
    if(img)this.ctx.drawImage(img,x-size/2,y-size/2,size,size);
    else {this.ctx.fillStyle="#795548";this.ctx.beginPath();this.ctx.arc(x,y,size/3,0,Math.PI*2);this.ctx.fill();}
  }
  drawBloon(b) {
    const c=this.ctx,def=BLOONS[b.tier];
    c.fillStyle="rgba(0,0,0,.18)";c.beginPath();c.ellipse(b.x+3,b.y+14,9,4,0,0,Math.PI*2);c.fill();
    this.drawAsset(def.name.toLowerCase(),b.x,b.y,28);
    if(b.slow>0){c.strokeStyle="#b3e5fc";c.lineWidth=3;c.beginPath();c.ellipse(b.x,b.y,15,17,0,0,Math.PI*2);c.stroke();}
  }
}
