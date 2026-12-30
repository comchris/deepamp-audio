# deepamp-audio — agent guide

The DEEPAMP audio plugin: a browser panel, the host half that places audio jobs on an audio.cpp engine running
multiple models on demand — **local or remote as the setup has it** — and a component that puts that front-end in front
of an agent as five tools. This file is the **agent-facing** guide. It carries the rules and the pointers. It does not
carry fleet state, measured history, or the operator's machine preferences — those have their own homes, named in
section 10.

## 1. Read order

1. **This file is the only guide, and it is this package’s.** The names `AGENTS.md`, `TODOS.md`, `CHANGELOG.md`
   and `LOCALHOSTS.md` mean **this package’s own files**, and a citation inside this package is written from the
   package root — `AGENTS.md`, `docs/FACTS.md`, `TODOS.md`, never a parent-directory prefix of them. (A markdown
   link written inside `docs/` keeps its parent-directory prefix because that is how a link renders; what is never
   used, in a link or in prose, is a path to a file outside this package. `tests/host.test.cjs` checks this.) There is no guide above this directory and no parent tracker. What may sit *beside* the repository — a
   project index and a local-harness fact sheet, both named in section 10 — is neither a guide nor a tracker and is
   authority for nothing in this package. Workspace discipline (a trash instead of deletes, a copy before an edit,
   restart etiquette) is carried here, in sections 3 and 8; a decision no file of this package carries — which
   machine is kept off the lane, for one — is asked of the person in front of the session.
   Everything else in this read order **is** package-local.
2. This file — what the plugin does, what it refuses, and how to work inside it.
3. `README.md` — the landing page for the plugin: what it is (one front-end for an audio.cpp engine running multiple
   models on demand) and how it is used through the panel, the five tools and the verbs, and where each document lives.
   It carries no coding quick start (operator ruling 2026-11-08: "the page should focus on the plugin and it's usage").
4. `docs/PROMPT_CODING.md` — **the doorway for coding work.** The suites and what a green run does and does not say,
   what a change needs in order to go live, the read order for a coding pass. It points at the sections of this file
   instead of restating them; this file stays the authority for the rules.
5. `docs/PROMPT_FIRST_SETUP.md` — **the doorway for a first setup.** A plugin that has just been mounted, a lane that
   has just been wired, a machine that has heard nothing from this package yet: that file carries the three test
   creations and their durations, the order they go in, how a model is chosen for each, and the local-engine routine
   with what it needs and where it stops. It names no address and carries no fleet state, and it is the
   procedure an installing agent follows rather than a description of one machine. **What it DOES carry is the
   suggested package set — by role and by the size of the machine that has to carry it, each with its cost and the
   date it was measured** (its §5 item 4; the rule and its limit are in 5.2 below).
6. `docs/` — the measured records and the section guides (section 10).
7. `CHANGELOG.md` — the record of this package: a dated historical block kept oldest-first sits just below the head note, and the cards then run newest first from the top card down, with older dated journal sections beneath that (arrangement noted at the file head). An id cited in a code comment resolves here.

Open work for this plugin **is in this package**: `TODOS.md`, created 2026-11-12 at the operator's word — its
two founding ruling quotes are carried on its own lines. Its part one is the open-cards index — every open item
of this plugin, one line each; its part two is the **version targets** section, moved here whole with its item
numbering unchanged, ruled by the operator 2026-11-07. **The working version is v0.1.1** (operator ruling
2026-12-16, verbatim: "We are working on v0.1.1") — `package.json` is the SSOT; the v0.1.0 line and its tag
stand as the dated record, and no v0.1.1 tag exists until the release round cuts it (`CHANGELOG.md` T-1067). The **WM cards** — the operator’s rulings in date order, several of them cross-project — lived in a tracker
outside this repository that is **retired and read by nothing here**: the DEEPAMP half of any ruling this package
needs is quoted in full where it is used (section 5 of this file, the `CHANGELOG.md` cards, `docs/FACTS.md`), and a
`WM-` id that survives inside a `CHANGELOG.md` card is a dated citation, not a pointer to follow. A card keeps its `T-` id in
`CHANGELOG.md`; the version target is written only on the TODOS line.

**`TODOS.md` is named in this package’s `.gitignore`, like `LOCALHOSTS.md`: it is the local half of the
package.** It sits with the code and it is in no clone, no tag and no published package — the operator’s ruling
of 2026-11-26, `CHANGELOG.md` T-926 (the tracker line it was filed on was cleared into that card). The reason is the same as for `LOCALHOSTS.md`: the tracker carries
the operator’s rulings in their own words and this machine’s names, and a repository is the thing that leaves.
So a session working from a clone has no open-work index to read, and it asks the person in front of it what is
open instead of reading a file it does not have — the same shape as item 1 of this section.

## 2. What is in the tree

1. `lib/index.js` — the host half: endpoint registry, per-lane queues and placement, TTS/STT and batch
   dispatch, voice registry, media capture, the audio store, the HTTP surface. Runs in the host fiber.
2. `lib/client.js` — the browser half: the DEEPAMP panel. Ships through the `./client` export and is
   loaded by the client-module scan, not by a patch row.
3. `tools/index.js` — the agent-facing component: five tools plus one scoped system-prompt section.
   Optional: the panel and every verb work without it.
4. `tools/locale/en.json` — the title and description the Bundle page shows for that component row.
5. `cordis.patch.yml` — two composition rows: `deepamp-host` and `tool-deepamp-audio`.
6. `tests/` — 25 suites (26 until the matrix suite left with its subject, `CHANGELOG.md` T-1092). `npm test` runs them all.
7. `tests/fixture/<card>/fixture/` — where a fixture a suite depends on sits, with the tests that read it. The two
   captured engine index pages that lived here left the tree on 2026-12-26 (`CHANGELOG.md` T-1134, operator ruling:
   "we want to drop those"); the host suite builds its capability pages synthetically now, so clone runnability
   rests on the suite's own builders. `artifacts/` is dated run output and is excluded by this package's
   `.gitignore`; the two pages were moved out of it on 2026-11-12 (T-816) because a clone could not run its own
   suites while they lived there — the reason they are no longer needed at all.
8. `docs/` — the dated measurement records (`MODELS_TABLE.md`, `MODELS_REMOTE.md`,
   `MODEL_PROVENANCE.md`, `MODELS_TEST_MATRIX.csv`, `FACTS.md`), the section guides (`DETAILS_*.md`, each with its own
   full-resolution screenshot and its guide text), the three prompt files (`PROMPT_DOC_UPDATE.md`,
   `PROMPT_CODING.md`, `PROMPT_FIRST_SETUP.md`), the forward-looking design documents (`DESIGN_SPEECH_BRIDGE.md` —
   the speech-seam bridge (build delayed past v0.1.2 at the operator's word, 2026-12-25); a design document carries what a future build implements, and the rulings
   it implements stay in the tracker), and `docs/screenshots/`. The superseded form of the landing page is
   **not** carried in the package — `CHANGELOG.md` is the record of that change. A guide names only what the package
   actually ships: a pointer to a file that is not there sends an installing session to a dead end.
9. `scripts/` — the local analysis helpers: `script_budget.py` predicts whether a line fits
   before the lane is asked; `transcript_to_script.py` turns a multi-speaker transcription into a script,
   and `canvas_log_preview.py` renders the canvas log a client suite records back into a picture — the
   way a drawn face is reviewed when no browser is in the loop, and never a screenshot of the panel). They are
   **not part of the plugin's runtime and no suite reads them**. The model runners this list used to carry are
   deprecated (`CHANGELOG.md` T-1092): a sweep runs in-session through the tools now. The five HTTP-riding helpers
   deprecated 2026-12-19 (`CHANGELOG.md` T-1095): the batch and voice work they named runs in-session through the
   tools, and their verdict rules were transcribed into the campaign plan before the move — nothing left in
   `scripts/` needs a session a shell cannot hold. Pairing and token links sign a BROWSER or a device
   into a session; they never arm a headless caller — the credential hunt of `CHANGELOG.md` T-1091 found no shell
   path, measured again 2026-12-18/19 (`docs/FACTS.md`, "What rc.4's carrier admission measured").
10. `scratch/` — this package's own working files: full-run logs, pre-change copies, measured dumps.
   Temp state, not a deliverable, and the first thing a `.gitignore` should keep out.
11. `LOCALHOSTS.md` — **this machine's names and paths**, and it is in `.gitignore` on purpose: git never tracks
    it, so it is in no clone, no tag and no published package. Machine names, this machine's absolute paths, the
    account handle and the local ids live there; every document in the repository carries a role word and points
    at it (section 8 item 10).
12. `examples/` — **a sample a session can copy, not a fixture a suite reads.** One checked-in multi-voice batch
    document (a short two-speaker scene, its dialogue taken from a scene this lane has rendered) plus the guide that
    says how to use it and what a checked-in sample must not carry: no model name, no machine name or address, no
    absolute local path, no `output_dir`, no claim to be a test. No suite reads this directory, and putting a file
    here is not adding a test input — a fixture a suite depends on lives under `tests/fixture/`. Added 2026-11-16
    to close the operator's request of 2026-11-12 (`TODOS.md` part two item 15); the card is `CHANGELOG.md` T-873.

## 3. How it mounts, and what a change needs to go live

`package.json` declares `dsh.bundle.patch`, so `cordis.patch.yml` is the composition layer.

| Row id | Name | Loads | Waits for |
|---|---|---|---|
| `deepamp-host` | `@<scope>/deepamp-audio` | `lib/index.js` via the `.` export | `webServer`, `shell`, `fs` |
| `tool-deepamp-audio` | `@<scope>/deepamp-audio/tools` | `tools/index.js` via `./tools` | `agents`, `tools`, `systemPrompt`, `audioPlay` |

1. The browser half is not a row. A second row naming the same package would load `lib/index.js` twice
   and throw on duplicate route registration.
2. If the host row is not live, the tool row parks and registers nothing.
3. The tool row is the switch for the agent-facing half. Per-tool choice lives in that row's Config.
4. A patch row naming an `id` and a `config` **replaces** that row's config wholesale; it is not
   deep-merged. Fields it does not name keep their defaults.
5. **A client-only change goes live on a browser refresh. A host-side change needs a harness restart,
   and a restart needs the operator's explicit, per-restart OK — never taken by an agent, and never
   run from inside the session that would be killed.**
   **Ruled 2026-11-16, at the operator's word (CHANGELOG.md T-1019).** The shape that follows:
   a host half is built and tested as soon as it can be, and **no work is scheduled around a restart** — nothing
   is deferred, split, or held because it would need one. When a built-and-green host half is genuinely ready to
   go live, the agent says **RESTART HARNESS NOW**, names plainly what becomes live when the operator presses
   it, and keeps working on everything that does not need it. The press itself stays the operator's, per-restart,
   exactly as before — what changed is only that the agent no longer waits.

## 4. The verbs

Routes are `POST|GET /api/deepamp/<verb>`; rendered audio is served under `/deepamp`. The panel's
browser keys are `deepamp:*`.

1. A read verb sent with the wrong method gets `405 {"ok":false,"error":"method not allowed"}`. The
   method each verb accepts is pinned by `tests/verb_contract.test.cjs`, which reads the client's call
   switch and the host's gates and fails when the two disagree. **That suite is the verb reference: it
   is executable and it cannot drift.** Do not maintain a verb list in a document.
2. A refusal about the *content* of a body answers `200` with `{"ok":false,"error":"…"}` and the reason.
   Whether that should be a 4xx is an open question, not a defect to fix quietly.
3. Engine liveness is `/health`, never `/status` — `/status` blocks while an engine is rendering.
4. `endpoint_models` is **POST-only** and needs `{fn, id}`; a bare `{fn}` is refused. A GET on it is answered `405`
   like any verb sent with the wrong method — the guides that called it a GET were corrected on 2026-11-07,
   and `tests/host.test.cjs` pins the gate. `endpoint_promote {fn,id}` is the one
   set-as-primary verb; since T-1118 an agent reaches it through `audio_registry` promote. Registry ids are a
   global sequence and are never reused, so a number carries no meaning beyond the entry it names.
5. The five agent tools: `audio_render` (take, generate, scene, plan, transcribe, analysis, convert, model_install, load_model, import — convert
   turns a row that already holds audio into a registered voice and asks the same task route the verbs ask; model_install and load_model ask one
   endpoint to install and to load one engine package),
   `audio_status` (lane,
   slots, slot health and models, one job, store, recent), `audio_voices` (list, register, remove,
   modes, measure), `audio_control` (play a row, stop, clear the playlist, arm or disengage the panel's
   auto-generation chain — and since T-1098 host-side row controls too: cancel, abort, halt, halt_lane, retry,
   flag, unflag), and `audio_registry` (add, update, remove, promote — the registry-mutation door: a slot the
   operator has named is registered, a slot's own flags are changed, a slot is taken out, and since T-1118 promote
   makes one of them the primary, displacing the current one). Each is independently
   switchable through the tool row's Config. A sixth row, `audio_debug` — the gated debug group
   (verification ingest, media ops, diagnostic reads) — registers only when the operator declares it
   (`config.debug`, off by default, T-1103), so the five above are the whole of a default install.

## 5. Rules that stop a session doing work twice

1. **The lane is a queue, not a call that returns audio.** A dispatch answers with a job row and its id;
   the audio arrives later. Do not re-ask for a take you already hold an id for, and do not wait for
   audio inside a turn.
2. **No document names a model as the model to use.** A dispatch must name a model, and the plugin
   refuses one the target endpoint's catalog does not list. Read it: `POST endpoint_models {fn,id}` — the verb is a
   POST because it goes and asks that engine and stores what it answered — or the
   engine's own `/v1/models`. This is a rule of this package, not a style preference.
   **What it bars is prescribing a model for a dispatch — not suggesting packages at a setup** (the operator's word of 2026-12-01; CHANGELOG.md T-1019). A setup guide may name a suggested set — by
   role, by the size of the machine that must carry it, with each package's cost, dated — and the node's own catalog
   stays the gate that outranks it. `docs/PROMPT_FIRST_SETUP.md` §5 item 4 is that set. A suggestion there is not a
   choice: a package that node does not offer is skipped and said.
3. **No fleet state in a document, dated or not.** Which slot is `primary`, which is held, what a catalog
   answers, whether a node's unit is running: read it in the session that needs it with
   `endpoint_registry`, `endpoint_health`, `endpoint_models`, `queue_status`. What a guide may carry is a
   rule and a pointer.
4. **Answers are bounded** — 200 entries per list, 200 per answer, 400 characters of text, depth 6. A cut
   answer carries a `bounded` note that says so and tells the reader to ask for one id, one slot, or one
   path. Ask narrowly instead of re-asking broadly. **A bounded answer is a preview, not the text.** A count, a comparison
or a table computed from a preview measures the bound and not the work: a transcription's full text lands in its own file
under the store's transcription directory, and that file is what a comparison reads. Measured the hard way 2026-11-29, when
a voice-set comparison had to be re-run because a 400-character preview had been counted as a transcript.
5. **`audio_control` does not act on the browser by itself.** It hands the action to the panel through
   `audioPlay.ask`, and the panel carries it out only while it is open. An action asked with no panel
   open is reported as held, not done. Since T-1098 the tool also carries host-side row controls (cancel,
   abort, halt, halt_lane, retry, flag, unflag); those act on rows directly through the same verb seam the
   other tools ride and are never held for the panel — the held-for-panel nature is the transport set.
6. **`dispatch_stt` blocks until its job reaches a terminal state.** A short client timeout on a
   transcription is not a failure: the row exists and is running. Fire dispatches in parallel per STT
   endpoint or poll `job_status?job_id=`, and read the transcript from the row.
7. **A placement wait is never a failure, and a refusal is never a failure against the auto-pause
   ceiling.** A queued row carries exactly one current park key: `endpoint_wait | endpoint_slot_wait |
   machine_wait | endpoint_boot_wait | endpoint_pending | batch_order_wait | lane_wait | model_op_wait`. `lane_wait`
   names who paused the lane (`operator` or `auto_pause`). Beside whichever key it carries, a parked row also
   carries `park_reason`: one word from the closed set `endpoint_disabled | machine | slot | lane | batch_order |
   boot | model_op`, written by the gate that parks the row and cleared with the key by the stamp that places it, so a row
   never names a reason it is not in. The word says which kind of wait it is; the key names who or what it waits
   for. `loadState` deliberately never pumps at boot:
   restored rows in a forced-paused lane get their reason at the first pump event. Do not "fix" that.
   `model_op_wait` / `model_op` is the one park outside the pump: a package-install row parked behind the install that
   holds its machine, written and cleared by that row's own starter — never an audio row, which never sees it.
   An engine's `cannot load model …: every loaded model is busy; retry later` answer is a CAPACITY answer about a
   healthy endpoint: the row parks (bounded, on the engine's own guard window) and it spends no brake, no pause and no
   ceiling credit; that park carries `endpoint_slot_wait` with `engine_hold` — the engine's own sentence — because
   there is no plugin row to name as the holder. The engine's `cannot be cancelled` answer is the other case and still
   brakes. Both halves and the measurements are in `docs/FACTS.md`, section "The engine-slot park".

   **Reading a brake, and what lifts one.** An endpoint brake is read through the rows parked behind it: the row carries `endpoint_wait` (`id`, `url`, `held_by`), and when the plugin applied the brake rather than an operator it also carries `paused_by`, with `probing: true` while its one bounded re-check is in flight. Lane and slot reads carry no brake list — a visibility gap measured in the 2026-12-12 regression run (`TODOS.md` item 273, cluster D). A plugin-applied brake lifts when a probe of that endpoint answers online; an operator pause is never touched by probing and lifts only with the operator's resume, and resuming starts parked rows at once through the pump.

8. **Placement.** Default is node-first: a candidate on a machine holding zero of the plugin's running
   jobs is chosen before one on a machine that already holds one; the same-machine second endpoint is the
   secondary option under a soft cap of 2 jobs per machine. `prefer_primary` is a persisted switch,
   default OFF, and it is a re-sort *inside* the free group, never a tier above it. A pin
   (`endpoint_id`) is evaluated alone and never falls back. A pin outranks the switch. A paused, offline
   or unknown primary is never preferred. **One active row per lane per endpoint** (T-1102): the
   endpoint's declared cap bounds its total running rows, and a single lane never stacks two on one
   endpoint — a merged dual-lane slot at declared cap 2 therefore behaves like two cap-1 endpoints.
9. **The capability bar refuses from KNOWN capability only.** What this item states is the lane's runtime behaviour — what the bar refuses, what a dispatch pays, what a cold record answers — and it is not a rule about how code may change: it is never a reason to decline a change, and a change that moves one of these behaviours is ruled on as that behaviour change. An unknown model or an unreadable capability
   page stays permissive; `force:true` steps over the bar and leaves a row note and one override record.
   A bar refusal happens before a row exists: no id spent, nothing counted against any ceiling.
   **A family's record also names which parameters a request MUST carry, and that flag is KNOWN capability
   too** (T-877): a required option the request does not carry is refused by the same bar, on both doors —
   the speech lane and the generated-take lane — and the refusal names the parameter, says which record the
   requirement came from (the engine's, where this side has read one; this plugin's own dated row
   otherwise), and says whether the request carried nothing at all or carried a value this lane cannot
   send. Three things are NOT refusals under this rule, and each is the old behaviour kept: a name this
   plugin supplies itself (from the voice registry, or from its own request field) is not a missing one; a
   record that declares nothing required refuses nothing; and a family this plugin answers from its own
   empirical rows keeps the mechanism it already has. A dispatch pays no capability page read for this
   check — the tasks-lane half reads a record only where one is already held.
   **The shape of a value an option carries is read from that same record (T-885).** A parameter the record
   declares takes what it declares: an enumerated one only its listed values, a switch its yes/no words, a
   number its own bounds, a string any text up to this plugin's 4 000-character ceiling or the record's own
   smaller maximum — line breaks and brackets included. A parameter no record names keeps this lane's own
   grammar, and a capability cache that is cold is a no-answer, not a refusal. The three doors that ask the
   question — the cleaner, the note door, and the bar's own drop-preview — ask it once, through one
   function, and a refusal says which bound the value broke. What a record can do to that ceiling is tighten
   it, never lift it.
   **Where a record comes from (`docs/FACTS.md`, §"What the engine answers per model, and what only its specs carry").** The parameters a model accepts — types, bounds, defaults, enumerated values (a preset row arrives with its values resolved) and **required** flags — are answered **per model by the engine itself**, in the same answer as its model list; that is the source this bar reads. What that answer does **not** carry — the family's `capabilities` map, its category, its tasks and modes, the packages its spec names — comes from **the engine's own served page** (`CHANGELOG.md` T-986), so the record is version-matched to the endpoint it was read from and no copy is kept here. **A page carrying no map is read for its specs and says so; nothing is invented for the missing half.** The read is bounded and is paid **only** by the catalog doors — `endpoint_library`, `models_audit`, the pipeline view, a package load, a package install, and since `CHANGELOG.md` T-1005 the door that lists what one named slot can run (`get_models?fn=&id=`); since `CHANGELOG.md` T-1075 the two voice-discovery doors (`voice_modes`, `refresh_voices`) pay the spec read on their cold path — the params table plus the spec fall-through, both cached, never a per-model fetch — while a warm answer costs no further read. **A dispatch pays it never**, and neither does the lane-wide model list: a gate asks a record already held, a cold record is a no-answer and never a licence, and the refusal says which read is missing. **Since `CHANGELOG.md` T-1143 the cast question is asked NODE-FIRST** (operator ruling on tracker item 343, 2026-12-29: "343 and 344 should be investigated and solved now please"): a positional-cast decision consults the runtime-refusal ledger and the model-s own warm parameter table before the family records do — a substantive per-model read that names no cast channel cannot carry a positional cast, and one that names it carries the cast even where the plugin-s tables are silent (the divergence is then said on the row) — while an engine option or required-parameter refusal on an endpoint is remembered there for a day and never sent again silently. No dispatch pays a page read it did not already pay: the ledger and the warm reads cost nothing, and a cold node read falls through to the family records exactly as before. **One carve-out since `CHANGELOG.md` T-1040**: a clone carrying `reference_text` whose family record is cold pulls the page once, before the payload builds — the reader's own cache, one request per endpoint per TTL, deduped in flight, never a poller — so the T-1034 `reference_text` gate answers from the record instead of dropping a key the engine requires; the measured fault was a clone family that requires the key answering the engine's 500 when the gate dropped it on a cold cache. The pull asks for a family the package census has resolved for that model; where that census cache is cold, a clone carrying `reference_text` reads that slot's census once first so the family resolves and the pull runs (the carve-out extended by `CHANGELOG.md` T-1059; `TODOS.md` item 282 CLOSED 2026-12-20), and the key still drops with its note only where census or record truly names nothing. A cached record, a failed pull, or a record that does not name the key all fall through to the drop-and-note behaviour above, and a dispatch carrying no reference text pays nothing. The bar's own decisions are untouched by the carve-out: a hot family still costs nothing, a cold record is still a no-answer for the bar, and a refusal still happens before a row exists. A local spec directory is **retired** (`CHANGELOG.md` T-1061): the endpoint's own served page is the only source of family records, and no path outside this package is read by default. What a missing record does is narrow the bar; it does not blind it.
10. **Voice modes have one vocabulary**, declared once in the host: `no_voice | preset_speaker |
    clone_sample | voice_design | dialogue_positional`. A family that lists built-in voices needs a name;
    a family that lists none renders on its own voice. `GET voice_modes` answers what a model can serve
    and never refuses an unknown model. **A built-in name list comes from the engine's own rows** — an
    enumerated parameter row arrives with its values resolved, and where the params table is silent, from
    the engine's family spec (`ui.builtin_voices`, `CHANGELOG.md` T-1075) — never from a list kept in this
    package.
11. **`mix_audio` is local ffmpeg**, not an engine job: one pass, no endpoint, no queue slot, no new row.
    The result is a new stem on the bed row. A multi-stem bed is chosen by stem name or by an explicit
    `stem_id`; an ambiguous one is refused with its stem list, never guessed. At most 12 layers, and a layer
    path lies under the plugin's store root — or it is a file the `import_outside_store` declaration allows.
    That is one rule for every door that takes a path since `CHANGELOG.md` T-938 (2026-11-27, at the operator's
    choice quoted in section 6); the `.` / `..` half of it is refused whatever that switch says.
12. **A wedged engine is not a failed engine.** An engine that loses its GPU context can keep answering
    `/health` with `ok` for hours while every model reads `loaded:false`, and a unit that exits
    `Result=success` is not restarted by `Restart=on-failure`. The plugin's answer is the endpoint brake,
    not a watchdog. Only a hand restart of the engine recovers the context. **And that hand may be the
    agent's (operator ruling 2026-11-08; CHANGELOG.md T-1019).** After a wedge,
    and after an update, an agent restarts the node's own unit over ssh on that node and says what it did:
    which unit, on which node, and what the restart cost — a restart drops every loaded model and any
    in-flight job on that machine's lanes, so a run in progress is invalidated by it and the slot is
    re-read (`endpoint_health`, `endpoint_models`) before anything is dispatched against it. **The restart is a privileged action on these units, and the privilege is read on the node, not assumed here:** a plain `systemctl stop|restart` over a non-root ssh session is refused; the sudoers state that answers it is a fact about this fleet and it lives in `LOCALHOSTS.md` of this package, which git
    does not track, and not in this repository — the form that works is
    `sudo systemctl restart <unit>`. **And one clarification: nothing about
    USING this plugin needs a privileged account on a remote — the lane is plain HTTP. A privileged action appears only
    where an agent installs or updates an endpoint: a build, a unit or config edit, a restart of a unit.** A refused `systemctl` is not a
    stopped engine: check the unit state after asking, because a build can run beside a server that was never stopped. What the ruling does **not** change: the local rule stands — nothing here starts a **local** audio server or downloads a model, and a restart
    of a remote is never a substitute for a remote that is gone; if it does not answer after the restart,
    report it. An operator hold on a slot is still the operator's: restarting a held slot's unit does not
    release the hold, and the order for that lane stays "start the unit, then release the slot". The
    harness-restart rule of section 3 is untouched — that one is about this session's own process and needs
    its own per-restart OK. **Restated and widened 2026-11-12 (CHANGELOG.md T-1019).** The permission is unconditional for a remote audio.cpp unit **that is not in use** — no row
    running on it, no batch or scene in progress on that machine, nothing the operator is mid-way through. A
    session does not ask for it again at each update or each build. What the permission does not buy is
    interrupting work in progress: when a unit is in use, the restart is asked for. What it always carries is the
    rest of this item — name the unit and the node, say what the restart cost, and re-read `endpoint_health` and
    `endpoint_models` before anything is dispatched against it. **Widened again 2026-12-15 (operator's word, verbatim: "a - always feel free to control the remote audio.cpp service units for debugging during coding fixes!"):** during coding fixes and debugging, control of a remote node's audio.cpp units — restarts included — is unconditional; the ask-when-in-use clause yields to the debug session's own work. The rest of this item still stands, and item 20's hold on a machine the operator is using is untouched.
13. `scene_guard` is the switch that turns a scene or episode render into an ask rather than an agent decision. It is a
    `tools/pre-execute` gate for those kinds only; everything else passes through. **It is OFF by default since
    `CHANGELOG.md` T-903 (2026-11-20, at the operator's word): a scene the operator named is already their decision, and
    the ask duplicated it.** A row that wants the ask declares `config: { scene_guard: true }` on the tool row. The gate
    itself is unchanged, and the rule it stands for — a scene is never re-rendered without the operator saying so — is
    unchanged too: what moved is that naming the scene and the model is the saying-so.
14. **Isolating a voice is an offered step, not a stage of cloning** (operator ruling 2026-11-09; CHANGELOG.md T-1019 — the shape chosen: agent practice only, **off unless asked**). The plugin has no isolation step and needs none —
    `save_voice` normalizes the sample and takes `reference_text` from the transcription lane, and that half is already
    optional (`transcribe:false` with a `ref_text` given). What was not optional was the agent's own pipeline. The
    expensive part of this lane is a separation pass: measured 2026-11-09 on one CPU slot, same source, one separator at
    ~2.5x realtime and another at ~20x (names, lengths and numbers: `docs/MODELS_TEST_MATRIX.csv` and
    `docs/FACTS.md`, "The separation pass and the request wall" — this file carries the ratio, not the models). So: a source that is already one clean voice is
    registered as it is, and nothing is paid for isolation. It is asked for when the source is known to carry music or
    more than one speaker, it is then done on the **shortest clip that holds the voice** — a `diar_to_chunks`
    sentence-aligned clip, not the window (asked on 2026-11-09, closed by this item) — and it lands as its own named row,
    never inside the registration. A session that skips it says it skipped it.
15. **Build hygiene on the nodes (operator ruling 2026-11-11; CHANGELOG.md T-1019).** A superseded engine build — an old `build/<tree>` or a
    `prev_<commit>` rollback binary — is **deleted** once a newer build is running and verified on that node. The
    habit of moving stale things into an `OLD_ignore/` trash instead of deleting them does **not** extend to node build artifacts, and copying
    them to the shared model store is not a way of keeping them either: **a move inside one filesystem frees nothing** (measured: the same free space before and after, `docs/ENGINE_OPS.md`). The order is: build in the
    existing tree, restart the unit, verify health and catalog, re-read the slot, **then** clear the superseded build.
    **A node commonly runs more than one unit — a speech unit and a transcription unit on one binary — so an
    update is not done until EVERY unit of that node has been restarted and every slot on it re-read: leaving one
    unit up means it keeps running the old binary beside the new one, and a config key is per unit too, so a key
    wanted for both lanes needs the edit and the restart on each (ruled 2026-11-29; CHANGELOG.md T-1019).**
    What is worth keeping is the code and not the binaries — a small code-only archive of this package plus the
    index files of the tree it was made in, written to that tree's own backup location (this machine's path for it is named in `LOCALHOSTS.md`). **And nothing a node holds is ever archived here (operator's word 2026-11-12; CHANGELOG.md T-1019).** A node's source is its own git checkout and its
    version is read from it — `git describe` on that checkout answers what it is, and a slot's own health and model
    reads answer what is running. No engine build tree, no binary and no copy of a node's checkout goes into a
    backup or onto the shared store. What is archived is this package's own code, locally, as above. **And a rebuild of a node's engine keeps the model-manager build flag on** (measured 2026-11-29, `docs/PROMPT_FIRST_SETUP.md`
"Installing model packages through the engine's own door"). A binary built without it serves no package install door, and a
server config that then sets its model-management key makes the unit exit and crash-loop until the config is restored. So a
build that drops the flag quietly removes a door a later session will assume is there, and the check before either change is
the endpoint's own `/health`, which answers `ui_management` and `ui`. A config copy before the key is what makes a config edit
one command to undo; **previous binaries are NOT kept on the nodes** (operator word 2026-12-29, verbatim: "we do not want to keep any
build backups ON the nodes!") — an update keeps only the regenerable tree plus its git state, and rollback after a failed update is
`git checkout` of the old stamp plus a rebuild: disk headroom outranks an instant-binary undo.
16. **The auto-generation chain is the panel's; the host relays what the panel says about it.** The panel presses
    its own generator when a take of its own finishes, and nothing in `lib/index.js` runs a chain. The panel reports
    its chain state to the host, the host holds that report **in memory**, and answers it beside the reads a caller
    already makes — `auto_gen` in `queue_status` and `playlist_list`, and `auto_started` on a row the live report
    names. Nothing of it is persisted, and when no panel has reported recently the answer says **unknown** rather
    than off: a closed panel and a disengaged chain look identical from this side, and choosing between them would
    be the plugin inventing a state. Arming it is the person's press on the panel, or the agent's through
    `audio_control {what:"auto_gen", mode:"on"}`, held for the panel like every other browser request. Do not "fix"
    the missing host-side record — that absence is the design.
17. **A generated take that names no length is filled from the model's own record.** At the moment the row's
   options reach the engine — the first point where the node is known, so the record read is that node's — a
   `gen` row carrying no length takes the number that node's capability record declares as that parameter's
   default. The row names the fill and which record it came from, the lane log carries one record per fill, and
   the panel needs no change to show it: the number lands in the row's own options. The record spells the
   parameter `duration_sec` (measured in captured engine pages until they left the tree — T-1134); the wire now carries the
   record's own `duration_sec` (T-1076, the operator ruled the non-legacy variants), renamed at the wire from a
   caller's legacy `duration_seconds`, and only one spelling is ever sent, because the engine throws when two
   spellings of one knob disagree. **Nothing is filled, and each of these is the old behaviour kept, not a new refusal:** a
   caller that named a length under either spelling (a person's number outranks a record's); a record that is
   unreadable or declares no entry for that parameter; a default that is zero, negative or not a number — a
   non-positive `duration_sec` is the engine's own planner choosing, and a planner is not a length; a family
   whose option gate already refuses the key (controlfoley, `OPTION_DENY`); a declared default above the
   generation ceiling, which is **not** bent into the ceiling — the row says why it carries no length. **The
   ceiling gates a number a CALLER asked for; a record's default is not one, and the fill never walks through
   that gate.** The panel's two prefill numbers are browser-side and the host half holds no copy of them, so
   the fill has no plugin default and no family-name guess to fall back on: no record, no claim. **A length a
   caller names arrives as `options.duration_seconds`** — from the panel's duration field, from `audio_render`'s
   `generate` kind (T-839), or from a direct verb call — and a named length is never replaced by a fill. **A length named at the
   verb-body top level is adopted into options before the gates read it** (T-1101): nested wins when
   both spellings are present, and the row says which spelling was adopted or ignored. The
   card is `CHANGELOG.md` T-837, and the tool half of it is `CHANGELOG.md` T-839.
18. **The side a preset carries is read off its folder, and the model a preset carries is the model it was run
   with.** Two records, both read from what happened, and no third source. A prompt that came from a preset under
   `texts/presets/<folder>/` names its side — `music`, `sfx` or `tts` — and the plugin reads that off the path, the
   same reading the panel's picker makes; a prompt typed into a field carries no side, and nothing is invented for
   it. A run records the pairing: the preset, the model that row ran on, and the time, reported back on the same
   listing that offered the preset (`used_model` / `used_side` on a `batch_text_list` entry). **Why this is not done
   by naming a model per side: no engine record names a side.** Two generator models on one slot were measured on
   the same family and the same task (`gen`), so a capability read cannot tell an effect generator from a music
   generator and a name-based guess is barred (item 3 above). What a folder a person chose IS a record of, is what
   they meant. Three consequences a session must not "improve": a pick may move the generator selection to the model
   its preset was recorded with, and it says it moved or says why nothing moved (a model the live lists no longer
   carry names itself as stale and nothing moves); a row that carries the `sfx` side is never a side a crossfade
   moves, at any length, while the length floor of T-838 stays the answer for a row nobody claimed a side for; a
   reference that is not a preset path is dropped and said on the row, and the dispatch still runs. The pairing is
   keyed by preset and not by run, bounded, and persisted with the rows. The card is `CHANGELOG.md` T-841; the
   ruling it implements is `TODOS.md` items 27 and 28.
19. **A hover is three short clauses, and a log line is one line.** A hover says what the control is, what the press
   would do, and which state decides it — in that order, and nothing else. What a dispatch checks before it acts,
   what a refusal lists, and the ways a chain can stop itself belong to the row or the line that answers, which is
   where a person actually reads them; a hover that recites them is a wall nobody reads. The same holds for a log
   record: one line naming the event and the fields a reader needs, never a serialized state object. The measure is
   executable — `tests/tooltips.test.cjs` reads every hover the panel and the player window hand out, prints the
   list, and refuses a change that adds to it — so brevity is checked, not asked for again.

20. **A held or disabled slot takes its machine with it — ask before using that machine (operator ruling 2026-11-15; CHANGELOG.md T-1019 — the sentence names the machine, and that name is in `LOCALHOSTS.md` §2).** A slot the operator
    holds is off the lane because of something no read from this side can see: the hardware behind it is doing other
    work. So the hold covers the **machine**, not only the dispatch. Nothing is sent to that slot, and nothing is
    compiled, built, benchmarked or measured on that machine either, until the operator says so for that machine — a
    build is CPU work and it competes with whatever that box is already doing. What is always allowed without asking is
    a read: `endpoint_health`, `endpoint_models`, and a read-only `git` / `systemctl show` / `ps` look over ssh. Item
    12's restart permission is not widened by this item and does not widen it — that one is a permission to restart a
    unit **that is not in use**, and a held node is a machine the operator is using for something else. The local
    reason for this particular hold is written in `LOCALHOSTS.md` §2. The hold is a standing choice, not an open question — the tracker line that used to carry its history (`TODOS.md` part one item 39) was dropped 2026-12-06, `CHANGELOG.md` T-1011.

21. **The engine's resource knobs are the agent's to set — one service serving both lanes carries 2+ loaded models at once; idle unload stays on (operator rulings 2026-11-15 and 2026-12-23; CHANGELOG.md T-1019, TODOS.md part one item 326).** The "keep `max_loaded_models` at 1" half of the 2026-11-15 ruling is **DEPRECATED** (2026-12-23, at the operator's word — the verbatim words live in the tracker line): the fleet shape is one service serving both lanes (item 306 / T-1102), and one service must hold models for both lanes at the same time. The standing value is **`max_loaded_models 2`**, with at most one TTS and one STT lane per endpoint; a named node exception exists where `LOCALHOSTS.md` says so (today: the lane's primary CPU node carries a one-time higher value because its host is shared with another project). What the deprecation does NOT touch: idle unload stays ON — the fleet value is **`idle_unload_ms 1800000` — thirty minutes** (the operator's word; CHANGELOG.md T-1019), and what is applied per node is read on that node, not carried in a document. The mechanism is not carried here: what each knob does, the cold-load cost, the `unload_all_models` verb, the package-load resolver and the model-list bound live in `docs/FACTS.md` ("How a node notices a model file changed, and what the engine's load and unload knobs do"), `docs/ENGINE_OPS.md` and `docs/VERBS.md`. Before reporting a knob as unset, read the node in both places — its server JSON **and** `systemctl cat <unit>` **and** the live process cmdline — because the keys sit in different places per node on this fleet, and a drop-in edit needs `sudo systemctl daemon-reload` before a restart sees it. The restart that applies a change is item 12's: unconditional when the unit is not in use, asked for when it is. The next card id is read from `CHANGELOG.md` — its newest card — not carried here.

## 6. Configuration

Precedence for anything this plugin can be told from more than one place:
**environment > declared Config > the value the state file carries > the built-in default.** A declared
value outranks a persisted one on purpose: the patch file is the operator saying what this plugin runs
with. A key held by the environment or the Config is never written into the state file, and what the
state file already carried for it is preserved verbatim — removing a Config line returns the state the
plugin was actually given. Nothing in the code trusts a declared value before revalidating it: a value out
of range is refused and named in the boot audit, and a key the Config does not declare is carried through
unchanged but **named** there, so a typo in a patch file shows up instead of vanishing. A key this plugin has
**retired** is named as `retired` there rather than as an unknown: it does nothing here, and saying so is the
point (`CHANGELOG.md` T-1061).

| Field | Type | Range / values | What it is |
|---|---|---|---|
| `store_dir` | string, absolute | — | Root of the plugin store: `tts`, `stt`, `voices`, the state file. Env `DEEPAMP_STORE_DIR`. |
| `ytdlp_path` | string, absolute | empty leaves capture unavailable | The yt-dlp binary the media-capture lane uses. Env `DEEPAMP_YTDLP_PATH`. |
| `tts_dir` | string, absolute | — | Where rendered audio is written, inside the write policy the render route enforces. |
| `job_timeout_sec` | number | 30 … 7200 | Seconds a single engine request may run; the range was widened from 3600 on 2026-11-16 (`CHANGELOG.md` T-876 — the operator's ruling words are in that card). The **default is still 3600**, and what the lane runs on is read with `GET job_timeout`, never carried here. Since T-912 (2026-11-23) an engine request runs with no deadline from the harness shell executor and this plugin's own wall — re-armed against the time actually left rather than trusted once, with a cancel the row already carries chained into it — so the whole range is payable on any profile and no profile setting has to be raised. Short calls (probes, model loads, the ffmpeg legs) keep the executor's deadline, safely under its documented default clamp of 600 000 ms; the capture download asks 900 000 ms and since T-930 follows the engine-request rule at the 900 s asked for. **A wall on the call is not a wall on the work**: cutting the HTTP call does not stop the engine generating or free the model slot (`docs/FACTS.md`, "The engine-slot park"). |
| `generation_ceiling_s` | number | 0 … 3600 | Longest take the plugin will ask an engine for. `0` is no ceiling. |
| `perf_log` | boolean | — | Whether the plugin writes its own performance log. |
| `import_outside_store` | boolean | — | Whether a file that lives outside the store may be used. Named for its original reach (an import); **since `CHANGELOG.md` T-938 (2026-11-27, at the operator's choice on which roots a path may name: "The store, plus a file the declared Config allowed") it is the one switch every door that takes a path asks** when that path lies outside the roots this plugin owns — a mix layer, a resample source, a remux audio track, a video to re-dub. What declaring it accepts is stated here because it is not obvious: a write may then land outside the store too, since a remux writes beside its video and a resample copy beside its source. It never makes a `.` or `..` segment acceptable — that half is refused whatever the switch says. |
| `takes_limit.mode` | string | `off` \| `limit` \| `auto_delete` | How the take-size cap behaves. |
| `takes_limit.max_bytes` | number | 1 MiB … 1 TiB | The byte line for that mode. |
| `stt_feed.rate` | number \| string | `"source"`, or 8000 … 48000 (nine values) | Sample rate the lane is fed at. `"source"` feeds the file's own rate — the shipped default. |
| `stt_feed.channels` | string | `mono` \| `source` | Channel rule for that lane. `"source"` keeps the file's own channels — the shipped default. |
| `allowed_origins` | string array | bare `host` or `host:port` authorities, or the single value `*`; an empty list is **not** a declaration | **A security setting: which pages may drive the lane.** By default the lane answers only the origin it is answering; this names others. Added 2026-11-27 (`CHANGELOG.md` T-935, `TODOS.md` part one item 126). |

**The transcription feed default is the source's own shape — `source / source`, no processing — on the operator's ruling of 2026-12-11 (`CHANGELOG.md` T-1037; the ruling words are in that card).** The shape is rate + channels; the old `mode` key and the `stereo` channel value are retired — a POST carrying mode is refused in words naming the replacement, and a persisted old-format state maps to the shipped default when restored. The default moved after the 2026-12-11 rate campaign: 156 legs across two nodes, every model answered a full transcript at every rate except one, which answered empty at 22050 and 24000 Hz for one sample; the numbers, and the closure of the open 300 s question on 2026-12-15 (a 305.6 s feed answered in full, no truncation), are in `docs/FACTS.md` and T-1064. The empty-answer error now hints at this setting for that model, and if more errors turn up at source/source the issue is revisited. The T-163 forced-.wav rule survives the shape: a path curl cannot feed is still transcoded, at the source rate. A session that has a safety reason to lower the shape says so and lowers it (`GET|POST stt_feed`, nine rates). **A bounded answer preview is not a transcript** (§5 item 4). The diar lane is not covered by this setting at all: 16 kHz mono always — the diarisation model rejects any other rate, measured live 2026-12-11.

**The origin door is a security setting, so the operator declares it and nothing else opens it.** By default the lane answers only the origin it is already answering: a request carrying an `Origin` other than the address it was addressed to is refused at the API prefix (`CHANGELOG.md` T-931) and — since `CHANGELOG.md` T-1018 — at the serve route as well. `allowed_origins` widens that with named authorities, or `*` for every page. The shape is the harness's own and the whole reading is in `docs/FACTS.md`. Three consequences follow from the kind of setting it is: an entry that is not a bare authority in canonical form **refuses the whole list** and is named verbatim in the boot audit, because a half-applied allow-list is a door nobody intended; a port-less entry answers that host on any port, and an entry that names a port answers that authority only; and the policy is **read** (`GET origin_policy`) and **changed** only through the door that asks for a confirm word (`POST origin_policy {allowed, confirm}`), which the panel offers as a marked Settings press (`CHANGELOG.md` T-969, T-971). The widening is a person's decision, never something a page does to itself quietly. Two things it is **not**: it is not authentication (a caller that sends no `Origin` is not gated at all), and it is not the Host question — a separate fence the lane has had since `CHANGELOG.md` T-983, which refuses a `Host` that is neither loopback nor the address the lane was addressed as, records the refusal, and answers an admitted origin its `OPTIONS` preflight. Whether a browser can reach this host **at all** is not this plugin's knob either: it is the webserver's own `host` Config (`docs/FACTS.md`, the same section).

One knob is not a Config field: the per-machine job cap. It is a persisted Settings switch
(`limit_one_per_host`) overridable by `DEEPAMP_MAX_JOBS_PER_HOST` (1 … 8), and the environment
outranks the switch. The environment is offered for the two path fields only, never for policy knobs.

The environment keys are named with the package. They carried `AUDIO_PLAY_*` names until 2026-11-07, when the
operator ruled the rename ("Rename the env keys to DEEPAMP_* too"); the old names are still read, **after** the
new one, for a dated transition, and the boot audit names which key actually answered. The same applies to
`DEEPAMP_LOW_SPACE_BYTES` (the storage warning threshold, not a Config field either) and to `DEEPAMP_API` in
`scripts/`. Nothing about the precedence changed.

## 7. Where state lives

1. The plugin store under `store_dir`: rendered audio, transcriptions, voices, the state file. The default
   is `<home>/.dsh/deepamp-audio`. It was `<home>/.dsh/audio-play` until 2026-11-07, when the operator ruled
   the full conversion (the ruling words and their dates are in `CHANGELOG.md`, T-742; this machine's path is
   in `LOCALHOSTS.md`). The move was a rename of the directory plus a rewrite of the paths the state file
   carries (298 literals); nothing was copied and nothing was deleted. A store root is a **data location**,
   not a package name: it is resolved at boot (environment, then Config, then this default) and a Config
   line must give an absolute path, because `~` is not expanded and a relative root would mean a different
   store depending on who asked.
2. The state file holds only what this plugin's own verbs were asked to change. It is not a copy of the
   Config.
3. The panel keeps its settings in the browser under `deepamp:*`. They belong to the browser, not to the
   store. The one-time carry from `audio-play:*` is `carryOldSettings718` in `lib/client.js`: it runs
   once, moves a value only where the new key is still empty, and records that it ran.
4. The panel's CSS class names were deliberately not renamed: three suites key on them, and a class name
   is not a user-visible word.

## 8. Working in this package

1. **Take a copy before you change a file**, into `scratch/` of this package, and name it after the file
   and the change. If a copy was not taken before a change, say that — do not rebuild one from a backup
   and call it the pre-change copy.
   **Two shapes where one copy at the start is not enough (ruled 2026-11-29).** A call that rewrites a file
   *wholesale* — a write, a generator, a formatter, a `sed` over a glob — gets a fresh snapshot immediately
   before that call, because the copy from the start of the session is older than everything good that happened
   since. And a file worked on for a while is re-snapshotted at every **green checkpoint** (a passing suite, a
   successful build), so the newest copy is always the newest working state and not the oldest one.
2. **Test logs and dumps go to `deepamp-audio/scratch/`** (operator ruling 2026-11-06: no test output
   into the old working tree). Nothing in `tests/` writes outside the package unless an environment
   variable names a path.
3. **Group work by code region, not by ticket number.** One chunk is one region of one file. Anchor-first
   briefs: exact `file:line` ranges, and read only those ranges.
4. **Host chunks under ~200 lines are done in the session**; delegate only large or multi-file work, and
   put a tool-call ceiling, "run only the affected suite" and a report length in the brief. While the
   fleet carries one GPU slot in play, no subagent is used in audio work at all.
5. **Never delete or weaken an assertion.** Re-express it with a dated `(T-NNN contract change)` note that
   says which ruling moved it and quotes the operator's words. A test that no longer matches the design is
   re-cut, not dropped.
6. An assertion cap of 8-12 new assertions for plumbing; heavy assertion sets only for behaviour
   contracts. Repro scripts stay out of the `*.test.cjs` glob.
7. Batch host chunks, then one restart; batch UI chunks into one client pass at the end.
8. Card identifiers and quoted operator text belong in `CHANGELOG.md` and in the tracker, not in the
   sources. Reasoning lives in the comment above the code it explains.
   **A source comment is short, and it carries no quotation.** One or two sentences naming what the code guards and
   which dated card it came from (`T-NNN`) is the whole shape. No operator sentence, no machine name, no account,
   no port, no absolute path — item 10 is that rule, and a general form such as `<home>/.dsh/deepamp-audio` is the
   only path shape a source may name. Ruled 2026-11-28, at the operator's word: "While you are updating and fixing
   comments during coding, please keep em more brief and short in general with local/private info exclusion rules
   and no quotes of the operator -> apply globally while working on the code".
   **What it reaches is the comment a session writes or touches, not the whole file.** A quotation sitting in code
   nobody is editing stays put: rewriting hundreds of comment lines for style buries the change that mattered. When
   a comment is touched it is shortened to the rule, and the sentence it carried stays where it already lives — in
   `CHANGELOG.md` or the tracker, which is where item 8 already sends it. A count, a route list or a capability
   set stated in a comment names the tag it was measured at; a bare number written as though it were current is the
   drift `TODOS.md` part one item 146 hunts.
9. A changelog card is short: the ruling, the measured before and after, the state word. Development
   history and superseded intermediate notes do not travel.
10. **Private data is not tracked inside this repository (the operator's rule of 2026-11-15).** An account
    handle, a home directory or an absolute local path, a machine name or address, a local task id, a
    credential state, a backup location or a disk measurement, **and a person's utterance — a voice
    sample's transcript** (2026-12-06) does not belong in a tracked file of this
    package. **The place for them is `LOCALHOSTS.md`, which this package's `.gitignore` names**: git never
    tracks it, and it carries the machine names, this machine's paths, the account handle and the ids. A repository document carries the **role word** ("the primary slot", "a CPU node") and
    a pointer to that file, and where a path must be named it is named in its general form
    (`<home>/.dsh/deepamp-audio`). This section **is** the rule — there is no wider guide that states it, and the
    facts the rule moved out of the tracked tree are in `LOCALHOSTS.md`; the pass over the records written before the rule is
    `TODOS.md` part one item 38.
11. **A commit is shown in chat in the exact words it was written in** (the operator's rule of 2026-11-27; CHANGELOG.md T-1019).
    The subject line and the body, quoted as committed — not summarised, not paraphrased, not reduced to the hash.
    The message itself follows the rule above: it names what changed across the codebase, never a card count. The
    operator reads the wording in the session, not only out of `git log` afterwards.
    **A commit message is short: brief facts, no prose (operator ruling 2026-11-29; CHANGELOG.md T-1019).** A subject line and a few lines of what
    changed — no narrative, no restating the reason at length.

12. **An agent never pushes.** A commit is the end of the agent's half of the work: no `git push`, and no asking whether to push —
    the operator pushes, when they choose to (ruled 2026-11-28; CHANGELOG.md T-1019). Nothing in a plan waits on a push, and the count of unpushed commits is not a thing to report as owed.

13. **Nothing is restored without the operator's word (ruled 2026-11-29; CHANGELOG.md T-1019).** A `git checkout` / `git restore` over a working file, a `git pull` that would move working-tree
    state, a `git stash`, and any copy back out of `scratch/` are asked for first and named exactly — which
    command, on which files, losing what. **Destructive git is never run without the operator's explicit authorization
    in the moment it is used (operator word 2026-12-12, verbatim: "YOU MUST NOT USE destructive GIT without user auth") —
    `checkout --`, `restore`, `reset`, `clean`, `stash` and any pull that moves working-tree state are all inside it,
    and naming a command in a plan is not authorization.** What is always allowed is the read: `git status`, `git diff`, `git log`,
    `git stash list`, and reading a `scratch/` copy to compare. A file that comes back damaged is reported as
    damaged, with the reads that show its state, and the choice of what to restore and from where stays the
    operator's. Item 1's rule is the same shape from the other side: a session never reconstructs a file from
    memory or from an old copy and presents it as the pre-change state.
14. **A new face is confirmed by the operator before it is committed (ruled 2026-11-29; CHANGELOG.md T-1019).** A change the operator SEES in the panel — a row, a column, a control — is built, then the operator is
    asked to look at it (a browser refresh, or a rendered picture when no browser is in reach), and the commit follows
    the answer. A suite that renders the shape is not the confirmation; it is what keeps the confirmed shape from
    drifting afterwards. When the answer changes the shape, the assertion written for the first shape is re-cut with a
    dated note (item 5), never dropped.
15. **A take that looks fine is not proof it is speech — transcribe it.** A row can be `ok` with a plausible
    duration and size and still be silence or garbage (measured 2026-12-02: ok, 5.28 s, 226 604 bytes, every
    sample zero, transcription 0 words). The objective check is a transcription word count; levels catch silence
    but not garbage. Promoted from `TODOS.md` item 212.
16. **Long-running jobs run as background jobs; the waiting time is worked.** A node build, a full-suite matrix, an
    engine campaign — anything measured in minutes — starts as a background job (the shell tool's own background flag)
    and is never held as a blocking call while payable work exists. The turn that started it keeps doing: docs and
    cards, tracker lines, the next region of code, or a report to the operator naming the job id. A finished job is
    collected at its completion notice; a blocking wait is for when nothing else is payable and the answer is
    genuinely needed now. (Operator instruction, 2026-12-12, verbatim: "do not get stuck in such long running bash
    jobs, do those as background jobs and do update your docs while those run instead of waiting for those or do
    something else useful or return to the user but try to optimise time usage during long running jobs globbaly,
    update as your instruction somewhere".) **A suite run is inside this rule by the operator's repeat of 2026-12-12:**
    `npm test` and every single-suite run — the host suite measures minutes — start as a background job writing its
    log under `scratch/`, read by their exit code at the completion notice, never by a blocking wait; the turn that
    started one keeps working — docs, cards, tracker lines, the next region of code — instead of holding it.

## 9. Tests

**A coding pass starts at `docs/PROMPT_CODING.md`** — the commands, what a green run does and does not say, and the
read order. The rules below are the authority; that file is the doorway, and it points here rather than copying this.

`npm test` runs 25 suites (26 until `CHANGELOG.md` T-1092). They are static-and-mock: no engine is called, no audio is rendered, no server
is started, and no test writes into a real store. Every suite resolves the file it tests as
`path.join(__dirname, '..', 'lib', …)`, so the suites test the tree they are in.

1. Three files outside `tests/` are read with a real `readFileSync` and are part of the package: `docs/MODELS_TABLE.md`,
   `docs/MODEL_PROVENANCE.md`, and `docs/VERBS.md` — `tests/verb_contract.test.cjs` compares that file's table rows
   against the routes it reads out of the host and fails when the two disagree (`CHANGELOG.md` T-893; this line said
   TWO until the pre-freeze sanity pass, `CHANGELOG.md` T-900). The two captured engine pages the host suite reads
   lived inside the tests tree at `tests/fixture/…` since 2026-11-12 (T-816) — they left on 2026-12-26
   (`CHANGELOG.md` T-1134, operator ruling: "we want to drop those"); the suite builds its capability pages
   synthetically now. A copy that leaves any of the three out fails. Editing those `docs/` records is a
   code-adjacent change.
2. One assertion reads a real chapter file from another project, inside a `try`; when it is not there the
   suite prints that it was skipped, not passed.
3. `tests/react_shim.cjs` is the React stand-in the client suites render against. A fixture, not a
   dependency.
4. `tests/tooltips.test.cjs` reads every hover the panel and the player window hand out, prints the list with its
   lengths, and carries one assertion: the count of hovers over 3 lines and the length of the longest one may not
   rise above the numbers measured 2026-11-14. The list itself is a measure, not a failure; the ratchet is the check.
5. Never start testing without an explicit request. Never create synthetic test audio. Never overwrite
   prior results.
6. **A suite run is read by its exit code, never by its tail.** `npm test | tail` answers with the *tail's* exit
   code, so a red suite hides there; read the code, or read every `=== N pass, M fail` line. Measured 2026-11-30,
   when a suite that had been red since `CHANGELOG.md` T-947 was found this way.

## 10. The document map

The full map of every file in and beside the package, and what each is authoritative for, is
**`docs/DOCUMENT_MAP.md`** (moved out 2026-12-05). Short form: `README.md` is what a
person sees first and is the operator's file; this file carries the rules;
`CHANGELOG.md` is the history and where a cited `T-` id resolves; `docs/FACTS.md` is the measured record;
`docs/VERBS.md` is pinned by `tests/verb_contract.test.cjs`; `docs/DETAILS_*.md` are the panel-section guides;
`TODOS.md` and `LOCALHOSTS.md` are the gitignored local half.

## 11. Settled — do not re-litigate

1. Prefer-primary is a re-sort inside the free group, never a tier above it. Both alternatives were
   measured and rejected, and the assertion counts that proved it are stated in `docs/FACTS.md`. The archive those lines pointed at was never carried into this package (`docs/ENGINE_OPS.md`).
2. A capability bar that refuses from known capability, overrides with `force:true`, and stays permissive
   on unknown.
3. The endpoint brake pauses the endpoint a failing row ran on; the lane pauses only when no endpoint is
   left or a ceiling is crossed outright. A busy streak still pauses the lane — that is a decision.
4. The queue pump walks queued rows oldest-first, parks what it cannot start, and continues. A parked row
   never blocks a different endpoint.
5. Multi-speaker dialogue on the Vulkan card is not usable; single-voice on that card is. A frame budget
   bounds output length, not what the path loads, so it is not a fix for a wedge.
6. Separation models want 44 100 Hz input; feeding them a 24 kHz render fails after the model is already
   loaded. Voice reference samples are homogeneous in this registry, so sample-rate mismatch is not a
   garble explanation.
7. The plugin reads a model's quant for provenance and never gates on it.
8. **A preset control is ONE control, drawn once and mounted by every form that carries one.** The row that loads a
   preset, the name to save it under, the save doors and the clear door are one drawing shared by the music / sfx
   form and the voice form; a per-form copy of that row is the drift this rule exists to prevent, and "uniform
   across the different engine types" is the operator's word for it (2026-11-13). Two corollaries were ruled in the same breath — **one load field**, and **all kinds offered in every form**; both are decisions, not oversights (`docs/ENGINE_OPS.md`, `CHANGELOG.md` T-830).
   **One named exception: the player window's quick music line offers the music side, and only the music side.** It drives the same picker and dispatch as the form, so it is not a second copy of the preset row; its list is the music folder only. The finding, the ruling that named the line an exception rather than widening the rule, and the card are in `docs/ENGINE_OPS.md` (`CHANGELOG.md` T-847).
9. Fleet state, addresses, ports and model choices are read, never carried. The details behind 1-8, with
   their dates and measurements, are in `docs/FACTS.md`.
