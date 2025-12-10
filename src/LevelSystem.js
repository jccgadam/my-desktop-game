import { LEVEL_CONFIG, REWARDS } from './config.js';

// 升级系统类
export default class LevelSystem {
  constructor(scene) {
    this.scene = scene;
    this.level = 1;
    this.exp = 0;
    this.totalExp = 0;
    
    // 当前拥有的奖励效果
    this.obtainedRewards = [];      // 已获得的奖励ID列表
    this.towerModifiers = {         // 塔属性加成
      damage: 0,
      range: 0,
      fireRate: 0,
    };
    this.globalEffects = {          // 全局效果
      goldBonus: 0,
      expBonus: 0,
      enemySlow: 0,
    };
    this.specialEffects = {         // 特殊效果
      critical: 0,
      chain: 0,
      burn: 0,
    };
  }

  // 计算升到下一级所需经验
  getExpToNextLevel() {
    if (this.level >= LEVEL_CONFIG.maxLevel) {
      return Infinity;
    }
    return Math.floor(LEVEL_CONFIG.baseExp * Math.pow(LEVEL_CONFIG.expMultiplier, this.level - 1));
  }

  // 获取当前经验进度百分比
  getExpProgress() {
    const needed = this.getExpToNextLevel();
    if (needed === Infinity) return 1;
    return this.exp / needed;
  }

  // 添加经验
  addExp(amount) {
    // 应用经验加成
    const bonusMultiplier = 1 + this.globalEffects.expBonus;
    const actualExp = Math.floor(amount * bonusMultiplier);
    
    this.exp += actualExp;
    this.totalExp += actualExp;

    // 检查是否升级
    const expNeeded = this.getExpToNextLevel();
    if (this.exp >= expNeeded && this.level < LEVEL_CONFIG.maxLevel) {
      this.exp -= expNeeded;
      this.level++;
      return true; // 返回 true 表示升级了
    }
    return false;
  }

  // 生成随机奖励（三选一）
  generateRewards(count = 3) {
    const allRewards = [];
    
    // 收集所有可用奖励
    Object.values(REWARDS).forEach(category => {
      category.forEach(reward => {
        // 过滤掉已经获得的奖励（除了即时奖励可以重复获得）
        if (reward.type === 'instant' || !this.obtainedRewards.includes(reward.id)) {
          allRewards.push(reward);
        }
      });
    });

    // 根据稀有度加权随机
    const weightedRewards = [];
    allRewards.forEach(reward => {
      let weight = 1;
      switch (reward.rarity) {
        case 'common': weight = 60; break;
        case 'rare': weight = 30; break;
        case 'epic': weight = 10; break;
      }
      for (let i = 0; i < weight; i++) {
        weightedRewards.push(reward);
      }
    });

    // 随机选择不重复的奖励
    const selected = [];
    const usedIds = new Set();
    
    while (selected.length < count && weightedRewards.length > 0) {
      const index = Math.floor(Math.random() * weightedRewards.length);
      const reward = weightedRewards[index];
      
      if (!usedIds.has(reward.id)) {
        selected.push(reward);
        usedIds.add(reward.id);
      }
      weightedRewards.splice(index, 1);
    }

    return selected;
  }

  // 应用选中的奖励
  applyReward(reward) {
    // 记录获得的奖励（非即时奖励）
    if (reward.type !== 'instant') {
      this.obtainedRewards.push(reward.id);
    }

    switch (reward.type) {
      case 'tower_stat':
        // 塔属性加成（累加）
        this.towerModifiers[reward.stat] += reward.value;
        break;

      case 'global':
        // 全局效果（累加）
        this.globalEffects[reward.effect] += reward.value;
        break;

      case 'special':
        // 特殊效果（累加）
        this.specialEffects[reward.effect] += reward.value;
        break;

      case 'instant':
        // 即时奖励
        if (reward.effect === 'gold') {
          this.scene.gold += reward.value;
        } else if (reward.effect === 'life') {
          this.scene.lives += reward.value;
        }
        this.scene.updateUI();
        break;
    }
  }

  // 获取塔的实际属性（应用加成后）
  getTowerStat(baseStat, statType) {
    const modifier = this.towerModifiers[statType] || 0;
    
    if (statType === 'fireRate') {
      // 攻速是减少冷却时间，所以是除法
      return Math.round(baseStat / (1 + modifier));
    }
    
    // 伤害和射程是增加，所以是乘法
    return Math.round(baseStat * (1 + modifier));
  }

  // 获取金币奖励（应用加成后）
  getGoldReward(baseGold) {
    return Math.floor(baseGold * (1 + this.globalEffects.goldBonus));
  }

  // 获取敌人速度（应用减速后）
  getEnemySpeed(baseSpeed) {
    return Math.round(baseSpeed * (1 - this.globalEffects.enemySlow));
  }

  // 检查暴击
  checkCritical() {
    return Math.random() < this.specialEffects.critical;
  }

  // 检查连锁
  checkChain() {
    return Math.random() < this.specialEffects.chain;
  }

  // 获取燃烧时间
  getBurnDuration() {
    return this.specialEffects.burn;
  }
}
