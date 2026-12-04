<__prefix__-field-frame [label]="label()" [labels]="labels()" [inputId]="ids.input" [hint]="hint()" [messages]="messages()">
  @if (showStrength() && value()) {
    <p fieldAside class="flex items-center gap-2 text-body-sm" aria-live="polite">
      <span
        class="size-2 rounded-badge"
        aria-hidden="true"
        [class.bg-danger]="strength() === strengthLevel.Weak"
        [class.bg-warning]="strength() === strengthLevel.Medium"
        [class.bg-success]="strength() === strengthLevel.Strong"
      ></span>
      <span class="sr-only">{{ text.strengthLabel }}:</span>
      {{ text.strength[strength()] }}
    </p>
  }
  <!-- A white field brings the page's colours back, even on the scrim: the eye stays visible (DEF-DS-05). -->
  <div class="on-canvas relative">
    <input
      pInputText
      pInputPassword
      class="w-full pr-10"
      autocapitalize="off"
      spellcheck="false"
      [(mask)]="masked"
      [id]="ids.input"
      [attr.placeholder]="placeholder()"
      [value]="value()"
      [disabled]="disabled()"
      [required]="required()"
      [attr.autocomplete]="autocomplete()"
      [attr.aria-describedby]="describedBy()"
      [attr.aria-invalid]="isInvalid()"
      (input)="onInput($event)"
      (blur)="touch.emit()"
    />
    @if (value()) {
      <button
        type="button"
        class="absolute inset-y-0 right-0 flex items-center px-3 text-text-secondary"
        [attr.aria-label]="masked() ? text.showPassword : text.hidePassword"
        [attr.aria-controls]="ids.input"
        [disabled]="disabled()"
        (click)="toggleMask()"
      >
        <__prefix__-icon name="eye" [class.hidden]="!masked()" />
        <__prefix__-icon name="eye-slash" [class.hidden]="masked()" />
      </button>
    }
  </div>
  @if (lines().length) {
    <ul class="flex flex-col gap-1 text-body-sm" [attr.aria-label]="text.requirementsLabel">
      @for (line of lines(); track line.requirement) {
        <li
          class="flex items-center gap-2"
          [class.text-success]="line.met"
          [class.text-danger]="touched() && !line.met"
        >
          <__prefix__-icon name="check" class="size-3 shrink-0" [class.hidden]="!line.met" />
          <__prefix__-icon name="times" class="size-3 shrink-0" [class.hidden]="line.met" />
          {{ line.requirement ? text.requirements[line.requirement] : text.match }}
          <span class="sr-only">— {{ line.met ? text.met : text.unmet }}</span>
        </li>
      }
    </ul>
  }
</__prefix__-field-frame>
