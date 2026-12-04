<form class="flex flex-col gap-4 md:flex-row md:items-end" (submit)="$event.preventDefault(); apply()">
  <__prefix__-text-field class="flex-1" [formField]="filterForm.query" [label]="text.queryLabel" />
  <p-button type="submit" [label]="text.apply" />
</form>
