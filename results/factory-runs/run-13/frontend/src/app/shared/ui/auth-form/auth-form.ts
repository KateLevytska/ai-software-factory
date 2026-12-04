import { Component } from '@angular/core';

/**
 * The column of a sign-in or registration page (`ht-auth-form`): a small label (slot `eyebrow`), the
 * page's heading (slot `title`, the screen's own `h1`), a lead (slot `lead`, hidden while empty) and
 * what the screen puts in it — the form and its links — in the default slot. The host has no box of
 * its own, so the column is the root.
 */
@Component({
  selector: 'ht-auth-form',
  templateUrl: './auth-form.html',
  host: { class: 'contents' },
})
export class AuthForm {}
