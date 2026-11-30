/**
 * Tutorial interativo da fase 1: uma tarefa por vez (correr, pular, pulo duplo, pisar num
 * inimigo, bandeira, dash, chegada), que se marca sozinha quando o jogador faz. O que for
 * feito antes da hora já conta quando a vez daquela tarefa chegar. Módulo puro.
 */

export type TutorialEvent = 'move' | 'jump' | 'doubleJump' | 'stomp' | 'checkpoint' | 'dash';

export const TUTORIAL_STEPS: readonly TutorialEvent[] = ['move', 'jump', 'doubleJump', 'stomp', 'checkpoint', 'dash'];

export class Tutorial {
  private done = new Set<TutorialEvent>();
  private shown = 0;

  /** Registra algo que o jogador fez. Devolve true se isso concluiu a tarefa da vez. */
  record(event: TutorialEvent): boolean {
    const before = this.current;
    this.done.add(event);
    return before === event;
  }

  /** Tarefa atual (a primeira ainda não feita), ou null quando acabou. */
  get current(): TutorialEvent | null {
    return TUTORIAL_STEPS.find((s) => !this.done.has(s)) ?? null;
  }

  /** Índice da tarefa atual (para "2/6"). */
  get index(): number {
    const c = this.current;
    return c ? TUTORIAL_STEPS.indexOf(c) : TUTORIAL_STEPS.length;
  }

  get finished(): boolean {
    return this.current === null;
  }

  /** Avança o que já está na tela; devolve as tarefas que acabaram de ser concluídas. */
  advance(): TutorialEvent[] {
    const out = TUTORIAL_STEPS.slice(this.shown, this.index);
    this.shown = this.index;
    return out;
  }
}
