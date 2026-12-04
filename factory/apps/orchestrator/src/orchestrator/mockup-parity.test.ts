import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMissingComponents, isTemplateFile } from './mockup-parity.ts';

const COMPONENTS =
  '<template data-component="ht-password-field"></template><template data-component="ht-password-strength" data-base="native"></template><template data-component="ht-button"></template>';

test('a component of the design system the mockup uses and no template of the task does goes back at once', () => {
  const found = findMissingComponents({
    components: COMPONENTS,
    screens: [
      {
        name: 'register',
        mockup:
          '<ht-password-field label="Пароль"></ht-password-field><ht-password-strength></ht-password-strength><ht-button>Ок</ht-button><ht-own-thing></ht-own-thing>',
      },
    ],
    templates: [
      {
        path: 'frontend/src/app/feature/register/register-page.html',
        text: '<ht-password-field /><div class="meter"></div><ht-button />',
      },
    ],
  });
  assert.equal(found.length, 1);
  assert.match(
    found[0] ?? '',
    /register: the approved mockup uses <ht-password-strength>, which no template/
  );
  assert.doesNotMatch(found[0] ?? '', /ht-own-thing/, 'only components of the design system');
});

test("the task's own templates are its html files and its components, not their specs", () => {
  assert.ok(isTemplateFile('frontend/src/app/feature/register/register-page.html'));
  assert.ok(isTemplateFile('frontend/src/app/feature/register/register-page.ts'));
  assert.ok(!isTemplateFile('frontend/src/app/feature/register/register-page.spec.ts'));
  assert.ok(!isTemplateFile('frontend/public/mockups/register.html'));
});
