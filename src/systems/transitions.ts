import Phaser from 'phaser';

/**
 * Transições iguais entre as telas: toda troca com `scene.start` entre telas de menu escurece
 * a tela que sai (fade-out curto) e a que entra aparece com fade-in, na cor de fundo do jogo.
 * Telas que já fazem a própria transição (a fase, sobreposições como HUD/Pausa/avisos) ficam
 * de fora. Também esconde a tela de carregamento do HTML quando o jogo fica pronto.
 */
const INK: [number, number, number] = [26, 28, 44];
const OUT_MS = 160;
const IN_MS = 220;
/** Telas que não ganham a transição automática. */
const SKIP = new Set(['Boot', 'Level', 'LevelLoad', 'HUD', 'Toast', 'Pause', 'PowerUp', 'Tutorial', 'StartTip']);

type Leaving = Phaser.Scene & { __leaving?: boolean };

export function hideLoadingScreen(): void {
  const el = typeof document !== 'undefined' ? document.getElementById('loading') : null;
  if (!el) return;
  el.classList.add('done');
  setTimeout(() => el.remove(), 400);
}

export function installTransitions(game: Phaser.Game): void {
  const proto = Phaser.Scenes.ScenePlugin.prototype as unknown as { start: (key: string | Phaser.Scene, data?: object) => Phaser.Scenes.ScenePlugin };
  const original = proto.start;
  proto.start = function (this: Phaser.Scenes.ScenePlugin, key: string | Phaser.Scene, data?: object) {
    const from = this.scene as Leaving;
    const fromKey = from.sys.settings.key;
    const toKey = typeof key === 'string' ? key : key.sys.settings.key;
    const cam = from.cameras?.main;
    const fade = cam?.fadeEffect;
    // Sem transição: telas de fora, a própria tela (reinício) ou já escurecida pela própria tela.
    if (SKIP.has(fromKey) || SKIP.has(toKey) || toKey === fromKey || !cam || !from.sys.isActive() || (fade && (fade.isRunning || (fade.isComplete && fade.direction)))) {
      return original.call(this, key, data);
    }
    if (from.__leaving) return this; // segundo toque/tecla durante o fade: ignora
    from.__leaving = true;
    from.input.enabled = false;
    cam.fadeOut(OUT_MS, ...INK);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => original.call(this, key, data));
    return this;
  };

  // Fade-in ao entrar em qualquer tela de menu (as que já fazem o próprio fade continuam iguais).
  const hook = (scene: Phaser.Scene): void => {
    scene.sys.events.on(Phaser.Scenes.Events.CREATE, () => {
      const s = scene as Leaving;
      s.__leaving = false;
      if (SKIP.has(scene.sys.settings.key)) return;
      const cam = scene.cameras?.main;
      if (cam && !cam.fadeEffect.isRunning) cam.fadeIn(IN_MS, ...INK);
    });
  };
  game.scene.scenes.forEach(hook);
}
