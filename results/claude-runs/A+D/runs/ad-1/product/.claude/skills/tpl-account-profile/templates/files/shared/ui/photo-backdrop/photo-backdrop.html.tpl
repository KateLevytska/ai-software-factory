<!-- The photo blurred by the brand's value, scaled past the edges so no light border shows (DEF-DS-03). -->
<div class="absolute inset-0 -z-20 scale-105 blur-backdrop">
  <__prefix__-cover-photo [photo]="photo()" [priority]="true" />
</div>
<!-- Overlay of the sign-in pages: dims the photo (more on phones), then darkens the text side. -->
<div class="absolute inset-0 -z-10 bg-scrim/70 md:bg-scrim/40"></div>
<div class="absolute inset-0 -z-10 bg-linear-to-r from-scrim/80 via-scrim/50 to-transparent"></div>
<div class="flex flex-col gap-8 px-4 py-10 md:px-16 md:py-12">
  <ng-content />
</div>
