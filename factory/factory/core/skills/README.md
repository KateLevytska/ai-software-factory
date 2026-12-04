# How a Factory skill is written

Every `SKILL.md` of the Factory (core, domain and stack skills) follows Anthropic's skill authoring practices and one shared frame. `npm run check:skills` (`tools/check-skills.mjs`) enforces the frame, so a skill that breaks it fails the check.

## Frontmatter

- `name`: kebab-case, at most 64 characters, the same as the folder. It never contains `claude` or `anthropic`.
- `description`: third person, at most 1024 characters, without XML tags. It says what the skill does, then when to use it: "Shows how … Use when a task adds a form."
- Domain skills also declare `metadata.rules` and `metadata.layers`. The Context Builder selects them by these fields.

## Body

1. `# Title`.
2. The next line names what governs the skill:
   - `Rules: FE-FORM-01, …` for stack skills (the index skills: "Rules live in `conventions/` …");
   - `Domain rules: BKG-INV-003, …` for domain skills;
   - `Checked by: <gate ids>` for core skills.
3. Sections that show how the work is done: a procedure, a canonical example, a template call. Each kind of recurring section has one name:
   - `## Tests` for what the tests must cover;
   - `## Checklist` for the short list to go through before finishing;
   - `## Don't` for anti-examples.

   The old names "Never", "Rules in short", "Done when" and "Minimum tests" are refused.

4. At most 500 lines. Detail that only some tasks need goes to `references/<topic>.md`, one level deep and linked from the body. A reference over 100 lines starts with `## Contents`.

## What a skill does not contain

- **Copies of conventions.** A skill cites the rule id (`FE-COMP-04`) and shows how to follow the rule. A sentence of 10 or more words copied from a convention is an error.
- **History.** Notes such as "(run-3, case 52)" belong in the "Fixed" notes of the conventions. A skill says what to do now.
- **Explanations of what the model already knows.** No tutorial on TypeScript, Angular or SQL. Only the choices this stack made, and why.
- **Words of another layer in a domain skill.** A domain skill is stack-independent, so it never mentions Angular, Fastify, Kysely and the like.
