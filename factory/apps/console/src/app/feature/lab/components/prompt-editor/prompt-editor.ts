import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { Button } from 'primeng/button';
import type { AgentPromptTexts } from '@contracts';
import { PROMPT_EDITOR_TEXT } from '../../models/lab.constants';

/** The estimate the orchestrator uses too: characters / 4. */
const CHARACTERS_PER_TOKEN = 4;

/** The next agent's prompt, to read and edit before it runs. */
@Component({
  selector: 'fc-prompt-editor',
  imports: [Button],
  templateUrl: './prompt-editor.html',
})
export class PromptEditor {
  readonly prompt = input.required<AgentPromptTexts>();
  readonly disabled = input(false);
  readonly run = output<AgentPromptTexts>();
  readonly cancelled = output<void>();

  protected readonly text = PROMPT_EDITOR_TEXT;
  protected readonly system = linkedSignal(() => this.prompt().system);
  protected readonly task = linkedSignal(() => this.prompt().task);
  protected readonly systemTokens = computed(() =>
    Math.ceil(this.system().length / CHARACTERS_PER_TOKEN)
  );
  protected readonly taskTokens = computed(() =>
    Math.ceil(this.task().length / CHARACTERS_PER_TOKEN)
  );

  protected submit(): void {
    this.run.emit({ system: this.system(), task: this.task() });
  }
}
