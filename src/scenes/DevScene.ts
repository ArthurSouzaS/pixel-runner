import Phaser from 'phaser';
import { eventOverride, setEventOverride } from '../systems/events';
import { EVENT_IDS, type EventId } from '../logic/events';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { devSettings, setDev } from '../systems/devMode';
import { addBackButton, drawPanel } from '../ui/Button';
import { MenuList } from '../ui/MenuList';
import { pixelText } from '../ui/text';
import { createMenuBackdrop } from './menuBackdrop';

/**
 * Menu do desenvolvedor (revelado tocando 7 vezes no título das Opções): liberar a entrada
 * em todas as fases para testes e demonstrações, sem mexer no progresso do save.
 */
export class DevScene extends Phaser.Scene {
  private tick: () => void = () => {};

  constructor() {
    super('Dev');
  }

  create(): void {
    this.tick = createMenuBackdrop(this, 2);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.75).setOrigin(0);
    const cx = GAME_WIDTH / 2;
    pixelText(this, cx, 26, t('dev.title'), { size: 16, color: COLORS.orange }).setOrigin(0.5);
    const back = (): void => {
      this.scene.start('Options');
    };
    addBackButton(this, back);
    const yesNo = (on: boolean): string => (on ? t('common.on') : t('common.off'));
    new MenuList(this, cx, 62, [
      { label: () => t('dev.allLevels', { state: yesNo(devSettings().allLevels) }), action: () => setDev({ allLevels: !devSettings().allLevels }) },
      {
        // Pré-visualizar um evento por data (Natal, Halloween...) fora da época.
        label: () => t('dev.event', { name: eventOverride() === 'auto' ? t('dev.event.auto') : eventOverride() === 'off' ? t('common.off') : t(`event.${eventOverride()}.name`) }),
        action: () => {
          const order: ('auto' | 'off' | EventId)[] = ['auto', 'off', ...EVENT_IDS];
          setEventOverride(order[(order.indexOf(eventOverride()) + 1) % order.length]);
        },
      },
      {
        label: () => t('dev.disable'),
        action: () => {
          setDev({ enabled: false, allLevels: false });
          this.scene.start('Options');
        },
        variant: 'danger',
      },
    ], 20, 10);
    const info = pixelText(this, cx, 126, t('dev.info'), { size: 8, color: COLORS.cyan, align: 'center', wrap: Math.min(GAME_WIDTH - 40, 400) }).setOrigin(0.5, 0).setLineSpacing(4);
    // Explicação num painel (antes ficava solta, por cima do chão do cenário).
    const pw = Math.ceil(info.width) + 24;
    const panel = this.add.graphics();
    drawPanel(panel, Math.round(cx - pw / 2), 118, pw, Math.ceil(info.height) + 14, COLORS.ink, 0.8, 0x566c86);
    info.setDepth(1);
    this.input.keyboard?.on('keydown-ESC', back);
  }

  update(): void {
    this.tick();
  }
}
