import Phaser from 'phaser';
import { getLang, nextLang, t } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { LEVELS, TOTAL_LEVELS } from '../levels';
import { formatScore } from '../logic/score';
import { findSkin } from '../logic/shop';
import { ensurePixSkin } from '../gfx/skins';
import { saveManager } from '../systems/saveManager';
import { MenuList } from '../ui/MenuList';
import { pixelText } from '../ui/text';
import { TILE_SIZE } from '../logic/levelParser';
import { createMenuBackdrop } from './menuBackdrop';
import { addEventFx } from '../gfx/eventFx';
import { claimEventGift, currentEvent } from '../systems/events';
import { EVENT_COLORS } from '../logic/events';
import { addPadNotice } from '../ui/padNotice';
import { addSaveNotice } from '../ui/saveNotice';

/** Menu inicial. */
/** A abertura (descida do espaço até o menu) já passou nesta sessão? */
let introPlayed = false;

export class MenuScene extends Phaser.Scene {
  private tick: () => void = () => {};

  constructor() {
    super('Menu');
  }

  create(data: { intro?: boolean } = {}): void {
    this.tick = createMenuBackdrop(this, 0);
    // Evento por data: enfeites logo acima do cenário (atrás do título e do menu).
    const ev = currentEvent();
    addEventFx(this, ev, 0);
    const firstUi = this.children.list.length;
    if (!data.intro || introPlayed) this.cameras.main.fadeIn(300, 26, 28, 44);
    sfx.playMusic('menu');
    if (data.intro && !introPlayed) {
      // Abertura: a música começa junto com a descida, entrando aos poucos (fade-in). O áudio é
      // pedido já agora: alguns navegadores deixam tocar sem toque (app instalado, site
      // conhecido); nos outros, começa no primeiro toque, com o mesmo fade-in.
      sfx.unlock();
      sfx.fadeInMusic(2.8);
    }

    const cx = GAME_WIDTH / 2;
    const title = pixelText(this, cx, 38, 'PIXEL RUNNER', { size: 28, color: COLORS.yellow, strokeThickness: 6 }).setOrigin(0.5);
    title.setShadow(3, 3, '#5d275d', 0, true, true);
    this.tweens.add({ targets: [title], y: 42, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (ev) {
      const banner = pixelText(this, cx, 62, t(`event.${ev}.banner`), { size: 8, color: EVENT_COLORS[ev], strokeThickness: 3 }).setOrigin(0.5);
      this.tweens.add({ targets: banner, scale: 1.08, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      claimEventGift(this);
    }

    // Pix correndo no chão do menu.
    const skin = findSkin(saveManager.get().equippedSkin);
    const skinKey = ensurePixSkin(this, skin.id, skin.colors);
    // Pés no topo do chão do cenário (2 tiles acima da base da tela); pelo centro ele afundava 8 px.
    const pix = this.add.sprite(70, GAME_HEIGHT - TILE_SIZE * 2, skinKey).setOrigin(0.5, 1).play(`${skinKey}-run`).setScale(2);
    this.tweens.add({ targets: pix, x: GAME_WIDTH - 70, duration: 5000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onYoyo: () => pix.setFlipX(true), onRepeat: () => pix.setFlipX(false) });

    const panel = this.add.rectangle(cx, 149, 230, 152, COLORS.ink, 0.65).setStrokeStyle(2, COLORS.white, 0.4);
    panel.setDepth(-1);

    const save = saveManager.get();
    const menu = new MenuList(
      this,
      cx,
      86,
      [
        {
          label: save.unlockedLevels > 1 ? t('menu.continue') : t('menu.newGame'),
          action: () =>
            save.storySeen.includes('intro') ? this.scene.start('Hub') : this.scene.start('Cutscene', { id: 'intro', next: { scene: 'Hub' } }),
          variant: 'primary',
        },
        { label: t('menu.modes'), action: () => this.scene.start('Modes') },
        { label: t('menu.shop'), action: () => this.scene.start('Shop') },
        { label: t('menu.achievements'), action: () => this.scene.start('Achievements') },
        { label: t('menu.options'), action: () => this.scene.start('Options') },
        { label: t('menu.credits'), action: () => this.scene.start('Credits') },
        { label: () => t('menu.language'), action: () => this.toggleLanguage() },
      ],
      // Bem espaçados: no celular era fácil tocar em "Créditos" querendo "Opções".
      20,
      10,
    );

    pixelText(this, 8, 6, t('menu.record', { score: formatScore(save.highScore) }), { size: 8, color: COLORS.cyan });
    this.add.image(GAME_WIDTH - 84, 10, 'coin', 0);
    pixelText(this, GAME_WIDTH - 76, 6, `${save.wallet}`, { size: 8, color: COLORS.yellow });
    pixelText(this, cx, 230, t('menu.progress', { levels: save.unlockedLevels, total: TOTAL_LEVELS, ach: save.achievements.length }), { size: 8, color: COLORS.white }).setOrigin(0.5);
    addPadNotice(this, undefined, () => this.scene.start('Gamepad', { back: 'Menu' }));
    // Saves no canto oposto, para trocar de save ou levar o save para outro aparelho.
    addSaveNotice(this, () => this.scene.start('SaveSlots', { from: 'Menu' }));


    // A abertura só passa uma vez por sessão (o Phaser reaproveita os dados do último
    // start ao voltar para o menu, então "intro" vinha de novo).
    if (data.intro && !introPlayed) {
      introPlayed = true;
      this.playIntro(firstUi, pix, menu);
    }

    // Desbloqueia o áudio no primeiro toque/tecla.
    this.input.once('pointerdown', () => sfx.unlock());
    this.input.keyboard?.once('keydown', () => sfx.unlock());
  }

  /**
   * Abertura ao entrar no jogo: a câmera começa no espaço estrelado, desce pelo céu até o
   * chão, o Pix cai correndo no gramado e só então o título e os botões aparecem.
   * Qualquer toque ou tecla pula direto para o fim.
   */
  private playIntro(firstUi: number, pix: Phaser.GameObjects.Sprite, menu: MenuList): void {
    // Os botões não respondem durante a descida (o toque/tecla que pula não abre uma tela).
    menu.setLocked(true);
    // O cursor pisca mexendo no alpha: esconde de vez até o fim da abertura.
    menu.getCursor().setVisible(false);
    const cam = this.cameras.main;
    const DROP = GAME_HEIGHT * 2.2;
    const skyTop = LEVELS[0].theme.skyTop;
    // Faixa acima do cenário: do espaço (escuro, com estrelas e planeta) até a cor do céu.
    const sky = this.add.graphics().setDepth(-10);
    const bands = 24;
    const from = Phaser.Display.Color.IntegerToColor(0x1a1c2c);
    const to = Phaser.Display.Color.IntegerToColor(skyTop);
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, bands - 1, i);
      sky.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(0, -DROP + (i * DROP) / bands, GAME_WIDTH, DROP / bands + 1);
    }
    const stars: Phaser.GameObjects.Rectangle[] = [];
    for (let i = 0; i < 70; i++) {
      const y = -DROP + Math.random() * DROP * 0.6;
      const star = this.add.rectangle(Math.random() * GAME_WIDTH, y, 1, 1, 0xf4f4f4, 0.5 + Math.random() * 0.5).setDepth(-9);
      if (i % 4 === 0) this.tweens.add({ targets: star, alpha: 0.15, duration: 400 + Math.random() * 600, yoyo: true, repeat: -1 });
      stars.push(star);
    }
    const planet = this.add.circle(GAME_WIDTH * 0.78, -DROP + 60, 18, 0xef7d57).setDepth(-9);
    const ring = this.add.ellipse(planet.x, planet.y, 58, 12).setStrokeStyle(2, 0xffcd75).setDepth(-9).setAngle(-12);
    const moon = this.add.circle(GAME_WIDTH * 0.2, -DROP + 110, 8, 0xf4f4f4, 0.9).setDepth(-9);
    const extras = [sky, ...stars, planet, ring, moon];

    // Título, botões e textos escondidos até a câmera chegar ao chão.
    const ui = this.children.list.slice(firstUi).filter((o) => o !== pix && !extras.includes(o as never)) as unknown as (Phaser.GameObjects.Components.Alpha & Phaser.GameObjects.GameObject)[];
    const alphas = ui.map((o) => o.alpha);
    ui.forEach((o) => o.setAlpha(0));
    const pixY = pix.y;
    this.tweens.killTweensOf(pix);
    pix.setY(-DROP * 0.25).setX(GAME_WIDTH / 2).setVisible(false);
    cam.setScroll(0, -DROP);
    cam.fadeIn(500, 26, 28, 44);

    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      this.tweens.killTweensOf(cam);
      cam.setScroll(0, 0);
      extras.forEach((o) => o.destroy());
      pix.setVisible(true).setY(pixY);
      // Do meio até a direita e depois o mesmo vaivém de sempre.
      pix.setFlipX(false);
      this.tweens.add({
        targets: pix,
        x: GAME_WIDTH - 70,
        duration: 2500,
        ease: 'Sine.easeOut',
        onComplete: () => {
          pix.setFlipX(true);
          this.tweens.add({ targets: pix, x: 70, duration: 5000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onYoyo: () => pix.setFlipX(false), onRepeat: () => pix.setFlipX(true) });
        },
      });
      ui.forEach((o, i) => this.tweens.add({ targets: o, alpha: alphas[i], duration: 350, delay: Math.min(i, 12) * 25 }));
      this.time.delayedCall(250, () => {
        menu.setLocked(false);
        menu.refresh();
      });
    };
    // Pular: qualquer toque, clique ou tecla.
    this.input.once('pointerdown', finish);
    this.input.keyboard?.once('keydown', finish);

    this.tweens.add({
      targets: cam,
      scrollY: 0,
      duration: 2200,
      delay: 250,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (finished) return;
        // O Pix cai do céu e pousa no chão, levantando poeira.
        pix.setVisible(true).setPosition(GAME_WIDTH / 2, pixY - 140);
        this.tweens.add({
          targets: pix,
          y: pixY,
          duration: 420,
          ease: 'Quad.easeIn',
          onComplete: () => {
            if (finished) return;
            sfx.play('bossLand');
            cam.shake(120, 0.004);
            this.time.delayedCall(250, finish);
          },
        });
      },
    });
  }

  private toggleLanguage(): void {
    saveManager.setLang(nextLang(getLang()));
    this.time.delayedCall(80, () => this.scene.restart());
  }

  update(): void {
    this.tick();
  }
}
