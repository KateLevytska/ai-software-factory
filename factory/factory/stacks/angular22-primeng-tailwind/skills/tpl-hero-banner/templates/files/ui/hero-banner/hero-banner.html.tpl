<section
  class="relative isolate flex items-center overflow-hidden bg-scrim on-scrim px-6 py-24 md:px-16 md:py-40"
>
  <div class="absolute inset-0 -z-20 scale-105 blur-backdrop">
    <__prefix__-cover-photo [photo]="config.photoSrc" [priority]="true" [focus]="config.photoFocus" />
  </div>
  <!-- Overlay: dims the photo, then darkens the side the text is on (FE-UI-03). -->
  <div class="absolute inset-0 -z-10 bg-scrim/40"></div>
  <div class="absolute inset-0 -z-10 bg-linear-to-r from-scrim/80 via-scrim/40 to-transparent"></div>

  <div class="flex max-w-2xl flex-col items-start gap-6">
    <h1 class="font-heading text-title md:text-display">
      <span class="sr-only">{{ heading() }}</span>
      <span class="flex flex-wrap gap-x-3 md:gap-x-4" aria-hidden="true">
        @for (word of words(); track $index) {
          <span class="inline-flex whitespace-nowrap">
            @for (letter of word.letters; track $index) {
              <span
                class="inline-block animate-rise-in motion-reduce:animate-none"
                [__prefix__EntranceDelay]="letter.delayMs"
                >{{ letter.char }}</span
              >
            }
          </span>
        }
      </span>
    </h1>
    <p
      class="max-w-xl text-lead animate-fade-up motion-reduce:animate-none"
      [__prefix__EntranceDelay]="config.leadDelayMs"
    >
      {{ lead() }}
    </p>
    <div
      class="flex flex-wrap gap-3 animate-fade-up motion-reduce:animate-none"
      [__prefix__EntranceDelay]="config.actionsDelayMs"
    >
      <ng-content />
    </div>
  </div>
</section>
