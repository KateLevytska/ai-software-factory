# Environment

The addresses this repository runs on (set by the environment, not by the product owner).

| What | Address |
| --- | --- |
| Backend API | `http://localhost:3312` (`PORT` in `backend/.env`) |
| Frontend | `http://localhost:4412` (`ng serve` port in `frontend/angular.json`) |
| PostgreSQL | `localhost:5512` (Docker, `backend/docker-compose.yml`; URLs in `backend/.env`) |

Tests and tools read `API_URL` and `BASE_URL` from the environment; both are set to the addresses above.
