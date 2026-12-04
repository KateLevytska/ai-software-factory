#!/usr/bin/env python3
"""BE-API-04: compares the application's generated OpenAPI with the ApiContract.

Run from the backend root, inside the product's environment (it imports the app):

    python api_contract.py --app app.main:app --contract ../contracts/openapi.yaml [--require-all] [--json]

For every operation the app implements it checks against the contract:
  - the operation exists in the contract (no undocumented endpoints),
  - path and query parameters (name, location, required) are the same,
  - a request body is expected by both or by neither,
  - success (2xx) codes are the same, and every error code of the contract is
    declared by the route (`responses={409: ...}`); 422 added by the framework is
    accepted when the contract omits it.
Operations of the contract the app does not implement yet are listed as pending;
with --require-all they are failures (use it for the final acceptance run).
Exit code 1 on any failure. Needs PyYAML for a YAML contract.
"""

from __future__ import annotations

import argparse
import importlib
import json
import re
import sys
from pathlib import Path
from typing import Any

METHODS = ("get", "post", "put", "patch", "delete")


def load_contract(path: Path) -> dict[str, Any]:
    text = path.read_text(encoding="utf-8")
    if path.suffix == ".json":
        return dict(json.loads(text))
    try:
        import yaml
    except ImportError as error:  # pragma: no cover - environment problem
        raise SystemExit("PyYAML is required to read a YAML contract (uv add --dev pyyaml)") from error
    return dict(yaml.safe_load(text))


def load_app_openapi(target: str) -> dict[str, Any]:
    module_name, _, attr = target.partition(":")
    sys.path.insert(0, str(Path.cwd()))
    app = getattr(importlib.import_module(module_name), attr or "app")
    return dict(app.openapi())


def norm_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "{}", path.rstrip("/") or "/")


def resolve(doc: dict[str, Any], node: Any) -> Any:
    """Follows a local $ref (#/components/...) once."""
    if isinstance(node, dict) and isinstance(node.get("$ref"), str) and node["$ref"].startswith("#/"):
        target: Any = doc
        for part in node["$ref"][2:].split("/"):
            target = target.get(part, {}) if isinstance(target, dict) else {}
        return target
    return node


def operations(doc: dict[str, Any]) -> dict[tuple[str, str], dict[str, Any]]:
    ops: dict[tuple[str, str], dict[str, Any]] = {}
    for path, item in (doc.get("paths") or {}).items():
        shared = item.get("parameters", [])
        for method in METHODS:
            if method in item:
                op = dict(item[method])
                op["parameters"] = [*shared, *op.get("parameters", [])]
                ops[(method.upper(), norm_path(path))] = op
    return ops


def params(doc: dict[str, Any], op: dict[str, Any]) -> set[tuple[str, str, bool]]:
    out = set()
    for raw in op.get("parameters", []):
        p = resolve(doc, raw)
        if p.get("in") in ("path", "query"):
            # Path parameter names may differ ({id} vs {booking_id}); their position is what matters.
            name = "{}" if p["in"] == "path" else p.get("name", "")
            out.add((p["in"], name, bool(p.get("required", p["in"] == "path"))))
    return out


def codes(op: dict[str, Any]) -> set[str]:
    return {str(c) for c in (op.get("responses") or {}) if str(c) != "default"}


def compare(contract: dict[str, Any], app: dict[str, Any], require_all: bool) -> tuple[list[str], list[str]]:
    expected, actual = operations(contract), operations(app)
    failures: list[str] = []
    for key in sorted(actual):
        name = f"{key[0]} {key[1]}"
        if key not in expected:
            failures.append(f"{name}: not in the contract (undocumented endpoint)")
            continue
        want, have = expected[key], actual[key]
        if (p_want := params(contract, want)) != (p_have := params(app, have)):
            missing = sorted(p_want - p_have)
            extra = sorted(p_have - p_want)
            failures.append(f"{name}: parameters differ (missing {missing or '-'}, unexpected {extra or '-'})")
        if ("requestBody" in want) != ("requestBody" in have):
            failures.append(f"{name}: request body {'expected' if 'requestBody' in want else 'not expected'} by the contract")
        c_want, c_have = codes(want), codes(have)
        ok_want = {c for c in c_want if c.startswith("2")}
        ok_have = {c for c in c_have if c.startswith("2")}
        if ok_want != ok_have:
            failures.append(f"{name}: success codes {sorted(ok_have)} != contract {sorted(ok_want)}")
        undeclared = sorted(c for c in c_want - c_have if not c.startswith("2"))
        if undeclared:
            failures.append(f"{name}: error codes {undeclared} of the contract are not declared (responses=...)")
        unexpected = sorted(c for c in c_have - c_want if not c.startswith("2") and c != "422")
        if unexpected:
            failures.append(f"{name}: error codes {unexpected} are not in the contract")
    pending = [f"{m} {p}" for (m, p) in sorted(set(expected) - set(actual))]
    if require_all:
        failures.extend(f"{op}: in the contract but not implemented" for op in pending)
    return failures, pending


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--app", required=True, help="module:attribute of the ASGI app, e.g. app.main:app")
    parser.add_argument("--contract", required=True, type=Path)
    parser.add_argument("--require-all", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    failures, pending = compare(load_contract(args.contract), load_app_openapi(args.app), args.require_all)
    if args.json:
        print(json.dumps({"failures": failures, "pending": pending}, indent=2))
    else:
        for line in failures:
            print(f"FAIL  {line}")
        for line in pending:
            print(f"todo  {line}")
        print(f"\n{len(failures)} failure(s), {len(pending)} pending operation(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
