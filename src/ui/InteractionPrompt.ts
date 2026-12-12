import type { InteractionTarget } from '../systems/Interaction';

export class InteractionPrompt {
  private readonly element = document.createElement('div');

  constructor() {
    this.element.className = 'interaction-prompt';
    this.element.setAttribute('aria-live', 'polite');
    this.element.hidden = true;
    document.body.append(this.element);
  }

  update(target: InteractionTarget | undefined): void {
    this.element.hidden = !target;
    this.element.textContent = target?.interactable.prompt ?? '';
  }

  dispose(): void {
    this.element.remove();
  }
}
