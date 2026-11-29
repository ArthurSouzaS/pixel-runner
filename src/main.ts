import '@fontsource/press-start-2p/latin.css';
import Phaser from 'phaser';
import { installRenderScale, renderScale } from './gfx/renderScale';

installRenderScale();
import { sfx } from './audio/Sfx';
import { BASE_GRAVITY, GAME_HEIGHT, GAME_WIDTH } from './gfx/textures';
import { AchievementsScene } from './scenes/AchievementsScene';
import { BootScene } from './scenes/BootScene';
import { CreditsScene } from './scenes/CreditsScene';
import { EditorScene } from './scenes/EditorScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { HubScene } from './scenes/HubScene';
import { InfiniteScene } from './scenes/InfiniteScene';
import { ModesScene } from './scenes/ModesScene';
import { DailyScene } from './scenes/DailyScene';
import { SpeedrunScene } from './scenes/SpeedrunScene';
import { AccessibilityScene } from './scenes/AccessibilityScene';
import { RemapScene } from './scenes/RemapScene';
import { TouchLayoutScene } from './scenes/TouchLayoutScene';
import { SecretPlanetScene } from './scenes/SecretPlanetScene';
import { PixRoomScene } from './scenes/PixRoomScene';
import { PowerUpScene } from './scenes/PowerUpScene';
import { MissionLogScene } from './scenes/MissionLogScene';
import { EndingScene } from './scenes/EndingScene';
import { GameOverScene } from './scenes/GameOverScene';
import { HUDScene } from './scenes/HUDScene';
import { LevelScene } from './scenes/LevelScene';
import { OptionsScene } from './scenes/OptionsScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { MenuScene } from './scenes/MenuScene';
import { PauseScene } from './scenes/PauseScene';
import { ShopScene } from './scenes/ShopScene';
import { ToastScene } from './scenes/ToastScene';
import { TutorialScene } from './scenes/TutorialScene';
import { TwoPlayerScene } from './scenes/TwoPlayerScene';
import { StartTipScene } from './scenes/StartTipScene';
import { GamepadScene } from './scenes/GamepadScene';
import { gamepads } from './input/gamepad';
import { installTouchModeDetection, touchState } from './input/touchState';
import { saveManager } from './systems/saveManager';
import { initPerformance } from './systems/performance';
import { installAccessibility } from './systems/accessibility';
import { enlargeTextHitAreas, textSettings } from './ui/text';
import { setLang } from './i18n';
import { type BeforeInstallPromptEvent, installPrompt } from './systems/install';

// Textos clicáveis com área de toque maior que as letras (alvos pequenos no celular).
enlargeTextHitAreas();

// Desempenho (resolução e modo leve) decidido antes de criar o jogo.
initPerformance(saveManager.get().access.perf);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  // Canvas com o dobro de pixels (textos nítidos); o jogo continua em 480x270 lógicos.
  width: GAME_WIDTH * renderScale(),
  height: GAME_HEIGHT * renderScale(),
  // No máximo 60 quadros por segundo: telas de 90/120 Hz gastavam bateria à toa.
  fps: { limit: 60 },
  backgroundColor: '#1a1c2c',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: BASE_GRAVITY },
      debug: false,
      tileBias: 20,
    },
  },
  input: {
    activePointers: 4,
  },
  scene: [BootScene, StartTipScene, GamepadScene, MenuScene, HubScene, CutsceneScene, MissionLogScene, ModesScene, InfiniteScene, PowerUpScene, DailyScene, SpeedrunScene, AccessibilityScene, RemapScene, TouchLayoutScene, WorldMapScene, SecretPlanetScene, PixRoomScene, OptionsScene, TwoPlayerScene, EditorScene, ShopScene, AchievementsScene, CreditsScene, LevelScene, HUDScene, PauseScene, TutorialScene, GameOverScene, EndingScene, ToastScene],
};

// O AudioContext só pode começar após um gesto do usuário.
const unlockAudio = (): void => sfx.unlock();
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);
window.addEventListener('touchstart', unlockAudio, { passive: true });

// Tecla M liga/desliga o som em qualquer tela.
window.addEventListener('keydown', (event) => {
  if (event.key === 'm' || event.key === 'M') saveManager.toggleMute();
});

// Estatísticas ficam em memória e são gravadas de tempos em tempos e ao sair.
setInterval(() => saveManager.flush(), 15000);
window.addEventListener('pagehide', () => saveManager.flush());
document.addEventListener('visibilitychange', () => {
  const hidden = document.visibilityState === 'hidden';
  if (hidden) saveManager.flush();
  // Música pausa fora da página e volta quando o jogador retorna (PC e celular).
  sfx.setPageHidden(hidden);
});
// Safari/iOS ao sair e voltar do app (cache de navegação).
window.addEventListener('pagehide', () => sfx.setPageHidden(true));
window.addEventListener('pageshow', () => sfx.setPageHidden(document.visibilityState === 'hidden'));

async function start(): Promise<void> {
  // Espera a fonte pixel carregar (com limite de tempo) para os textos não piscarem.
  try {
    await Promise.race([document.fonts.load('8px "Press Start 2P"'), new Promise((resolve) => setTimeout(resolve, 1500))]);
  } catch {
    // Segue com a fonte reserva.
  }
  // Idioma: o escolhido no menu ou, na primeira vez, o do navegador.
  const saved = saveManager.get().lang;
  setLang(saved || (navigator.language?.toLowerCase().startsWith('pt') ? 'pt' : 'en'));
  const access = saveManager.get().access;
  textSettings.scale = access.textScale;
  gamepads.mapping = access.pad;
  saveManager.onAccessChange((a) => {
    textSettings.scale = a.textScale;
    gamepads.mapping = a.pad;
  });
  const game = new Phaser.Game(config);
  installAccessibility(game);
  installTouchModeDetection();
  // Gamepads: lidos a cada quadro; fora da fase (ou com ela pausada) navegam pelos menus.
  game.events.on(Phaser.Core.Events.PRE_STEP, (time: number) => {
    gamepads.update(game.scene.isActive('Level') || game.scene.isActive('Hub') || game.scene.isActive('SecretPlanet'), time);
  });
  // Em desenvolvimento, expõe o jogo para depuração e testes automatizados no navegador.
  if (import.meta.env.DEV) Object.assign(window, { game, touchState, sfx });
}

void start();

// PWA: o service worker deixa o jogo instalável e jogável offline (só no build de produção).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}

// Guarda o convite de instalação para oferecer a opção "Instalar" nas Opções.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt.event = event as BeforeInstallPromptEvent;
});
