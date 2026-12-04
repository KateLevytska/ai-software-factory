---
name: be-auth-ownership
description: Shows how ownership and roles are enforced on the fastify-postgres stack - the principal preHandler, requireRole on routes, owner filters in queries and acting on behalf. Use when a backend task reads or changes data that belongs to a user or is limited to a role.
---

# Ownership and roles

Rules: BE-SEC-02, BE-SEC-04, BE-ERR-02.

## Principal and roles

```ts
app.get(BookingRoute.Mine, { preHandler: requirePrincipal, schema: { querystring: Page, response: { 200: BookingList, 401: Problem } } }, async request =>
  myBookings(app.deps, request.principal, request.query as Page)
);

app.post(
  BookingRoute.OnBehalf,
  { preHandler: [requirePrincipal, requireRole(Role.Receptionist, Role.Admin)], schema: { body: OnBehalfIn, response: { 201: Booking, 403: Problem } } },
  async (request, reply) => reply.code(HttpStatus.Created).send(await bookForGuest(app.deps, request.principal, request.body as OnBehalfIn))
);
```

Roles are checked by `preHandler`s on the route, never by `if` in the handler (BE-SEC-04).

## Ownership in the query

```ts
export function getOwned(db: Executor, id: number, ownerId: string) {
  return db.selectFrom('bookings').selectAll().where('id', '=', id).where('owner_id', '=', ownerId).executeTakeFirst();
}
```

The service throws `NotFound` when this returns `undefined`: another user's booking is indistinguishable from a missing one (BE-SEC-02).

## Acting on behalf

Staff create **one** row: `owner_id` = the guest, `created_by` = the staff member. The assignment (e.g. the receptionist's hotel) is part of the query or the check before the write; outside it the service throws `Forbidden`.
