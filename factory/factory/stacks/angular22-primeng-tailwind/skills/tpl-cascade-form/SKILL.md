---
name: tpl-cascade-form
description: Scaffolds a cascading form on the angular22-primeng-tailwind stack - steps that open one after another, each offering only the choices the server gives for the steps before it, an earlier change resetting the later ones (e.g. a booking: location; party size and dates; resource; unit). Use when a form's choices depend on earlier answers, such as changing or making a booking.
---

# Cascading form

Rules: FE-FORM-02, FE-DATA-01, FE-UI-02, FE-STATE-04. Factory defaults: DEF-FORM-03, DEF-FLD-10. The order of the steps is the domain's (booking: BKG-LC-002).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-cascade-form --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-cascade-form"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/cascade-step/                    CascadeStep: a titled group shown once open
  utils/count-open-steps.util.ts      countOpenSteps(done[]): the steps up to the first not done
```

## How the steps work

A form that **changes** a record opens filled with its values; only a form that **makes** one starts empty (DEF-FORM-03). The choices come from a service (FE-STATE-04: the service exposes a factory returning the resource), never from a resource built in the component.

```ts
// The steps, by their order in the domain (booking: BKG-LC-002); the template compares with them, not with numbers.
export enum BookingStep { Location = 0, Stay = 1, Resource = 2, Unit = 3 }

protected readonly step = BookingStep;
/** The booking's own values when changing it; empty when making one. */
private readonly initial = computed(() => toCascadeValues(this.booking()));

protected readonly location = linkedSignal(() => this.initial().location);
// Each later step starts with the booking's value, and an earlier change empties it (previous is set from then on).
protected readonly stay = linkedSignal({ source: this.location, computation: (_, previous) => (previous ? EMPTY_STAY : this.initial().stay) });
protected readonly resourceId = linkedSignal({ source: this.stay, computation: (_, previous) => (previous ? null : this.initial().resourceId) });
protected readonly unitId = linkedSignal({ source: this.resourceId, computation: (_, previous) => (previous ? null : this.initial().unitId) });

protected readonly resources = this.choices.resourcesFor(() =>
  this.isStayValid() ? { location: this.location(), ...this.stay(), excludeBooking: this.booking()?.id } : undefined);

protected readonly openSteps = computed(() =>
  countOpenSteps([Boolean(this.location()), this.isStayValid(), Boolean(this.resourceId()), Boolean(this.unitId())]));
```

- A step's choices come from the server for the steps before it; a request whose params are `undefined` sends nothing, so no choice is requested early.
- Changing an earlier step resets the later ones (`linkedSignal` with its source), and their choices load again; the first values are the record's own, so a change of one date never asks the whole form again.
- A field fixed for the person (the location of a booking staff change, BKG-DESK-001) is shown, not offered.
- The submit is enabled only once every step is done and valid (DEF-FLD-10); a step not done shows what it needs once touched; the server checks again and a 409 sends the person back to the step whose choice was taken, with the app's text for that rule (FE-TEXT-01).
- The order of the steps is the domain's (booking: BKG-LC-002). Later the same resources may be refreshed by server events, without changing the steps.
- In a dialog, the dates take `[inFlow]="true"` and the full width (DEF-UI-13).

```html
<acme-cascade-step [label]="text.location" [open]="openSteps() > step.Location">…</acme-cascade-step>
<acme-cascade-step [label]="text.stay" [open]="openSteps() > step.Stay">party size, dates</acme-cascade-step>
<acme-cascade-step [label]="text.resource" [open]="openSteps() > step.Resource">…</acme-cascade-step>
<acme-cascade-step [label]="text.unit" [open]="openSteps() > step.Unit">…</acme-cascade-step>
```

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
