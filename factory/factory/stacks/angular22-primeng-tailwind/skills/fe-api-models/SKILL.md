---
name: fe-api-models
description: Shows where request and response types come from on this stack - the API models the Factory generates from the approved ApiContract (interfaces and string enums in shared/api/generated/api-models.ts) - and how a service maps them to view models. Use before typing any service call.
---

# API models from the contract

Rules: FE-DATA-03, FE-STRUCT-07, FE-CQ-01.

The Factory generates `shared/api/generated/api-models.ts` itself (`stack.yaml → commands.generateApiTypes`) in main as soon as the ApiContract is approved or changes, and commits it; your branch gets it with main. You never write or edit it, and you never run the generator.

## What is in it

- one `interface` per schema of `components.schemas`, with the contract's descriptions and formats;
- one string `enum` per closed set of the contract (`Role`, `BookingState`, `RoomType`, inline ones as `<Schema><Property>`, e.g. `ProblemViolation`);
- no paths and no operations: endpoint paths are the feature's endpoint enum (FE-DATA-02).

## Use

```ts
import type { Booking } from '@shared/api/generated/api-models';
import { BookingState } from '@shared/api/generated/api-models';

function toBookingViewModel(dto: Booking): BookingViewModel {
  return { id: dto.id, checkIn: dto.checkIn, cancellable: dto.state === BookingState.Confirmed };
}
```

- Type the response with the model, then map it to a view model in the service (FE-DATA-03); components never see the API model.
- Compare with the generated enums, never with string literals (FE-AUTH-01, FE-CQ-01).
- If the file is missing although `contracts/openapi.yaml` exists, return `needs_input` with that observation.
- A field the UI needs but the model lacks is a handback to `solution-architect`, not a hand-written type.
