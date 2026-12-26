# DESIGN — the unified package/count layer and the endpoint overhaul

**What this file is.** The single design and implementation plan for one consolidated overhaul: collapse the
several overlapping "what does an endpoint have" numbers into **one uniform package count**, take the
configured-models layer and the local specs index out, align packages/models/quant naming to upstream, and
rework the endpoint registry so a machine is a **host** that carries numbered **endpoints** (e-x), each able to
offer one or more lanes. It is the entry point a coding session is pointed at; the coding workflow itself is
`docs/PROMPT_CODING.md` and the rules are `AGENTS.md`. Written 2026-12-14 at the operator's direction to
"break the circle of mixing up the counts across endpoints and listings finally and fully". **Status: PHASE B IMPLEMENTED 2026-12-14 (`CHANGELOG.md` T-1062), on top of PHASE A (`CHANGELOG.md` T-1061) — rulings folded in section 11, targets v0.1.1. The §7.1 Phase A host steps (one-number counts, configured-layer removal, specs retirement, naming, client pass) and the §4/§7.2 Phase B endpoint overhaul (host-keyed registry, endpoint lanes, declared model limit, verbs/panel/tools) are built in-session and green against the full matrix; every line citation below is PRE-implementation and has shifted since. The host half goes live at the operator's restart press; the live uniformity sweep and the operator's look at the new faces follow it.** Machine names, addresses and
local paths are deliberately absent (AGENTS.md §8.10); they live in `LOCALHOSTS.md`.

This document unifies the open work that touches the same surfaces across the version targets, so the overhaul is
one effort with one scope rather than five cards drifting apart. Section 2 is the consolidation; sections 3-6 are
the target shape; section 7 is the phasing; sections 8-10 are backup, tests and effort; section 11 carries the
operator's settled rulings of 2026-12-14.

---

## 1. The problem — the count circle

"What an endpoint has" is answered today through several overlapping numbers, and the listings mix them. The
concrete findings, all read from the code and the live lane:

1. **Reported models is not one thing.** `models_raw` is the engine's `/v1/models` list — configured rows
   **plus** every package loaded by id since the process booted, and entries survive an idle unload
   (`lib/index.js:11719`). On a CPU node that is configured rows with nothing resident; on the vanilla nodes it
   is only what has been loaded. The same field means different things per node.
2. **"Loadable" is two different numbers under one word.**
   - `model_states` → `totals.loadable` is incremented once per **installed** package
     (`lib/index.js:16867`), so it always equals `totals.installed`.
   - `endpoint_library` / `availability` → `packages_loadable` = `loadable_by_package_id_count`
     (`lib/index.js:11827`), the count of installed-but-**not-configured** packages (`loadable870`,
     `lib/index.js:11615`, built from `installedNotConfigured`, `lib/index.js:11603`).
   - So one answer says "all installed", the other says "installed minus configured". A node with 25 installed /
     0 configured reads 25 in both; with 5 configured they split 25 vs 20.
3. **The endpoint menu labels a package count as "models".** `pkgSummary963` (`lib/client.js:19860`) prints
   `"models: " + N + " pkg"` where `N = totals.installed` — the installed-**package** count. A node can read a
   large package count under the word "models" while its reported-model count is 0.
4. **Three true numbers about different things.** A node's config can name entries the store does not hold, so
   "the config says X", "the store says Y" and "the union says Z" are all true and all different
   (TODOS.md part one item 140). The comparison is computed host-side but reaches the panel **0** times.
5. **The census is per unit, not per host.** Two units of one node share a models root and can answer different
   installed counts because each re-scans only after its own install/remove or at boot
   (`lib/index.js:16883`). Printed side by side without the note, that reads as disagreement about the disk.

The circle: every listing picks one of these numbers, labels it loosely, and the next reader mixes it up with a
different listing's number. The fix is not a better label on each — it is **one number, one source, one name**.

---

## 2. Consolidated scope — the open work that folds in

These items touch the same surfaces and are unified here so they land as one effort. Version placement is ruled
(section 11): the overhaul rides **v0.1.1**; the column below is the current filing.

| Item (TODOS.md part one / part two) | Current target | What it carries | Folds into |
|---|---|---|---|
| **281** endpoint overhaul + lane renaming | v0.1.1 (ruled 2026-12-14; item proposed v0.2.0) | host/endpoint cut, one numbered endpoint per machine offering its lanes | Phase B (section 4) — extended 2026-12-14 with a service-type tier; the limit is the engine's `max_loaded_models` |
| **140** config-vs-store-vs-union are three numbers | v0.1.2 | show the difference; comparison computed but 0 client refs | Phase A — the unified count removes the ambiguity at the source |
| **274** catalog-read surface gap | v0.1.2 | no single read answers "installed packages by task and size"; availability truncates | Phase A — one read, one number, bounded rows named as a preview |
| **256** mid-scan census reads 0 bytes beside a full count | (open nicety) | census could say "scan pending" | Phase A — the unified read carries the census state |
| **258 / 221 / 223** vanilla unit shape (`models: []` + package detection) | 221/223 CLOSED (T-1011/T-1013); 258 done on one node | the standing rule: every endpoint joins the vanilla shape | Phase A engine half — extend the standing rule to every node |
| **69 / v-targets 27** package lifecycle + unified model-library view | v0.1.1 | install/status/clean/delete verbs + one library front end | Adjacent — Phase A gives the library view its one number; the lifecycle verbs stay their own card |
| **v-targets 23** show the model size | v0.1.2 | size on the model list / row | Phase A — size rides the unified package row |
| **43** "update available" state | v0.1.2 | per-package etag verdict | Adjacent — rides the unified package row, its own card |
| **125** llama.cpp endpoint interface + API keys | v0.1.3 / v0.2.0 | register a second backend; a credential per endpoint | Phase B — the endpoint shape must carry a backend kind + a key field |
| **278** HUGE standalone variable-rename overhaul | OPEN, standalone | rename T-suffixed vars to real names, every reference kept live | **Respected, not merged** (section 7.3) |
| **273** docs-accuracy pass (catalog-door ambiguity, size source) | v0.1.1 | doc lines that name the wrong door | Phase A — the docs are corrected to the one read |

Items deliberately **not** folded: the equaliser / media-tracking / embedstore rewrites (v0.2.0, unrelated
surfaces), and the Vulkan/GPU device-loss cluster (a node-hardware matter, `docs/TROUBLESHOOT_VULKAN.md`).

---

## 3. Target model — one number, one source, one name

**One number.** An endpoint's holdings are a single integer: **`packages`** — the packages found in that
endpoint's folders. Nothing else is presented as "what it has".

**One source.** The number is resolved by asking the node — its package census
(`librarySizesRead641` → the engine's sizes door, `GET /v1/ui/models/package-sizes`). The configured rows of
`/v1/models` are **not** a source of holdings. `/v1/models` remains, but only as the distinct, separately named
fact **"what is resident / listable right now"** — never folded into a holdings count.

**One name.** Upstream already fixes the vocabulary (read from the engine's own checkout, `model_specs/`):
- a **family** is the unit of the spec — one `model_specs/<family>.json`, carrying `family`, `display_name`,
  `category`, `tasks`, `modes`, `options`;
- a **package** id is `<family>_<variant>_<quant>` (e.g. family `audio8_tts`, package
  `audio8_tts_realistic_0_6b_q8_0`);
- **quant** is a trailing token (`q8_0`, `q4_k`, `bf16`, `f16`, `f32`);
- after a package load the **model id equals the package id** (`configured:false`), measured and recorded in
  `docs/FACTS.md` item 17.

The plugin adopts these three words verbatim across api, code and interface. A count, a row or a hover names
which of family / package / quant / resident it is talking about, and never uses "models" for a package count.

**Distinct facts stay distinct, each with its own name:**

| fact | name | source |
|---|---|---|
| what the node holds | `packages` (installed) | node census |
| what is in memory now | `resident` (loaded) | `/v1/models` `loaded:true` |
| what the engine lists at boot | retired — the configured layer is removed | — |
| what a load can make a model | not a separate count — every installed package is loadable by `load_model {package_id}` | census |

The two overloads are killed: `totals.loadable` (== installed) and `packages_loadable` (installed-minus-configured)
collapse into the single `packages` number plus a `resident` count. The configured/not-configured split disappears
with the configured layer.

**Registry-agnostic resolution.** The number is resolved through one helper —
`resolvePackagesForEndpoint(endpointId)` — that asks that endpoint's node and returns `{ packages, resident,
census_state }`. Every listing (menu, `slot_models`, `endpoint_models`, picker, families, counters) reads this one
helper. Writing it this way is what lets Phase B re-point it at the new host→service→endpoint shape without redoing
the count work (section 7).

---

## 4. The endpoint overhaul — host → service type → endpoint → lanes

TODOS.md part one item 281, extended by the operator 2026-12-14. Today the registry is per lane:
`endpointRegistry['tts']` and `endpointRegistry['stt']` are separate arrays with separate ids, so one machine is
several slots and a lane knows nothing of the machine behind the other lane. The target shape:

```
host  (the machine)
  └─ service type  (the engine's own route; `/speech` on audio.cpp today, a llama.cpp backend added later)
       └─ endpoint  (numbered e-x; carries ONE model path / models root; the engine's max_loaded_models, reported)
            └─ 1 or more lanes  (speech / transcription; a tool lane only if it is kept)
                 · midterm: a host moves from two endpoints of one lane each to ONE endpoint with two lanes
                 · scheduling is decided by the engine's max_loaded_models, not by a lane count
```

What this touches — all of it assumes one lane per id today, so this is a full design + implement effort, not a
patch (item 281 says so):

- **registry shape** — `endpointRegistry` becomes host-keyed with numbered endpoints carrying a lane set, a
  service type, a backend kind and a model limit; the state file's `endpoint_registry` key changes shape (a
  migration reads the old `{tts:[],stt:[]}` form and folds it).
- **placement** — `placeQueuedRow` / the node-first re-sort today work per lane; it must work per endpoint across
  its lanes, honouring the engine's `max_loaded_models` as the limit (the "one at a time" behaviour falls out of
  that scheduling, section 4 midterm note).
- **pins** — `endpoint_id` pins name an endpoint, not a lane-slot; a pin to an endpoint aims at every lane it
  offers.
- **census** — `resolvePackagesForEndpoint` (section 3) resolves per endpoint; a node's two units share the
  models root, so the census is reported once per host and each endpoint reads it.
- **panel slot rows** — one row per endpoint showing its lanes, not one row per lane-slot.
- **agent tools** — `audio_status` / `audio_render` / `audio_registry` name endpoints, and `endpoint_id`/`fn`
  addressing collapses to the endpoint + lane it offers.
- **backend kind + API key** — item 125's llama.cpp backend and per-endpoint credential ride the same endpoint row.
- **model limit** — the engine's own `max_loaded_models` (AGENTS.md §5 item 21: kept at 1 with idle unload on),
  reported on the endpoint row; it decides the resulting scheduling, so the placement and the capability bar read
  it rather than a plugin-invented limit.
- **one model path per endpoint** — each endpoint carries one models root; the census and the loads resolve
  against that one path. (Each node already loads from its own root — read per node, never assumed, `LOCALHOSTS.md` §2.)
- **service type** — `/speech` on audio.cpp is the service today; a llama.cpp backend is added later as a second
  service kind (item 125), and the current tools/task endpoint is dropped if it is not needed.
- **midterm consolidation** — a host starts as two endpoints of one lane each and moves to one endpoint offering
  both lanes; the "only use one at a time" behaviour is what `max_loaded_models` scheduling already gives, so no
  separate option is built.

The operator ruled v0.1.1 for the overhaul (item 281 had proposed v0.2.0); it is architectural, so it is sequenced
**after** Phase A within the release, and the helper is re-pointed here rather than rewritten.

---

## 5. Naming — align to upstream, cross-check the manual UI

Adopt the upstream family/package/quant vocabulary (section 3) across api, code and interface. Concretely:

- The picker, the families view and the counters show **package** ids and **family** names as the engine names
  them — no plugin-invented spelling, no quant stripped or re-spelled.
- `quantOf` (already present, `lib/index.js:11479`) reads the quant off the path; it becomes the single reader of
  the quant token, and every surface that shows a quant reads it from there.
- Cross-check against the panel's manual model-picking UI, the families grouping and the counters so the names a
  person sees in the panel are the names the api answers — one spelling, everywhere.
- The endpoint menu stops printing a package count under the word "models" (`lib/client.js:19860`): it prints the
  honest package label, and the resident count is a separate, clearly named number only where "loaded" is meant.

---

## 6. Removing the local index — `specs_dir` and the cloned page

`specs_dir` / `DEEPAMP_SPECS_DIR` / `capSpecPackages986` (`lib/index.js:9933`, candidates `:11116`) are a local
copy of the engine's model-spec JSONs, consulted as a fallback beside the page each endpoint serves. They are
removed:

- The endpoint's **own served page** stays the only source of a package's family / category / tasks / options —
  version-matched per endpoint, already the rule since T-986 (`AGENTS.md` §5 item 9). Nothing is kept locally.
- `capSpecPackages986` and its call sites (including the family resolution in `modelAvailability993`,
  `lib/index.js:11834`) are dropped; the family comes from the census row or the served-page record.
- The `specs_dir` Config field and its two env keys are retired; a patch file that still declares one is named in
  the boot audit as retired, not silently ignored.
- Complexity drops and the count has one source: the node's census, not a local catalog that can drift from it.

The two captured engine pages in `tests/fixture/` stay — they are test inputs, not a runtime index. **(Superseded 2026-12-26, `CHANGELOG.md` T-1134 — operator ruling: "we want to drop those"): the two pages left the tree and the suite builds them synthetically; "not a runtime index" stands.**

---

## 7. Phasing — stepwise, count-first

The operator asked unified overhaul vs stepwise; the recommendation carried into this plan is **stepwise,
count-first**, for three reasons: the live confusion is fixed by the count work alone; the endpoint overhaul is by
its own filing a full design + implement effort that deserves its own pass; and the two separate cleanly if the
count resolution is written registry-agnostically (section 3), so stepwise does not waste it. Bundling entangles a
moderate, testable change with an architectural rewrite and leaves the confusion in place until everything lands.
Both phases ride v0.1.1 at the operator's 2026-12-14 ruling (section 11); stepwise is the order inside that
release, not a split across versions.

### 7.1 Phase A — the unified count layer (v0.1.1; current registry)

The engine half goes **first** — the operator's word of 2026-12-14: all nodes, now. It is engine-side and
independent of the plugin code, so it lands before the code work and the nodes stop declaring configured models
immediately.

1. **Engine half FIRST (fleet op, per the standing rule of item 223):** clear the configured `models` rows on
   **every** node to the vanilla shape (`models: []` + `ui_management`), restart each unit, re-read health +
   census. Backup first (section 8). This is the privileged §5.12/§5.15 path — name unit+node, state the cost,
   re-read after; a held or dual-use node is asked for, not restarted casually.
2. **Host:** add `resolvePackagesForEndpoint`; make `modelAvailability993` / `modelStates961` / `endpoint_models`
   answer the one `packages` number + a distinct `resident` count; retire `totals.loadable` and
   `packages_loadable` as separate words.
3. **Host:** remove the configured-models merge from every "what it has" answer; `/v1/models` answers only
   `resident`.
4. **Host:** remove `specs_dir` / `capSpecPackages986` / the local catalog read (section 6); retire the Config
   field + env keys.
5. **Naming:** family/package/quant across api + code (section 5).
6. **Client (one pass):** `pkgSummary963` honest label; `modelPool` / `installedRows962` / `kindListFromModels`
   read the one number; picker / families / counters show the upstream names.
7. **Tools:** `audio_status` `slot_models` answers the one number.

### 7.2 Phase B — the endpoint overhaul (v0.1.1, item 281)
The host→service→endpoint→lanes rewrite of section 4, re-pointing `resolvePackagesForEndpoint` at the new shape.
One full design + implement effort; sequenced after Phase A is green and live.

### 7.3 Respecting the variable-rename overhaul (item 278)
Item 278 (rename the T-suffixed variables — `row953`, `caps475`, `sizesRows1045` and their species — to real
names, every reference kept live) stays a **standalone** task and is **not** merged into this overhaul, and no
part of it is slipped into these passes. What this plan does to respect it:
- **New code written for Phases A/B uses readable names** — the new `resolvePackagesForEndpoint`, the census
  reader and the client helpers are named for what they hold, so they add no new T-suffixed variables for item
  278 to clean later.
- **Where a phase rewrites a region that item 278 will touch,** the rewrite uses the real name directly, so the
  two efforts do not churn the same lines twice.
- **Suite pins that read source text literally** (the `src959`-style regexes) are re-cut with the dated
  `(T-NNN contract change)` note per AGENTS.md §8 item 5 whenever a phase renames or moves a value they name —
  never silently dropped.
- Item 278 remains scheduled on its own; this plan does not advance it, and it does not block on it.

---

## 8. Backup instructions

Taken **before** any Phase A/B edit, and before any node change:

1. **Code restore point.** The working tree currently carries uncommitted work. Recommend the operator commit the
   current green state as the restore point before the overhaul begins (an agent never commits unasked, AGENTS.md
   §8.12 — this is the operator's press). If no commit is made, take a full tree copy:
   `cp -a lib tools tests docs scratch/..` style snapshot of `lib/`, `tools/`, `tests/` into
   `scratch/pre_overhaul_<date>/`.
2. **Per-file copies.** AGENTS.md §8.1: a copy of each file into `scratch/` named after the file and the change,
   taken before the first edit of that file, and re-snapshotted at every green checkpoint so the newest copy is
   the newest working state.
3. **Node configs (engine half).** Before clearing a node's configured `models` rows: copy that unit's server
   config beside it (the precedent kept `…bak_<date>_before_defaults`, TODOS.md item 258), and keep the previous
   unit state. A config edit + restart is undoable only by the copy.
4. **Plugin state.** Copy the store's `state.json` (the registry + flags) before the first state-shape change, so
   the Phase B registry migration has a known-good file to fall back to.
5. **Nothing is restored without the operator's word** (AGENTS.md §8.13): a `git checkout`/`restore`, a pull that
   moves working-tree state, a stash, or any copy back out of `scratch/` over a working file is asked for first and
   named exactly.

---

## 9. Test updates

The suites are static-and-mock; every count-semantics change is runtime-visible, so the pins are re-cut to the new
shape, each with a dated `(T-NNN contract change)` note (AGENTS.md §8.5 — re-cut, never weakened). Affected suites:

- **`tests/host.test.cjs`** — the heavy one. Pins on `availability.packages_installed` / `model_states` /
  `loadable_by_package_id` / `loadable_by_package_id_count` (`:2114-2174`, `:2304`, `:2656-2687`, `:3144-3203`),
  the `specs_dir` declaration blocks (`:1717-1719`, `:2019-2046`, `:5774`, `:27071`), and `hostKeyOf`
  (`:6606-6625`). Re-cut to the one `packages`/`resident` shape; the `specs_dir` declaration pins are retired with
  the field (named, not dropped).
- **`tests/model_library.test.cjs`** — the census / `endpoint_library` shape; re-cut to the unified read.
- **`tests/verb_contract.test.cjs`** — the verb methods for `model_states` / `endpoint_models`; unchanged unless a
  method moves, but it is the reference and must stay green.
- **`tests/ui_state.test.cjs`** — `endpoint_registry` / `model_states` panel state; re-cut in Phase B (the slot-row
  shape), lightly in Phase A (the menu label + the one number).
- **`tests/endpoint_exclusivity.test.cjs`, `tests/engine_boot.test.cjs`** — the `endpoint_registry` seed shape
  (`{tts:[],stt:[]}`); re-cut in Phase B when the registry shape changes.
- **`tests/render.test.cjs`, `tests/selection_memory.test.cjs`, `tests/crossfade603.test.cjs`,
  `tests/audio_tools.test.cjs`, `tests/tooltips.test.cjs`** — `endpoint_registry` stubs; mechanical re-cut in
  Phase B. The tooltips ratchet (`tests/tooltips.test.cjs`) must not rise: the honest package label is no longer
  than the mislabel it replaces.
- **`docs/VERBS.md`** is pinned by `verb_contract.test.cjs`; a verb answer shape that changes is updated there in
  the same pass (a doc that no longer matches a changed thing is a defect, PROMPT_CODING.md §1 item 6).

A suite run is read by its **exit code**, never its tail (AGENTS.md §9 item 6), and runs as a background job
(§8 item 16).

---

## 10. Effort estimate

Planning estimates, not commitments; the suites are the safety net. AGENTS.md §8.4: host chunks under ~200 lines
are done in the session, and **no subagent is used in audio work while a GPU slot is in play**, so this is
in-session, chunked work.

| work | estimate |
|---|---|
| Phase A host (resolve helper + availability/model_states/endpoint_models + specs_dir removal) | 3-4 host chunks, ~1-2 sessions |
| Phase A naming pass (family/package/quant across api + code) | ~1 session, mechanical |
| Phase A client pass (menu label + pool + picker + families + counters) | one client pass, ~1 session |
| Phase A tools (`slot_models`) | small, rides the host chunk |
| Phase A test re-cuts (host / model_library / verb_contract / docs) | ~1-2 sessions |
| Phase A engine half (clear `models` + restart + re-read, **all nodes, first**) | ~1-2 h per node, serialized, not in parallel on one node; a held/dual-use node is asked for |
| **Phase A total** | **~4-6 working sessions** |
| Phase B endpoint overhaul (registry + placement + pins + census + panel + tools + migration) | architectural; **~1-2 weeks** focused, item 281's "full design + implement effort" |

Phase A is payable now and breaks the circle on its own. Phase B is a separate, larger effort and is not scheduled
around Phase A.

---

## 11. Settled rulings (operator, 2026-12-14)

1. **Version** — the overhaul targets **v0.1.1**, the current version (`package.json` is 0.1.1); both phases ride
   it, Phase A first.
2. **Engine-half scope** — **all nodes, and first**: the engine half is sequenced before the code work.
3. **Service type** — `/speech` on audio.cpp is the service today; a llama.cpp backend is added later as a second
   service kind (item 125); the current tools/task endpoint is dropped if it is not needed.
4/5. **Model path + scheduling** — one model path (models root) per endpoint; a host moves midterm from two
   endpoints of one lane each to one endpoint with two lanes; the resulting scheduling is decided by the engine's
   `max_loaded_models`, which subsumes the "only use one at a time" option.

---

## 12. Starting the coding session

A fresh session is pointed at **this file** plus `docs/PROMPT_CODING.md` (the coding doorway) and `AGENTS.md`
(the rules). Read order for the pass: this document, then PROMPT_CODING.md §1, then the AGENTS.md sections it
names (§3 how a change goes live, §5 the rules that stop double work, §8 working in this package, §9 the suites).
Phase A first, stepwise, count-first; Phase B after Phase A is green and live. Backup per section 8 before the
first edit. The insight this overhaul answers is tracked in `docs/PROMPT_CODING.md` §7.
