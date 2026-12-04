<form class="flex flex-col gap-4" novalidate (submit)="$event.preventDefault(); onSubmit()">
  <!-- a shared field: its label, placeholder and errors follow the product's choice (DEF-DS-04, FE-FORM-03) -->
  <__prefix__-text-field [formField]="__nameCamel__Form.title" [label]="text.titleLabel" />
  <!-- enabled only while the form is valid (DEF-FLD-10) -->
  <p-button type="submit" [label]="text.submit" [disabled]="__nameCamel__Form().invalid()" />
</form>
