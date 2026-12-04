<div class="relative isolate flex min-h-screen flex-col overflow-hidden bg-scrim on-scrim">
  <div class="absolute inset-0 -z-20 scale-105 blur-backdrop">
    <__prefix__-cover-photo [photo]="brand.authPhotoSrc" [priority]="true" [focus]="photoFocus" />
  </div>
  <!-- Overlay: dims the whole photo (more on narrow screens, where the form covers it), then darkens the content side. -->
  <div class="absolute inset-0 -z-10 bg-scrim/70 md:bg-scrim/40"></div>
  <div class="absolute inset-0 -z-10 bg-linear-to-r from-scrim/80 via-scrim/50 to-transparent"></div>

  <header class="px-6 pt-6 md:px-16 md:pt-8">
    <__prefix__-brand-logo />
  </header>

  <main class="flex flex-1 px-6 py-10 md:px-16 md:py-16 lg:px-24">
    <section class="flex w-full max-w-xl flex-col gap-8">
      <div class="flex flex-col gap-2">
        <p class="text-body tracking-widest uppercase">{{ eyebrow() }}</p>
        <h1 class="font-heading text-title md:text-display">{{ heading() }}</h1>
      </div>
      <ng-content />
    </section>
  </main>
</div>
