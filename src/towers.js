export const TOWER_STAT_DEFAULTS = Object.freeze({
  range:0,damage:0,pierce:1,attackSpeed:1,attackCooldown:0,burstCount:1,burstInterval:.1,
  projectileCount:1,projectileSpeed:480,projectileLifetime:2,splashRadius:0,splashDamage:0,
  slowAmount:0,slowDuration:0,camoDetection:false,leadDamage:false,frozenDamage:false,
  abilityCooldown:0,abilityDuration:0,buffRadius:0,damageBonus:0,rangeBonus:0,
  attackSpeedBonus:0,incomePerRound:0
});
export const TOWERS={
 dart:{name:"Dart Monkey",shortName:"Dart",cost:200,color:"#8d6e63",asset:"dart-monkey",
  stats:{range:95,damage:1,pierce:1,attackSpeed:1/.7,projectileSpeed:480},
  paths:[
   [
    {name:"Long Range Darts",cost:90,effect:{range:25},asset:"dart-green-headband"},
    {name:"Enhanced Eyesight",cost:120,effect:{range:25,camoDetection:true},asset:"dart-red-headband"},
    {name:"Spike-O-Pult",cost:500,effect:{pierce:18,attackSpeedMultiplier:1/2.2},asset:"dart-spike-o-pult"},
    {name:"Juggernaut",cost:1500,effect:{range:25,pierce:100,attackSpeedMultiplier:1/.91},asset:"dart-juggernaut"}
   ],
   [
    {name:"Sharp Shots",cost:140,effect:{pierce:2},asset:"dart-green-headband"},
    {name:"Razor Sharp Shots",cost:170,effect:{pierce:4},asset:"dart-red-headband"},
    {name:"Triple Darts",cost:330,effect:{projectileCount:3},asset:"dart-triple-darts"},
    {name:"Super Monkey Fan Club",cost:8000,effect:{ability:"super-monkey-fan-club"},asset:"dart-super-monkey-fan-club"}
   ]
  ]},
 bomb:{name:"Bomb Tower",shortName:"Bomb",cost:400,color:"#455a64",asset:"bomb-tower",
  stats:{range:105,damage:1,pierce:1,attackSpeed:1/1.6,projectileSpeed:300,splashRadius:48,splashDamage:1,leadDamage:true}},
 ice:{name:"Ice Monkey",shortName:"Ice",cost:300,color:"#4fc3f7",asset:"ice-tower",
  stats:{range:75,damage:0,pierce:1,attackSpeed:1/1.7,slowAmount:.5,slowDuration:2,frozenDamage:true}}
};
export function createTower(type,x,y){
 const def=TOWERS[type];
 return {id:crypto.randomUUID?.()??String(Date.now())+"-"+Math.random(),type,x,y,...TOWER_STAT_DEFAULTS,...def.stats,
  level:1,cooldown:0,burstRemaining:0,burstTimer:0,scale:1,spent:def.cost,path:[0,0,0,0],ability:null};
}
export function applyUpgradeEffect(tower,effect){
 if(!tower||!effect)return false;
 if(effect.range)tower.range+=effect.range;
 if(effect.attackSpeedMultiplier)tower.attackSpeed*=effect.attackSpeedMultiplier;
 if(effect.damage)tower.damage+=effect.damage;
 if(effect.projectileCount)tower.projectileCount=effect.projectileCount;
 if(effect.pierce)tower.pierce=effect.pierce;
 if(effect.ability)tower.ability=effect.ability;
 for(const stat of ["camoDetection","leadDamage","frozenDamage"]){
  if(Object.hasOwn(effect,stat))tower[stat]=Boolean(effect[stat]);
 }
 return true;
}
export function getUpgrade(tower,path){return TOWERS[tower.type]?.paths?.[path-1]?.[tower.path[path-1]]??null;}
export function canUpgrade(tower,path){
 if(!tower||tower.type!=="dart"||(path!==1&&path!==2))return false;
 const current=tower.path[path-1],other=tower.path[path===1?1:0];
 return current<4&&(current<2||other<=2);
}
export function upgradeCost(tower,path=0){
 if(tower.type==="dart")return getUpgrade(tower,path)?.cost??Infinity;
 return Math.round(TOWERS[tower.type].cost*.8*tower.level);
}
export function getTowerAsset(tower){
 if(tower.type!=="dart")return TOWERS[tower.type].asset;
 const top=tower.path[0],bottom=tower.path[1];
 if(top>=3)return TOWERS.dart.paths[0][top-1].asset;
 if(bottom>=3)return TOWERS.dart.paths[1][bottom-1].asset;
 const highest=Math.max(top,bottom);
 if(!highest)return TOWERS.dart.asset;
 return TOWERS.dart.paths[top>=bottom?0:1][highest-1].asset;
}
