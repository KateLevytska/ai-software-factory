---
name: be-project-structure
description: Explains where backend code goes on the fastapi-postgres stack - feature packages, the router/service/repository split, core modules and the app factory. Use whenever a backend task adds or moves a module.
---

# Backend project structure

Rules: BE-STRUCT-01 … BE-STRUCT-04, BE-SEC-03. The full tree is in `conventions/01-structure.md`.

## One feature, one package

```
app/features/bookings/
  router.py       # HTTP: parse → one service call → schema
  schemas.py      # Pydantic in/out models
  service.py      # use cases; owns the transaction
  repository.py   # queries; never commits
  models.py       # SQLAlchemy mapped classes
  errors.py       # optional: feature-specific DomainError subclasses
```

Nothing else lives in a feature package (BE-STRUCT-01). A helper used by one feature goes into `service.py` as a private function; used by two features, it moves to `app/core/` without feature names (BE-STRUCT-04).

## Dependencies point one way

```
router ──▶ service ──▶ repository ──▶ models
   │           │
   ▼           ▼
schemas     core (errors, clock, config, db)
```

- `core/` never imports a feature (BE-STRUCT-02).
- Another feature is used only through its service: `from app.features.rooms.service import RoomService` (BE-STRUCT-03). Its repository and models are private.
- Only `core/config.py` reads the environment (BE-SEC-03); everything else receives `Settings` through a dependency.

## Registering a feature

Include the router in `app/main.py → create_app()` and nowhere else. Routers carry their `prefix` and `tags`; the app adds no feature-specific middleware.
