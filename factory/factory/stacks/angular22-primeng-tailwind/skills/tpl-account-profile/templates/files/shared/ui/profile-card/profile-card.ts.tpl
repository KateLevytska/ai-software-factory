import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { PROFILE_PHOTO_CONFIG } from '@shared/config/profile-photo.config';
import { PhotoProblem } from '@shared/models/photo-problem.enum';
import { ProfileCardTexts } from '@shared/models/profile-card-texts.model';
import { buildInitials } from '@shared/utils/build-initials.util';
import { checkProfilePhoto } from '@shared/utils/check-profile-photo.util';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The card of the profile page (pattern account-profile, DEF-ACC-11, DEF-ACC-12): the photo or the
 * initials with "Change photo", the name with the role in brackets, the e-mail and whether it is
 * confirmed, and the page's projected personal-data form. The card is 70 % opaque on the page's
 * photo; its photo and fields are opaque. A refused photo is explained here and never sent.
 */
@Component({
  selector: '__prefix__-profile-card',
  imports: [Icon, NgOptimizedImage],
  templateUrl: './profile-card.html',
})
export class ProfileCard {
  readonly firstName = input.required<string>();
  readonly lastName = input.required<string>();
  /** The role in words, in the product's language. */
  readonly roleLabel = input.required<string>();
  readonly email = input.required<string>();
  readonly emailConfirmed = input.required<boolean>();
  readonly photo = input<string | null>(null);
  readonly texts = input.required<ProfileCardTexts>();
  /** A photo the person chose that passed DEF-ACC-11; the page sends it. */
  readonly photoChosen = output<File>();

  protected readonly photoConfig = PROFILE_PHOTO_CONFIG;
  protected readonly photoSrc = linkedSignal(() => this.photo());
  private readonly problem = signal<PhotoProblem | null>(null);
  protected readonly problemText = computed(() => {
    const problem = this.problem();
    return problem ? this.texts().photoProblems[problem] : '';
  });
  protected readonly initials = computed(() => buildInitials(this.firstName(), this.lastName()));

  /** The photo did not load: the initials are shown instead (FE-PERF-05). */
  protected hidePhoto(): void {
    this.photoSrc.set(null);
  }

  /** Checks the chosen file and empties the picker, so the same file can be chosen again. */
  protected choose(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    const problem = checkProfilePhoto(file);
    this.problem.set(problem);
    if (!problem) this.photoChosen.emit(file);
  }
}
