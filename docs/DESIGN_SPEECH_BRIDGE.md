# DSH speech-seam bridge — implementation design

**Version target: DELAYED past v0.1.2 at the operator's word 2026-12-25 ("no, delay for next version") — builds in the version after the current targets, when the operator says go.** Status: design FILED 2026-12-24, decisions complete (§14), nothing built. The rulings and their dates live in `TODOS.md` part one item 332 (the local half — this tracked file carries the design, not the ruling words). A building session reads this file first, then item 332 for the open items, then `AGENTS.md` §5 items 1/7/8/14/15/19 and §8/§9 as always.

## 1. Purpose and scope

DSH 0.3.0-rc.5 ships experimental speech seams — `ctx.textToSpeech` (synthesis) and `ctx.speechToText` (transcription) — with cloud providers (DeepSeek `/v1/tools/tts`, `/v1/tools/asr`) and one local provider (SenseVoice ONNX via a managed sherpa-onnx process), plus consumers: read-aloud (paced segment synthesis of assistant replies) and voice-input (mic dictation inserted into the conversation draft). Those plugins are absent from this profile's composition; they stay that way except for the seams.

This design adds **one new row to this package** — `deepamp-speech-bridge` — that registers DEEPAMP-fleet providers on both seams so DSH's GUI speech features can run on the local fleet: read-aloud speaks through the fleet, dictation transcribes through the fleet. Every DSH speech event becomes a real playlist row (TTS or STT lane) with the full existing machinery; the rendered file is returned to DSH for play.

**Explicit non-goals:** no change to the panel/player window; no change to auto-play-sessions (the panel's session speak-aloud implementation — it stays untouched, the bridge is purely additive); no new queue/placement machinery; no cloud providers; no SenseVoice adoption; no change to `lib/client.js`.

## 2. What the seams provide (verified against the rc.5 sources)

Packages: `@deepseek-ai/dsh-text-to-speech` and `@deepseek-ai/dsh-speech-to-text` (the seam services), both experimental — pre-stable per the generated package table; drift guard in §11.

**TTS seam** (`TextToSpeech extends Service`, inject name `textToSpeech`):
- `register(provider: SynthesisProvider): () => Promise<void>` — unregister handle returned; duplicate provider id throws; an empty voice list is refused (the first voice must exist).
- Provider contract: `info: SynthesisProviderInfo` = `{id, name, location: 'host-local'|'cloud', audio: {encoding: 'pcm-s16le', sampleRate}, maxCharacters, voices: readonly string[] (non-empty, first is default)}`; optional `availability` source (`ready | unavailable{reason} | failed{message}` — a provider without one is always ready); `synthesize(input: {text, voice}, signal: AbortSignal): AsyncIterable<Uint8Array>` — chunks split the byte stream at arbitrary positions; audio already yielded stays valid when a later pull fails; a pull rejects with the seam's classified error.
- Selection surface: `SynthesisSnapshot {providers: SynthesisProviderView[], selected}` where a view carries availability + the provider's resolved voice preference; `configure({voice})` persists the voice preference into the plugin's profile entry. **The configured provider id may name no registered provider** — stale selections are tolerated by design and must resolve gracefully (see §7).
- Consumer pattern (read-aloud): injects the service, follows `follow(signal)` snapshots, `configure`s the voice, then per segment `resolve({text, voice})` → `synthesize(spec, signal)` → PCM frames. Segments default to 30 s (range 5–300); the client asks for the next segment as played audio runs low; **no per-segment hard deadline exists** — a slow provider is latency, not failure, unless the provider enforces its own budget (§5).

**STT seam** (`ctx.speechToText`, inject name `speechToText`):
- Provider contract: `info: SpeechProviderInfo` = `{id, name, location, languages: readonly string[] (must include 'auto'; any other hint a provider does not list is received as 'auto'), setupEstimate?, downloadSources?}`; optional `preparation` state machine (`prepare/cancel/snapshot/subscribe`) — **providers without it are immediately usable**, which is this design's case (fleet models are pre-installed); `transcribe(input: {audio: Uint8Array, language}, signal): Promise<Transcript>` where `Transcript = {text, audioSeconds, inferenceSeconds}` — empty text means no speech recognized.
- Selection surface: `SpeechSnapshot {providers, selection: {mode: 'auto'|'explicit', providerId, language}}`; patches update only named fields.
- Registration precedent (SenseVoice provider): `inject = ['speechToText', 'subprocess']`, `ctx.speechToText.register({...})` returning an unregister handle.

**Browser path for dictation:** `dsh-experimental-api-speech-to-text` (authenticated Remote, injects `speechToText`) fronts `dsh-experimental-client-ui-voice-input` (records mic audio, inserts editable text into the draft). The voice-input bundle composes all five rows; enabling GUI dictation is the operator's composition choice, not this package's.

## 3. Composition — the patch row and its Config

A third row in `cordis.patch.yml`, beside `deepamp-host` and `tool-deepamp-audio`:

- Row id `deepamp-speech-bridge`, loading a new host-half module (e.g. `lib/speech-bridge.js`) via a package export, `inject: ['textToSpeech', 'speechToText']` (register per seam only when that service is present — a lane whose seam is not composed stays dark without parking the other).
- The row's presence IS the enablement decision (house precedent: patch rows are the operator saying what runs with); no separate `enabled` key. Default posture until the test round (§11) decides otherwise: **the row ships but its providers register only when both seams answer**, and the fallback models in Config are required for registration to succeed — an unconfigured bridge registers nothing and says so in the boot audit. Clarified 2026-12-25 at the operator's question ("should it be a 3rd bundle to set/enable as options?"): **a row, not a separate bundle** — the bridge dispatches through this package's host lane, so a separate bundle would hard-depend on it anyway while needing a public surface for every shared part; and "no separate `enabled` key" means the BUNDLE ships no on/off Config field — the composition layer is the switch: once shipped, the row appears in the plugin manager beside `deepamp-host` and `tool-deepamp-audio` as its own toggleable entry (the mechanism that already keeps `speech-to-text-deepseek` off in this profile). Optionality is therefore threefold: row toggle, seam-presence gate, Config-naming gate.
- Config fields (validated at registration, named in the boot audit per §6 of AGENTS):

| Field | Type | Default | What it is |
|---|---|---|---|
| `bridge_wait_budget_sec` | number | 300 | Per-call wait budget for a row's terminal state inside one synthesize/transcribe call; spent budget rejects with the seam's `timeout` class (§8). To be confirmed by the test round. |
| `bridge_fallback_model_tts` | string | — | The TTS lane fallback model — used when a call resolves to no model (§7). Named in the operator's words per AGENTS §5 item 2: the document does not prescribe models; this field is where the operator's choice lands. Validated against the endpoint catalogs at registration; a model no enabled endpoint lists fails availability with a message naming it. |
| `bridge_fallback_model_stt` | string | — | Same for the STT lane. |
| `bridge_sample_rate_tts` | number | 24000 | The PCM rate the TTS provider declares; every rendered take is normalized to it (§9). Confirmed against the fleet's measured render rates at build time. |

- Consumer rows (`read-aloud-bundle`, `voice-input-bundle`, or their parts) are composed by the operator separately; this package neither depends on nor installs them. The seam services must be composed for the bridge to register — documented in the row's locale text and the boot audit line.

## 4. Provider roster architecture

The confirmed shape (operator card answer 2026-12-24): **endpoint-grouped providers plus the auto variant — on BOTH seams** (§4.3 carries the STT side after the symmetry investigation):

1. **`DEEPAMP fleet · auto`** (the confirmed shape): dispatches **without an endpoint pin**, so DEEPAMP's placement machinery decides the endpoint at dispatch time — node-first ranking, the per-machine soft cap, `prefer_primary` re-sort inside the free group, engine-hold and machine parks all ride untouched. This is the variant that keeps playlist scheduling in full force; it also doubles as the graceful path for stale DSH selections (§7). Its voice list is the union across endpoints (encoded ids, §4.1); its name carries the hint wording — settled by operator card answer 2026-12-24: **"DEEPAMP fleet · auto — voice selection in DEEPAMP library"**; the endpoint entries keep short names ("DEEPAMP fleet · <endpoint role word>").
2. **One provider per enabled endpoint** (`DEEPAMP fleet · <endpoint role word>`): each dispatches a **pinned** row — AGENTS §5 item 8: evaluated alone, never falls back; when the endpoint is held or out of play the row parks on its pin (the T-763(c) precedent), it does not slide to a free lane. These are opt-in determinism overrides for an operator who wants DSH-side speech bound to one machine.

**4.1 Encoded voice ids.** The seam's menus show provider names and `voices` strings; the model is not a seam concept in TTS inputs, and endpoint is not one at all. Both collections therefore travel inside the id space: each voice entry is `<model-id> · <voice-name>` (separator settled by operator card answer 2026-12-24: the middle dot; the rendered menu still gets the operator's eye per §8 item 14 before any commit carries it). A picked entry is self-describing: model and voice resolve directly, with no ladder of guesswork. The auto provider's list is the union across endpoints; a per-endpoint provider's list is that endpoint's catalog ∩ registry voices. Duplicate voice names across models stay distinguishable because the id names both.

**4.2 Roster freshness.** Re-register (unregister + register) on: voice registry register/remove; endpoint registry add/remove/enable/disable; catalog refresh that changes a bridged model's listing. Consumers follow snapshots, so updates propagate without new code on their side. Known risk to test: whether DSH-side selection resets across a re-registration (§11).

**4.3 STT providers — the same shape as TTS (the operator's symmetry question, investigated and confirmed 2026-12-24).** Both seams are the same registry pattern, so both carry per-endpoint providers plus an auto variant; the asymmetry that remains is forced by the seams' INPUT contracts, not by choice: TTS synthesis takes {text, voice} — voices exist as a natural menu, so model·voice entries fill it; STT transcribe takes {audio, language} — no voices concept exists and its only list field is `languages`, so the per-endpoint STT providers (`DEEPAMP fleet · transcribe · <endpoint role word>` + the `DEEPAMP fleet · auto` entry on that seam) differ by name and language union (must include `'auto'`). The model on the STT side stays host-resolved — the endpoint's transcription model via the §7 fallback/first-listed, named on the row — because the seam has no model menu to encode into; a per-model split becomes worth it only if an endpoint actually carries multiple selectable STT models.

## 5. TTS provider: row lifecycle

`synthesize({text, voice}, signal)` per call:

1. **Resolve** the encoded voice id → (model, engine voice); apply §7 fallbacks when the selection is stale or absent.
2. **Dispatch a real row** through the existing internal path — the same creation/pump entry the verbs ride, not a new queue: `kind tts`, model resolved, endpoint pin only for endpoint-grouped providers, language n/a, provenance note (§10). The row is visible in the playlist from creation, parks and holds like any row.
3. **Wait for the terminal state** within `bridge_wait_budget_sec` (per call, armed at call start). Parks are waited out silently — the consumer has no deadline of its own — until the budget spends; then the pull rejects with the seam's `timeout` class and the row is cancelled (§5 cancellation).
4. **Convert** the rendered WAV: local ffmpeg leg (the `mix_audio` precedent) normalizes to headerless PCM s16le mono at the provider's declared rate (§9); chunk into frames; yield. The WAV itself stays in the store — every speak-aloud keeps its playlist entry and its file, as ruled.
5. **Cancellation:** `signal` abort → `cancelJob(row)`; the existing abort machinery frees the slot and records honestly. Audio already yielded stays valid (seam contract).
6. **Cleanup:** conversion temp files removed; the row is never mutated after terminal state except by its own lifecycle.

`info.maxCharacters`: this lane's honest text ceiling for speech takes (the option ceiling, not the generation ceiling); over-ceiling text rejects with the seam's `text-rejected` class before any row exists — the bar refuses before a row exists, same as every dispatch (AGENTS §5 item 9).

## 6. STT provider: row lifecycle

`transcribe({audio, language}, signal)` per call:

1. **Write** the bytes to a temp file under the store's transcription convention (the path policy every door that takes a path asks — AGENTS §5 item 11's rule family).
2. **Dispatch a real stt row** through the same internal path: model from §7 resolution, endpoint un-pinned (fleet-wide placement), language hint forwarded to the model as-is (the ruling: forward to model; the seam receives `'auto'` for any hint not listed).
3. **Wait for the terminal state** within the same budget; parks waited out; spent budget → `timeout` + cancel the row.
4. **Read the transcript** from the row/file — the full text lands in its own file and that file is what is read (AGENTS §5 item 4: a bounded preview is not a transcript). Return `{text, audioSeconds, inferenceSeconds}` mapped from the row's measured fields (elapsed load/gen, duration); where the engine answers no measurement, `audioSeconds` comes from the WAV facts and `inferenceSeconds` from the row's wall — stated honestly on the row, never invented.
5. **Cancellation:** signal → cancelJob; temp file cleanup either way.
6. `preparation`: omitted — immediately usable (models pre-installed; no download state machine).

## 7. Resolution, fallback, and stale selections

The seam tolerates a configured provider/voice that names nothing registered. The bridge resolves in one fixed order per call:

1. **DSH selection as given:** provider id resolves to a registered bridge provider (auto or endpoint-scoped); voice id resolves through the encoded list of that provider.
2. **Stale or absent provider** → the auto provider (if registered); if that is also gone → the call fails with `service-unavailable` and a message naming what is missing (never silent).
3. **Stale or absent voice within a provider** → the existing per-lane voice-fallback mechanism (the panel's fallback vocabulary, host-side mirror where one exists), else the provider's first voice (its default, per the seam's own rule).
4. **No model resolved anywhere** (voice list empty for the lane, selection stale) → the lane's Config fallback model (`bridge_fallback_model_tts` / `_stt`); if that names nothing an enabled endpoint lists, the call fails availability-style with a message naming the model — the seam's `failed` state carries exactly this at registration time, and the per-call failure carries it at dispatch time.
5. **Endpoint:** endpoint-grouped providers pin (and park on their pin — no fallback by design); the auto provider and the STT provider take whatever placement chooses, and the row records the endpoint it actually got (playlist provenance covers this for free).

Every step of the ladder is recorded on the row when it fires (a note word, one line — AGENTS §5 item 19's log discipline), so an operator reading a playlist entry can see why a bridge row carries the model it does.

## 8. Failure classification mapping

Row outcomes map onto the seams' stable codes; consumers localize them and never see DEEPAMP internals:

| DEEPAMP outcome | Seam class |
|---|---|
| wait budget spent (parked throughout) | `timeout` |
| engine capacity answer parked to exhaustion (load leg or run leg — T-763/T-1130 machinery) | `service-unavailable` |
| endpoint held / out of play beyond budget | `service-unavailable` |
| text over the lane ceiling (refused before a row exists) | `text-rejected` |
| model/voice resolution failed at call time | `service-unavailable` (message names what is missing) |
| engine error answer (any classified refusal that reaches the row as an error) | `service-error` |
| caller cancellation | abort, not a failure class — the seam's signal contract |

The wedge family, brake events and auto-pause semantics are untouched by all of this: a bridge row is a row; whatever happens to it happens to any row.

## 9. Format facts and conversion

The TTS seam streams one encoding per provider: headerless signed 16-bit LE PCM, mono, one declared sample rate. Fleet renders arrive as WAV at model-dependent rates and possibly multiple channels. The conversion leg (local ffmpeg, the `mix_audio` precedent) normalizes every take to the provider's declared `bridge_sample_rate_tts`, mono s16le; chunk sizes follow the consumer's frame appetite (read-aloud re-frames anyway). **Verification discipline applies:** converted audio is checked by transcription word count and level measurement where available — a bridge take that "sounds fine" is not proof it is speech (AGENTS §8 item 15); the declared rate is confirmed against the fleet's measured render rates at build time, and a mismatch class (render rate ≠ declared) is converted, never passed through.

## 10. Coexistence rules

- **auto-play-sessions stays untouched.** The panel's per-origin autoplay keys, its session auto-speak paths and its read-aloud slots are not modified, not re-keyed, not consulted by the bridge. No yield logic either way: both features may be active at once; what they share is the lane, and the lane's existing semantics (caps, parks, playlist order) arbitrate.
- **Provenance tagging (settled ON by operator card answer 2026-12-24):** rows created by the bridge carry a note word naming their origin — "dsh read-aloud" or "dsh dictation" — so coexisting streams are tellable apart in the playlist and the lane log at a glance. One line, no serialized state (AGENTS §5 item 19).
- **Concurrent streams** are an operational fact, not a code conflict: panel autoplay plus a GUI read-aloud is two audio sources; the bridge changes no playback path on either side.

## 11. Testing plan

Static-and-mock only, per §9 of AGENTS (no engine called, no server started, nothing written to a real store):

1. **Drift guard (suite assertion, try/skip pattern per §9 item 2):** read the installed seam packages' `types.ts` when present; assert the interface shape implemented here (register/unregister signatures, info fields, failure-code enums, snapshot shape). Absent install → prints skipped, never passes silently. A DSH upgrade that moves the seams fails here instead of at runtime.
2. **Fake-seam unit tests:** a hand-built minimal `textToSpeech`/`speechToText` service stand-in (register/snapshot/configure/follow semantics) driving the providers end-to-end against mocked rows: encoded-id resolution, fallback ladder steps 1–5, budget timeout + cancel, failure-class mapping table, re-registration on roster change.
3. **Source pins:** the row exists in `cordis.patch.yml`; Config fields validated and boot-audited; no import of auto-play-sessions code paths; provenance note words present.
4. **The test round (live, operator-watched — decides the defaults):** read-aloud E2E via the fleet (segment pacing, hold behavior inside the budget, mid-segment cancel, PCM correctness by transcription per item 15's discipline); dictation E2E (mic → fleet STT → draft text, language pass-through); playlist visibility and volume (a row per ~30 s segment — long replies show what that looks like); lane contention with a campaign dispatch (`limit_one_per_host` both directions); provenance tagging legibility; re-registration churn vs DSH-side selection persistence; the budget number (300 s proposed) confirmed or revised; **default on/off decided from this round**.
5. **Coexistence regression:** auto-play-sessions paths unmodified — the diff is the assertion; plus a live check that panel autoplay and a GUI read-aloud can run back to back without either code path changing behavior.

## 12. Rollout order and etiquette

1. Build behind the unconfigured row (no Config → registers nothing, boot audit says so) — suites green including the drift guard.
2. Operator names the fallback models (§5 item 2 discipline: their words, not this file's), composes the seam rows and whichever consumer bundles they want, and presses the harness restart — host-side change, RESTART HARNESS NOW shape per §3 item 5, never scheduled around.
3. **The DSH-side menus render our data** (provider names, encoded voice entries, the hint wording): that is operator-visible shape — shown for their look before any commit carries it (§8 item 14), even though no deepamp panel face changes.
4. Test round (§11.4) → budget and defaults decided from it → second restart if Config moved.
5. Card in CHANGELOG at the green build; this file updated with what the round measured (its numbers belong here and in the card, not in the tracker's ruling lines).

## 13. Work breakdown and effort

- **Phase 1 — bridge core (~one focused session):** module skeleton, row lifecycle both lanes (dispatch/wait/convert/read/cancel), fallback ladder, failure mapping, provenance note. Heaviest part: the TTS conversion leg + budget/cancel interplay.
- **Phase 2 — roster forwarding (~half session):** encoded-id builders from registry+catalog, re-registration triggers, languages list, availability validation of Config models.
- **Phase 3 — composition + Config (~small):** patch row, export, Config fields with validation and boot audit.
- **Phase 4 — tests (~one session):** drift guard, fake-seam suite, source pins; the live test round is operator time, not build time.
- **Phase 5 — docs:** this file's measured updates, config-table row in AGENTS §6 if the fields join it, CHANGELOG card.

## 14. Decisions — resolved 2026-12-24 except two build-time items

Resolved by the operator's card answers (asked one at a time, 2026-12-24): (a) the cut tail of the fleet-provider answer — nothing was meant; treated as complete. (b) Shape: **endpoint-grouped + auto, on both seams** (confirmed). (c) STT model handling: **the same shape as TTS** after the symmetry investigation (§4.3) — per-endpoint + auto on each seam, languages fill the menu, the model host-resolved and named on the row. (d) Provenance tagging: **ON**. (e) Display contract: separator **" · "** (middle dot); the hint wording rides the **auto entry only** — "DEEPAMP fleet · auto — voice selection in DEEPAMP library"; endpoint entries keep short names. Still build-time / test-round items: (f) `bridge_sample_rate_tts` default confirmed against measured fleet render rates at build time. (g) Budget number (300 s) and row default posture decided from the test round.

## 15. Risks

- **Experimental seam drift** — mitigated by §11.1's guard and the `engines.dsh` declaration for the verified range; a DSH upgrade re-runs the guard before this package's next release.
- **Re-registration churn resetting DSH-side selection** — test item; if real, the roster rebuild debounces (coalesce within a settle window) rather than churning per registry event.
- **Playlist volume** from segment-per-row read-aloud — ruled wanted ("every DSH speak-aloud will result in a playlist job entry"); the volume is measured in the test round, not pre-judged.
- **Lane contention** between GUI speech and campaign dispatches — existing caps arbitrate; if the round shows it biting, a priority question goes to the operator as a behavior change (it is never fixed quietly here).
- **GUI latency during holds** — bounded by the budget; surfaced as the seam's `timeout`, never as a silent hang.