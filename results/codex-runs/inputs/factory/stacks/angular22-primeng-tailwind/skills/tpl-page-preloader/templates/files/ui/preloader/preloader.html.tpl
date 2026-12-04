@if (isLoaderShown()) {
  <div
    class="absolute inset-x-0 top-0 flex h-80 animate-preloader-in items-center justify-center transition-opacity motion-reduce:animate-none motion-reduce:transition-none"
    role="status"
    [class.opacity-0]="isLeaving()"
    [__prefix__MotionDuration]="config.fadeMs"
  >
    <img
      class="h-20 w-auto animate-preloader-pulse motion-reduce:animate-none"
      alt=""
      [ngSrc]="config.logoSrc"
      [width]="config.logoSize.width"
      [height]="config.logoSize.height"
      [class.hidden]="isLogoHidden()"
      [__prefix__MotionDuration]="config.pulseMs"
      (error)="hideLogo()"
    />
    <span class="sr-only">{{ text.label }}</span>
  </div>
}
<div
  class="transition-opacity motion-reduce:transition-none"
  [class.opacity-0]="!isContentShown()"
  [__prefix__MotionDuration]="config.fadeMs"
  [attr.inert]="isContentShown() ? null : ''"
>
  <ng-content />
</div>
