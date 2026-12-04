import { Component, input, output } from '@angular/core';
import { FactoryMode } from '@contracts';
import { FACTORY_MODE_OPTIONS, FACTORY_MODE_TEXT } from '@shared/models/factory-mode.constants';

/** Auto / Manual: who starts the agents, the Factory or the person (Agent lab). */
@Component({
  selector: 'fc-mode-switch',
  templateUrl: './mode-switch.html',
})
export class ModeSwitch {
  readonly mode = input<FactoryMode>(FactoryMode.Auto);
  readonly changed = output<FactoryMode>();

  protected readonly options = FACTORY_MODE_OPTIONS;
  protected readonly text = FACTORY_MODE_TEXT;

  protected choose(mode: FactoryMode): void {
    if (mode !== this.mode()) this.changed.emit(mode);
  }
}
