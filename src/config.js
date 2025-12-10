// 敌人类型枚举
export const ENEMY_TYPE = {
  NORMAL: 'normal',
  FAST: 'fast',
  TANK: 'tank',
  BOSS: 'boss',
};

// 游戏配置
export const GAME_CONFIG = {
  gridSize: 50,       // 格子大小
  mapWidth: 24,       // 地图宽度
  mapHeight: 10,      // 地图高度（缩小以适应手机屏幕）
  startGold: 200,
  startLives: 20,
  waveDelay: 3000,
};

// 怪物等级配置
export const MONSTER_LEVEL_CONFIG = {
  // 每波次增加的等级
  levelPerWave: 1,
  // 每级属性加成
  healthBonus: 0.15,    // 生命值 +15%/级
  speedBonus: 0.05,     // 速度 +5%/级
  rewardBonus: 0.10,    // 奖励 +10%/级
  expBonus: 0.10,       // 经验 +10%/级
};

// 塔升级配置
export const TOWER_UPGRADE_CONFIG = {
  maxLevel: 5,           // 最大等级
  // 每级属性加成（相对于基础属性）
  damageBonus: 0.25,     // 伤害 +25%/级
  rangeBonus: 0.10,      // 射程 +10%/级
  fireRateBonus: 0.10,   // 攻速 +10%/级
  // 升级费用 = 基础cost * upgradeCostMultiplier * 当前等级
  // 与合并成本相当，但保留塔位
  upgradeCostMultiplier: 1.0,
};

// 塔的配置
export const TOWER_TYPES = {
  basic: {
    name: '基础塔',
    cost: 50,
    damage: 25,
    range: 120,
    fireRate: 1000,
    color: 0x4a90d9,
    bulletColor: 0x87ceeb,
  },
  cannon: {
    name: '炮塔',
    cost: 100,
    damage: 60,
    range: 100,
    fireRate: 2000,
    color: 0xd94a4a,
    bulletColor: 0xff6b6b,
  },
  sniper: {
    name: '狙击塔',
    cost: 150,
    damage: 100,
    range: 200,
    fireRate: 3000,
    color: 0x9b59b6,
    bulletColor: 0xe74c3c,
  },
  frost: {
    name: '冰冻塔',
    cost: 75,
    damage: 15,
    range: 100,
    fireRate: 800,
    color: 0x00d4ff,
    bulletColor: 0xaaffff,
    slowEffect: 0.5,
  },
};

// 敌人配置
// type: 敌人类型（使用 ENEMY_TYPE 枚举）
// image: 图片路径（相对于 public 文件夹），如果不设置则使用生成的圆形纹理
// bonusRewards: Boss类型击杀后的额外奖励选择次数
export const ENEMY_TYPES = {
  basic: { type: ENEMY_TYPE.NORMAL, health: 100, speed: 60, reward: 15, exp: 10, color: 0xe74c3c, size: 14, image: 'enemy/basic.png' },
  fast: { type: ENEMY_TYPE.FAST, health: 60, speed: 120, reward: 20, exp: 15, color: 0xf39c12, size: 10, image: 'enemy/fast.svg' },
  tank: { type: ENEMY_TYPE.TANK, health: 300, speed: 40, reward: 40, exp: 30, color: 0x8e44ad, size: 18 },
  boss: { type: ENEMY_TYPE.BOSS, health: 1000, speed: 30, reward: 100, exp: 100, color: 0x2c3e50, size: 24, bonusRewards: 1 },
  megaBoss: { type: ENEMY_TYPE.BOSS, health: 3000, speed: 20, reward: 500, exp: 500, color: 0xff0000, size: 32, bonusRewards: 3 },
};

// 升级系统配置
export const LEVEL_CONFIG = {
  baseExp: 100,        // 1级升到2级所需经验
  expMultiplier: 1.5,  // 每级经验递增倍率
  maxLevel: 20,        // 最大等级
};

// 奖励配置
export const REWARDS = {
  // 塔属性强化
  tower_damage: [
    { id: 'damage_10', name: '伤害 +10%', description: '所有塔伤害提升10%', type: 'tower_stat', stat: 'damage', value: 0.1, rarity: 'common' },
    { id: 'damage_20', name: '伤害 +20%', description: '所有塔伤害提升20%', type: 'tower_stat', stat: 'damage', value: 0.2, rarity: 'rare' },
    { id: 'damage_35', name: '伤害 +35%', description: '所有塔伤害提升35%', type: 'tower_stat', stat: 'damage', value: 0.35, rarity: 'epic' },
  ],
  tower_range: [
    { id: 'range_10', name: '射程 +10%', description: '所有塔射程提升10%', type: 'tower_stat', stat: 'range', value: 0.1, rarity: 'common' },
    { id: 'range_20', name: '射程 +20%', description: '所有塔射程提升20%', type: 'tower_stat', stat: 'range', value: 0.2, rarity: 'rare' },
  ],
  tower_speed: [
    { id: 'speed_15', name: '攻速 +15%', description: '所有塔攻击速度提升15%', type: 'tower_stat', stat: 'fireRate', value: 0.15, rarity: 'common' },
    { id: 'speed_25', name: '攻速 +25%', description: '所有塔攻击速度提升25%', type: 'tower_stat', stat: 'fireRate', value: 0.25, rarity: 'rare' },
  ],
  // 全局效果
  global: [
    { id: 'gold_bonus', name: '金币 +20%', description: '击杀敌人获得的金币增加20%', type: 'global', effect: 'goldBonus', value: 0.2, rarity: 'common' },
    { id: 'exp_bonus', name: '经验 +25%', description: '击杀敌人获得的经验增加25%', type: 'global', effect: 'expBonus', value: 0.25, rarity: 'rare' },
    { id: 'enemy_slow', name: '敌人减速', description: '所有敌人移动速度降低15%', type: 'global', effect: 'enemySlow', value: 0.15, rarity: 'rare' },
  ],
  // 特殊效果
  special: [
    { id: 'critical', name: '暴击几率', description: '攻击有15%几率造成双倍伤害', type: 'special', effect: 'critical', value: 0.15, rarity: 'epic' },
    { id: 'chain', name: '连锁闪电', description: '攻击有20%几率连锁到附近敌人', type: 'special', effect: 'chain', value: 0.2, rarity: 'epic' },
    { id: 'burn', name: '燃烧伤害', description: '攻击附带3秒持续燃烧伤害', type: 'special', effect: 'burn', value: 3, rarity: 'rare' },
  ],
  // 资源奖励
  resource: [
    { id: 'gold_100', name: '金币 +100', description: '立即获得100金币', type: 'instant', effect: 'gold', value: 100, rarity: 'common' },
    { id: 'gold_200', name: '金币 +200', description: '立即获得200金币', type: 'instant', effect: 'gold', value: 200, rarity: 'rare' },
    { id: 'life_1', name: '生命 +1', description: '立即获得1点生命值', type: 'instant', effect: 'life', value: 1, rarity: 'rare' },
  ],
};

// 波次配置
export const WAVES = [
  { enemies: [{ type: 'basic', count: 5 }], delay: 1000 },
  { enemies: [{ type: 'basic', count: 8 }], delay: 900 },
  { enemies: [{ type: 'basic', count: 5 }, { type: 'fast', count: 3 }], delay: 800 },
  { enemies: [{ type: 'fast', count: 8 }], delay: 700 },
  { enemies: [{ type: 'basic', count: 5 }, { type: 'tank', count: 2 }], delay: 800 },
  { enemies: [{ type: 'tank', count: 5 }], delay: 1000 },
  { enemies: [{ type: 'fast', count: 10 }, { type: 'tank', count: 3 }], delay: 600 },
  { enemies: [{ type: 'basic', count: 10 }, { type: 'fast', count: 5 }, { type: 'tank', count: 3 }], delay: 500 },
  { enemies: [{ type: 'boss', count: 2 }, { type: 'tank', count: 5 }], delay: 800 },
  { enemies: [{ type: 'megaBoss', count: 1 }], delay: 0, isBossWave: true },  // 第10波：超级Boss
];

// 地图定义 (0=可建造, 1=路径, 2=起点, 3=终点) - 24x10 地图
export const MAP = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [2, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 3],
  [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
];

// 路径点 (敌人行走路线)
export const PATH = [
  { x: 0, y: 1 },
  { x: 5, y: 1 },
  { x: 5, y: 4 },
  { x: 9, y: 4 },
  { x: 9, y: 7 },
  { x: 18, y: 7 },
  { x: 18, y: 1 },
  { x: 23, y: 1 },
];
