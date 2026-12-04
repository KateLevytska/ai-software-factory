# BE-API — HTTP API

[← BE-STRUCT](01-structure.md) · [Index](README.md) · [BE-DATA →](03-data.md)

Stack `fastapi-postgres` · 5 rules (4 auto, 1 review). Legend and terms: [Index](README.md#legend).

### BE-API-01 · auto

`router.py` talks HTTP only. It does not import `sqlalchemy`, the feature's `repository` or `models`; it depends on the service through `Depends`.

- **Fixed:** reference routers called repositories directly in several endpoints, so validation rules were skipped on those paths.

### BE-API-02 · auto

Every route decorator declares `response_model=` (or `status_code=204` for empty responses) and every non-200 success declares `status_code=`. The OpenAPI document is then generated from the code and can be compared with the contract.

### BE-API-03 · auto

Request and response bodies are Pydantic models from `schemas.py` (`model_config = ConfigDict(from_attributes=True)` for ORM reads). A route never returns an ORM object or a bare `dict`.

### BE-API-04 · auto

Paths, methods, parameters, success codes and declared error codes match `ApiContract` exactly (`checks/api_contract.py`, gate `api-contract`). Error codes a route can return are declared with `responses={409: {"model": Problem}}`. A missing endpoint or field is a handback to `solution-architect`, never an improvisation.

### BE-API-05 · review

Collection endpoints are paginated (`limit` ≤ 100, `offset` or cursor) and have a stable order.
