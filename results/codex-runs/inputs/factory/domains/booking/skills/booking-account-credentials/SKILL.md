---
name: booking-account-credentials
description: Applies the account defaults of the booking domain - one e-mail format and one password strength rule - in every form, every API operation that takes them and the tests. Use when a task has an e-mail or a password field, accepts one in a request, or tests sign-in, registration or account creation.
metadata:
  rules: BKG-AUTH-002, BKG-AUTH-003
  layers: frontend, backend, qa
---

# E-mail and password defaults

Domain rules: BKG-AUTH-002, BKG-AUTH-003.

Both rules are defaults of every product with accounts. They are never a question to the product owner and never a field of the project mapping, except that the owner may make the password rule stricter.

## One expression per rule

- Each layer keeps each expression once, in its shared validation code, copied exactly from `invariants.md`; forms and request schemas import it. A second copy of the expression in a feature is a defect.
- The client checks before sending: an invalid value shows the error at its field and sends no request. Sign-in is no exception.
- The server checks the same expression and answers 422 with a field error named `email` or `password`; the client shows it at that field.

## Where each rule applies

| Field                                                        | Client                            | Server                              |
| ------------------------------------------------------------ | --------------------------------- | ----------------------------------- |
| e-mail on every form (sign-in, registration, staff, profile) | BKG-AUTH-002                      | BKG-AUTH-002 on every operation     |
| password on sign-in                                          | BKG-AUTH-003                      | compares only; a mismatch stays 401 |
| password that is set (registration, change, initial, setup)  | BKG-AUTH-003, requirements listed | BKG-AUTH-003                        |

## Messages

Name what is missing, in the product's language: "at least one uppercase letter", "{min}–{max} characters" (built from `accounts.password.minLength` and `accounts.password.maxLength`), "an address like name@domain.ua". A hint under the e-mail field shows the expected form before the user types.

## Tests

Take the scenarios of `invariants.md` as the boundary values: `guest@hotel` rejected, `guest@hotel.ua` accepted; `password1`, `12345678`, a password of `accounts.password.maxLength` + 1 characters rejected; `Hotel#2026` accepted. QA proves that an invalid value sends no request from the browser and that the API rejects it when called directly.
