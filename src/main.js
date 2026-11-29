import { Game } from "./game.js?v=3";
import { UI } from "./ui.js?v=3";

const canvas=document.querySelector("#game");
const game=new Game();
game.attachCanvas(canvas);
const ui=new UI(game);
game.onChange=()=>ui.refresh();
await game.loadAssets();
ui.refresh();

let last=performance.now(), uiClock=0;
function frame(now) {
  const dt=Math.min((now-last)/1000,.05);last=now;
  game.update(dt);game.draw();
  uiClock+=dt;
  if(uiClock>=.15){uiClock=0;ui.refresh();}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function pointerPosition(event) {
  const rect=canvas.getBoundingClientRect();
  return {x:(event.clientX-rect.left)/game.scale,y:(event.clientY-rect.top)/game.scale};
}
canvas.addEventListener("pointermove",e=>{game.pointer=Object.values(pointerPosition(e));});
canvas.addEventListener("pointerdown",e=>{
  const {x,y}=pointerPosition(e);
  if(game.gameOver)return;
  const tower=[...game.towers].reverse().find(t=>Math.hypot(t.x-x,t.y-y)<25);
  if(tower){game.selected=tower;game.onChange();return;}
  if(game.selected){game.selected=null;game.onChange();}
  if(game.placing) {
    if(!game.place(game.placing,x,y)) {
      if(game.money<({dart:200,bomb:400,ice:300}[game.placing]))ui.message.textContent="Not enough cash";
      else ui.message.textContent="Can't place a tower there";
    }
  }
});
addEventListener("resize",()=>game.resize());