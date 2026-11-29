import Phaser from 'phaser';

/**
 * Resolução de desenho: a tela do jogo continua com 480x270 "pixels lógicos" (todas as
 * coordenadas do código), mas o canvas tem o dobro de pixels e cada câmera dá zoom 2x.
 * A arte em pixel continua idêntica (escala inteira, sem suavizar), enquanto textos,
 * contornos e círculos ficam com o dobro de nitidez (antes o texto era desenhado em 480
 * e esticado, parecendo "pixelado demais").
 *
 * Para as coordenadas do código não mudarem, as câmeras usam origem no canto (0, 0):
 * assim `scrollX`/`scrollY` continuam sendo a borda esquerda/superior da visão e os
 * objetos fixos na tela (`setScrollFactor(0)`) ficam no mesmo lugar. O Phaser só calcula
 * o centro da visão, o seguir e os limites pensando em origem no meio, então essas três
 * contas são trocadas por versões que valem para qualquer origem.
 */
let currentScale = 2;

/** Resolução de desenho atual (2 = textos nítidos; 1 no modo leve). */
export function renderScale(): number {
  return currentScale;
}

/** Define a resolução antes de criar o jogo. */
export function setRenderScale(scale: number): void {
  currentScale = scale;
}

/** Converte coordenadas do ponteiro (pixels do canvas) para pixels lógicos da tela. */
export function screenPoint(pointer: { x: number; y: number }): { x: number; y: number } {
  return { x: pointer.x / currentScale, y: pointer.y / currentScale };
}

type Cam = Phaser.Cameras.Scene2D.Camera & {
  _follow: { x: number; y: number } | null;
  _bounds: Phaser.Geom.Rectangle;
  shakeEffect: { preRender(): void };
  panEffect: { isRunning: boolean };
  renderList: unknown[];
  renderRoundPixels: boolean;
  matrix: Phaser.GameObjects.Components.TransformMatrix;
  rotation: number;
};

let installed = false;

export function installRenderScale(): void {
  if (installed) return;
  installed = true;
  const CameraProto = Phaser.Cameras.Scene2D.Camera.prototype as unknown as Record<string, unknown>;
  const ManagerProto = Phaser.Cameras.Scene2D.CameraManager.prototype as unknown as { add: (...args: unknown[]) => Phaser.Cameras.Scene2D.Camera };

  // Toda câmera nova: zoom da resolução e origem no canto.
  const add = ManagerProto.add;
  ManagerProto.add = function (this: unknown, ...args: unknown[]) {
    const cam = add.apply(this, args);
    cam.setOrigin(0, 0).setZoom(currentScale);
    return cam;
  };

  // Deslocamento entre o scroll e a borda visível (0 com origem no canto).
  const edgeOffset = (size: number, origin: number, zoom: number): number => size * origin * (1 / zoom - 1);

  CameraProto.clampX = function (this: Cam, x: number): number {
    const b = this._bounds;
    const bx = b.x - edgeOffset(this.width, this.originX, this.zoomX);
    const bw = Math.max(bx, bx + b.width - this.displayWidth);
    return x < bx ? bx : x > bw ? bw : x;
  };
  CameraProto.clampY = function (this: Cam, y: number): number {
    const b = this._bounds;
    const by = b.y - edgeOffset(this.height, this.originY, this.zoomY);
    const bh = Math.max(by, by + b.height - this.displayHeight);
    return y < by ? by : y > bh ? bh : y;
  };

  // Igual ao preRender do Phaser 3.90, mas com o centro da visão certo para qualquer origem.
  CameraProto.preRender = function (this: Cam): void {
    this.renderList.length = 0;
    const width = this.width;
    const height = this.height;
    const zoomX = this.zoomX;
    const zoomY = this.zoomY;
    const matrix = this.matrix;
    this.renderRoundPixels = this.roundPixels && Number.isInteger(zoomX) && Number.isInteger(zoomY);
    const originX = width * this.originX;
    const originY = height * this.originY;
    // Do scroll até o centro da visão, em pixels do mundo.
    const toMidX = originX + (width * 0.5 - originX) / zoomX;
    const toMidY = originY + (height * 0.5 - originY) / zoomY;
    const follow = this._follow;
    const deadzone = this.deadzone;
    let sx = this.scrollX;
    let sy = this.scrollY;
    if (deadzone) Phaser.Geom.Rectangle.CenterOn(deadzone, this.midPoint.x, this.midPoint.y);
    let emitFollowEvent = false;
    if (follow && !this.panEffect.isRunning) {
      const lerp = this.lerp;
      const fx = follow.x - this.followOffset.x;
      const fy = follow.y - this.followOffset.y;
      if (deadzone) {
        if (fx < deadzone.x) sx = Phaser.Math.Linear(sx, sx - (deadzone.x - fx), lerp.x);
        else if (fx > deadzone.right) sx = Phaser.Math.Linear(sx, sx + (fx - deadzone.right), lerp.x);
        if (fy < deadzone.y) sy = Phaser.Math.Linear(sy, sy - (deadzone.y - fy), lerp.y);
        else if (fy > deadzone.bottom) sy = Phaser.Math.Linear(sy, sy + (fy - deadzone.bottom), lerp.y);
      } else {
        sx = Phaser.Math.Linear(sx, fx - toMidX, lerp.x);
        sy = Phaser.Math.Linear(sy, fy - toMidY, lerp.y);
      }
      emitFollowEvent = true;
    }
    if (this.roundPixels) {
      sx = Math.floor(sx);
      sy = Math.floor(sy);
    }
    if (this.useBounds) {
      sx = this.clampX(sx);
      sy = this.clampY(sy);
    }
    this.scrollX = sx;
    this.scrollY = sy;
    const midX = sx + toMidX;
    const midY = sy + toMidY;
    this.midPoint.set(midX, midY);
    const displayWidth = Math.floor(width / zoomX + 0.5);
    const displayHeight = Math.floor(height / zoomY + 0.5);
    this.worldView.setTo(Math.floor(midX - displayWidth / 2 + 0.5), Math.floor(midY - displayHeight / 2 + 0.5), displayWidth, displayHeight);
    matrix.applyITRS(Math.floor(this.x + originX + 0.5), Math.floor(this.y + originY + 0.5), this.rotation, zoomX, zoomY);
    matrix.translate(-originX, -originY);
    this.shakeEffect.preRender();
    if (emitFollowEvent) this.emit(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this, follow);
  };
}
