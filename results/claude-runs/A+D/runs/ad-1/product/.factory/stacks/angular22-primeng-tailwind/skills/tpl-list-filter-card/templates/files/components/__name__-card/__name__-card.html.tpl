<article class="on-canvas flex h-full flex-col gap-2 rounded-control border border-border bg-canvas p-4">
  <h3 class="text-lead font-medium">{{ item().title }}</h3>
  @if (item().subtitle; as subtitle) {
    <p class="text-text-secondary">{{ subtitle }}</p>
  }
  <button type="button" class="mt-auto self-start text-link" (click)="selected.emit(item().id)">
    {{ text.open }}
  </button>
</article>
