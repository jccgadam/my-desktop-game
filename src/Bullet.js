import Element from './Element.js';

// Bullet 类 - 子弹实例化
export default class Bullet extends Element {
  constructor(scene, x, y, target, damage, towerType) {
    super(scene, x, y);

    this.target = target;
    this.damage = damage;
    this.towerType = towerType;
    this.speed = 400;

    // 创建子弹图像
    this.sprite = scene.add.image(x, y, `bullet_${towerType}`);
  }

  // 重写 setPosition 以同步 sprite
  setPosition(x, y) {
    super.setPosition(x, y);
  }

  // 更新子弹位置
  update(delta) {
    if (!this.active) return false;

    // 目标不存在或已被销毁
    if (!this.target || !this.target.isActive()) {
      this.destroy();
      return false;
    }

    const distance = this.distanceTo(this.target);

    if (distance < 10) {
      // 命中目标
      return true; // 返回 true 表示命中
    } else {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      const moveDistance = (this.speed * delta) / 1000;
      this.x += (dx / distance) * moveDistance;
      this.y += (dy / distance) * moveDistance;

      // 同步 sprite 位置
      this.sprite.x = this.x;
      this.sprite.y = this.y;
      return false;
    }
  }
}
