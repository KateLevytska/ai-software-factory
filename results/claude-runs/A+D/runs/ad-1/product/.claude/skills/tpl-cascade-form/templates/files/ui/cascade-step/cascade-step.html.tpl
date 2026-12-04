@if (open()) {
  <fieldset class="flex flex-col gap-3">
    <legend class="mb-2 font-medium">{{ label() }}</legend>
    <ng-content />
  </fieldset>
}
