import type { InteractionTarget } from '../systems/Interaction';

export class InteractionPrompt {
  private readonly element = document.createElement('div');

  constructor() {
    this.element.className = 'interaction-prompt';
    this.element.setAttribute('aria-live', 'polite');
    this.element.hidden = true;
    document.body.append(this.element);
  }

  update(target: InteractionTarget | undefined, hiding = false): void {
    const prompt = hiding ? 'Press E to leave hiding' : target?.interactable.prompt ?? '';
    if (this.element.textContent === prompt) return;
    this.element.hidden = !prompt;
    this.element.textContent = prompt;
  }

  dispose(): void {
    this.element.remove();
  }
}
