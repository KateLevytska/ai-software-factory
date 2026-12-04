<a [routerLink]="homeLink" class="inline-flex items-center rounded-control focus-visible:outline-2">
  @if (logoSrc(); as src) {
    <img [ngSrc]="src" [width]="brand.logoSize.width" [height]="brand.logoSize.height" [alt]="brand.productName" class="h-10 w-auto" (error)="hideLogo()" />
  } @else {
    <span class="font-heading text-lead font-medium">{{ brand.productName }}</span>
  }
</a>
