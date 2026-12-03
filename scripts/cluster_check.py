#!/usr/bin/env python3
"""cluster_check.py — read-only verification of the model-availability cluster.

Every claim of CHANGELOG cards T-993 / T-994 / T-995 / T-997 / T-998 is a field the plugin answers. This script
asks for those fields and prints whether the running plugin answers them. It dispatches nothing, writes nothing,
and starts no engine call of its own beyond the plugin's read verbs, so it is safe to run at any time and on any
harness state: before a restart it prints the before-state, after it prints the after-state.

    python3 scripts/cluster_check.py [--origin http://127.0.0.1:PORT] [--fn tts]

Exit is 0 when the script ran; the answer is in the table, not the code.
"""
import argparse
import json
import os
import sys
import urllib.request

ORIGIN_ENV = "DSH_WEB_URL"


def api(origin, method, path, body=None, timeout=60):
    url = origin.rstrip("/") + "/api/deepamp" + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    if data:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8") or "{}")
    except Exception as ex:  # a read that did not answer is a result, not a crash
        return {"ok": False, "error": str(ex)}


def has(d, *keys):
    return all(k in d for k in keys)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--origin", default="", help="harness origin (default: $DSH_WEB_URL)")
    ap.add_argument("--fn", default="tts", choices=["tts", "stt"])
    a = ap.parse_args()
    origin = a.origin or os.environ.get(ORIGIN_ENV, "")
    if not origin:
        print("no origin: pass --origin or set DSH_WEB_URL")
        return 2

    reg = api(origin, "GET", "/endpoint_registry?fn=" + a.fn)
    slots = []
    prim = reg.get("primary") or {}
    if prim.get("id"):
        slots.append((prim["id"], "primary"))
    for e in reg.get("endpoints") or []:
        if e.get("id"):
            slots.append((e["id"], "entry"))

    rows = []

    def claim(name, live, detail=""):
        rows.append((name, "ANSWERED" if live else "absent", detail))

    # T-993 — the availability half, per slot.
    for sid, kind in slots:
        em = api(origin, "POST", "/endpoint_models", {"fn": a.fn, "id": sid}, timeout=120)
        av = em.get("availability") or {}
        claim("T-993 availability on %s" % sid, bool(av),
              ("registered=%s resident=%s packages=%s(%s) not_loaded=%s/%s"
               % (av.get("models_registered"), av.get("models_resident"), av.get("packages_installed"),
                  av.get("packages_state"), len(av.get("not_loaded") or []), av.get("not_loaded_total"))) if av
              else "endpoint_models answered no availability half")
        if av:
            claim("T-993 state words on %s" % sid,
                  all(r.get("state") in ("resident", "registered", "registered_not_resident", "installed_not_loaded")
                      for r in (av.get("model_states") or [])),
                  "model_states=%d, model_states_total=%s, cut note=%s"
                  % (len(av.get("model_states") or []), av.get("model_states_total"),
                     "yes" if av.get("model_states_note") else "none"))
        claim("T-993 the answer names which half is which on %s" % sid,
              "list_note" in av and "id_match_note" in av)

    # T-997 — the slot read carries package rows with state words.
    for sid, kind in slots:
        gm = api(origin, "GET", "/get_models?fn=%s&id=%s" % (a.fn, sid), timeout=120)
        rowsM = gm.get("models") or []
        pkg = [r for r in rowsM if r.get("package_only")]
        claim("T-997 package rows on get_models {fn,id=%s}" % sid, bool(pkg) or "packages_state" in gm,
              "models=%d of which package_only=%d, packages_state=%s, note=%s"
              % (len(rowsM), len(pkg), gm.get("packages_state"), "yes" if gm.get("packages_note") else "none"))

    # T-994 / T-995 / T-998 — the row projections carry the new fields. Read rows, dispatch none.
    pl = api(origin, "GET", "/playlist_list?limit=12")
    seen = [r for r in (pl.get("items") or pl.get("jobs") or pl.get("rows") or []) if isinstance(r, dict)]
    claim("T-994 row carries loaded_for_dispatch / load_via", any(has(r, "loaded_for_dispatch", "load_via") for r in seen),
          "%d row(s) read" % len(seen))
    claim("T-995 row carries lane_routed_to / route_reason", any(has(r, "lane_routed_to", "route_reason") for r in seen),
          "%d row(s) read" % len(seen))
    claim("T-998 row carries silent_body / body_levels", any(has(r, "silent_body", "body_levels") for r in seen),
          "%d row(s) read" % len(seen))

    # The fleet shape, read so the table can be interpreted (no fleet state is kept here).
    qs = api(origin, "GET", "/queue_status")
    q = (qs.get("queues") or {}).get(a.fn) or {}

    print("cluster check against %s, lane %s" % (origin, a.fn))
    sl = q.get("slots") or {}
    ag = qs.get("auto_gen") or {}
    print("lane: running=%s queued=%s paused=%s slots=%s/%s host_cap=%s auto_gen=%s"
          % (q.get("running"), q.get("queued"), q.get("paused"),
             sl.get("used") if isinstance(sl, dict) else sl,
             sl.get("max") if isinstance(sl, dict) else sl,
             q.get("host_cap"), ag.get("state")))
    print("slots read: %s" % (", ".join("%s(%s)" % (s, k) for s, k in slots) or "none"))
    print("%-62s %-9s %s" % ("CLAIM", "LIVE", "DETAIL"))
    for n, v, d in rows:
        print("%-62s %-9s %s" % (n[:62], v, d))
    live = sum(1 for _, v, _ in rows if v == "ANSWERED")
    print("\n%d of %d claims answered by the running plugin." % (live, len(rows)))
    if live < len(rows):
        print("A host half that is built and green but not yet restarted answers 'absent'. That is the before-state.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
