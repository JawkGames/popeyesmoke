/**
 * Defines all 6 sunlit coastal/maritime stages for Popeye.Smoke (zero Western assets).
 * World Y runs from stage.length down to 0 (player marches upward toward y = 0 Boss Arena).
 */

export const STAGE_DEFS = [
  {
    id: 1,
    length: 3400,
    scrollSpeed: 42,
    theme: {
      sand: "#e8c67a",
      sandHi: "#f7de9a",
      wetSand: "#c7a362",
      water: "#22a6b8",
      waterDeep: "#147287",
      foam: "#eefcff",
      tint: null,
      lighthouse: false,
      storm: false,
    },
    getShore(worldY) {
      const wave = Math.sin(worldY * 0.0045) * 26;
      return {
        leftWaterEnd: Math.round(88 + wave),
        rightWaterStart: 480,
        pierZones: [
          { x: 54, y0: 2150, y1: 2450, w: 96 },
          { x: 54, y0: 980, y1: 1260, w: 96 },
        ],
      };
    },
    boss: { id: 1, key: "boss1", hp: 38, twin: false },
  },
  {
    id: 2,
    length: 3700,
    scrollSpeed: 45,
    theme: {
      sand: "#dfbc72",
      sandHi: "#f3d68f",
      wetSand: "#bd9857",
      water: "#1c8fa4",
      waterDeep: "#125c70",
      foam: "#e2f8fc",
      tint: null,
      lighthouse: false,
      storm: false,
    },
    getShore(worldY) {
      const wave = Math.sin(worldY * 0.005) * 18;
      // Harbor boardwalk: water flanks on left & right, wide timber pier center!
      const inArena = worldY < 560;
      return {
        leftWaterEnd: inArena ? 68 : Math.round(84 + wave),
        rightWaterStart: inArena ? 412 : Math.round(396 - wave * 0.7),
        pierZones: [
          { x: 112, y0: 620, y1: 3150, w: 256 },
        ],
      };
    },
    boss: { id: 2, key: "boss2", hp: 52, twin: false },
  },
  {
    id: 3,
    length: 4000,
    scrollSpeed: 46,
    theme: {
      sand: "#edd088",
      sandHi: "#fbe5a8",
      wetSand: "#bf9f5e",
      water: "#29b7c8",
      waterDeep: "#178196",
      foam: "#f3feff",
      tint: null,
      lighthouse: false,
      storm: false,
    },
    getShore(worldY) {
      const wave = Math.sin(worldY * 0.004) * 34;
      // Split sandbars with wadeable shallows
      return {
        leftWaterEnd: Math.round(98 + wave),
        rightWaterStart: worldY < 540 ? 480 : Math.round(446 + Math.cos(worldY * 0.003) * 18),
        shallowCrossings: [
          { y0: 1500, y1: 1850 },
          { y0: 2600, y1: 2900 },
        ],
        pierZones: [],
      };
    },
    boss: { id: 3, key: "boss3", hp: 34, twin: true },
  },
  {
    id: 4,
    length: 4200,
    scrollSpeed: 48,
    theme: {
      sand: "#dca967",
      sandHi: "#efc180",
      wetSand: "#b5854b",
      water: "#1f7e9c",
      waterDeep: "#134e69",
      foam: "#ffe8cc",
      tint: "rgba(255, 168, 76, 0.08)",
      lighthouse: true,
      storm: false,
    },
    getShore(worldY) {
      const wave = Math.sin(worldY * 0.0055) * 24;
      return {
        leftWaterEnd: Math.round(82 + wave),
        rightWaterStart: 480,
        pierZones: [
          { x: 56, y0: 1400, y1: 1680, w: 84 },
        ],
      };
    },
    boss: { id: 4, key: "boss4", hp: 74, twin: false },
  },
  {
    id: 5,
    length: 4400,
    scrollSpeed: 50,
    theme: {
      sand: "#cf8f5a",
      sandHi: "#e8ab74",
      wetSand: "#a46a42",
      water: "#215a7d",
      waterDeep: "#133652",
      foam: "#ffd0b8",
      tint: "rgba(218, 86, 48, 0.11)",
      lighthouse: false,
      storm: false,
    },
    getShore(worldY) {
      const wave = Math.cos(worldY * 0.0045) * 20;
      return {
        leftWaterEnd: Math.round(78 + wave),
        rightWaterStart: 480,
        pierZones: [
          { x: 148, y0: 1900, y1: 2600, w: 190 },
          { x: 148, y0: 820, y1: 1260, w: 190 },
        ],
      };
    },
    boss: { id: 5, key: "boss5", hp: 92, twin: false },
  },
  {
    id: 6,
    length: 4700,
    scrollSpeed: 50,
    theme: {
      sand: "#8f8b7c",
      sandHi: "#b4af9d",
      wetSand: "#6a695f",
      water: "#184664",
      waterDeep: "#0e283d",
      foam: "#b8e6f8",
      tint: "rgba(18, 36, 68, 0.14)",
      lighthouse: false,
      storm: true,
    },
    getShore(worldY) {
      // Lower half: storm-foam seawall beach; upper 1400 units: Admiral Brutus's Flagship Deck!
      if (worldY < 1450) {
        return {
          leftWaterEnd: 62,
          rightWaterStart: 418,
          deckMode: true,
          pierZones: [{ x: 62, y0: 0, y1: 1450, w: 356 }],
        };
      }
      return {
        leftWaterEnd: Math.round(80 + Math.sin(worldY * 0.006) * 18),
        rightWaterStart: 422,
        deckMode: false,
        pierZones: [{ x: 120, y0: 1450, y1: 1850, w: 240 }],
      };
    },
    boss: { id: 6, key: "boss6", hp: 145, twin: false },
  },
];

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function stageNumber(n){return Number.isSafeInteger(n)&&n>=1?n:1;}
export function stageSlot(n){return (stageNumber(n)-1)%STAGE_DEFS.length+1;}
export function circuitOf(n){return Math.floor((stageNumber(n)-1)/STAGE_DEFS.length);}
export function stageTier(n){return 1-Math.exp(-Math.max(0,stageNumber(n)-6)/55);}
const seaPalettes=[
 ['#1598b4','#116380','#fff3c3'],['#3bbdcb','#137d9f','#f5ffe4'],['#3594b6','#284b75','#fff1d3'],
 ['#1e789e','#104b76','#eff6ff'],['#2385b8','#233b74','#ffe3c4'],['#397b98','#12345b','#dbf5ff']
];
export function stageDefinition(n){
 n=stageNumber(n);
 const base=STAGE_DEFS[stageSlot(n)-1],cycle=circuitOf(n);if(cycle===0)return base;
 const k=stageTier(n),pal=seaPalettes[(stageSlot(n)+cycle)%seaPalettes.length];
 return {...base, length:base.length+Math.round(k*800),
   scrollSpeed:base.scrollSpeed*(1+k*.12),
   theme:{...base.theme,water:pal[0],waterDeep:pal[1],foam:pal[2]},
   boss:{...base.boss,hp:Math.round(base.boss.hp*(1+k*.32))}};
}
export function stageDifficulty(diff,n){
 const k=stageTier(n);
 return {...diff,enemyHpMult:diff.enemyHpMult*(1+k*.23),enemySpeedMult:diff.enemySpeedMult*(1+k*.18),enemyFireMult:diff.enemyFireMult*(1+k*.22)};
}
/**
 * Generates deterministic coastal obstacles, destructible barrels/crates/cages,
 * and enemy ambush waves for the given stage; original 1–6 are retained, then unbounded circuits.
 */
export function buildStageContent(stageNum) {
  stageNum=stageNumber(stageNum);
  const def=stageDefinition(stageNum);
  const rand = seededRand((Math.imul(stageNum,97711)+1337)>>>0);
  const obstacles = [];
  const destructibles = [];
  const waves = [];

  // Guaranteed Gun.Smoke style item progression pool across the beach
  const guaranteedDrops = [
    "boots",
    "spyglass",
    "gold",
    "spinach",
    "boots",
    "wanted",
    "skiff",
    "gold",
    "sweepea",
    "burger",
    "spyglass",
    "skull",
    "gold",
    "spinach",
    stageNum >= 4 ? "1up" : "gold",
  ];

  // Place beach shacks, palms, driftwood, lighthouse, shipwreck ribs, fort walls along the journey
  for (let y = def.length - 360; y > 680; y -= 230) {
    const shore = def.getShore(y);
    const minLand = shore.leftWaterEnd + 36;
    const maxLand = shore.rightWaterStart - 36;
    const span = maxLand - minLand;
    if (span < 120) continue;

    // Right or mid coastal cover obstacle
    const kindRoll = rand();
    let kind = "palm";
    let w = 32;
    let h = 32;
    let sprite = "prop_palm";

    if (def.id === 6 && y < 1450) {
      kind = "fort";
      sprite = "prop_fort_wall";
      w = 48;
      h = 32;
    } else if (def.id === 3 && kindRoll < 0.45) {
      kind = "rib";
      sprite = "prop_shipwreck_rib";
      w = 34;
      h = 34;
    } else if (def.id === 4 && y % 690 < 230) {
      kind = "lighthouse";
      sprite = "prop_lighthouse_base";
      w = 36;
      h = 36;
    } else if (kindRoll < 0.36 && span > 210) {
      kind = "shack";
      sprite = "prop_shack_wall";
      w = 52;
      h = 44;
    } else if (kindRoll < 0.68) {
      kind = "palm";
      sprite = "prop_palm";
      w = 30;
      h = 30;
    } else {
      kind = "driftwood";
      sprite = "prop_driftwood";
      w = 34;
      h = 26;
    }

    const ox = Math.round(minLand + 28 + rand() * (span - 64));
    obstacles.push({ x: ox, y, w, h, kind, sprite });

    // Place 2 destructible barrels/crates nearby
    for (let b = 0; b < 2; b++) {
      const bx = Math.max(minLand + 18, Math.min(maxLand - 18, ox + (b === 0 ? -56 : 56)));
      const by = y + Math.round((rand() - 0.5) * 80);
      const drop = guaranteedDrops.length > 0 && rand() < 0.58 ? guaranteedDrops.shift() : (rand() < 0.5 ? "gold" : "ammo");
      const isCage = drop === "sweepea";
      const isChest = drop === "skiff" || drop === "1up" || drop === "wanted";
      destructibles.push({
        id: `d_${stageNum}_${destructibles.length}`,
        x: bx,
        y: by,
        hp: isCage || isChest ? 3 : 2,
        maxHp: isCage || isChest ? 3 : 2,
        kind: isCage ? "cage" : (isChest ? "chest" : (rand() < 0.35 ? "crate" : "barrel")),
        drop,
        broken: false,
        hitFlash: 0,
      });
    }
  }

  // Ensure every important drop from the guaranteed pool exists in the stage
  let safetyY = def.length - 480;
  while (guaranteedDrops.length > 0 && safetyY > 740) {
    const drop = guaranteedDrops.shift();
    const shore = def.getShore(safetyY);
    const cx = Math.round((shore.leftWaterEnd + shore.rightWaterStart) * 0.5 + (rand() - 0.5) * 90);
    destructibles.push({
      id: `d_${stageNum}_${destructibles.length}`,
      x: cx,
      y: safetyY,
      hp: drop === "sweepea" ? 3 : 2,
      maxHp: drop === "sweepea" ? 3 : 2,
      kind: drop === "sweepea" ? "cage" : "barrel",
      drop,
      broken: false,
      hitFlash: 0,
    });
    safetyY -= 170;
  }

  // Scripted coastal ambush waves triggered as camera approaches triggerY
  const baseCount=stageNum<=6?2+Math.floor(stageNum*.5):Math.min(7,4+Math.floor(stageTier(stageNum)*3));
  for (let wy = def.length - 260; wy > 640; wy -= 185) {
    const shore = def.getShore(wy);
    const waveEnemies = [];
    const count = Math.min(8,baseCount+(rand()<.45?1:0));

    for (let i = 0; i < count; i++) {
      const r = rand();
      let type = "gunner";
      if (stageNum >= 1 && r < 0.28) type = "gunner";
      else if (stageNum >= 1 && r < 0.50) type = "cutlass";
      else if (stageNum >= 1 && r < 0.64 && shore.leftWaterEnd > 65) type = "rowboat";
      else if (stageNum >= 2 && r < 0.76) type = "bomber";
      else if (stageNum >= 2 && r < 0.86) type = "sniper";
      else if (stageNum >= 3 && r < 0.94) type = "shield";
      else if (stageNum >= 3) type = "crab";

      // Periodic coastal cannon emplacements
      if (i === 0 && stageNum >= 2 && wy % 555 < 185) {
        type = "cannon";
      }

      const landMin = shore.leftWaterEnd + 24;
      const landMax = shore.rightWaterStart - 24;
      let ex = Math.round(landMin + rand() * Math.max(40, landMax - landMin));
      let ey = wy - 190 - Math.round(rand() * 140);

      if (type === "rowboat") {
        ex = Math.max(24, shore.leftWaterEnd - 28);
        ey = wy - 120;
      }

      waveEnemies.push({
        type,
        x: ex,
        y: ey,
      });
    }

    waves.push({
      triggerY: wy,
      triggered: false,
      enemies: waveEnemies,
    });
  }

  return {
    def,
    obstacles,
    destructibles,
    waves,
  };
}
