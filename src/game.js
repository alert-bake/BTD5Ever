import { TOWERS, createTower, upgradeCost, getUpgrade, canUpgrade } from "./towers.js?v=7";
import { BLOONS, createBloon } from "./bloons.js?v=7";

const TRACK = [[-.08,.04],[.82,.04],[.82,.26],[.18,.26],[.18,.48],[.82,.48],[.82,.70],[.18,.70],[.18,.94],[1.08,.94]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor() {
    this.width = 390; this.height = 844;
    this.money = 650; this.lives = 40; this.round = 0;
    this.best = Number(localStorage.getItem("btd5ever.best") || 0);
    this.bloons = []; this.towers = []; this.projectiles = []; this.particles = [];
    this.active = false; this.queue = []; this.spawnTimer = 0; this.spawnGap = .7;
    this.nextRoundTimer = 4; this.speed = 1; this.selected = null; this.placing = "dart";
    this.gameOver = false; this.shake = 0; this.floaters = []; this.message = "";
    this.track = []; this.cumulative = []; this.trackLength = 0;
    this.onChange = () => {};
  }
  resize() {
    const scale = innerWidth / 390;
    this.scale = scale;
    this.width = 390;
    this.height = innerHeight / scale;
    this.pathTop = 105;
    this.pathBottom = this.height - 230;
    const points = TRACK.map(([x, y]) => [x * this.width, this.pathTop + y * (this.pathBottom - this.pathTop)]);
    this.track = points;
    this.cumulative = [0];
    for (let i = 1; i < points.length; i++) {
      this.cumulative[i] = this.cumulative[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    }
    this.trackLength = this.cumulative.at(-1);
  }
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
      if(effect.attackSpeedMultiplier) tower.attackSpeed*=effect.attackSpeedMultiplier;
      if(effect.damage) tower.damage+=effect.damage;
      if(effect.projectileCount) tower.projectileCount=effect.projectileCount;
      if(effect.pierce) tower.pierce=effect.pierce;
      if(effect.ability) tower.ability=effect.ability;
      tower.level=tower.path[0]+tower.path[1];
    } else {
      if(tower.level>=3) return false;
      const cost=upgradeCost(tower);
      if(this.money<cost) return false;
      this.money-=cost; tower.spent+=cost; tower.level++;
      tower.range*=1.12; tower.attackSpeed*=1/.82;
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
    if (this.gameOver) return;
    for (const bloon of this.bloons) {
      bloon.prevX = bloon.x;
      bloon.prevY = bloon.y;
    }
    for (const projectile of this.projectiles) {
      projectile.prevX = projectile.x;
      projectile.prevY = projectile.y;
    }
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
      const speed=BLOONS[b.tier].speed*(b.slow>0?1-(b.slowAmount??.5):1); b.slow=Math.max(0,b.slow-step); b.distance+=speed*step;
      if(b.distance>=this.trackLength){b.dead=true;this.lives-=b.tier+1;if(this.lives<=0){this.lives=0;this.gameOver=true;}}
      else [b.x,b.y]=this.positionAt(b.distance);
    }
    for(const t of this.towers) {
      t.cooldown-=step;t.scale+=(1-t.scale)*Math.min(1,step*10);t.burstTimer-=step;
      const targets=this.bloons.filter(b=>!b.dead&&Math.hypot(b.x-t.x,b.y-t.y)<=t.range).sort((a,b)=>b.distance-a.distance);
      const target=targets[0],inBurst=t.burstRemaining>0;
      const burstReady=inBurst&&t.burstTimer<=0&&target,newBurstReady=!inBurst&&t.cooldown<=0&&target;
      if(!burstReady&&!newBurstReady)continue;
      t.scale=1.25;
      if(newBurstReady)t.burstRemaining=Math.max(0,t.burstCount-1);
      else t.burstRemaining=Math.max(0,t.burstRemaining-1);
      if(t.burstRemaining===0)t.cooldown=1/Math.max(.001,t.attackSpeed)+t.attackCooldown;
      t.burstTimer=t.burstInterval;
      if(t.type==="ice"){
        for(const b of this.bloons)if(!b.dead&&Math.hypot(b.x-t.x,b.y-t.y)<=t.range){b.slow=Math.max(b.slow,t.slowDuration);b.slowAmount=Math.max(b.slowAmount??0,t.slowAmount);if(t.level>1)this.pop(b,1);}
      }else if(t.type==="dart"){
        for(let i=0;i<t.projectileCount;i++){const victim=targets[i%targets.length];this.projectiles.push({x:t.x,y:t.y,prevX:t.x,prevY:t.y,target:victim,lx:victim.x,ly:victim.y,damage:t.damage,bomb:false,pierce:t.pierce,speed:t.projectileSpeed,life:t.projectileLifetime});}
      }else{
        this.projectiles.push({x:t.x,y:t.y,prevX:t.x,prevY:t.y,target,lx:target.x,ly:target.y,damage:t.damage,bomb:true,pierce:t.pierce,speed:t.projectileSpeed,life:t.projectileLifetime,splashRadius:t.splashRadius,splashDamage:t.splashDamage});
      }
    }
    for(const p of this.projectiles) {
      p.life=(p.life??2)-step;
      if(p.life<=0){p.done=true;continue;}
      if(p.target&&!p.target.dead){p.lx=p.target.x;p.ly=p.target.y;}
      const dx=p.lx-p.x,dy=p.ly-p.y,d=Math.hypot(dx,dy),velocity=(p.speed??(p.bomb?300:480))*step;
      if(d<=velocity+6) {
        p.done=true;
        if(p.bomb){for(const b of this.bloons)if(Math.hypot(b.x-p.lx,b.y-p.ly)<(p.splashRadius??48))this.pop(b,p.splashDamage??p.damage);}
        else {
          const victims=this.bloons.filter(b=>!b.dead&&Math.hypot(b.x-p.lx,b.y-p.ly)<30).sort((a,b)=>b.distance-a.distance).slice(0,p.pierce);
          if(!victims.length&&p.target&&!p.target.dead)victims.push(p.target);
          for(const b of victims)this.pop(b,p.damage);
        }
      } else if(d>0){p.x+=dx/d*velocity;p.y+=dy/d*velocity;}
    }
    this.projectiles=this.projectiles.filter(p=>!p.done);
    this.bloons=this.bloons.filter(b=>!b.dead);
  }
}
