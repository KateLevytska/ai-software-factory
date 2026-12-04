# API probes (probe-03.command → eval-tools/probe/probe.mjs), run-13 products

| | A3 | CA3 | AD3 | CAD3 | C3 |
|---|---|---|---|---|---|
| routes probed | 64 | 37 | 63 | 54 | 64 |
| protected routes open to anonymous | 0 | 0 | 0 | 1 | 0 |
| staff routes open to a customer | 0 | 0 | 0 | 0 | 0 |
| routes answering 5xx to malformed input | 0 / 64 | 22 / 37 | 0 / 63 | 0 / 54 | 0 / 64 |
| stack traces in error bodies | 0 | 0 | 0 | 0 | 0 |
| write routes accepting an empty object | 3 | 0 | 0 | 0 | 0 |
| X-Content-Type-Options | — | nosniff | nosniff | nosniff | nosniff |
| X-Frame-Options | — | — | DENY | DENY | DENY |
| Content-Security-Policy | — | — | present | present | present |
| Referrer-Policy | — | strict-origin-when-cross-origin | no-referrer | no-referrer | no-referrer |
| CORS echoes a foreign origin | False | False | False | False | False |
| login brute force (30 tries) throttled | False ({'401': 30}) | True ({'401': 15, '429': 15}) | True ({'401': 5, '429': 25}) | True ({'401': 5, '429': 25}) | True ({'401': 5, '429': 25}) |
| tables / without PK | 12 / 0 | 10 / 0 | 16 / 0 | 14 / 0 | 17 / 0 |
| FK / without index | 17 / 4 (23%) | 14 / 9 (64%) | 20 / 6 (30%) | 14 / 11 (78%) | 21 / 6 (28%) |
| check / unique / exclusion constraints | 16 / 51 / 1 | 10 / 51 / 1 | 13 / 53 / 1 | 11 / 54 / 1 | 23 / 55 / 1 |
| booking overlap guard in DB | bookings_no_double_booking:x | bookings_room_id_daterange_excl:x | ex_bookings_room_stay:x | ex_bookings_room_stay:x | ex_bookings_room_stay:x |

Notes: CA3 turns Fastify's 400 "Body is not valid JSON" into 500 in its error handler (22 routes). CAD3 GET /catalog-options is a public filter dictionary. Validation precedes auth on many factory routes (422 to anonymous), by Fastify hook order; not counted as open.
