import type { InteractionTarget } from '../systems/Interaction';

export class InteractionPrompt {
  private readonly element = document.createElement('div');
  private readonly crosshair = document.createElement('div');

  constructor(parent: HTMLElement = document.body) {
    this.element.className = 'interaction-prompt';
    this.element.setAttribute('aria-live', 'polite');
    this.element.hidden = true;
    this.crosshair.className = 'crosshair';
    this.crosshair.hidden = true;
    this.crosshair.setAttribute('aria-hidden', 'true');
    parent.append(this.crosshair, this.element);
  }

  setAiming(visible: boolean, hasTarget: boolean): void {
    this.crosshair.hidden = !visible;
    const style = hasTarget ? 'crosshair on-target' : 'crosshair';
    if (this.crosshair.className !== style) this.crosshair.className = style;
  }

  update(target: InteractionTarget | undefined, hiding = false, interact = 'E'): void {
    const text = hiding ? 'Tekan E untuk keluar dari persembunyian' : target?.interactable.prompt ?? '';
    const prompt = text.replace(/^(Tekan )?E\b/, (_, prefix) => (prefix ?? '') + interact);
    if (this.element.textContent === prompt) return;
    this.element.hidden = !prompt;
    this.element.textContent = prompt;
  }

  dispose(): void {
    this.element.remove();
    this.crosshair.remove();
  }
}
