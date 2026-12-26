import { DIFFICULTIES, WEAPONS } from "./config.js";

export function createInitialCampaignState(diffId = "normal") {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  return {
    difficulty: diff.id,
    stage: 1,
    score: 0,
    gold: diff.startGold,
    lives: diff.startLives,
    combo: 1,
    comboTimer: 0,
    wantedActive: false,
    upgrades: {
      speed: 0,
      fireRate: 0,
      range: 0,
      maxHp: 0,
      magnet: 0,
    },
    ammo: {
      pistol: Infinity,
      blunderbuss: 0,
      gatling: 0,
      magnum: 0,
      compass: 0,
    },
    activeWeapon: "pistol",
    unlockedSkills: {
      spinach: true,
      dash: false,
      smoke: false,
      ricochet: false,
      broadside: false,
      overload: false,
    },
    carryOverSkiff: false,
    carryOverSpinach: 35,
    adUpgrades:{},adSupplies:{},
  };
}

export function createPlayer(campaign, stageStartY) {
  const maxHp = 3 + (campaign.upgrades.maxHp || 0) + (campaign.permanent?.maxHp || 0);
  return {
    x: 240,
    y: stageStartY - 110,
    vx: 0,
    vy: 0,
    radius: 11,
    hp: maxHp,
    maxHp,
    skiffHp: campaign.carryOverSkiff ? 3 : 0,
    spinach: campaign.carryOverSpinach ?? 35,
    spinachTimer: 0,
    stageBoots: 0,
    stageSpyglass: 0,
    fireCooldown: 0,
    skiffHarpoonCooldown: 0,
    invulnTimer: 1.5,
    hurtTimer: 0,
    dashTimer: 0,
    dashDirX: 0,
    dashDirY: -1,
    skillCooldowns: {
      dash: 0,
      smoke: 0,
      broadside: 0,
    },
    shootPoseTimer: 0,
    lastFireAngle: 0,
    walkTimer: 0,
    footprintTimer: 0,
    pipeTimer: 0,
  };
}

export function computePlayerStats(player, campaign) {
  const speedLv = (campaign.upgrades.speed || 0) + (player.stageBoots || 0);
  const fireLv = campaign.upgrades.fireRate || 0;
  const rangeLv = (campaign.upgrades.range || 0) + (player.stageSpyglass || 0);
  const magnetLv = campaign.upgrades.magnet || 0;

  let moveSpeed = 152 + Math.min(8, speedLv) * 16 + (campaign.permanent?.speed || 0)*7;
  if (player.skiffHp > 0) moveSpeed += 38;
  if (player.spinachTimer > 0) moveSpeed += 42;

  const fireRateMult = 1 + fireLv * 0.11 + (player.spinachTimer > 0 ? 0.55 : 0);
  const rangeMult = 1 + Math.min(8, rangeLv) * 0.13 + (player.spinachTimer > 0 ? 0.25 : 0);
  const magnetRadius = 32 + magnetLv * 38 + (campaign.permanent?.magnet || 0)*18;

  return { moveSpeed, fireRateMult, rangeMult, magnetRadius };
}

export function doesShieldBlockShot(enemy, bullet) {
  if (enemy.type !== "shield" || enemy.shieldOpen) return false;
  if (bullet.shieldBreak || bullet.superFist) return false;
  // Straight-up shots (small |vx| relative to |vy|) hit the front buckler;
  // diagonal Gun.Smoke shots (J/L at ±32°) flank around it!
  if (bullet.vy < 0 && Math.abs(bullet.vx) < Math.abs(bullet.vy) * 0.42) {
    return true;
  }
  return false;
}

export function spawnEnemy(type, x, y, diff) {
  const hpMult = diff.enemyHpMult || 1;
  const spdMult = diff.enemySpeedMult || 1;

  const table = {
    gunner: { hp: 2, radius: 11, speed: 62, score: 120, gold: 16, fireCd: 1.45 },
    cutlass: { hp: 2, radius: 11, speed: 108, score: 150, gold: 20, fireCd: 99 },
    bomber: { hp: 3, radius: 12, speed: 52, score: 200, gold: 26, fireCd: 2.3 },
    sniper: { hp: 2, radius: 11, speed: 0, score: 220, gold: 28, fireCd: 2.5 },
    shield: { hp: 4, radius: 13, speed: 48, score: 260, gold: 32, fireCd: 2.2 },
    rowboat: { hp: 3, radius: 14, speed: 58, score: 240, gold: 30, fireCd: 1.9 },
    cannon: { hp: 5, radius: 14, speed: 0, score: 300, gold: 40, fireCd: 2.4 },
    crab: { hp: 2, radius: 10, speed: 95, score: 140, gold: 38, fireCd: 99 },
  };
  const cfg = table[type] || table.gunner;
  const maxHp = Math.max(1, Math.round(cfg.hp * hpMult));

  return {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: cfg.radius,
    hp: maxHp,
    maxHp,
    speed: cfg.speed * spdMult,
    score: cfg.score,
    gold: cfg.gold,
    aiTimer: 0.4 + Math.random() * 0.9,
    fireTimer: cfg.fireCd * (0.65 + Math.random() * 0.5),
    baseFireCd: cfg.fireCd / (diff.enemyFireMult || 1),
    state: "active",
    shieldOpen: false,
    glintTimer: 0,
    hurtTimer: 0,
    stunTimer: 0,
    animTimer: Math.random() * 2,
    dir: type === "crab" ? (Math.random() < 0.5 ? -1 : 1) : 1,
    anchorX: x,
    dead: false,
  };
}

export function spawnBossesForStage(bossCfg, diff, arenaCenterY) {
  const hpMult = diff.enemyHpMult || 1;
  if (bossCfg.twin) {
    return [0, 1].map((idx) => ({
      isBoss: true,
      bossId: bossCfg.id,
      twinIndex: idx,
      key: bossCfg.key,
      x: idx === 0 ? 150 : 330,
      y: arenaCenterY - 170,
      targetX: idx === 0 ? 150 : 330,
      radius: 20,
      hp: Math.round(bossCfg.hp * hpMult),
      maxHp: Math.round(bossCfg.hp * hpMult),
      speed: 88 * (diff.enemySpeedMult || 1),
      phase: 1,
      patternTimer: 1.0 + idx * 0.7,
      patternIndex: idx,
      attackAnimTimer: 0,
      hurtTimer: 0,
      animTimer: 0,
      chargeTimer: 0,
      dead: false,
    }));
  }

  return [
    {
      isBoss: true,
      bossId: bossCfg.id,
      twinIndex: 0,
      key: bossCfg.key,
      x: 240,
      y: arenaCenterY - 175,
      targetX: 240,
      radius: bossCfg.id === 6 ? 26 : 21,
      hp: Math.round(bossCfg.hp * hpMult),
      maxHp: Math.round(bossCfg.hp * hpMult),
      speed: (bossCfg.id === 6 ? 82 : 76) * (diff.enemySpeedMult || 1),
      phase: 1,
      patternTimer: 1.1,
      patternIndex: 0,
      attackAnimTimer: 0,
      hurtTimer: 0,
      animTimer: 0,
      chargeTimer: 0,
      dead: false,
    },
  ];
}

export function createWeaponProjectiles(weaponId, x, y, angleDeg, rangeMult, isSuper, overload) {
  if (isSuper) {
    const rad = (angleDeg * Math.PI) / 180;
    const speed = 520;
    return [
      {
        x,
        y: y - 10,
        vx: Math.sin(rad) * speed,
        vy: -Math.cos(rad) * speed,
        damage: overload ? 3.5 : 2.6,
        radius: 10,
        sprite: "proj_anchor_fist",
        pierce: true,
        shieldBreak: true,
        superFist: true,
        explosive: overload,
        homing: false,
        bounces: 1,
        life: (390 * rangeMult) / speed,
        hitIds: new Set(),
      },
    ];
  }

  const w = WEAPONS[weaponId] || WEAPONS.pistol;
  const list = [];

  if (w.id === "pistol") {
    const rad = (angleDeg * Math.PI) / 180;
    const perpX = Math.cos(rad);
    const perpY = Math.sin(rad);
    for (const side of [-1, 1]) {
      list.push({
        x: x + perpX * w.spreadOffset * side,
        y: y - 8 + perpY * 4 * side,
        vx: Math.sin(rad) * w.speed,
        vy: -Math.cos(rad) * w.speed,
        damage: w.damage,
        radius: 5,
        sprite: w.projSprite,
        pierce: false,
        shieldBreak: false,
        homing: false,
        bounces: 0,
        life: (w.range * rangeMult) / w.speed,
        hitIds: new Set(),
      });
    }
  } else if (w.id === "blunderbuss") {
    const half = Math.floor(w.pellets / 2);
    for (let i = -half; i <= half; i++) {
      const a = angleDeg + i * (w.pelletFanDeg * 0.45);
      const rad = (a * Math.PI) / 180;
      list.push({
        x,
        y: y - 8,
        vx: Math.sin(rad) * w.speed,
        vy: -Math.cos(rad) * w.speed,
        damage: w.damage,
        radius: 5,
        sprite: w.projSprite,
        pierce: false,
        shieldBreak: false,
        homing: false,
        bounces: 0,
        life: (w.range * rangeMult) / w.speed,
        hitIds: new Set(),
      });
    }
  } else {
    const jitter = w.jitterDeg ? (Math.random() - 0.5) * w.jitterDeg : 0;
    const rad = ((angleDeg + jitter) * Math.PI) / 180;
    list.push({
      x,
      y: y - 10,
      vx: Math.sin(rad) * w.speed,
      vy: -Math.cos(rad) * w.speed,
      damage: w.damage,
      radius: w.id === "magnum" ? 7 : 6,
      sprite: w.projSprite,
      pierce: w.pierce,
      shieldBreak: w.shieldBreak,
      homing: w.homing,
      bounces: 0,
      life: (w.range * rangeMult) / w.speed,
      hitIds: new Set(),
    });
  }
  return list;
}
