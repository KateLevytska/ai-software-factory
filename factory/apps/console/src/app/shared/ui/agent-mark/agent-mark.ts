import { Component, computed, input } from '@angular/core';
import type { AgentRole } from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';

/** Avatar of an agent role: coloured circle with the role mark; the full name is read out. */
@Component({
  selector: 'fc-agent-mark',
  templateUrl: './agent-mark.html',
})
export class AgentMark {
  readonly role = input.required<AgentRole>();

  protected readonly presentation = computed(() => AGENT_ROLE_PRESENTATION[this.role()]);
}
