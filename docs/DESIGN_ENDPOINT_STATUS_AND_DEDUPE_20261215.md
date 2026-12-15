# DESIGN — disabled-endpoint presentation and probe gating, plus per-url(+port) read dedupe (2026-12-15)

Target version: **v0.1.2** (operator ruling 2026-12-15 midday, verbatim: "currently the endpoint indicators for
online/offline show as \"online\" and green, - please make a disabled lane show as yellow and disabled and also
disable the \"online checks\" for disabled lanes (do a check on state change from disabled to enabled that results
in a refresh to green or red - otherwise , ignore disabled endpoints during \"startup scans and other resfresh
actions\" and implement the per-url(+port) dedupe for the actions as suggested - do full analysis of all changes
needed first and write card accordingly for v0.1.2").

## 1. The current shape, site by site

- **The light.** One liveness indicator per endpoint row: `OnlineLight` in `lib/client.js` (called at the row render,
  ~4596; legend comment ~4027: `online:true -> green, online:false -> red + the reason`, and a missing answer is
  deliberately NOT painted red). The registry entry's `enabled` flag is carried on every slot view (`fleetSlots922`
  stamps `enabled` per slot) but the light never reads it: a disabled slot that once answered green keeps painting
  green, and its word says "online".
- **The checks.** Health is a cached answer, never a poller (`lib/index.js` ~2187): written only by POST
  `endpoint_health`. The panel's "check all" control issues ONE `endpoint_health` call per function plus the host's
  documented probe-everything variant (no fn, no id; client ~19694-19782), and mount/refresh re-reads. Today the
  handler probes every registry entry it walks, disabled ones included — a held slot that is switched off still gets
  its url hit on every scan, and answers green or red exactly like a live one.
- **The duplicate reads.** The raw `/v1/models` catalog cache is keyed **by fn** (`rawModels[fn]` / `cachedModels[fn]`;
  `primaryCatalogIds` reads it). One physical url therefore answers separately per view: `get_models?fn=tts` and
  `get_models?fn=task` are two engine reads of the same port; a dual-lane slot (`lanes: [tts, stt]`, e.g. e-9/e-10/e-11)
  is read again by the stt lane's own view; `endpoint_models {fn,id}` and `server_status` re-read the same url in the
  same pass. `readSlotModels924` (client, the per-slot press) deliberately reads BOTH views of a lane in one press —
  two calls to one url today.

## 2. Changes needed

1. **Client light — disabled is its own state.** `OnlineLight` takes the slot's `enabled` flag: false paints the
   panel's existing yellow (`#e3b341`, the palette already ruled for disabled state-collapse at client ~679) with the
   word "disabled", and ignores whatever health answer the slot holds (a stale green must not survive the switch-off).
   True keeps today's green/red/amber ladder. Hover stays three clauses or fewer (tooltips ratchet): what the light
   is, what disabled means for probes, which state decides it.
2. **Host probe gating.** `endpoint_health`'s probe-everything and per-fn/per-id walks skip entries with
   `enabled === false`: the answer carries them as `{skipped: "disabled"}` without touching their url. A registry
   mutation that moves a slot enabled false→true marks it dirty; the next probe cycle (check-all, mount scan, or one
   press) probes dirty slots first and answers green/red from it. Enabled true→false leaves the last answer on the
   record but stops every future scan from refreshing it until the transition back.
3. **Per-url(+port) memo for raw model reads.** A host-side memo keyed by the canonical url authority (scheme-stripped
   host+port — the same keying `canonicalHostKey`-family rules already use for urls elsewhere) holds the PENDING
   `/v1/models` fetch of a url while it is in flight: concurrent readers of one url — a press's both-views pair fired
   together, dual-lane slots, `endpoint_models` beside `get_models`, `server_status` — share that one engine read and
   each applies its own lane filter and stamp to the shared doc. Once the fetch settles the entry is gone, so a
   SEQUENTIAL read always asks the engine again: that is what keeps T-198's dead-endpoint honesty pin true (the first
   build carried a short window instead and went red on it; reshaped in-flight-only before the re-cut). Invalidation
   is event-driven and immediate for the states that change the answer: install-census start, model load/unload,
   registry add/remove/url-change, and the enable transition. No read is added to any dispatch path (AGENTS.md §5
   item 9 stands); a memo miss behaves exactly like today's cold cache.
4. **Client press unchanged.** `readSlotModels924`'s both-views pair stays as written — with the memo its second call
   is a filter of the first answer, so the press costs one engine read per url without any client change. Noted here
   so a later pass does not "fix" the pair.

## 3. Tests and re-cuts

- New assertions (within the 8-12 plumbing cap): the disabled light paints yellow with the word "disabled" and ignores
  a stale green; probe-everything answers a disabled slot as skipped without a fetch (mock bag counts calls); a
  false→true transition marks dirty and the next cycle probes it; two reads of one url in one pass answer from one
  engine call (call count pinned), and an install-terminal event invalidates the memo for that url.
- The T-199 light-repaint pin (ui_state ~3288: `offline:#f85149|online:#3fb950|...`) must stay true — its fixture
  carries no disabled slot; if a future fixture adds one, the re-cut rule of AGENTS.md §8 item 5 governs.
- Tooltips ratchet: the new hover joins the measured list at three clauses or fewer.

## 4. Sequencing and state

Client chunk (light) and host chunks (probe gating, memo) are separate regions; one client pass, then host, then a
single full-suite run. The host half needs a harness restart to go live — built and green first, then the operator's
press per the T-1019 shape; nothing is scheduled around it. **State: BUILT 2026-12-15** — client light (yellow
`#e3b341` + the word "disabled" from the registry flag, stale health ignored, disabled-specific hover), host probe
gating (`endpoint_health` walks answer disabled slots `{skipped:"disabled"}` without touching their url; a
false→true transition marks the slot dirty and probes it once now), and the per-url(+port) memo over every raw
`/v1/models` read with invalidation at install-census start, load, unload, url-change, enable-transition and
remove. Affected suites (host, ui_state, tooltips) run as background jobs at build time; the full gate follows before
the commit. Tracker line: `TODOS.md` part one item 287.
