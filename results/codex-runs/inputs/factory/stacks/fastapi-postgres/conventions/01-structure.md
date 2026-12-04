# BE-STRUCT — Project structure

[Index](README.md) · [BE-API →](02-api.md)

Stack `fastapi-postgres` · 4 rules (3 auto, 1 review). Legend and terms: [Index](README.md#legend).

```
backend/
  pyproject.toml               # dependencies, ruff, mypy, pytest (protected)
  alembic.ini                  # (protected)
  app/
    main.py                    # create_app(): routers, error handlers, lifespan
    core/                      # app-wide, no feature knowledge
      config.py                # Settings (pydantic-settings), the only env reader
      db.py                    # async engine, session factory, get_session dependency
      errors.py                # DomainError hierarchy + problem-details handlers
      security.py              # current principal, require_role()
      clock.py                 # Clock protocol: now() in a given zone (testable time)
    features/<feature>/
      router.py                # HTTP only: parse, call one service method, return schema
      schemas.py               # Pydantic request/response models
      service.py               # use cases, owns the transaction
      repository.py            # queries on one aggregate, never commits
      models.py                # SQLAlchemy mapped classes
  migrations/
    env.py
    versions/<rev>_<slug>.py
  tests/
    conftest.py                # app, client, database fixtures
    features/<feature>/test_<topic>.py
```

### BE-STRUCT-01 · auto

A feature package `app/features/<feature>/` contains only `__init__.py`, `router.py`, `schemas.py`, `service.py`, `repository.py`, `models.py` and `errors.py`. Anything else is a sign that a second feature or `core/` should own it.

- **Fixed:** the reference keeps routers, services and repositories in three top-level folders, so one feature is spread over `routers/`, `services/`, `repositories/`, `models/` and `schemas/`.

### BE-STRUCT-02 · auto

`app/core/` never imports from `app/features/`.

- **Fixed:** the reference's `utils/` imported services and repositories, creating import cycles.

### BE-STRUCT-03 · auto

A feature uses another feature only through that feature's `service` module (`from app.features.rooms.service import …`); its repository, models and router stay private.

### BE-STRUCT-04 · review

Code moves to `core/` only when a second feature needs it, and then without feature names in it.
