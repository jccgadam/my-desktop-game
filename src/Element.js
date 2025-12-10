import { GAME_CONFIG } from './config.js';

// Element 基类 - 所有游戏元素的基类
export default class Element {
  constructor(scene, x, y) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.active = true;
    this.sprite = null;
  }

  // 检查元素是否激活
  isActive() {
    return this.active;
  }

  // 设置位置
  setPosition(x, y) {
    this.x = x;
    this.y = y;
    if (this.sprite) {
      this.sprite.x = x;
      this.sprite.y = y;
    }
  }

  // 根据网格坐标计算像素坐标
  static gridToPixel(gridX, gridY) {
    return {
      x: gridX * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2,
      y: gridY * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2,
    };
  }

  // 计算与另一个元素的距离
  distanceTo(other) {
    const dx = other.x - this.x;
    const dy = other.y - this.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // 播放缩放动画
  playScaleAnimation(from = 0, to = 1, duration = 200) {
    if (this.sprite) {
      this.sprite.setScale(from);
      this.scene.tweens.add({
        targets: this.sprite,
        scale: to,
        duration: duration,
        ease: 'Back.easeOut',
      });
    }
  }

  // 更新方法（子类需要重写）
  update(delta) {
    // 子类实现
  }

  // 销毁元素
  destroy() {
    this.active = false;
    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }
}
