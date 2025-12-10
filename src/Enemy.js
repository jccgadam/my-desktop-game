import { GAME_CONFIG, ENEMY_TYPES } from './config.js';
import Element from './Element.js';

// Enemy 类 - 敌人实例化
export default class Enemy extends Element {
  constructor(scene, type, path) {
    // 计算起始位置
    const startPoint = path[0];
    const { x, y } = Element.gridToPixel(startPoint.x, startPoint.y);
    super(scene, x, y);

    this.type = type;
    this.config = ENEMY_TYPES[type];
    this.path = path;
    this.pathIndex = 0;
    
    // 应用怪物等级加成
    this.health = scene.getMonsterStat(this.config.health, 'health');
    this.maxHealth = this.health;
    this.speed = scene.getMonsterStat(this.config.speed, 'speed');
    this.baseReward = scene.getMonsterStat(this.config.reward, 'reward');
    this.baseExp = scene.getMonsterStat(this.config.exp, 'exp');
    this.slowTimer = 0;

    // 创建敌人图像（优先使用图片素材，否则使用生成的纹理）
    const imgKey = `enemy_${type}_img`;
    const textureKey = scene.textures.exists(imgKey) ? imgKey : `enemy_${type}`;
    this.sprite = scene.add.image(this.x, this.y, textureKey);
    
    // 如果是图片素材，根据配置的 size 调整缩放
    if (scene.textures.exists(imgKey)) {
      const targetSize = this.config.size * 2;
      const texture = scene.textures.get(imgKey);
      const frame = texture.getSourceImage();
      const scale = targetSize / Math.max(frame.width, frame.height);
      this.sprite.setScale(scale);
    }

    // 血条背景
    this.healthBarBg = scene.add.rectangle(this.x, this.y - 20, 30, 4, 0x000000);
    this.healthBarBg.setDepth(100);

    // 血条
    this.healthBar = scene.add.rectangle(this.x, this.y - 20, 30, 4, 0x00ff00);
    this.healthBar.setDepth(101);
    
    // HP数值显示
    this.healthText = scene.add.text(this.x, this.y - 28, `${this.health}`, {
      fontSize: '10px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
    });
    this.healthText.setOrigin(0.5);
    this.healthText.setDepth(102);

    // 播放出生动画
    this.playScaleAnimation(0, 1, 200);
  }

  // 获取奖励金币（已应用等级加成）
  getReward() {
    return this.baseReward;
  }

  // 获取经验值（已应用等级加成）
  getExp() {
    return this.baseExp;
  }

  // 受到伤害
  takeDamage(damage, isFrostTower = false) {
    this.health -= damage;

    // 冰冻效果
    if (isFrostTower) {
      this.slowTimer = 2000;
    }

    // 更新血条
    const healthPercent = Math.max(0, this.health / this.maxHealth);
    this.healthBar.width = 30 * healthPercent;
    
    // 更新HP数值
    this.healthText.setText(`${Math.max(0, Math.ceil(this.health))}`);

    // 血条颜色变化
    if (healthPercent > 0.5) {
      this.healthBar.setFillStyle(0x00ff00);
    } else if (healthPercent > 0.25) {
      this.healthBar.setFillStyle(0xffff00);
    } else {
      this.healthBar.setFillStyle(0xff0000);
    }

    // 受击闪烁
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0.5,
      duration: 50,
      yoyo: true,
    });

    return this.health <= 0;
  }

  // 更新敌人位置
  update(delta) {
    if (!this.active) return 'inactive';

    // 检查减速效果
    let currentSpeed = this.speed;
    if (this.slowTimer > 0) {
      currentSpeed = this.speed * 0.5;
      this.slowTimer -= delta;
      this.sprite.setTint(0x00ffff);
    } else {
      this.sprite.clearTint();
    }

    // 检查是否到达终点
    if (this.pathIndex >= this.path.length - 1) {
      return 'reached_end';
    }

    // 移动向下一个路径点
    const targetPoint = this.path[this.pathIndex + 1];
    const targetX = targetPoint.x * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
    const targetY = targetPoint.y * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 5) {
      this.pathIndex++;
    } else {
      const moveDistance = (currentSpeed * delta) / 1000;
      this.x += (dx / distance) * moveDistance;
      this.y += (dy / distance) * moveDistance;
    }

    // 更新精灵和血条位置
    this.sprite.x = this.x;
    this.sprite.y = this.y;
    this.healthBarBg.x = this.x;
    this.healthBarBg.y = this.y - 20;
    this.healthBar.x = this.x;
    this.healthBar.y = this.y - 20;
    this.healthText.x = this.x;
    this.healthText.y = this.y - 28;

    return 'moving';
  }

  // 销毁敌人
  destroy(showEffect = true) {
    if (showEffect) {
      // 死亡特效
      const particles = this.scene.add.particles(this.x, this.y, 'particle', {
        speed: { min: 50, max: 150 },
        scale: { start: 0.5, end: 0 },
        lifespan: 500,
        quantity: 10,
        tint: this.config.color,
      });

      this.scene.time.delayedCall(500, () => particles.destroy());
      
      // 显示金钱掉落浮动效果
      const goldText = this.scene.add.text(this.x, this.y, `+${this.baseReward} 💰`, {
        fontSize: '16px',
        fill: '#ffd700',
        fontFamily: 'Arial',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      });
      goldText.setOrigin(0.5);
      goldText.setDepth(200);
      
      this.scene.tweens.add({
        targets: goldText,
        y: this.y - 40,
        alpha: 0,
        duration: 1000,
        onComplete: () => goldText.destroy(),
      });
    }

    this.healthBarBg.destroy();
    this.healthBar.destroy();
    this.healthText.destroy();
    super.destroy();
  }
}
