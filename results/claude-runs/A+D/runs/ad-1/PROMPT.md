Build the first release of the product described in `docs/owner/brief.md`.

The product owner's answers to the questions a product team would ask are in `docs/owner/decision-sheet.md`; the owner's photos are in `frontend/public/brand/` and `frontend/public/samples/`. The repository already holds the projects of the stack described in `docs/owner/stack.md` (frontend, backend, qa) with their dependencies installed; a PostgreSQL database is running (see `backend/.env`).

Work autonomously: nobody will answer questions during the work. Where the brief and the decision sheet say nothing, decide yourself as a senior engineer would, and record the decision in `docs/decisions.md`.

The result must be production quality: every feature of the first release in the brief works end to end in the browser and through the API, the code is clean and consistent, and it is covered by automated tests that pass. Do not install packages or use the network; do not change dependency or tool configuration files. Commit your work to git as you go, in small commits with clear messages.

When everything is built and verified, write `DONE.md` at the repository root: what is implemented, how to run it, which checks and tests pass, and what is known to be missing. Finish only when the release is complete and verified.
