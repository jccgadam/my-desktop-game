import Phaser from 'phaser';
import { GAME_CONFIG, TOWER_TYPES, TOWER_UPGRADE_CONFIG, ENEMY_TYPES, ENEMY_TYPE, WAVES, MAP, PATH, MONSTER_LEVEL_CONFIG } from './config.js';
import Tower from './Tower.js';
import Enemy from './Enemy.js';
import LevelSystem from './LevelSystem.js';

class TowerDefenseScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TowerDefenseScene' });
  }

  init() {
    this.gold = GAME_CONFIG.startGold;
    this.lives = GAME_CONFIG.startLives;
    this.currentWave = 0;
    this.waveInProgress = false;
    this.gameOver = false;
    this.victory = false;
    this.selectedTower = 'basic';
    this.towers = [];
    this.enemies = [];
    this.bullets = [];
    this.placedTowers = new Map();
    
    // 初始化升级系统
    this.levelSystem = new LevelSystem(this);
    this.isShowingRewards = false; // 是否正在显示奖励界面
    this.isShowingConfirm = false; // 是否正在显示确认对话框
    
    // 游戏速度控制
    this.gameSpeed = 1;
    this.speedOptions = [1, 2, 3];
    
    // 怪物等级（随波次增加）
    this.monsterLevel = 1;
    
    // 轮数计数
    this.cycleCount = 0;
    
    // 拖拽合并
    this.isDragging = false;
    this.dragTower = null;
    this.dragGhost = null;
  }

  preload() {
    // 自动加载敌人图片（根据配置中的 image 字段）
    Object.entries(ENEMY_TYPES).forEach(([key, enemy]) => {
      if (enemy.image) {
        this.load.image(`enemy_${key}_img`, enemy.image);
      }
    });
    
    // 创建所有需要的纹理
    this.createTextures();
  }

  createTextures() {
    // 创建地面纹理
    const groundGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    groundGraphics.fillStyle(0x2d5a27, 1);
    groundGraphics.fillRect(0, 0, GAME_CONFIG.gridSize, GAME_CONFIG.gridSize);
    groundGraphics.lineStyle(1, 0x1a3d18, 0.3);
    groundGraphics.strokeRect(0, 0, GAME_CONFIG.gridSize, GAME_CONFIG.gridSize);
    groundGraphics.generateTexture('ground', GAME_CONFIG.gridSize, GAME_CONFIG.gridSize);
    groundGraphics.destroy();

    // 创建路径纹理
    const pathGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    pathGraphics.fillStyle(0x8b7355, 1);
    pathGraphics.fillRect(0, 0, GAME_CONFIG.gridSize, GAME_CONFIG.gridSize);
    pathGraphics.fillStyle(0x6b5344, 0.5);
    for (let i = 0; i < 8; i++) {
      const x = Phaser.Math.Between(2, GAME_CONFIG.gridSize - 4);
      const y = Phaser.Math.Between(2, GAME_CONFIG.gridSize - 4);
      pathGraphics.fillCircle(x, y, 2);
    }
    pathGraphics.generateTexture('path', GAME_CONFIG.gridSize, GAME_CONFIG.gridSize);
    pathGraphics.destroy();

    // 创建塔的纹理
    const gridSize = GAME_CONFIG.gridSize;
    Object.entries(TOWER_TYPES).forEach(([key, tower]) => {
      const towerGraphics = this.make.graphics({ x: 0, y: 0, add: false });
      
      const center = gridSize / 2;
      const baseSize = gridSize * 0.8;
      const baseOffset = (gridSize - baseSize) / 2;
      
      // 塔基座
      towerGraphics.fillStyle(0x333333, 1);
      towerGraphics.fillRoundedRect(baseOffset, baseOffset, baseSize, baseSize, 5);
      
      // 塔主体
      towerGraphics.fillStyle(tower.color, 1);
      towerGraphics.fillCircle(center, center, gridSize * 0.3);
      
      // 塔顶部高光
      towerGraphics.fillStyle(0xffffff, 0.3);
      towerGraphics.fillCircle(center - 4, center - 4, gridSize * 0.1);
      
      towerGraphics.generateTexture(`tower_${key}`, gridSize, gridSize);
      towerGraphics.destroy();
    });

    // 创建子弹纹理
    Object.entries(TOWER_TYPES).forEach(([key, tower]) => {
      const bulletGraphics = this.make.graphics({ x: 0, y: 0, add: false });
      bulletGraphics.fillStyle(tower.bulletColor, 1);
      bulletGraphics.fillCircle(4, 4, 4);
      bulletGraphics.fillStyle(0xffffff, 0.5);
      bulletGraphics.fillCircle(3, 3, 2);
      bulletGraphics.generateTexture(`bullet_${key}`, 8, 8);
      bulletGraphics.destroy();
    });

    // 创建敌人纹理
    Object.entries(ENEMY_TYPES).forEach(([key, enemy]) => {
      // 如果有图片素材，跳过生成纹理（在 create 中会使用图片）
      if (this.textures.exists(`enemy_${key}_img`)) {
        return;
      }
      
      const enemyGraphics = this.make.graphics({ x: 0, y: 0, add: false });
      const size = enemy.size;
      
      // 敌人身体
      enemyGraphics.fillStyle(enemy.color, 1);
      enemyGraphics.fillCircle(size, size, size);
      
      // 边框
      enemyGraphics.lineStyle(2, 0x000000, 0.5);
      enemyGraphics.strokeCircle(size, size, size);
      
      // 高光
      enemyGraphics.fillStyle(0xffffff, 0.3);
      enemyGraphics.fillCircle(size - 4, size - 4, size / 3);
      
      enemyGraphics.generateTexture(`enemy_${key}`, size * 2, size * 2);
      enemyGraphics.destroy();
    });
  }

  create() {
    // 绘制地图
    this.drawMap();
    
    // 创建UI
    this.createUI();
    
    // 设置输入事件
    this.setupInput();
    
    // 创建粒子效果
    this.createParticles();
    
    // 显示开始提示
    this.showWaveMessage('点击 "开始波次" 按钮开始游戏！');
  }

  drawMap() {
    // 先铺满整个地图区域为绿色草地
    for (let y = 0; y < GAME_CONFIG.mapHeight; y++) {
      for (let x = 0; x < GAME_CONFIG.mapWidth; x++) {
        const posX = x * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
        const posY = y * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
        this.add.image(posX, posY, 'ground');
      }
    }
    
    // 再绘制路径（覆盖在草地上）
    for (let y = 0; y < GAME_CONFIG.mapHeight; y++) {
      for (let x = 0; x < GAME_CONFIG.mapWidth; x++) {
        const tileType = MAP[y][x];
        const posX = x * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
        const posY = y * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
        
        // 只绘制路径（1=路径, 2=起点, 3=终点）
        if (tileType >= 1) {
          this.add.image(posX, posY, 'path');
        }
        
        // 标记起点和终点
        if (tileType === 2) {
          const startMarker = this.add.text(posX, posY, '🏠', { fontSize: '24px' });
          startMarker.setOrigin(0.5);
        } else if (tileType === 3) {
          const endMarker = this.add.text(posX, posY, '🏰', { fontSize: '24px' });
          endMarker.setOrigin(0.5);
        }
      }
    }
    
    // 绘制网格线
    const gridGraphics = this.add.graphics();
    gridGraphics.lineStyle(1, 0x000000, 0.1);
    for (let x = 0; x <= GAME_CONFIG.mapWidth; x++) {
      gridGraphics.moveTo(x * GAME_CONFIG.gridSize, 0);
      gridGraphics.lineTo(x * GAME_CONFIG.gridSize, GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize);
    }
    for (let y = 0; y <= GAME_CONFIG.mapHeight; y++) {
      gridGraphics.moveTo(0, y * GAME_CONFIG.gridSize);
      gridGraphics.lineTo(GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize, y * GAME_CONFIG.gridSize);
    }
    gridGraphics.strokePath();
  }

  createUI() {
    const mapBottom = GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize;
    const uiHeight = 100;
    const uiY = mapBottom;
    
    // UI背景 - 完全贴底
    const uiBg = this.add.rectangle(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      mapBottom + uiHeight / 2,
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize,
      uiHeight,
      0x1a1a2e
    );
    uiBg.setOrigin(0.5, 0.5);
    
    // 金币显示
    this.goldText = this.add.text(20, uiY + 25, `💰 ${this.gold}`, {
      fontSize: '16px',
      fill: '#ffd700',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    
    // 生命值显示 - 放在终点（城堡）下方
    const endX = 23 * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
    const endY = 1 * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
    this.livesText = this.add.text(endX, endY + 40, `❤️ ${this.lives}`, {
      fontSize: '18px',
      fill: '#ff6b6b',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    this.livesText.setOrigin(0.5);
    this.livesText.setDepth(100);
    
    // 波次显示
    this.waveText = this.add.text(100, uiY + 25, `🌊 ${this.currentWave}/${WAVES.length}`, {
      fontSize: '16px',
      fill: '#87ceeb',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    
    // 怪物等级显示 - 放在地图上方中间
    const mapCenterX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2;
    this.monsterLevelText = this.add.text(mapCenterX, 15, `👹 怪物 Lv.${this.monsterLevel}`, {
      fontSize: '20px',
      fill: '#ff6666',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    this.monsterLevelText.setOrigin(0.5);
    this.monsterLevelText.setDepth(100);
    
    // 塔选择按钮
    let buttonX = 220;
    Object.entries(TOWER_TYPES).forEach(([key, tower]) => {
      const btn = this.add.rectangle(buttonX, uiY + 50, 80, 70, 0x333344, 1);
      btn.setStrokeStyle(2, key === this.selectedTower ? 0xffd700 : 0x555566);
      btn.setInteractive({ useHandCursor: true });
      
      // 塔图标
      const icon = this.add.image(buttonX, uiY + 35, `tower_${key}`);
      icon.setScale(0.8);
      
      // 塔价格
      const priceText = this.add.text(buttonX, uiY + 65, `$${tower.cost}`, {
        fontSize: '12px',
        fill: '#ffd700',
        fontFamily: 'Arial',
      });
      priceText.setOrigin(0.5);
      
      // 塔名称
      const nameText = this.add.text(buttonX, uiY + 80, tower.name, {
        fontSize: '10px',
        fill: '#ffffff',
        fontFamily: 'Arial',
      });
      nameText.setOrigin(0.5);
      
      btn.on('pointerdown', () => {
        this.selectedTower = key;
        this.updateTowerSelection();
      });
      
      btn.on('pointerover', () => {
        btn.setFillStyle(0x444455);
        this.showTowerInfo(tower);
      });
      
      btn.on('pointerout', () => {
        btn.setFillStyle(0x333344);
        this.hideTowerInfo();
      });
      
      this.towers.push({ btn, key });
      buttonX += 90;
    });
    
    // 速度按钮
    const speedBtnX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize - 240;
    this.speedBtn = this.add.rectangle(speedBtnX, uiY + 50, 60, 40, 0x3498db, 1);
    this.speedBtn.setStrokeStyle(2, 0x2980b9);
    this.speedBtn.setInteractive({ useHandCursor: true });
    
    this.speedBtnText = this.add.text(speedBtnX, uiY + 50, '×1', {
      fontSize: '18px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    this.speedBtnText.setOrigin(0.5);
    
    this.speedBtn.on('pointerdown', () => this.toggleSpeed());
    this.speedBtn.on('pointerover', () => this.speedBtn.setFillStyle(0x2980b9));
    this.speedBtn.on('pointerout', () => this.speedBtn.setFillStyle(0x3498db));
    
    // 开始波次/重新开始 按钮（共用一个按钮）
    const actionBtnX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize - 150;
    this.actionBtn = this.add.rectangle(actionBtnX, uiY + 50, 100, 50, 0x27ae60, 1);
    this.actionBtn.setStrokeStyle(2, 0x2ecc71);
    this.actionBtn.setInteractive({ useHandCursor: true });
    
    this.actionBtnText = this.add.text(actionBtnX, uiY + 50, '开始波次', {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    this.actionBtnText.setOrigin(0.5);
    
    // 按钮模式：'start' = 开始波次, 'restart' = 重新开始
    this.actionBtnMode = 'start';
    
    this.actionBtn.on('pointerdown', () => this.onActionBtnClick());
    this.actionBtn.on('pointerover', () => {
      if (this.actionBtnMode === 'start') {
        this.actionBtn.setFillStyle(0x2ecc71);
      } else {
        this.actionBtn.setFillStyle(0xc0392b);
      }
    });
    this.actionBtn.on('pointerout', () => {
      if (this.actionBtnMode === 'start') {
        this.actionBtn.setFillStyle(0x27ae60);
      } else {
        this.actionBtn.setFillStyle(0xe74c3c);
      }
    });
    
    // 塔信息提示（显示在 UI 栏上方）
    const infoX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2;
    const infoY = GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize - 60;
    this.towerInfoBg = this.add.rectangle(infoX, infoY, 160, 80, 0x000000, 0.9);
    this.towerInfoBg.setVisible(false);
    this.towerInfoBg.setDepth(500); // 设置较高层级，避免被塔覆盖
    this.towerInfoBg.setStrokeStyle(2, 0x4a90d9);
    
    this.towerInfoText = this.add.text(infoX, infoY, '', {
      fontSize: '13px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      align: 'center',
      lineSpacing: 4,
    });
    this.towerInfoText.setOrigin(0.5);
    this.towerInfoText.setVisible(false);
    this.towerInfoText.setDepth(501); // 文字层级比背景更高
    
    // 波次提示文字
    this.waveMessage = this.add.text(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2,
      '',
      {
        fontSize: '28px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4,
      }
    );
    this.waveMessage.setOrigin(0.5);
    this.waveMessage.setDepth(1000);
    
    // 创建经验条UI
    this.createExpBar();
  }

  createExpBar() {
    const uiY = GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize;
    const expBarX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize - 70;
    
    // 等级文字
    this.levelText = this.add.text(expBarX, uiY + 20, `⭐ Lv.${this.levelSystem.level}`, {
      fontSize: '18px',
      fill: '#ffd700',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    
    // 经验条背景
    this.expBarBg = this.add.rectangle(expBarX, uiY + 50, 60, 12, 0x333333);
    this.expBarBg.setOrigin(0, 0.5);
    this.expBarBg.setStrokeStyle(1, 0x555555);
    
    // 经验条
    this.expBar = this.add.rectangle(expBarX, uiY + 50, 0, 10, 0x9b59b6);
    this.expBar.setOrigin(0, 0.5);
    
    // 经验文字
    this.expText = this.add.text(expBarX, uiY + 70, `EXP: 0/${this.levelSystem.getExpToNextLevel()}`, {
      fontSize: '10px',
      fill: '#aaaaaa',
      fontFamily: 'Arial',
    });
  }

  updateExpBar() {
    const progress = this.levelSystem.getExpProgress();
    this.expBar.width = 58 * progress;
    this.levelText.setText(`⭐ Lv.${this.levelSystem.level}`);
    this.expText.setText(`EXP: ${this.levelSystem.exp}/${this.levelSystem.getExpToNextLevel()}`);
  }

  showTowerInfo(tower) {
    // 获取应用加成后的实际属性
    const actualDamage = Math.round(this.levelSystem.getTowerStat(tower.damage, 'damage'));
    const actualRange = Math.round(this.levelSystem.getTowerStat(tower.range, 'range'));
    const actualFireRate = Math.round(this.levelSystem.getTowerStat(tower.fireRate, 'fireRate'));
    const fireRateInSec = actualFireRate / 1000; // 转换为秒
    
    const info = `${tower.name}  💰${tower.cost}\n伤害: ${actualDamage}\n射程: ${actualRange}\n射速: ${fireRateInSec}秒/发`;
    this.towerInfoText.setText(info);
    this.towerInfoBg.setVisible(true);
    this.towerInfoText.setVisible(true);
  }

  hideTowerInfo() {
    this.towerInfoBg.setVisible(false);
    this.towerInfoText.setVisible(false);
  }

  // 显示已建造塔的射程范围
  showTowerRange(tower) {
    if (!this.towerRangeGraphics) {
      this.towerRangeGraphics = this.add.graphics();
      this.towerRangeGraphics.setDepth(50);
    }
    
    this.towerRangeGraphics.clear();
    
    const range = tower.getRange();
    const color = tower.config.color;
    
    // 绘制射程圆圈
    this.towerRangeGraphics.lineStyle(2, color, 0.8);
    this.towerRangeGraphics.strokeCircle(tower.x, tower.y, range);
    this.towerRangeGraphics.fillStyle(color, 0.15);
    this.towerRangeGraphics.fillCircle(tower.x, tower.y, range);
    
    // 显示塔的详细信息
    const actualDamage = Math.round(tower.getDamage());
    const actualRange = Math.round(tower.getRange());
    const actualFireRate = Math.round(tower.getFireRate());
    const fireRateInSec = actualFireRate / 1000;
    
    const info = `${tower.config.name}\n伤害: ${actualDamage}\n射程: ${actualRange}\n射速: ${fireRateInSec}秒/发`;
    this.towerInfoText.setText(info);
    this.towerInfoBg.setVisible(true);
    this.towerInfoText.setVisible(true);
  }

  // 隐藏已建造塔的射程范围
  hideTowerRange() {
    if (this.towerRangeGraphics) {
      this.towerRangeGraphics.clear();
    }
    this.towerInfoBg.setVisible(false);
    this.towerInfoText.setVisible(false);
  }

  // 按钮点击处理
  onActionBtnClick() {
    if (this.actionBtnMode === 'start') {
      this.startWave();
    } else {
      this.confirmRestart();
    }
  }

  // 切换游戏速度
  toggleSpeed() {
    const currentIndex = this.speedOptions.indexOf(this.gameSpeed);
    const nextIndex = (currentIndex + 1) % this.speedOptions.length;
    this.gameSpeed = this.speedOptions[nextIndex];
    this.speedBtnText.setText(`×${this.gameSpeed}`);
    
    // 更新游戏时间缩放
    this.time.timeScale = this.gameSpeed;
    this.tweens.timeScale = this.gameSpeed;
    this.physics && (this.physics.world.timeScale = 1 / this.gameSpeed);
  }
  
  // 切换按钮为"开始波次"模式
  setActionBtnToStart() {
    this.actionBtnMode = 'start';
    this.actionBtn.setFillStyle(0x27ae60);
    this.actionBtn.setStrokeStyle(2, 0x2ecc71);
    this.actionBtnText.setText('开始波次');
  }

  // 切换按钮为"重新开始"模式
  setActionBtnToRestart() {
    this.actionBtnMode = 'restart';
    this.actionBtn.setFillStyle(0xe74c3c);
    this.actionBtn.setStrokeStyle(2, 0xc0392b);
    this.actionBtnText.setText('🔄 重来');
  }

  updateTowerSelection() {
    this.towers.forEach(({ btn, key }) => {
      btn.setStrokeStyle(2, key === this.selectedTower ? 0xffd700 : 0x555566);
    });
  }

  setupInput() {
    // 鼠标/触摸悬停预览
    this.hoverGraphics = this.add.graphics();
    
    // 检测是否是移动设备
    this.isMobile = this.sys.game.device.input.touch;
    
    this.input.on('pointermove', (pointer) => {
      if (this.gameOver || this.isShowingRewards) return;
      
      const gridX = Math.floor(pointer.x / GAME_CONFIG.gridSize);
      const gridY = Math.floor(pointer.y / GAME_CONFIG.gridSize);
      
      this.hoverGraphics.clear();
      
      // 在地图区域内才显示预览（塔菜单打开时不显示）
      if (gridY < GAME_CONFIG.mapHeight && !this.isShowingConfirm && this.canPlaceTower(gridX, gridY)) {
        const tower = TOWER_TYPES[this.selectedTower];
        const actualRange = this.levelSystem.getTowerStat(tower.range, 'range');
        const centerX = gridX * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
        const centerY = gridY * GAME_CONFIG.gridSize + GAME_CONFIG.gridSize / 2;
        
        // 显示射程范围
        this.hoverGraphics.lineStyle(2, tower.color, 0.5);
        this.hoverGraphics.strokeCircle(centerX, centerY, actualRange);
        this.hoverGraphics.fillStyle(tower.color, 0.2);
        this.hoverGraphics.fillCircle(centerX, centerY, actualRange);
        
        // 显示放置预览
        this.hoverGraphics.fillStyle(0x00ff00, 0.3);
        this.hoverGraphics.fillRect(
          gridX * GAME_CONFIG.gridSize,
          gridY * GAME_CONFIG.gridSize,
          GAME_CONFIG.gridSize,
          GAME_CONFIG.gridSize
        );
      }
    });
    
    // 鼠标/触摸移动 - 更新拖拽
    this.input.on('pointermove', (pointer) => {
      // 更新拖拽
      if (this.dragTower) {
        this.updateDrag(pointer);
      }
    });
    
    // 触摸结束时清除预览（移动端）+ 结束拖拽
    this.input.on('pointerup', (pointer) => {
      // 结束拖拽
      if (this.dragTower) {
        this.endDrag(pointer);
        return;
      }
      
      if (this.isMobile) {
        this.hoverGraphics.clear();
      }
    });
    
    // 点击/触摸放置塔
    this.input.on('pointerdown', (pointer) => {
      if (this.gameOver || this.isShowingRewards) return;
      
      // 如果正在拖拽，不处理
      if (this.isDragging) return;
      
      const gridX = Math.floor(pointer.x / GAME_CONFIG.gridSize);
      const gridY = Math.floor(pointer.y / GAME_CONFIG.gridSize);
      
      // 只在地图区域内处理放置
      if (gridY >= GAME_CONFIG.mapHeight) return;
      
      // 如果塔菜单打开，点击其他地方关闭它
      if (this.isShowingConfirm && this.selectedTowerForMenu) {
        // 检查是否点击的是菜单所属的塔
        const menuTower = this.selectedTowerForMenu;
        const dist = Math.sqrt((pointer.x - menuTower.x) ** 2 + (pointer.y - menuTower.y) ** 2);
        if (dist > 70) {
          this.closeTowerMenu();
        }
        return;
      }
      
      if (this.canPlaceTower(gridX, gridY)) {
        this.placeTower(gridX, gridY);
      }
    });
  }

  canPlaceTower(gridX, gridY) {
    // 检查是否在地图范围内
    if (gridX < 0 || gridX >= GAME_CONFIG.mapWidth || gridY < 0 || gridY >= GAME_CONFIG.mapHeight) {
      return false;
    }
    
    // 检查是否是可建造区域
    if (MAP[gridY][gridX] !== 0) {
      return false;
    }
    
    // 检查是否已有塔
    if (this.placedTowers.has(`${gridX},${gridY}`)) {
      return false;
    }
    
    // 检查金币是否足够
    if (this.gold < TOWER_TYPES[this.selectedTower].cost) {
      return false;
    }
    
    return true;
  }

  placeTower(gridX, gridY) {
    const towerType = TOWER_TYPES[this.selectedTower];
    
    // 扣除金币
    this.gold -= towerType.cost;
    this.updateUI();
    
    // 创建塔实例
    const tower = new Tower(this, gridX, gridY, this.selectedTower);
    
    this.placedTowers.set(`${gridX},${gridY}`, tower);
    
    // 播放放置音效（视觉反馈）
    this.cameras.main.shake(50, 0.002);
  }
  
  // 塔的 pointerdown 事件
  onTowerPointerDown(tower, pointer) {
    // 只有在波次未开始时才能操作塔
    if (this.waveInProgress || this.gameOver || this.isShowingConfirm) {
      return;
    }
    
    // 开始拖拽
    this.startDragTower(tower, pointer);
  }
  
  // 塔的 pointerup 事件
  onTowerPointerUp(tower) {
    // 如果没有拖拽或拖拽距离很短，视为点击
    if (!this.isDragging) {
      this.onTowerClick(tower);
    }
  }
  
  // 点击已建造的塔（显示菜单）
  onTowerClick(tower) {
    // 只有在波次未开始时才能操作塔
    if (this.waveInProgress || this.gameOver || this.isShowingConfirm) {
      return;
    }
    
    // 显示塔操作菜单
    this.showTowerMenu(tower);
  }
  
  // 开始拖拽塔
  startDragTower(tower, pointer) {
    if (tower.level >= 5) return; // 满级塔不能合并
    
    this.dragTower = tower;
    this.dragStartX = pointer.x;
    this.dragStartY = pointer.y;
    this.isDragging = false;
    
    // 高亮可合并的塔
    this.dragMergeTargets = this.getMergeableTowers(tower);
    this.dragHighlights = [];
    
    this.dragMergeTargets.forEach(t => {
      const highlight = this.add.circle(t.x, t.y, 30, 0x3498db, 0.4);
      highlight.setDepth(100);
      this.dragHighlights.push(highlight);
    });
  }
  
  // 更新拖拽（在 update 或 pointermove 中调用）
  updateDrag(pointer) {
    if (!this.dragTower) return;
    
    const dx = pointer.x - this.dragStartX;
    const dy = pointer.y - this.dragStartY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // 拖拽距离超过阈值才算真正开始拖拽
    if (distance > 10) {
      this.isDragging = true;
      
      // 创建拖拽ghost
      if (!this.dragGhost) {
        this.dragGhost = this.add.image(pointer.x, pointer.y, `tower_${this.dragTower.type}`);
        this.dragGhost.setAlpha(0.7);
        this.dragGhost.setDepth(500);
        
        this.dragGhostLevel = this.add.text(pointer.x + 15, pointer.y + 15, `${this.dragTower.level}`, {
          fontSize: '12px',
          fill: '#ffffff',
          fontFamily: 'Arial',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 3,
        });
        this.dragGhostLevel.setOrigin(0.5);
        this.dragGhostLevel.setDepth(501);
        
        // 原塔变半透明
        this.dragTower.sprite.setAlpha(0.3);
        this.dragTower.levelText.setAlpha(0.3);
      }
      
      // 更新ghost位置
      this.dragGhost.x = pointer.x;
      this.dragGhost.y = pointer.y;
      this.dragGhostLevel.x = pointer.x + 15;
      this.dragGhostLevel.y = pointer.y + 15;
      
      // 检查是否悬停在可合并目标上
      this.dragHighlights.forEach((h, i) => {
        const target = this.dragMergeTargets[i];
        const dist = Math.sqrt((pointer.x - target.x) ** 2 + (pointer.y - target.y) ** 2);
        if (dist < 35) {
          h.setFillStyle(0x2ecc71, 0.6); // 绿色表示可放下
        } else {
          h.setFillStyle(0x3498db, 0.4); // 蓝色
        }
      });
    }
  }
  
  // 结束拖拽
  endDrag(pointer) {
    if (!this.dragTower) return;
    
    // 恢复原塔透明度
    this.dragTower.sprite.setAlpha(1);
    this.dragTower.levelText.setAlpha(1);
    
    if (this.isDragging) {
      // 检查是否放在可合并目标上
      let merged = false;
      for (const target of this.dragMergeTargets) {
        const dist = Math.sqrt((pointer.x - target.x) ** 2 + (pointer.y - target.y) ** 2);
        if (dist < 35) {
          this.mergeTowers(this.dragTower, target);
          merged = true;
          break;
        }
      }
    }
    
    // 清理拖拽状态
    this.cleanupDrag();
  }
  
  // 清理拖拽相关元素
  cleanupDrag() {
    if (this.dragGhost) {
      this.dragGhost.destroy();
      this.dragGhost = null;
    }
    if (this.dragGhostLevel) {
      this.dragGhostLevel.destroy();
      this.dragGhostLevel = null;
    }
    if (this.dragHighlights) {
      this.dragHighlights.forEach(h => h.destroy());
      this.dragHighlights = [];
    }
    
    this.dragTower = null;
    this.dragMergeTargets = [];
    this.isDragging = false;
  }
  
  // 显示塔操作菜单（围绕塔显示）
  showTowerMenu(tower) {
    if (this.isShowingConfirm) return;
    this.isShowingConfirm = true;
    this.selectedTowerForMenu = tower;
    
    const refund = tower.getRefundAmount();
    const upgradeCost = tower.getUpgradeCost();
    const canUpgrade = tower.level < 5 && this.gold >= upgradeCost;
    const towerX = tower.x;
    const towerY = tower.y;
    const radius = 55; // 按钮距离塔中心的距离
    
    this.menuElements = [];
    
    // 显示塔的攻击范围
    this.towerMenuRange = this.add.graphics();
    this.towerMenuRange.lineStyle(2, tower.config.color, 0.6);
    this.towerMenuRange.strokeCircle(towerX, towerY, tower.getRange());
    this.towerMenuRange.fillStyle(tower.config.color, 0.15);
    this.towerMenuRange.fillCircle(towerX, towerY, tower.getRange());
    this.towerMenuRange.setDepth(90);
    this.menuElements.push(this.towerMenuRange);
    
    // 塔信息显示（在塔上方）
    const infoText = this.add.text(towerX, towerY - 45, `${tower.config.name} Lv.${tower.level}`, {
      fontSize: '12px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    infoText.setOrigin(0.5);
    infoText.setDepth(602);
    this.menuElements.push(infoText);
    
    // 升级按钮（左上方）
    const upgradeAngle = -Math.PI * 0.75; // -135度
    const upgradeX = towerX + Math.cos(upgradeAngle) * radius;
    const upgradeY = towerY + Math.sin(upgradeAngle) * radius;
    
    const upgradeBtn = this.add.circle(upgradeX, upgradeY, 22, canUpgrade ? 0x27ae60 : 0x555555);
    upgradeBtn.setStrokeStyle(2, canUpgrade ? 0x2ecc71 : 0x666666);
    upgradeBtn.setDepth(602);
    if (canUpgrade) {
      upgradeBtn.setInteractive({ useHandCursor: true });
      upgradeBtn.on('pointerdown', (p, lx, ly, e) => {
        e.stopPropagation();
        this.upgradeTower(tower);
      });
      upgradeBtn.on('pointerover', () => upgradeBtn.setFillStyle(0x2ecc71));
      upgradeBtn.on('pointerout', () => upgradeBtn.setFillStyle(0x27ae60));
    }
    
    const upgradeIcon = this.add.text(upgradeX, upgradeY, '⬆️', {
      fontSize: '18px',
    });
    upgradeIcon.setOrigin(0.5);
    upgradeIcon.setDepth(603);
    
    // 升级费用标签
    const upgradeCostText = tower.level >= 5 ? 'MAX' : `💰${upgradeCost}`;
    const upgradeCostLabel = this.add.text(upgradeX, upgradeY + 30, upgradeCostText, {
      fontSize: '10px',
      fill: canUpgrade ? '#2ecc71' : '#888888',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2,
    });
    upgradeCostLabel.setOrigin(0.5);
    upgradeCostLabel.setDepth(603);
    
    this.menuElements.push(upgradeBtn, upgradeIcon, upgradeCostLabel);
    
    // 移除按钮（右上方）
    const removeAngle = -Math.PI * 0.25; // -45度
    const removeX = towerX + Math.cos(removeAngle) * radius;
    const removeY = towerY + Math.sin(removeAngle) * radius;
    
    const removeBtn = this.add.circle(removeX, removeY, 22, 0xe74c3c);
    removeBtn.setStrokeStyle(2, 0xc0392b);
    removeBtn.setInteractive({ useHandCursor: true });
    removeBtn.setDepth(602);
    removeBtn.on('pointerdown', (p, lx, ly, e) => {
      e.stopPropagation();
      this.removeTower(tower);
      this.closeTowerMenu();
    });
    removeBtn.on('pointerover', () => removeBtn.setFillStyle(0xc0392b));
    removeBtn.on('pointerout', () => removeBtn.setFillStyle(0xe74c3c));
    
    const removeIcon = this.add.text(removeX, removeY, '🗑️', {
      fontSize: '18px',
    });
    removeIcon.setOrigin(0.5);
    removeIcon.setDepth(603);
    
    // 返还金币标签
    const refundLabel = this.add.text(removeX, removeY + 30, `💰${refund}`, {
      fontSize: '10px',
      fill: '#ffd700',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2,
    });
    refundLabel.setOrigin(0.5);
    refundLabel.setDepth(603);
    
    this.menuElements.push(removeBtn, removeIcon, refundLabel);
    
    // 关闭按钮（下方）
    const closeAngle = Math.PI * 0.5; // 90度（下方）
    const closeX = towerX + Math.cos(closeAngle) * radius;
    const closeY = towerY + Math.sin(closeAngle) * radius;
    
    const closeBtn = this.add.circle(closeX, closeY, 18, 0x555555);
    closeBtn.setStrokeStyle(2, 0x666666);
    closeBtn.setInteractive({ useHandCursor: true });
    closeBtn.setDepth(602);
    closeBtn.on('pointerdown', (p, lx, ly, e) => {
      e.stopPropagation();
      this.closeTowerMenu();
    });
    closeBtn.on('pointerover', () => closeBtn.setFillStyle(0x666666));
    closeBtn.on('pointerout', () => closeBtn.setFillStyle(0x555555));
    
    const closeIcon = this.add.text(closeX, closeY, '✕', {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    closeIcon.setOrigin(0.5);
    closeIcon.setDepth(603);
    
    this.menuElements.push(closeBtn, closeIcon);
  }
  
  // 检查是否有可合并的同类型同等级塔
  canMergeTower(tower) {
    if (tower.level >= 5) return false;
    
    for (const [key, otherTower] of this.placedTowers) {
      if (otherTower !== tower && 
          otherTower.type === tower.type && 
          otherTower.level === tower.level) {
        return true;
      }
    }
    return false;
  }
  
  // 获取可合并的塔列表
  getMergeableTowers(tower) {
    const mergeable = [];
    for (const [key, otherTower] of this.placedTowers) {
      if (otherTower !== tower && 
          otherTower.type === tower.type && 
          otherTower.level === tower.level) {
        mergeable.push(otherTower);
      }
    }
    return mergeable;
  }
  
  // 直接升级塔
  upgradeTower(tower) {
    const cost = tower.getUpgradeCost();
    if (this.gold < cost || tower.level >= 5) return;
    
    this.gold -= cost;
    tower.upgrade();
    this.updateUI();
    
    // 显示升级效果
    const text = this.add.text(tower.x, tower.y - 30, `⬆️ Lv.${tower.level}!`, {
      fontSize: '18px',
      fill: '#2ecc71',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    text.setOrigin(0.5);
    text.setDepth(200);
    
    this.tweens.add({
      targets: text,
      y: tower.y - 60,
      alpha: 0,
      duration: 1000,
      onComplete: () => text.destroy(),
    });
    
    this.closeTowerMenu();
  }
  
  // 执行合并
  mergeTowers(sourceTower, targetTower) {
    if (!sourceTower || !targetTower) return;
    if (sourceTower.type !== targetTower.type) return;
    if (sourceTower.level !== targetTower.level) return;
    if (sourceTower.level >= 5) return;
    
    // 升级目标塔
    targetTower.upgrade();
    
    // 移除源塔（不返还金币）
    const sourceKey = `${sourceTower.gridX},${sourceTower.gridY}`;
    this.placedTowers.delete(sourceKey);
    sourceTower.destroy();
    
    // 显示合并效果
    const text = this.add.text(targetTower.x, targetTower.y - 30, `🔗 合并! Lv.${targetTower.level}!`, {
      fontSize: '18px',
      fill: '#3498db',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3,
    });
    text.setOrigin(0.5);
    text.setDepth(200);
    
    this.tweens.add({
      targets: text,
      y: targetTower.y - 60,
      alpha: 0,
      duration: 1000,
      onComplete: () => text.destroy(),
    });
    
    // 合并特效
    this.cameras.main.shake(100, 0.005);
    
    this.updateUI();
  }
  
  // 关闭塔操作菜单
  closeTowerMenu() {
    if (this.menuElements) {
      this.menuElements.forEach(el => el.destroy());
      this.menuElements = [];
    }
    
    this.hideTowerRange();
    this.selectedTowerForMenu = null;
    
    // 延迟重置标志，防止点击事件冒泡导致放置塔
    this.time.delayedCall(100, () => {
      this.isShowingConfirm = false;
    });
  }
  
  // 移除塔并返还金币
  removeTower(tower) {
    const refund = tower.getRefundAmount();
    const key = `${tower.gridX},${tower.gridY}`;
    
    // 返还金币
    this.gold += refund;
    this.updateUI();
    
    // 显示返还金币提示
    const text = this.add.text(tower.x, tower.y - 20, `+${refund} 💰`, {
      fontSize: '16px',
      fill: '#ffd700',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5);
    text.setDepth(100);
    
    this.tweens.add({
      targets: text,
      y: tower.y - 60,
      alpha: 0,
      duration: 1000,
      onComplete: () => text.destroy(),
    });
    
    // 从地图移除
    this.placedTowers.delete(key);
    
    // 销毁塔
    tower.destroy();
  }

  createParticles() {
    // 创建爆炸粒子纹理
    const particleGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    particleGraphics.fillStyle(0xffffff, 1);
    particleGraphics.fillCircle(4, 4, 4);
    particleGraphics.generateTexture('particle', 8, 8);
    particleGraphics.destroy();
  }

  startWave() {
    if (this.waveInProgress || this.gameOver || this.currentWave >= WAVES.length) return;
    
    this.currentWave++;
    this.waveInProgress = true;
    
    // 更新怪物等级
    this.monsterLevel = 1 + (this.currentWave - 1) * MONSTER_LEVEL_CONFIG.levelPerWave;
    this.updateUI();
    
    this.showWaveMessage(`第 ${this.currentWave} 波！ 怪物 Lv.${this.monsterLevel}`);
    
    // 切换为"重新开始"按钮
    this.setActionBtnToRestart();
    
    // 生成敌人
    const wave = WAVES[this.currentWave - 1];
    let enemyIndex = 0;
    const allEnemies = [];
    
    wave.enemies.forEach(({ type, count }) => {
      for (let i = 0; i < count; i++) {
        allEnemies.push(type);
      }
    });
    
    // 打乱敌人顺序
    Phaser.Utils.Array.Shuffle(allEnemies);
    
    this.spawnTimer = this.time.addEvent({
      delay: wave.delay || 1000,
      callback: () => {
        if (enemyIndex < allEnemies.length) {
          this.spawnEnemy(allEnemies[enemyIndex]);
          enemyIndex++;
        }
      },
      repeat: allEnemies.length - 1,
    });
  }

  spawnEnemy(type) {
    // 创建敌人实例
    const enemy = new Enemy(this, type, PATH);
    this.enemies.push(enemy);
  }

  showWaveMessage(text) {
    this.waveMessage.setText(text);
    this.waveMessage.setAlpha(1);
    
    this.tweens.add({
      targets: this.waveMessage,
      alpha: 0,
      duration: 2000,
      delay: 1000,
    });
  }

  update(time, delta) {
    if (this.gameOver) return;
    
    // 如果正在显示奖励界面，暂停游戏逻辑
    if (this.isShowingRewards) return;
    
    // 应用游戏速度
    const scaledDelta = delta * this.gameSpeed;
    
    // 更新敌人
    this.updateEnemies(scaledDelta);
    
    // 更新塔的攻击（传递游戏速度）
    this.updateTowers(time, this.gameSpeed);
    
    // 更新子弹
    this.updateBullets(scaledDelta);
    
    // 检查波次是否结束
    this.checkWaveComplete();
    
    // 检查游戏结束
    this.checkGameOver();
  }

  updateEnemies(delta) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const status = enemy.update(delta);
      
      if (status === 'reached_end') {
        // 敌人到达终点
        this.lives--;
        this.updateUI();
        enemy.destroy(false);
        this.enemies.splice(i, 1);
      } else if (status === 'inactive') {
        this.enemies.splice(i, 1);
      }
    }
  }

  updateTowers(time, gameSpeed) {
    this.placedTowers.forEach((tower) => {
      const bullet = tower.update(time, this.enemies, gameSpeed);
      if (bullet) {
        this.bullets.push(bullet);
      }
    });
  }

  updateBullets(delta) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      const hit = bullet.update(delta);
      
      if (!bullet.active) {
        this.bullets.splice(i, 1);
        continue;
      }
      
      if (hit) {
        // 命中目标
        this.hitEnemy(bullet.target, bullet);
        bullet.destroy();
        this.bullets.splice(i, 1);
      }
    }
  }

  hitEnemy(enemy, bullet) {
    // 检查暴击
    let damage = bullet.damage;
    const isCritical = this.levelSystem.checkCritical();
    if (isCritical) {
      damage *= 2;
      this.showCriticalText(enemy.x, enemy.y);
    }
    
    const isDead = enemy.takeDamage(damage, bullet.towerType === 'frost');
    
    // 检查连锁闪电（根据奖励概率触发）
    if (this.levelSystem.checkChain()) {
      this.triggerChainLightning(enemy, damage * 0.5); // 连锁伤害为50%
    }
    
    if (isDead) {
      const enemyIndex = this.enemies.indexOf(enemy);
      if (enemyIndex !== -1) {
        // 应用金币加成
        const goldReward = this.levelSystem.getGoldReward(enemy.getReward());
        this.gold += goldReward;
        
        // 获得经验
        const expReward = enemy.getExp();
        const leveledUp = this.levelSystem.addExp(expReward);
        
        // 显示获得的经验
        this.showExpText(enemy.x, enemy.y, expReward);
        
        // 检查是否击杀了Boss类型敌人（通过 type 判断）
        const enemyConfig = enemy.config || {};
        const isBossEnemy = enemyConfig.type === ENEMY_TYPE.BOSS;
        
        this.updateUI();
        this.updateExpBar();
        
        enemy.destroy(true);
        this.enemies.splice(enemyIndex, 1);
        
        // 如果击杀Boss类型敌人，显示特殊奖励
        if (isBossEnemy) {
          const bonusRewards = enemyConfig.bonusRewards || 1;
          this.showBossReward(bonusRewards);
        }
        // 如果升级了，显示奖励选择界面
        else if (leveledUp) {
          this.showLevelUpRewards();
        }
      }
    }
  }
  
  // 击败Boss的特殊奖励
  showBossReward(bonusRewardCount = 3) {
    this.isShowingRewards = true;
    
    const centerX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2;
    const centerY = GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2;
    
    // 遮罩
    this.bossRewardOverlay = this.add.rectangle(centerX, centerY,
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize,
      0x000000, 0.8
    );
    this.bossRewardOverlay.setDepth(3000);
    
    // 标题
    this.bossRewardTitle = this.add.text(centerX, centerY - 100, '🎉 击败超级Boss！🎉', {
      fontSize: '28px',
      fill: '#ffd700',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    });
    this.bossRewardTitle.setOrigin(0.5);
    this.bossRewardTitle.setDepth(3001);
    
    // 奖励内容
    const bonusGold = bonusRewardCount * 100;
    const bonusLife = bonusRewardCount;
    this.gold += bonusGold;
    this.lives += bonusLife;
    this.updateUI();
    
    this.bossRewardText = this.add.text(centerX, centerY, 
      `💰 +${bonusGold} 金币\n❤️ +${bonusLife} 生命\n\n额外选择 ${bonusRewardCount} 个强力奖励！`, {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      align: 'center',
      lineSpacing: 10,
    });
    this.bossRewardText.setOrigin(0.5);
    this.bossRewardText.setDepth(3001);
    
    // 保存奖励次数供后续使用
    this.pendingBossRewardCount = bonusRewardCount;
    
    // 继续按钮
    this.bossRewardBtn = this.add.rectangle(centerX, centerY + 100, 150, 50, 0x27ae60);
    this.bossRewardBtn.setStrokeStyle(3, 0x2ecc71);
    this.bossRewardBtn.setDepth(3001);
    this.bossRewardBtn.setInteractive({ useHandCursor: true });
    
    this.bossRewardBtnText = this.add.text(centerX, centerY + 100, '领取奖励', {
      fontSize: '18px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    this.bossRewardBtnText.setOrigin(0.5);
    this.bossRewardBtnText.setDepth(3002);
    
    this.bossRewardBtn.on('pointerdown', () => {
      this.closeBossReward();
      // 连续显示奖励选择（次数由配置决定）
      this.bossRewardCount = this.pendingBossRewardCount;
      this.showLevelUpRewards();
    });
    
    this.bossRewardBtn.on('pointerover', () => this.bossRewardBtn.setFillStyle(0x2ecc71));
    this.bossRewardBtn.on('pointerout', () => this.bossRewardBtn.setFillStyle(0x27ae60));
  }
  
  closeBossReward() {
    this.bossRewardOverlay?.destroy();
    this.bossRewardTitle?.destroy();
    this.bossRewardText?.destroy();
    this.bossRewardBtn?.destroy();
    this.bossRewardBtnText?.destroy();
  }
  
  // 连锁闪电效果
  triggerChainLightning(sourceEnemy, damage) {
    const chainRange = 150; // 连锁范围
    const maxChains = 3; // 最多连锁3个敌人
    let chainCount = 0;
    let currentSource = sourceEnemy;
    const hitEnemies = new Set([sourceEnemy]);
    
    const chainTargets = [];
    
    // 找到可以连锁的敌人
    for (let i = 0; i < maxChains; i++) {
      let closestEnemy = null;
      let closestDist = chainRange;
      
      for (const enemy of this.enemies) {
        if (!enemy.isActive() || hitEnemies.has(enemy)) continue;
        
        const dist = Phaser.Math.Distance.Between(
          currentSource.x, currentSource.y,
          enemy.x, enemy.y
        );
        
        if (dist < closestDist) {
          closestDist = dist;
          closestEnemy = enemy;
        }
      }
      
      if (closestEnemy) {
        chainTargets.push({ from: currentSource, to: closestEnemy });
        hitEnemies.add(closestEnemy);
        currentSource = closestEnemy;
        chainCount++;
      } else {
        break;
      }
    }
    
    // 播放连锁闪电动画
    chainTargets.forEach((chain, index) => {
      this.time.delayedCall(index * 80, () => {
        this.drawLightning(chain.from.x, chain.from.y, chain.to.x, chain.to.y);
        chain.to.takeDamage(damage, false);
      });
    });
  }
  
  // 绘制闪电效果
  drawLightning(x1, y1, x2, y2) {
    const graphics = this.add.graphics();
    graphics.setDepth(150);
    
    // 主闪电线
    const points = this.generateLightningPoints(x1, y1, x2, y2, 8);
    
    // 外发光（粗线）
    graphics.lineStyle(6, 0x4444ff, 0.3);
    graphics.beginPath();
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      graphics.lineTo(points[i].x, points[i].y);
    }
    graphics.strokePath();
    
    // 中间层
    graphics.lineStyle(3, 0x8888ff, 0.6);
    graphics.beginPath();
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      graphics.lineTo(points[i].x, points[i].y);
    }
    graphics.strokePath();
    
    // 核心闪电（细亮线）
    graphics.lineStyle(1.5, 0xffffff, 1);
    graphics.beginPath();
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      graphics.lineTo(points[i].x, points[i].y);
    }
    graphics.strokePath();
    
    // 闪电消失动画
    this.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: 200,
      onComplete: () => graphics.destroy(),
    });
  }
  
  // 生成闪电锯齿路径点
  generateLightningPoints(x1, y1, x2, y2, segments) {
    const points = [{ x: x1, y: y1 }];
    const dx = (x2 - x1) / segments;
    const dy = (y2 - y1) / segments;
    
    for (let i = 1; i < segments; i++) {
      const offset = (Math.random() - 0.5) * 30; // 随机偏移
      const perpX = -dy / Math.sqrt(dx * dx + dy * dy) * offset;
      const perpY = dx / Math.sqrt(dx * dx + dy * dy) * offset;
      
      points.push({
        x: x1 + dx * i + perpX,
        y: y1 + dy * i + perpY,
      });
    }
    
    points.push({ x: x2, y: y2 });
    return points;
  }
  
  // 显示连锁闪电文字
  showChainText(x, y) {
    const text = this.add.text(x, y - 25, '⚡连锁', {
      fontSize: '14px',
      fill: '#00ffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5);
    text.setDepth(200);
    
    this.tweens.add({
      targets: text,
      y: y - 55,
      alpha: 0,
      duration: 600,
      onComplete: () => text.destroy(),
    });
  }

  showCriticalText(x, y) {
    const text = this.add.text(x, y - 30, '暴击!', {
      fontSize: '16px',
      fill: '#ff6600',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2,
    });
    text.setOrigin(0.5);
    text.setDepth(200);
    
    this.tweens.add({
      targets: text,
      y: y - 60,
      alpha: 0,
      duration: 800,
      onComplete: () => text.destroy(),
    });
  }

  showExpText(x, y, exp) {
    const text = this.add.text(x, y - 15, `+${exp} EXP`, {
      fontSize: '12px',
      fill: '#9b59b6',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    text.setOrigin(0.5);
    text.setDepth(200);
    
    this.tweens.add({
      targets: text,
      y: y - 45,
      alpha: 0,
      duration: 1000,
      onComplete: () => text.destroy(),
    });
  }

  showLevelUpRewards() {
    this.isShowingRewards = true;
    
    // 初始化Boss奖励计数（如果没有设置）
    if (this.bossRewardCount === undefined) {
      this.bossRewardCount = 0;
    }
    
    // 暂停游戏（停止敌人移动等）
    this.physics?.pause?.();
    
    const centerX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2;
    const centerY = GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2;
    
    // 创建遮罩
    this.rewardOverlay = this.add.rectangle(centerX, centerY,
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize,
      0x000000, 0.8
    );
    this.rewardOverlay.setDepth(1500);
    
    // 升级提示
    let titleText = `🎉 升级到 Lv.${this.levelSystem.level}！`;
    if (this.bossRewardCount > 0) {
      titleText = `🏆 Boss奖励 (${this.bossRewardCount}/${3})`;
    }
    this.levelUpText = this.add.text(centerX, centerY - 150, titleText, {
      fontSize: '36px',
      fill: '#ffd700',
      fontFamily: 'Arial',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    });
    this.levelUpText.setOrigin(0.5);
    this.levelUpText.setDepth(1501);
    
    // 提示文字
    this.chooseText = this.add.text(centerX, centerY - 100, '选择一个奖励:', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
    });
    this.chooseText.setOrigin(0.5);
    this.chooseText.setDepth(1501);
    
    // 生成三个奖励
    const rewards = this.levelSystem.generateRewards(3);
    this.rewardCards = [];
    
    const cardWidth = 180;
    const cardHeight = 200;
    const cardSpacing = 30;
    const startX = centerX - (cardWidth + cardSpacing);
    
    rewards.forEach((reward, index) => {
      const cardX = startX + index * (cardWidth + cardSpacing);
      const cardY = centerY + 20;
      
      // 卡片背景
      let cardColor = 0x333344;
      let borderColor = 0x555566;
      switch (reward.rarity) {
        case 'rare': cardColor = 0x2a4a6a; borderColor = 0x4a90d9; break;
        case 'epic': cardColor = 0x4a2a6a; borderColor = 0x9b59b6; break;
      }
      
      const card = this.add.rectangle(cardX, cardY, cardWidth, cardHeight, cardColor);
      card.setStrokeStyle(3, borderColor);
      card.setDepth(1502);
      card.setInteractive({ useHandCursor: true });
      
      // 稀有度标签
      const rarityColors = { common: '#aaaaaa', rare: '#4a90d9', epic: '#9b59b6' };
      const rarityNames = { common: '普通', rare: '稀有', epic: '史诗' };
      const rarityText = this.add.text(cardX, cardY - 70, rarityNames[reward.rarity], {
        fontSize: '12px',
        fill: rarityColors[reward.rarity],
        fontFamily: 'Arial',
      });
      rarityText.setOrigin(0.5);
      rarityText.setDepth(1503);
      
      // 奖励名称
      const nameText = this.add.text(cardX, cardY - 40, reward.name, {
        fontSize: '18px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        fontStyle: 'bold',
      });
      nameText.setOrigin(0.5);
      nameText.setDepth(1503);
      
      // 奖励描述
      const descText = this.add.text(cardX, cardY + 10, reward.description, {
        fontSize: '12px',
        fill: '#cccccc',
        fontFamily: 'Arial',
        wordWrap: { width: cardWidth - 20 },
        align: 'center',
      });
      descText.setOrigin(0.5);
      descText.setDepth(1503);
      
      // 点击事件
      card.on('pointerdown', () => {
        this.selectReward(reward);
      });
      
      card.on('pointerover', () => {
        card.setScale(1.05);
        card.setFillStyle(cardColor + 0x222222);
      });
      
      card.on('pointerout', () => {
        card.setScale(1);
        card.setFillStyle(cardColor);
      });
      
      this.rewardCards.push({ card, rarityText, nameText, descText });
    });
  }

  selectReward(reward) {
    // 应用奖励
    this.levelSystem.applyReward(reward);
    
    // 显示获得奖励的提示
    this.showWaveMessage(`获得: ${reward.name}`);
    
    // 清理奖励界面
    this.closeRewardUI();
    
    // 更新UI
    this.updateUI();
    this.updateExpBar();
    
    // 如果还有Boss奖励次数，继续显示
    if (this.bossRewardCount > 0) {
      this.bossRewardCount--;
      if (this.bossRewardCount > 0) {
        this.time.delayedCall(300, () => {
          this.showLevelUpRewards();
        });
      } else {
        this.bossRewardCount = undefined;
      }
    }
  }

  closeRewardUI() {
    // 销毁所有奖励UI元素
    this.rewardOverlay?.destroy();
    this.levelUpText?.destroy();
    this.chooseText?.destroy();
    
    this.rewardCards?.forEach(({ card, rarityText, nameText, descText }) => {
      card.destroy();
      rarityText.destroy();
      nameText.destroy();
      descText.destroy();
    });
    this.rewardCards = [];
    
    // 恢复游戏
    this.physics?.resume?.();
    
    // 延迟重置标志，防止点击事件冒泡导致放置塔
    this.time.delayedCall(100, () => {
      this.isShowingRewards = false;
    });
  }

  confirmRestart() {
    // 如果已经在显示确认框，不重复显示
    if (this.isShowingConfirm) return;
    this.isShowingConfirm = true;
    
    const centerX = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2;
    const centerY = GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2;
    
    // 创建确认对话框遮罩
    this.confirmOverlay = this.add.rectangle(centerX, centerY,
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize,
      0x000000, 0.7
    );
    this.confirmOverlay.setDepth(2000);
    this.confirmOverlay.setInteractive(); // 阻止点击穿透
    
    // 对话框背景
    this.confirmBox = this.add.rectangle(centerX, centerY, 300, 150, 0x1a1a2e);
    this.confirmBox.setStrokeStyle(3, 0x4a90d9);
    this.confirmBox.setDepth(2001);
    
    // 提示文字
    this.confirmText = this.add.text(centerX, centerY - 40, '确定要重新开始吗？', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    this.confirmText.setOrigin(0.5);
    this.confirmText.setDepth(2002);
    
    this.confirmSubText = this.add.text(centerX, centerY - 10, '当前进度将会丢失', {
      fontSize: '14px',
      fill: '#aaaaaa',
      fontFamily: 'Arial',
    });
    this.confirmSubText.setOrigin(0.5);
    this.confirmSubText.setDepth(2002);
    
    // 确认按钮
    this.confirmYesBtn = this.add.rectangle(centerX - 60, centerY + 40, 80, 35, 0xe74c3c);
    this.confirmYesBtn.setStrokeStyle(2, 0xc0392b);
    this.confirmYesBtn.setDepth(2002);
    this.confirmYesBtn.setInteractive({ useHandCursor: true });
    
    this.confirmYesText = this.add.text(centerX - 60, centerY + 40, '确定', {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    this.confirmYesText.setOrigin(0.5);
    this.confirmYesText.setDepth(2003);
    
    this.confirmYesBtn.on('pointerdown', () => {
      this.scene.restart();
    });
    this.confirmYesBtn.on('pointerover', () => this.confirmYesBtn.setFillStyle(0xc0392b));
    this.confirmYesBtn.on('pointerout', () => this.confirmYesBtn.setFillStyle(0xe74c3c));
    
    // 取消按钮
    this.confirmNoBtn = this.add.rectangle(centerX + 60, centerY + 40, 80, 35, 0x27ae60);
    this.confirmNoBtn.setStrokeStyle(2, 0x2ecc71);
    this.confirmNoBtn.setDepth(2002);
    this.confirmNoBtn.setInteractive({ useHandCursor: true });
    
    this.confirmNoText = this.add.text(centerX + 60, centerY + 40, '取消', {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold',
    });
    this.confirmNoText.setOrigin(0.5);
    this.confirmNoText.setDepth(2003);
    
    this.confirmNoBtn.on('pointerdown', () => {
      this.closeConfirmDialog();
    });
    this.confirmNoBtn.on('pointerover', () => this.confirmNoBtn.setFillStyle(0x2ecc71));
    this.confirmNoBtn.on('pointerout', () => this.confirmNoBtn.setFillStyle(0x27ae60));
  }

  closeConfirmDialog() {
    this.isShowingConfirm = false;
    
    // 销毁确认对话框的所有元素
    this.confirmOverlay?.destroy();
    this.confirmBox?.destroy();
    this.confirmText?.destroy();
    this.confirmSubText?.destroy();
    this.confirmYesBtn?.destroy();
    this.confirmYesText?.destroy();
    this.confirmNoBtn?.destroy();
    this.confirmNoText?.destroy();
  }

  checkWaveComplete() {
    if (this.waveInProgress && this.enemies.length === 0 && (!this.spawnTimer || !this.spawnTimer.getRemaining())) {
      this.waveInProgress = false;
      
      if (this.currentWave >= WAVES.length) {
        this.victory = true;
        this.showVictory();
      } else {
        // 切换回"开始波次"按钮
        this.setActionBtnToStart();
        this.showWaveMessage('波次完成！准备下一波...');
      }
    }
  }

  checkGameOver() {
    if (this.lives <= 0 && !this.gameOver) {
      this.gameOver = true;
      this.showGameOver();
    }
  }

  showGameOver() {
    const overlay = this.add.rectangle(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize,
      0x000000,
      0.7
    );
    overlay.setDepth(999);
    
    const gameOverText = this.add.text(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2 - 30,
      '💀 游戏结束 💀',
      {
        fontSize: '48px',
        fill: '#ff0000',
        fontFamily: 'Arial',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 6,
      }
    );
    gameOverText.setOrigin(0.5);
    gameOverText.setDepth(1000);
    
    const restartBtn = this.add.text(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2 + 40,
      '🔄 重新开始',
      {
        fontSize: '24px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        backgroundColor: '#27ae60',
        padding: { x: 20, y: 10 },
      }
    );
    restartBtn.setOrigin(0.5);
    restartBtn.setDepth(1000);
    restartBtn.setInteractive({ useHandCursor: true });
    restartBtn.on('pointerdown', () => this.scene.restart());
  }

  showVictory() {
    // 记录当前轮数
    this.cycleCount = (this.cycleCount || 0) + 1;
    
    const overlay = this.add.rectangle(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize,
      0x000000,
      0.7
    );
    overlay.setDepth(999);
    
    const victoryText = this.add.text(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2 - 60,
      `🎉 第${this.cycleCount}轮胜利！🎉`,
      {
        fontSize: '42px',
        fill: '#ffd700',
        fontFamily: 'Arial',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 6,
      }
    );
    victoryText.setOrigin(0.5);
    victoryText.setDepth(1000);
    
    const statsText = this.add.text(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2 - 10,
      `生命: ${this.lives} | 金币: ${this.gold} | 怪物等级: ${this.monsterLevel}`,
      {
        fontSize: '18px',
        fill: '#ffffff',
        fontFamily: 'Arial',
      }
    );
    statsText.setOrigin(0.5);
    statsText.setDepth(1000);
    
    // 继续下一轮按钮
    const continueBtn = this.add.text(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2 + 40,
      '⚔️ 继续挑战 (怪物更强)',
      {
        fontSize: '22px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        backgroundColor: '#e67e22',
        padding: { x: 20, y: 10 },
      }
    );
    continueBtn.setOrigin(0.5);
    continueBtn.setDepth(1000);
    continueBtn.setInteractive({ useHandCursor: true });
    continueBtn.on('pointerover', () => continueBtn.setStyle({ backgroundColor: '#d35400' }));
    continueBtn.on('pointerout', () => continueBtn.setStyle({ backgroundColor: '#e67e22' }));
    continueBtn.on('pointerdown', () => this.startNewCycle());
    
    // 重新开始按钮
    const restartBtn = this.add.text(
      GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize / 2,
      GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize / 2 + 95,
      '🔄 从头开始',
      {
        fontSize: '18px',
        fill: '#aaaaaa',
        fontFamily: 'Arial',
        backgroundColor: '#555555',
        padding: { x: 15, y: 8 },
      }
    );
    restartBtn.setOrigin(0.5);
    restartBtn.setDepth(1000);
    restartBtn.setInteractive({ useHandCursor: true });
    restartBtn.on('pointerover', () => restartBtn.setStyle({ fill: '#ffffff', backgroundColor: '#666666' }));
    restartBtn.on('pointerout', () => restartBtn.setStyle({ fill: '#aaaaaa', backgroundColor: '#555555' }));
    restartBtn.on('pointerdown', () => this.scene.restart());
    
    this.victoryElements = [overlay, victoryText, statsText, continueBtn, restartBtn];
  }
  
  // 开始新一轮（继承当前状态）
  startNewCycle() {
    // 清理胜利界面
    if (this.victoryElements) {
      this.victoryElements.forEach(el => el.destroy());
      this.victoryElements = [];
    }
    
    // 重置波次，但保留其他状态
    this.currentWave = 0;
    this.waveInProgress = false;
    this.victory = false;
    this.gameOver = false;
    
    // 清理剩余敌人和子弹
    this.enemies.forEach(e => e.destroy());
    this.enemies = [];
    this.bullets.forEach(b => b.destroy());
    this.bullets = [];
    
    // 怪物等级继续累加（不重置）
    // this.monsterLevel 保持不变，会在 startWave 中继续增加
    
    // 更新UI
    this.updateUI();
    this.setActionBtnToStart();
    
    this.showWaveMessage(`第${this.cycleCount + 1}轮开始！怪物 Lv.${this.monsterLevel}`);
  }

  updateUI() {
    this.goldText.setText(`💰 ${this.gold}`);
    this.livesText.setText(`❤️ ${this.lives}`);
    this.waveText.setText(`🌊 ${this.currentWave}/${WAVES.length}`);
    this.monsterLevelText.setText(`👹 怪物 Lv.${this.monsterLevel}`);
  }
  
  // 获取怪物等级加成后的属性
  getMonsterStat(baseStat, statType) {
    const level = this.monsterLevel;
    let bonus = 0;
    
    switch (statType) {
      case 'health':
        bonus = MONSTER_LEVEL_CONFIG.healthBonus;
        break;
      case 'speed':
        bonus = MONSTER_LEVEL_CONFIG.speedBonus;
        break;
      case 'reward':
        bonus = MONSTER_LEVEL_CONFIG.rewardBonus;
        break;
      case 'exp':
        bonus = MONSTER_LEVEL_CONFIG.expBonus;
        break;
    }
    
    return Math.round(baseStat * (1 + bonus * (level - 1)));
  }
}

// 计算游戏尺寸
const gameWidth = GAME_CONFIG.mapWidth * GAME_CONFIG.gridSize;
const gameHeight = GAME_CONFIG.mapHeight * GAME_CONFIG.gridSize + 100;

// 检测是否是移动设备
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

// 游戏配置
const config = {
  type: Phaser.AUTO,
  width: gameWidth,
  height: gameHeight,
  parent: 'game-container',
  backgroundColor: '#2d5a27',
  scene: TowerDefenseScene,
  scale: {
    mode: Phaser.Scale.FIT,  // 保持宽高比，完整显示
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 3,
    touch: {
      target: null,
      capture: true,
    },
  },
};

const game = new Phaser.Game(config);
