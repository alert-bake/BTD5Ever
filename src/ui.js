import { TOWERS, upgradeCost, getUpgrade, canUpgrade } from "./towers.js?v=7";

export class UI {
  constructor(game) {
    this.game=game;
    this.lives=document.querySelector("#lives");this.cash=document.querySelector("#cash");
    this.round=document.querySelector("#round");this.best=document.querySelector("#best");
    this.buttons=document.querySelector("#tower-buttons");this.info=document.querySelector("#selected-info");
    this.go=document.querySelector("#go-button");this.message=document.querySelector("#message");
    this.over=document.querySelector("#game-over");this.overDetail=document.querySelector("#game-over-detail");
    this.buildButtons();
    this.go.addEventListener("click",()=>{if(game.active)game.speed=game.speed===1?2:game.speed===2?3:1;else game.nextRoundTimer=0;this.refresh();});
    document.querySelector("#restart-button").addEventListener("click",()=>location.reload());
  }
  buildButtons() {
    for(const [type,def] of Object.entries(TOWERS)){
      const b=document.createElement("button");b.type="button";b.className="tower-button";b.dataset.type=type;
      b.innerHTML='<img src="assets/towers/'+def.asset+'.svg?v=7" alt=""><span>'+def.shortName+'</span><small>$'+def.cost+'</small>';
      b.addEventListener("click",()=>{this.game.placing=type;this.game.selected=null;this.refresh();});
      this.buttons.append(b);
    }
  }
  refresh() {
    const g=this.game;
    this.lives.textContent=g.lives;this.cash.textContent=g.money;this.round.textContent=g.round;this.best.textContent=g.best;
    this.go.textContent=g.active?g.speed+"×":"GO";
    this.buttons.querySelectorAll("button").forEach(b=>{
      const type=b.dataset.type;b.classList.toggle("active",g.placing===type&&!g.selected);b.disabled=g.money<TOWERS[type].cost;
    });
    const t=g.selected;
    this.info.hidden=!t;
    if(t){
      if(t.type==="dart") {
        const paths=[1,2].map(path=>{
          const next=getUpgrade(t,path),allowed=canUpgrade(t,path),cost=upgradeCost(t,path);
          const label=next?next.name:"PATH MAX";
          return '<button class="path-upgrade" data-path="'+path+'" '+(!allowed||g.money<cost?"disabled":"")+'><strong>'+(path===1?"Top":"Bottom")+' '+t.path[path-1]+'/4</strong><span>'+label+'</span><small>'+(next?"$"+cost:"MAX")+'</small></button>';
        }).join("");
        this.info.innerHTML='<div class="selected-copy"><strong>Dart Monkey · '+t.path[0]+'-'+t.path[1]+'</strong>Range '+Math.round(t.range)+' · Damage '+t.damage+' · Burst '+t.burstCount+'×'+t.projectileCount+'</div><div class="upgrade-paths">'+paths+'</div><button class="sell" id="sell">Sell $'+Math.round(t.spent*.7)+'</button>';
        this.info.querySelectorAll("[data-path]").forEach(button=>button.addEventListener("click",()=>{g.upgrade(t,Number(button.dataset.path));this.refresh();}));
      } else {
        const cost=upgradeCost(t),max=t.level>=3;
        this.info.innerHTML='<div class="selected-copy"><strong>'+TOWERS[t.type].name+' · Lv '+t.level+'</strong>Range '+Math.round(t.range)+' · Damage '+t.damage+'</div><button id="upgrade">'+(max?"MAX":"Upgrade $"+cost)+'</button><button class="sell" id="sell">Sell $'+Math.round(t.spent*.7)+'</button>';
        const up=this.info.querySelector("#upgrade");up.disabled=max||g.money<cost;up.addEventListener("click",()=>{g.upgrade(t);this.refresh();});
      }
      this.info.querySelector("#sell").addEventListener("click",()=>{g.sell(t);this.refresh();});
    }
    this.message.textContent=g.message;
    if(g.gameOver){this.over.hidden=false;this.overDetail.textContent="Reached round "+g.round+". Best: "+g.best+".";}
  }
}
