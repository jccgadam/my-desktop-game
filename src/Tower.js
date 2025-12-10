import { TOWER_TYPES, TOWER_UPGRADE_CONFIG } from './config.js';
import Element from './Element.js';
import Bullet from './Bullet.js';

// Tower 类 - 塔防御塔的实例化
export default class Tower extends Element {
  constructor(scene, gridX, gridY, type, level = 1) {
    // 计算像素坐标
    const { x, y } = Element.gridToPixel(gridX, gridY);
    super(scene, x, y);

    this.gridX = gridX;
    this.gridY = gridY;
    this.type = type;
    this.config = TOWER_TYPES[type];
    this.level = level;  // 塔等级
    this.lastFired = 0;

    // 创建塔的图像
    this.sprite = scene.add.image(this.x, this.y, `tower_${type}`);
    this.sprite.setInteractive({ useHandCursor: true, draggable: true });
    
    // 创建等级显示
    this.levelText = scene.add.text(this.x + 15, this.y + 15, `${this.level}`, {
      fontSize: '12px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    this.levelText.setOrigin(0.5);
    this.levelText.setDepth(50);
    
    // 设置 hover 事件
    this.sprite.on('pointerover', () => {
      scene.showTowerRange(this);
    });
    
    this.sprite.on('pointerout', () => {
      scene.hideTowerRange();
    });
    
    // 点击事件 - 波次未开始时可以操作塔
    this.sprite.on('pointerdown', (pointer) => {
      scene.onTowerPointerDown(this, pointer);
    });
    
    this.sprite.on('pointerup', () => {
      scene.onTowerPointerUp(this);
    });

    // 播放放置动画
    this.playScaleAnimation(0, 1, 200);
    this.updateVisual();
  }
  
  // 获取升级费用
  getUpgradeCost() {
    if (this.level >= TOWER_UPGRADE_CONFIG.maxLevel) return Infinity;
    return Math.floor(this.config.cost * TOWER_UPGRADE_CONFIG.upgradeCostMultiplier * this.level);
  }
  
  // 升级塔
  upgrade() {
    if (this.level >= TOWER_UPGRADE_CONFIG.maxLevel) return false;
    this.level++;
    this.updateVisual();
    
    // 升级动画
    this.scene.tweens.add({
      targets: this.sprite,
      scale: 1.3,
      duration: 150,
      yoyo: true,
      onComplete: () => this.sprite.setScale(1),
    });
    
    return true;
  }
  
  // 更新视觉效果（根据等级）
  updateVisual() {
    this.levelText.setText(`${this.level}`);
    
    // 等级越高颜色越亮
    const tint = this.level > 1 ? 0xffffff : 0xffffff;
    this.sprite.setTint(tint);
    
    // 高等级显示光环效果
    if (this.levelGlow) {
      this.levelGlow.destroy();
    }
    
    if (this.level >= 3) {
      this.levelGlow = this.scene.add.circle(this.x, this.y, 30, 0xffd700, 0.2);
      this.levelGlow.setDepth(0);
    }
  }
  
  // 获取退款金额（返还总投入的100%）
  getRefundAmount() {
    // 基础花费 + 所有升级花费
    let total = this.config.cost;
    for (let i = 1; i < this.level; i++) {
      total += Math.floor(this.config.cost * TOWER_UPGRADE_CONFIG.upgradeCostMultiplier * i);
    }
    return total;
  }
  
  // 获取等级加成倍数
  getLevelMultiplier(stat) {
    const bonusMap = {
      damage: TOWER_UPGRADE_CONFIG.damageBonus,
      range: TOWER_UPGRADE_CONFIG.rangeBonus,
      fireRate: TOWER_UPGRADE_CONFIG.fireRateBonus,
    };
    const bonus = bonusMap[stat] || 0;
    return 1 + bonus * (this.level - 1);
  }

  // 获取实际攻击速度（应用塔等级加成 + 全局加成）
  getFireRate() {
    let rate = this.config.fireRate / this.getLevelMultiplier('fireRate');  // 攻速提升 = 间隔缩短
    if (this.scene.levelSystem) {
      return this.scene.levelSystem.getTowerStat(rate, 'fireRate');
    }
    return rate;
  }

  // 获取实际射程（应用塔等级加成 + 全局加成）
  getRange() {
    let range = this.config.range * this.getLevelMultiplier('range');
    if (this.scene.levelSystem) {
      return this.scene.levelSystem.getTowerStat(range, 'range');
    }
    return range;
  }

  // 获取实际伤害（应用塔等级加成 + 全局加成）
  getDamage() {
    let damage = this.config.damage * this.getLevelMultiplier('damage');
    if (this.scene.levelSystem) {
      return this.scene.levelSystem.getTowerStat(damage, 'damage');
    }
    return damage;
  }

  // 检查是否可以攻击
  canFire(time, gameSpeed = 1) {
    // 游戏速度越快，攻击间隔越短
    const adjustedFireRate = this.getFireRate() / gameSpeed;
    return time - this.lastFired >= adjustedFireRate;
  }

  // 查找射程内最近的敌人
  findTarget(enemies) {
    let closestEnemy = null;
    let closestDistance = this.getRange();

    enemies.forEach((enemy) => {
      if (!enemy.isActive()) return;

      const distance = this.distanceTo(enemy);

      if (distance < closestDistance) {
        closestDistance = distance;
        closestEnemy = enemy;
      }
    });

    return closestEnemy;
  }

  // 发射子弹
  fire(target, time) {
    this.lastFired = time;

    // 塔的射击动画
    this.scene.tweens.add({
      targets: this.sprite,
      scale: 1.1,
      duration: 50,
      yoyo: true,
    });

    return new Bullet(this.scene, this.x, this.y, target, this.getDamage(), this.type);
  }

  // 更新塔的逻辑
  update(time, enemies, gameSpeed = 1) {
    if (!this.canFire(time, gameSpeed)) return null;

    const target = this.findTarget(enemies);
    if (target) {
      return this.fire(target, time);
    }
    return null;
  }
  
  // 销毁塔
  destroy() {
    if (this.levelText) this.levelText.destroy();
    if (this.levelGlow) this.levelGlow.destroy();
    super.destroy();
  }
}
