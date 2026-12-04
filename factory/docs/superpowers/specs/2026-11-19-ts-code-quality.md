# Якість коду TypeScript — спільний шар для всіх стеків (чернетка, кейси 49–53)

Мета: агенти пишуть TypeScript за явними правилами, автоматика ловить усе, що можна, а рев'юер посилається на правило з цього каталогу. Чернетка, ще не в конвенціях стеків. Чекає на погодження продукт-власниці.

## Джерела

- **clean-code-typescript** (labs42io): принципи «Clean Code» Роберта Мартіна, адаптовані для TypeScript. Охоплює змінні, функції, об'єкти, класи, SOLID, тести. https://github.com/labs42io/clean-code-typescript
- **Google TypeScript Style Guide**:
  - заборонено `const enum`, лише звичайний `enum`;
  - жодних default exports;
  - малі функції, а кілька рівнів вкладеності — ознака надто складної функції;
  - кожен `switch` має гілку `default`.
    https://google.github.io/styleguide/tsguide.html
- **Node.js Best Practices** (goldbergyoni), розділ «Code Style»: ESLint як стандарт, який ловить не лише відступи, а й антипатерни. https://github.com/goldbergyoni/nodebestpractices
- **eslint-plugin-sonarjs**: правила Sonar для ESLint, зокрема `cognitive-complexity` (типово 15), `no-nested-switch`, `no-nested-conditional`, `no-identical-functions`, `no-duplicate-string`, `no-skipped-tests`. https://www.npmjs.com/package/eslint-plugin-sonarjs
- **typescript-eslint**: `switch-exhaustiveness-check`, `no-explicit-any`, `no-unused-vars`.

## Правила (CQ = code quality; `auto` — ловить перевірка, `review` — рев'юер)

| Id    | Правило                                                                                                                                                                                                                                                             | Як перевіряється                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| CQ-01 | Закритий набір значень (ролі, маршрути, шляхи API, стани) — це `enum` з явними рядковими значеннями, а не об'єкт `as const` і не `const enum`.                                                                                                                      | auto: власна перевірка, бо `export const X = { … } as const` з лише рядковими значеннями вважається знахідкою                      |
| CQ-02 | Відповідність «значення enum → дані» (посилання, підпис, іконка) — це константа `Record<Enum, T>` у `*.constants.ts`, тож компілятор вимагає всі значення. `switch` лише там, де різна поведінка, і завжди вичерпний, без `default`, який ховає пропущене значення. | auto: `@typescript-eslint/switch-exhaustiveness-check` і власна перевірка `switch` по enum у компоненті чи сервісі                 |
| CQ-03 | Без вкладених умов. Ранній `return` замість `if` в `if`, без вкладених тернарних операторів; глибина блоків не більше 2. У шаблонах Angular жодного `@if` в `@if`: один `computed` view-model на стан.                                                              | auto: `max-depth: 2`, `no-nested-ternary`, `sonarjs/no-nested-conditional` і власна перевірка шаблонів                             |
| CQ-04 | Функція робить одну річ. Когнітивна складність не більше 15, параметрів не більше 3 (далі об'єкт опцій), без boolean-прапорців у параметрах.                                                                                                                        | auto: `sonarjs/cognitive-complexity`, `max-params: 3`; прапорці — review                                                           |
| CQ-05 | Без дублювання: однакові функції, гілки, рядки, той самий набір класів у шаблоні виносяться в одне місце.                                                                                                                                                           | auto: `sonarjs/no-identical-functions`, `sonarjs/no-duplicated-branches`, `sonarjs/no-duplicate-string`; класи в шаблонах — review |
| CQ-06 | Без мертвого коду: невикористані змінні, експорти, гілки, розмітка для станів чи режимів, яких продукт не має.                                                                                                                                                      | auto: `@typescript-eslint/no-unused-vars`, `no-unreachable`; мертва розмітка — review                                              |
| CQ-07 | Лише іменовані експорти, без default exports.                                                                                                                                                                                                                       | auto: `import/no-default-export` або власна перевірка                                                                              |
| CQ-08 | Без `any`; невідоме — це `unknown` і звуження типу.                                                                                                                                                                                                                 | auto: `@typescript-eslint/no-explicit-any`                                                                                         |
| CQ-09 | Дані, а не логіка: таблиця, мапа чи конфіг замість коду, що обчислює те саме розгалуженнями.                                                                                                                                                                        | review                                                                                                                             |
| CQ-10 | Змістовні імена без скорочень. `CONSTANT_CASE` лише для справжніх констант, `PascalCase` для enum і типів.                                                                                                                                                          | частково auto (`@typescript-eslint/naming-convention`), решта review                                                               |
| CQ-11 | Пропущений тест (`skip`, `fixme`, умова на змінну оточення) у коді заборонений.                                                                                                                                                                                     | auto: `sonarjs/no-skipped-tests` (див. кейс 44)                                                                                    |
| CQ-12 | Шляхи маршрутів і API — лише з enum маршрутів і шляхів, у шаблонах теж: масив команд `['/', Route.Search]`, без літералів і склеювання рядків.                                                                                                                      | auto: розширена FE-ROUTE-02                                                                                                        |

## Що треба, щоб увімкнути

1. Додати `eslint-plugin-sonarjs` у `package.json` і lock-файл скелетів трьох стеків. Це залежність стеку, агенти пакети не ставлять. Встановлення потребує мережі на Mac.
2. Увімкнути правила в `eslint.config` скелетів. Власні перевірки CQ-01, CQ-02, CQ-03 (шаблони) і CQ-12 додати в `checks/run.mjs` стеків.
3. Звести конвенції стеків з цим шаром: виправити суперечності кейсу 51 (enum замість `as const`) і шаблони скілів.
4. Скіл `code-review`: рев'юер цитує CQ-xx (кейс 52).
5. Відрефакторити T-01 і консоль фабрики за новими правилами.
