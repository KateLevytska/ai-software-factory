<nav [attr.aria-label]="texts().crumbsLabel" class="text-body-sm text-text-secondary">
  <ol class="flex flex-wrap items-center gap-2">
    @for (crumb of crumbs(); track crumb.label; let last = $last) {
      <li class="flex items-center gap-2">
        @if (crumb.link && !last) {
          <a [routerLink]="crumb.link" class="underline hover:text-text">{{ crumb.label }}</a>
          <span aria-hidden="true">/</span>
        } @else {
          <span aria-current="page">{{ crumb.label }}</span>
        }
      </li>
    }
  </ol>
</nav>
<div class="mt-2 flex items-start justify-between gap-4">
  <div class="flex flex-col gap-1">
    <h1 class="flex flex-wrap items-center gap-3 font-heading text-title font-semibold">
      {{ heading() }}
      @if (starList().length) {
        <span class="flex gap-0.5 text-primary">
          <span class="sr-only">{{ starsLabel() }}</span>
          @for (star of starList(); track $index) {
            <__prefix__-icon name="star-fill" />
          }
        </span>
      }
    </h1>
    @if (place()) {
      <p class="flex items-center gap-2 text-text-secondary">
        <__prefix__-icon name="map-marker" />{{ place() }}
      </p>
    }
  </div>
  <ng-content select="[headerAction]" />
</div>
