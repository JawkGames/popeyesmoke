export const VERSION="1.1.0";
// Verified existing Popeye Smoke Android AdMob application and units.
// iOS has no configured app/unit: the adapter deliberately declines native ads on iOS.
export const AD_CONFIG={
  appId:"ca-app-pub-7983529419004158~6235646250",
  interstitialId:"ca-app-pub-7983529419004158/3090287367",
  rewardedId:"ca-app-pub-7983529419004158/2296401242",
  rewardedInterstitialId:"ca-app-pub-7983529419004158/8693967830",
  maxAdContentRating:"Teen",isTestMode:false,interstitialCooldown:95,afterRewardQuiet:60
};
export const CANVAS_WIDTH = 480;
export const CANVAS_HEIGHT = 640;

export const DIFFICULTIES = {
  normal: {
    id: "normal",
    enemyHpMult: 1.0,
    enemyFireMult: 1.0,
    enemySpeedMult: 1.0,
    startLives: 3,
    startGold: 120,
    scoreMult: 1.0,
  },
  hard: {
    id: "hard",
    enemyHpMult: 1.25,
    enemyFireMult: 1.22,
    enemySpeedMult: 1.12,
    startLives: 3,
    startGold: 150,
    scoreMult: 1.35,
  },
  nightmare: {
    id: "nightmare",
    enemyHpMult: 1.55,
    enemyFireMult: 1.45,
    enemySpeedMult: 1.25,
    startLives: 2,
    startGold: 220,
    scoreMult: 1.8,
  },
};

export const WEAPONS = {
  pistol: {
    id: "pistol",
    slot: 1,
    icon: "icon_pistol",
    projSprite: "proj_bullet",
    infinite: true,
    cooldown: 0.21,
    damage: 1,
    speed: 440,
    range: 300,
    pellets: 2,
    spreadOffset: 9,
    pierce: false,
    shieldBreak: false,
    homing: false,
    sfx: "shootPistol",
  },
  blunderbuss: {
    id: "blunderbuss",
    slot: 2,
    icon: "icon_blunderbuss",
    projSprite: "proj_bullet",
    infinite: false,
    cooldown: 0.38,
    damage: 1.35,
    speed: 410,
    range: 240,
    pellets: 5,
    pelletFanDeg: 18,
    pierce: false,
    shieldBreak: false,
    homing: false,
    sfx: "shootBlunderbuss",
    ammoPack: 36,
    shopCost: 140,
  },
  gatling: {
    id: "gatling",
    slot: 3,
    icon: "icon_gatling",
    projSprite: "proj_harpoon",
    infinite: false,
    cooldown: 0.085,
    damage: 0.9,
    speed: 520,
    range: 340,
    pellets: 1,
    jitterDeg: 4,
    pierce: false,
    shieldBreak: false,
    homing: false,
    sfx: "shootGatling",
    ammoPack: 90,
    shopCost: 180,
  },
  magnum: {
    id: "magnum",
    slot: 4,
    icon: "icon_magnum",
    projSprite: "proj_magnum",
    infinite: false,
    cooldown: 0.34,
    damage: 3.2,
    speed: 580,
    range: 420,
    pellets: 1,
    pierce: true,
    shieldBreak: true,
    homing: false,
    sfx: "shootMagnum",
    ammoPack: 28,
    shopCost: 220,
  },
  compass: {
    id: "compass",
    slot: 5,
    icon: "icon_compass",
    projSprite: "proj_compass",
    infinite: false,
    cooldown: 0.24,
    damage: 1.8,
    speed: 380,
    range: 460,
    pellets: 1,
    pierce: false,
    shieldBreak: false,
    homing: true,
    sfx: "shootCompass",
    ammoPack: 40,
    shopCost: 250,
  },
};

export const WEAPON_ORDER = ["pistol", "blunderbuss", "gatling", "magnum", "compass"];

export const SHOP_UPGRADES = [
  { id: "speed", icon: "item_boots", maxLevel: 5, baseCost: 110, stepCost: 75 },
  { id: "fireRate", icon: "item_spinach", maxLevel: 5, baseCost: 130, stepCost: 85 },
  { id: "range", icon: "item_spyglass", maxLevel: 5, baseCost: 100, stepCost: 65 },
  { id: "maxHp", icon: "item_burger", maxLevel: 3, baseCost: 180, stepCost: 120 },
  { id: "magnet", icon: "item_gold_0", maxLevel: 3, baseCost: 120, stepCost: 80 },
];

export const SHOP_SUPPLIES = [
  { id: "burger", icon: "item_burger", cost: 90 },
  { id: "skiff", icon: "item_skiff_bell", cost: 240 },
  { id: "spinachCan", icon: "item_spinach", cost: 160 },
  { id: "wantedScroll", icon: "item_wanted", cost: 180 },
  { id: "extraLife", icon: "item_1up", cost: 320 },
];

export const SKILL_UNLOCK_BY_STAGE = {
  1: { id: "dash", icon: "popeye_dash_0", cooldown: 3.5, active: true },
  2: { id: "smoke", icon: "fx_explosion_3", cooldown: 8.0, active: true },
  3: { id: "ricochet", icon: "proj_compass", cooldown: 0, active: false },
  4: { id: "broadside", icon: "proj_cannonball", cooldown: 12.0, active: true },
  5: { id: "overload", icon: "super_gulp", cooldown: 0, active: false },
};

export const STORAGE_KEYS = {
  HIGH_SCORES: "popeyesmoke_highscores_v1",
  NG_PLUS: "popeyesmoke_ngplus_unlocked_v1",
  LANG: "popeyesmoke_lang_v1",
};
