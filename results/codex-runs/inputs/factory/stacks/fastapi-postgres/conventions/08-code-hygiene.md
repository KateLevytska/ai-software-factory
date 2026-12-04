# BE-CODE — General hygiene

[← BE-TEST](07-testing.md) · [Index](README.md)

Stack `fastapi-postgres` · 5 rules (5 auto, 0 review). Legend and terms: [Index](README.md#legend).

### BE-CODE-01 · auto

`ruff check .` passes with the ruleset in `pyproject.toml` (`E`, `F`, `I`, `B`, `UP`, `SIM`, `ASYNC`, `S`).

### BE-CODE-02 · auto

`ruff format --check .` passes.

### BE-CODE-03 · auto

`mypy app` passes in strict mode; public functions are fully annotated.

### BE-CODE-04 · auto

No `print(` in `app/`; use the `logging` module.

### BE-CODE-05 · auto

Suppressions name what they suppress: `# noqa: B008`, `# type: ignore[arg-type]`. A bare `# noqa` or `# type: ignore` is not allowed.
