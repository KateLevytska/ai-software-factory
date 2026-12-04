# FE-PERF — Performance

[← FE-TEXT](14-ui-text-a11y.md) · [Index](README.md) · [FE-TEST →](16-testing.md)

Stack `angular22-primeng-tailwind` · 5 rules (3 auto, 2 review). Legend and terms: [Index](README.md#legend).

### FE-PERF-01 · auto

OnPush + signals everywhere (FE-COMP-02/04); no function calls in templates except signal reads and pure pipes. A value the template needs from an argument (`readValue(key)`, `items().join(', ')`) is a `computed` the template reads (`parameterFields()`, `missingText()`); event bindings (`(click)="save(item)"`) call methods as they should.

- **Fixed (run-3, case 62):** `readValue(parameter.in + ':' + parameter.name)` in the console's API docs, `missing().join(', ')` in the new-task form.

### FE-PERF-02 · review

Below-the-fold or heavy blocks (charts, maps, galleries) use `@defer`.

### FE-PERF-03 · auto

Images use `NgOptimizedImage` (`[ngSrc]`): with explicit `width` and `height`, or with `fill` inside a parent that has a size (a photo that covers its frame: the frame sets the size, `object-cover` the crop). Never a plain `[src]` and never an arbitrary size class (`aspect-[4/3]`, FE-TW): the frame's size is a theme utility or the component's input.

### FE-PERF-04 · review

Search inputs are debounced (300 ms) before triggering requests.

### FE-PERF-05 · auto

An image whose file may be missing — a logo, an upload, a picture of a record — is shown only when it is there: the `<img>` sits inside `@if` on a signal that holds its source, and `(error)` clears that signal, so a file that does not load leaves no empty frame or broken-image icon. The space it would take is not reserved.

```html
@if (logo(); as logo) {
  <img [ngSrc]="logo" width="180" height="32" priority [alt]="text.logoAlt" (error)="hideLogo()" />
}
```

A photo of a record (a hotel's cover, a room, a profile photo) is different: the place keeps its size and shows the brand's default picture when the record has no photo or its file does not load (DEF-UI-11) — the shared photo component's `@if` holds the photo or the default, and its `(error)` switches to the default (and hides only if the default fails too).

```html
<div class="relative aspect-video w-full">
  @if (shown(); as src) {
    <img [ngSrc]="src" fill [alt]="alt()" class="object-cover" (error)="useDefault()" />
  }
</div>
```

- **Fixed (run-3, case 69):** the product header showed an empty frame while `brand/logo.svg` did not exist yet.
- **Fixed (run-6):** hotels without a photo showed a dark empty rectangle on their cards and the room dialog.

---

[← FE-TEXT](14-ui-text-a11y.md) · [Index](README.md) · [FE-TEST →](16-testing.md)
