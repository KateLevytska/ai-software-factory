<div [class]="layout()">
  @for (tile of tiles(); track tile.index) {
    <button type="button" [class]="tile.look" [attr.aria-label]="tile.label" aria-haspopup="dialog" (click)="openViewer(tile.index)">
      <__prefix__-cover-photo [photo]="tile.src" [placeholder]="placeholder()" [priority]="tile.index === 0" />
    </button>
  } @empty {
    <div [class]="wholeLook">
      <__prefix__-cover-photo [placeholder]="placeholder()" [priority]="true" />
    </div>
  }
  @if (tiles().length) {
    <button
      type="button"
      class="scrim-chip on-scrim absolute right-3 bottom-3"
      aria-haspopup="dialog"
      (click)="openViewer(0)"
    >
      <__prefix__-icon name="images" />
      {{ allPhotosLabel() }}
    </button>
  }
</div>

<p-galleria
  [value]="viewerPhotos()"
  [(visible)]="viewerOpen"
  [(activeIndex)]="activeIndex"
  [fullScreen]="true"
  [circular]="true"
  [showItemNavigators]="true"
  [showThumbnails]="thumbnailsOpen()"
  thumbnailsPosition="right"
  [numVisible]="thumbnailsShown"
  [attr.aria-label]="texts().viewerLabel"
>
  <ng-template #item let-photo>
    <div class="relative flex max-h-svh items-center justify-center">
      @if (photo.src) {
        <img [ngSrc]="photo.src" width="1280" height="853" [alt]="photo.alt" class="max-h-svh w-auto max-w-full object-contain" (error)="markBroken(photo.src)" />
      }
      <button
        type="button"
        class="scrim-chip on-scrim absolute top-3 left-3"
        [attr.aria-pressed]="thumbnailsOpen()"
        (click)="toggleThumbnails()"
      >
        {{ texts().thumbnails }}
      </button>
    </div>
  </ng-template>
  <ng-template #thumbnail let-photo>
    @if (photo.src) {
      <img [ngSrc]="photo.src" width="96" height="64" alt="" class="h-16 w-24 object-cover" (error)="markBroken(photo.src)" />
    }
  </ng-template>
</p-galleria>
