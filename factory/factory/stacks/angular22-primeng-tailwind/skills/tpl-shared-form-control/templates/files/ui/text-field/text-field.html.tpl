<__prefix__-field-frame [label]="label()" [labels]="labels()" [inputId]="ids.input" [hint]="hint()" [messages]="messages()">
  <input
    pInputText
    class="on-canvas w-full"
    [id]="ids.input"
    [attr.placeholder]="placeholder()"
    [type]="type()"
    [value]="value()"
    [disabled]="disabled()"
    [required]="required()"
    [attr.autocomplete]="autocomplete()"
    [attr.aria-describedby]="describedBy()"
    [attr.aria-invalid]="isInvalid()"
    (input)="onInput($event)"
    (blur)="touch.emit()"
  />
</__prefix__-field-frame>
