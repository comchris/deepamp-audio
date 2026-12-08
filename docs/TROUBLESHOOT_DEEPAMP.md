# DEEPAMP troubleshooting — what you see, and the one read that explains it

A symptom-first index for this plugin. Each entry is: **what appears → what it means → the one read that
shows it → the rule it points at.** It does not restate `AGENTS.md` §5, it points into it. It names no
machine, no model and no path; those are read in the session (`endpoint_registry`, `endpoint_models`,
`queue_status`) and the local names live in `LOCALHOSTS.md`.

Every measurement cited is dated. The engine lines are in `docs/TROUBLESHOOT_VULKAN.md` and the engine-side
facts in `docs/FACTS.md`.

**Who this is for.** A later user or agent who met this in the panel. It carries no open work and no
tracker reference: the behaviour is described as it is, and anything not ours to fix is named as
upstream or as a decision. Dates are given so a reader can re-measure.

## Three reads before anything else

| You want to know | Ask |
|---|---|
| is the lane running, paused, or holding work | `GET queue_status?fn=<lane>` |
| is a slot enabled, held, or the primary | `GET endpoint_registry?fn=<lane>` |
| why this one row ended as it did | `GET job_status?job_id=<id>` — `error`, `elapsed_load`, `elapsed_gen`, `size_bytes` |

A row's `error` carries the engine's own sentence when the engine answered one. That sentence is the
diagnosis; read it, don't paraphrase it.

## "The lane / my playlist got set to pause"

This is the plugin protecting the lane, not a broken lane. `queue_status` answers it in its own words:

```json
{"queues":{"tts":{"paused":true,
  "auto_paused":"auto-paused after 3 connection failures (…) — the endpoint is down or wedged
  (a killed request can stall audio.cpp until its service is restarted). Resume when the endpoint
  answers again (resume_fn or the panel Resume button)."}}}
```

- **What it means.** A failure ceiling was crossed on that lane. It is the plugin's decision, made from a
  count, and it is named on the lane rather than hidden.
- **The read.** The `auto_paused` sentence above, and beside it `paused_by: auto_pause` /
  `park_reason: lane` on any row that is waiting.
- **The fix.** `POST resume_fn {fn}` — the only resume verb — or the panel's Resume. Both are safe once the
  endpoint answers `/health`. Measured 2026-11-28 14:05: after the engine's service was restarted,
  `resume_fn` returned the lane to `paused:false` and the held slot back to `enabled:true`
  (`held_by` empty). Nothing else had to be touched.
- **The rule.** `AGENTS.md` §3 item 3 — the endpoint brake pauses the endpoint, the lane only when no
  endpoint is left or a ceiling is crossed outright.

## "A slot in the endpoint list is disabled and I did not disable it"

- **What it means.** The endpoint brake. A row that ran on that slot failed, so the slot was held; it is not
  a fault of the slot's configuration.
- **The read.** `endpoint_registry` → `"enabled": false, "held_by": "plugin"`.
- **The fix.** Usually nothing: `endpoint_auto_resume` clears it when the slot answers again, and resuming the
  lane clears it (measured above). An operator hold looks different: it was set by a person, and restarting
  that slot's unit does not release it.
- **The rule.** §5 item 20 — a held or disabled slot takes its **machine** with it; ask before using that
  machine for anything, including a build.

## "A row sits in the queue and never starts"

A parked row is waiting, not failing, and it names exactly one reason:

- one park key — `endpoint_wait | endpoint_slot_wait | machine_wait | endpoint_boot_wait |
  endpoint_pending | batch_order_wait | lane_wait`;
- plus one word of `park_reason` from a closed set — `endpoint_disabled | machine | slot | lane |
  batch_order | boot`.

The word says what kind of wait it is; the key names who or what it waits for. A row carrying
`endpoint_slot_wait` with `engine_hold` is a **capacity** answer from a healthy engine ("every loaded model
is busy") — it spends no brake, no pause, no ceiling credit. Never "fix" a park by re-dispatching. Rule:
§5 item 7.

## "The model list in the panel is much shorter than the engine's page"

Expected, and it is not a filter bug. The model section follows **the primary**: a models read that names no
slot answers the primary's three lane views. Measured 2026-11-28 against an engine listing 56 models on a
second slot — the panel showed four, exactly the primary's TTS count, while the engine's own webUI listed the
full set for that slot.

- **The read for another slot.** `POST endpoint_models {fn, id}` — POST-only, and it also pins that lane. The
  panel reaches it through that slot's own models control.
- **No refresh and no restart changes it.** That is the shape of the read, not a filter that can be turned off.

## "The row failed with a strange one-line error"

The row carries the engine's answer verbatim, and that sentence is the whole story. Two dated examples of
reading it rather than guessing:

- `vk::Queue::submit: ErrorDeviceLost` with `radv/amdgpu: The CS has been cancelled because the context is
  lost. This context is innocent.` → a GPU context loss, not a plugin fault. Measured 2026-11-28, engine at
  v0.9.6: the engine keeps answering `/health` and keeps reporting its model loaded while its GPU context is
  gone, and **only a restart of the engine's own service clears it**. `docs/TROUBLESHOOT_VULKAN.md` §3.
- `cannot load model …: every loaded model is busy; retry later` → capacity, healthy endpoint, park.
  `docs/FACTS.md`, "The engine-slot park".

A row that failed with `size_bytes: 0` produced nothing; the timings around it say where — `elapsed_load`
small with a long `elapsed_gen` is a generation fault, a refusal inside a second is a capability answer.

## "The dispatch was refused before a row existed"

That is the capability bar, and no id was spent, nothing counted against a ceiling. A refusal names the
parameter, the record the requirement came from, and whether the request carried nothing or carried a value
this lane cannot send. Rule: §5 item 9.

## "It says the voice is unknown, but the engine has it"

Two registries. The dispatch gate reads **this plugin's** voice store; the engine has its own list on its
own endpoint. A name in one is not in the other. Register the sample (`audio_voices {what:"register"}`, or
save the voice from the panel) and the reference text is rebuilt through the transcription lane. A sample registered here and a name the engine holds are two different things; register the sample.

## "An answer looks short / a model is missing from a list"

Answers are bounded — 200 entries per list, 200 per answer, 400 characters, depth 6 — and a cut answer says
so with a `bounded` note naming what it left out. Ask narrowly: one id, one slot, one path. A bounded list
read as a complete one is a repeated trap here .

## "I pressed something and got `unknown route`"

That control is not a verb. The executable reference is `tests/verb_contract.test.cjs`, which compares the
client's call switch with the host's routes; `docs/VERBS.md` is read by that same suite. If a route is not
there, it does not exist.

## "Something is stuck — what does a restart cost?"

| Restart | Who presses it | What it costs |
|---|---|---|
| the harness (this session's host) | the operator, per restart, never an agent | the plugin's in-memory state; persisted rows and the store survive. Say **RESTART HARNESS NOW** when a built-and-green host half is ready — never wait on one (§3 item 5) |
| a remote engine's unit | an agent, unasked, **when that unit is not in use** (§5 item 12) | every loaded model on that engine and any in-flight job on its lanes. Re-read `endpoint_health` and `endpoint_models` afterwards |

After a GPU context loss the second one is the only thing that recovers the engine. Measured 2026-11-28: a
service restart brought the unit back `active` and healthy in seconds, and a small model rendered in about a
second afterwards — the card was not at fault.

## Not a fault, deliberately

- A refusal about the *content* of a body answers `200 {"ok":false,"error":…}`. Whether that should be a 4xx
  is an open question, not a defect to fix quietly (§4 item 2).
- `loadState` never pumps at boot, so restored rows in a forced-paused lane get their reason at the first
  pump event (§5 item 7).
- The auto-generation chain lives in the panel; when no panel has reported recently the answer is
  **unknown**, not off (§5 item 16).
- `audio_control` actions are *held* for the panel and carried out only while it is open (§5 item 5).
