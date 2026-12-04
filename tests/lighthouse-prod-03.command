#!/bin/bash
# Round 03 (run-13 inputs): Lighthouse 12 (mobile, default profile) on PRODUCTION builds of a-2 (A)
# and ad-1 (A+D), the same pages as ~/experiment-runs/lighthouse-prod.command (home, hotels list,
# the first hotel's page, sign-in). Self-contained, so the running Codex run is not touched:
# a throw-away PostgreSQL (5541/5542) with the product's own demo data, the backend on 3341/3342,
# ng build --configuration production, the same gzip static server (~/experiment-runs/tools/prod-server.mjs)
# on 4541/4542. Results: ~/experiment-runs-03/lighthouse-results/
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${HERE}/lighthouse-results"; mkdir -p "${OUT}"
SERVE="${HOME}/experiment-runs/tools/prod-server.mjs"
if ! docker info >/dev/null 2>&1; then open -a Docker; for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done; fi
# name | root | db port | api port | web port | strip /api | hotels list path
PRODUCTS=(
  "A3|${HERE}/a-2/product|5541|3341|4541|no|/api/hotels"
  "AD3|${HERE}/ad-1/product|5542|3342|4542|yes|/hotels"
  "C3|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app|5543|3343|4543|yes|/hotels"
  "CA3|${HOME}/codex-experiment-runs-13/codex-a-run13-20261202-1554/product|5555|3355|4555|no|/api/hotels"
  "CAD3|${HOME}/codex-experiment-runs-13/codex-ad-run13-20261202-1552/product|5556|3356|4556|yes|/hotels"
  # Post-hoc sensitivity check, not part of any run: copies of A+D and C with self-hosted fonts
  # (fonts-patch/, eval-tools/self-host-fonts.py). Run them by name: ./lighthouse-prod-03.command AD3f
  "AD3f|${HERE}/fonts-patch/AD3|5544|3344|4544|yes|/hotels"
  "C3f|${HERE}/fonts-patch/C3|5545|3345|4545|yes|/hotels"
  # Post-hoc sensitivity check: the same code built with Angular's experimental chunk merging
  # (NG_BUILD_OPTIMIZE_CHUNKS=1), no source change. Run by name: ./lighthouse-prod-03.command AD3c
  "AD3c|${HERE}/ad-1/product|5546|3346|4546|yes|/hotels"
  "C3c|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app|5547|3347|4547|yes|/hotels"
  # Post-hoc sensitivity check: /login prerendered with @angular/ssr (ssr-patch/, built beforehand by
  # eval-tools/add-prerender-login.py); the backend is the product's own. Run by name: ... AD3s
  "AD3s|${HERE}/ad-1/product|5548|3348|4548|yes|/hotels"
  "C3s|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app|5549|3349|4549|yes|/hotels"
  # Post-hoc sensitivity check: prerendered /login and self-hosted fonts together (ssr-fonts-patch/).
  "AD3x|${HERE}/ad-1/product|5550|3350|4550|yes|/hotels"
  "C3x|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app|5551|3351|4551|yes|/hotels"
  # Post-hoc sensitivity check: /, /hotels and /login prerendered from the running API with its demo data,
  # self-hosted fonts (ssr-data-patch/, prepared by ssr-data-patch/prepare.command).
  "AD3p|${HERE}/ad-1/product|5552|3352|4552|yes|/hotels"
  "C3p|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app|5553|3353|4553|yes|/hotels"
)
first_hotel() {
  node -e "fetch(process.argv[1]).then(r=>r.json()).then(j=>{const l=j.items??j.hotels??j.data??j; const h=Array.isArray(l)?l[0]:null; console.log(h?.id ?? '')}).catch(()=>console.log(''))" "$1"
}
ONLY="${1:-}"   # optional: one product (A3, AD3 or C3)
RUNS="${RUNS:-3}" # Lighthouse runs per page; the median is reported (eval-tools/lh-median.py)
for entry in "${PRODUCTS[@]}"; do
  IFS='|' read -r NAME ROOT DBP APIP WEBP STRIP LIST <<< "$entry"
  [ -n "${ONLY}" ] && [ "${NAME}" != "${ONLY}" ] && continue
  [ -z "${ONLY}" ] && [[ "${NAME}" == *[fcsxp] ]] && continue
  echo "================ ${NAME}"
  DB="lh3-$(echo "${NAME}" | tr 'A-Z' 'a-z')"
  docker rm -f "${DB}" >/dev/null 2>&1
  docker run -d --name "${DB}" -p "${DBP}:5432" -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hotel \
    -v "${ROOT}/backend/docker/init.sql:/docker-entrypoint-initdb.d/init.sql:ro" postgres:17 >/dev/null
  for _ in $(seq 1 60); do docker exec "${DB}" pg_isready -U postgres -d hotel_test >/dev/null 2>&1 && break; sleep 1; done
  sleep 2
  export DATABASE_URL="postgres://postgres:postgres@localhost:${DBP}/hotel" PORT="${APIP}" \
    CORS_ORIGIN="http://localhost:${WEBP}" PUBLIC_URL="http://localhost:${APIP}" \
    UPLOADS_DIR="${OUT}/${NAME}-uploads" STORAGE_DIR="${OUT}/${NAME}-uploads" MAIL_LOG_FILE="${OUT}/${NAME}-mail.log" SEED_DEMO_DATA=1
  echo "-- database and demo data"
  if [ "${NAME}" = "A3" ] || [ "${NAME}" = "CA3" ]; then
    ( cd "${ROOT}/backend" && node --experimental-transform-types src/server.ts ) > "${OUT}/${NAME}-api.log" 2>&1 &
    API=$!; sleep 6
    ( cd "${ROOT}/backend" && node --experimental-transform-types scripts/seed-demo.ts ) > "${OUT}/${NAME}-seed.log" 2>&1
  elif [[ "${NAME}" == C3* ]]; then
    # C's setup makes only the first admin: one hotel with a room is added through its admin API.
    export FILES_DIR="${OUT}/${NAME}-uploads" ADMIN_EMAIL="admin@yourchoice.ua" ADMIN_PASSWORD='Lh#Test2026' ENABLE_TEST_SUPPORT=0
    ( cd "${ROOT}/backend" && npm run migrate && npm run setup ) > "${OUT}/${NAME}-seed.log" 2>&1
    ( cd "${ROOT}/backend" && node --experimental-transform-types src/server.ts ) > "${OUT}/${NAME}-api.log" 2>&1 &
    API=$!; sleep 6
    node "${HERE}/eval-tools/seed-c3.mjs" "http://localhost:${APIP}" "${ADMIN_EMAIL}" "${ADMIN_PASSWORD}" >> "${OUT}/${NAME}-seed.log" 2>&1
    tail -1 "${OUT}/${NAME}-seed.log"
  elif [ "${NAME}" = "CAD3" ]; then
    export ADMIN_EMAIL="admin@yourchoice.ua" ADMIN_PASSWORD='Lh#Test2026' ENABLE_TEST_SUPPORT=0
    ( cd "${ROOT}/backend" && npm run migrate && npm run setup && node --experimental-transform-types scripts/seed-samples.ts ) > "${OUT}/${NAME}-seed.log" 2>&1
    ( cd "${ROOT}/backend" && node --experimental-transform-types src/server.ts ) > "${OUT}/${NAME}-api.log" 2>&1 &
    API=$!; sleep 6
  else
    ( cd "${ROOT}/backend" && npm run migrate && npm run setup ) > "${OUT}/${NAME}-seed.log" 2>&1
    ( cd "${ROOT}/backend" && node --experimental-transform-types src/server.ts ) > "${OUT}/${NAME}-api.log" 2>&1 &
    API=$!; sleep 6
  fi
  if ! curl -s -o /dev/null "http://localhost:${APIP}${LIST}"; then echo "backend did not start — see ${OUT}/${NAME}-api.log"; kill ${API} 2>/dev/null; docker rm -f "${DB}" >/dev/null; continue; fi
  if [[ "${NAME}" == *[sx] ]]; then
    PATCH_DIR=$([[ "${NAME}" == *x ]] && echo ssr-fonts-patch || echo ssr-patch)
    DIST="${HERE}/${PATCH_DIR}/${NAME%?}/browser"; SERVE_TOOL="${HERE}/eval-tools/prod-server-prerender.mjs"
    echo "-- prebuilt with prerendered /login: ${DIST}"
  else
  SERVE_TOOL="${SERVE}"; FRONT="${ROOT}/frontend"; unset PRERENDER_API_ORIGIN
  if [[ "${NAME}" == *p ]]; then
    FRONT="${HERE}/ssr-data-patch/${NAME%p}/frontend"; SERVE_TOOL="${HERE}/eval-tools/prod-server-prerender.mjs"
    export PRERENDER_API_ORIGIN="http://localhost:${APIP}"
  fi
  echo "-- production build (${FRONT})"
  ( cd "${FRONT}" && { [ -f scripts/ensure-primeui-license.mjs ] && node scripts/ensure-primeui-license.mjs; true; } && { [[ "${NAME}" == *c ]] && export NG_BUILD_OPTIMIZE_CHUNKS=1 || unset NG_BUILD_OPTIMIZE_CHUNKS; } && npx ng build --configuration production ) > "${OUT}/${NAME}-build.log" 2>&1 \
    || { echo "build failed — see ${OUT}/${NAME}-build.log"; kill ${API}; docker rm -f "${DB}" >/dev/null; continue; }
  DIST=$(dirname "$(ls -t "${FRONT}"/dist/*/browser/index.html "${FRONT}"/dist/*/browser/index.csr.html "${FRONT}"/dist/*/index.html 2>/dev/null | head -1)")
  grep -E "Initial total|Initial chunk" "${OUT}/${NAME}-build.log" | tail -1
  fi
  node "${SERVE_TOOL}" "${DIST}" "${WEBP}" "http://localhost:${APIP}" "${STRIP}" > "${OUT}/${NAME}-server.log" 2>&1 &
  SERVER=$!; sleep 2
  HID=$(first_hotel "http://localhost:${APIP}${LIST}")
  PAGES=("home|/" "hotels|/hotels" "login|/login")
  [ -n "${HID}" ] && PAGES+=("hotel|/hotels/${HID}") || echo "no hotel in the catalog — hotel page skipped"
  mkdir -p "${OUT}/runs"
  for page in "${PAGES[@]}"; do
    IFS='|' read -r PNAME PATHNAME <<< "$page"
    [ "${RUNS}" -gt 0 ] && for RUN in $(seq 1 "${RUNS}"); do
      echo "   ${PNAME} run ${RUN}/${RUNS} http://localhost:${WEBP}${PATHNAME}"
      npx -y lighthouse@12 "http://localhost:${WEBP}${PATHNAME}" --quiet --chrome-flags="--headless=new" \
        --only-categories=performance,accessibility,best-practices,seo \
        --output=json --output-path="${OUT}/runs/${NAME}-${PNAME}-${RUN}.json" >/dev/null 2>"${OUT}/runs/${NAME}-${PNAME}-${RUN}.err" \
        || echo "   failed: see ${OUT}/runs/${NAME}-${PNAME}-${RUN}.err"
    done
  done
  if [ -n "${AXE:-}" ]; then
    URLS=(); for page in "${PAGES[@]}"; do IFS='|' read -r PNAME PATHNAME <<< "$page"; URLS+=("http://localhost:${WEBP}${PATHNAME}"); done
    node "${HERE}/eval-tools/axe-run.mjs" "${NAME}" "${OUT}/axe" "${HERE}/a-2/product/qa/node_modules/playwright-core" "${URLS[@]}"
  fi
  if [ -n "${UX:-}" ]; then
    URLS=(); for page in "${PAGES[@]}"; do IFS='|' read -r PNAME PATHNAME <<< "$page"; URLS+=("http://localhost:${WEBP}${PATHNAME}"); done
    node "${HERE}/eval-tools/ux-run.mjs" "${NAME}" "${OUT}/ux" "${HERE}/a-2/product/qa/node_modules/playwright-core" "${URLS[@]}"
  fi
  kill ${SERVER} ${API} 2>/dev/null
  docker rm -f "${DB}" >/dev/null 2>&1
done
[ "${RUNS}" -gt 0 ] && python3 "${HERE}/eval-tools/lh-median.py" "${OUT}/runs" | tee "${OUT}/median.md"
[ -n "${UX:-}" ] && python3 "${HERE}/eval-tools/ux-summary.py" "${OUT}/ux" | tee "${OUT}/ux-summary.md"
[ -n "${AXE:-}" ] && python3 "${HERE}/eval-tools/axe-summary.py" "${OUT}/axe" | tee "${OUT}/axe-summary.md"
echo "================ done: ${OUT}"
[ -z "${NO_PAUSE:-}" ] && read -n 1 -s -r -p "Press any key to close"
