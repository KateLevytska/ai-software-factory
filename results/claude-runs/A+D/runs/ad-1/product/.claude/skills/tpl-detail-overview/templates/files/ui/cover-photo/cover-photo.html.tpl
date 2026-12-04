@if (shownSrc(); as src) {
  <img
    [ngSrc]="src"
    fill
    [priority]="priority()"
    alt=""
    class="object-cover"
    [class.object-left]="focus() === photoFocus.Left"
    [class.object-right]="focus() === photoFocus.Right"
    (error)="hidePhoto()"
  />
}
