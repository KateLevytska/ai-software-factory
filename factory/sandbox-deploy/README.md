# deploy/ — the product's first release, one host

The Factory copies this folder into every product (`npm run workspace:init`). It is the release
the thesis describes: the product runs on one host behind one web server, the API under `/api`.

```bash
cd deploy
cp .env.example .env            # set TOKEN_SECRET (32+ random characters) and the database password
docker compose up -d --build    # http://localhost:8080
```

- `nginx.conf` serves the built web client and passes `/api/` to the API. It sends the
  Content-Security-Policy of the client (DEF-SEC-08): only its own scripts run beside the session
  in `localStorage`; the brand's fonts load from the Google Fonts CDN (DEF-DS-08).
- The security headers live once, in `security-headers.conf`, included by the server and by every
  `location` with an `add_header` of its own: nginx drops the server's headers in such a location.
- The API runs with `NODE_ENV=production`: it refuses the example token secret and the test routes
  (`config.ts`), sends HSTS, and reads the client's IP from the web server only (`TRUSTED_PROXIES`,
  DEF-SEC-01).
- Migrations run once before the API starts (`migrate` service).
- HTTPS is the host's: put a TLS terminator (Caddy, a cloud load balancer) in front of port 8080.
