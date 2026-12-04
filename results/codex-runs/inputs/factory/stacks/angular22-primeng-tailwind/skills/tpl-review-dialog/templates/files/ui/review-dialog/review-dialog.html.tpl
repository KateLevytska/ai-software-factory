<p-dialog
  [(visible)]="visible"
  [modal]="true"
  [header]="texts().title"
  [pt]="{ root: { class: 'w-full max-w-lg' } }"
  (onHide)="resetDraft()"
>
  <p class="text-text-secondary">{{ texts().lead }}</p>
  <div class="flex items-center gap-4 py-6">
    <div class="relative size-24 shrink-0 overflow-hidden rounded-badge bg-scrim">
      <__prefix__-cover-photo [photo]="subject().photo" />
    </div>
    <div class="flex flex-col gap-1">
      <p class="font-heading text-subtitle font-medium">{{ subject().name }}</p>
      <p class="text-text-secondary">{{ subject().place }}</p>
      @if (subject().score; as score) {
        <p class="flex items-center gap-1">
          {{ score | number: '1.1-1' }}
          <__prefix__-icon name="star-fill" class="text-primary" />
          <span class="sr-only">{{ texts().scoreOutOf }}</span>
        </p>
      }
    </div>
  </div>
  <form class="flex flex-col gap-4" (submit)="send($event)">
    <div class="flex items-center justify-between gap-4">
      <p-rating [formField]="reviewForm.rating" [stars]="stars" [attr.aria-label]="texts().ratingLabel" />
      <p class="font-medium" aria-live="polite">{{ ratingText() }}</p>
    </div>
    @if (isLowRating()) {
      <p aria-live="polite">{{ texts().lowRatingHint }}</p>
    }
    <div class="flex flex-col gap-1">
      <label [for]="commentId" class="sr-only">{{ texts().commentLabel }}</label>
      <textarea
        pTextarea
        [id]="commentId"
        [formField]="reviewForm.comment"
        rows="4"
        [placeholder]="texts().commentPlaceholder"
        class="w-full"
      ></textarea>
      <p class="self-end text-body-sm text-text-secondary">{{ commentLength() }}/{{ commentMaxLength }}</p>
    </div>
    <button pButton type="submit" class="w-full" [disabled]="!canSend()" [loading]="sending()">
      {{ texts().send }}
    </button>
  </form>
</p-dialog>
