<p-dialog
  [header]="header()"
  [modal]="true"
  [(visible)]="visible"
  [closable]="true"
  [closeOnEscape]="true"
  [dismissableMask]="true"
  appendTo="body"
  styleClass="on-canvas w-full max-w-xl"
  [closeAriaLabel]="closeLabel()"
>
  <ng-content />
  <ng-template #footer>
    <p-button type="button" [label]="cancelLabel()" severity="secondary" [outlined]="true" (onClick)="close()" />
    <p-button type="button" [label]="confirmLabel()" [severity]="severity()" (onClick)="confirm()" />
  </ng-template>
</p-dialog>
