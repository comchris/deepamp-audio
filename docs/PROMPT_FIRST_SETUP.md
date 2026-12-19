# PROMPT_FIRST_SETUP — for a session that is setting this plugin up for the first time

This file is the doorway for a **first setup**: a plugin that has just been mounted, or a machine whose
audio lane has just been wired, or a person who has just installed this package and has heard nothing from
it yet. It is the sibling of `PROMPT_CODING.md` (a pass that changes the code) and `PROMPT_DOC_UPDATE.md`
(a pass that updates the documents). A session pointed here is here to **prove the lane works, in the order
a person would notice it**, and to report what it found.

## 1. Read order for a first setup

1. `AGENTS.md` (**package-local**, in the installed copy) — section 3 (how the plugin mounts and what a
   change needs to go live), section 4 (the verbs), section 5 (the rules that stop a session doing work twice).
   One thing it points at is **not** in the package and is not meant to be: `LOCALHOSTS.md` carries one
   machine's names, paths and ids and is gitignored on purpose. An installing session does not go looking for
   one that is not there — but if a local `LOCALHOSTS.md` **does** exist on this machine, read it, and if not,
   ask the operator which machine is kept off the lane. The package-local equivalent is `GET endpoint_registry`,
   which names this machine's slots.
2. **There is no guide above this package.** Item 1 is the only guide an installing session reads, and the
   read order below is the whole of what this procedure depends on. What a setup could ever want from a wider
   file — which machine the operator keeps off the lane — is a decision, so it is **asked of the person in front
   of you**, never inferred from a file you do not have.
3. `docs/FACTS.md`, section "What a fresh install of this package actually gets" — what a new install has
   and does not have. Read it before anything is dispatched, so nothing here is a surprise.
4. This file — the procedure and the three test creations.
5. `docs/PROMPT_CODING.md` only if the setup turns into a code change.

**Installing this package is not a harness restart.** A bundle installed or enabled through the plugin manager
is applied to the live profile and the panel comes up with it; the restart sentence in `AGENTS.md` §3 is about a
**host-half code change already sitting in the tree** — the file `lib/index.js` is loaded when the harness boots,
so a changed tree needs the operator to restart, which is a different situation from an install and is never a
reason to restart a machine that only installed the package.

**One host requirement, and it is not the engine's:** the machine running the plugin needs `ffmpeg`, and
`ffprobe` where a file is read. Voice samples are normalized there, formats are converted there, and a bed is
mixed there — none of that is an engine job (`AGENTS.md` 5.11). Where that is missing the row says so plainly
(`ffmpeg is not found on the host running this plugin`); an engine that renders perfectly next to a host without
ffmpeg still cannot register a voice.

## 2. What to read before you dispatch anything

Nothing in this file names an address or a port, and nothing you write about the setup should either. Every
one of those is read in the session that needs it. **One thing this file does name: the packages it suggests for a
setup, by role and by machine size, with what each costs and when it was measured — §5 item 4, and §7 item 1 is the
rule that keeps it a suggestion.** What is never chosen from a document is the model a dispatch names: that is always
read from the slot (§2 item 3, `AGENTS.md` 5.2):

1. `GET endpoint_registry?fn=tts` and `?fn=stt` — what slots exist, which are enabled, which the operator
   is holding.
2. `POST endpoint_health {fn,id}` — whether a slot answers. Liveness is `/health`, never `/status`. Its answer
   carries an `endpoints: [ … ]` array — one row per slot of that lane, not flat fields — so a reader that
   expects flat fields reads all nulls.
3. `POST endpoint_models {fn,id}` — what that engine actually serves. A dispatch naming a model that list
   does not carry is refused, so the list is the choice-maker and this file is not.
4. `GET voice_modes?model=` and `GET voice_registry` — what kind of voice a model serves, and what voices
   exist. **A fresh install has zero voices**: every clone mode needs a sample registered first, and a model
   that declares its own speakers is the only path a new setup can render on without one.
5. `GET storage_status` — where the store is and what is in it.
6. `GET batch_text_list` — the presets that exist, and beside each one the model it was last run with and the side its
   folder names. A fresh install has never run a preset, so those fields are empty and a pick moves nothing: the pairing
   is written by a run, not by a document (`AGENTS.md` 5.18).

These are the verb names; an agent holding the five audio tools reaches the same answers through them — `voice_registry` is `audio_voices {what:"list"}`, `voice_modes` is `audio_voices {what:"modes", model}`, and the slot and store reads are `audio_status` (`slots`, `slot_health`, `slot_models`, `storage`).

**And for anything about the ENGINE itself, the engine's own repository is the better source — read it before
re-deriving it.** `github.com/0xShug0/audio.cpp` carries no agent guide, and this package does not ship one either;
what it does carry is a documentation tree an installing agent can use directly. The pages worth knowing, by the
question they answer:

| Question | Upstream page |
|---|---|
| How do I build this on Linux? | `docs/build/linux.md` — and the sibling pages for Windows, HIP/ROCm, SYCL, WebGPU, NixOS and Rockchip NPU |
| A family refuses because a system library is missing | `docs/espeak_phonemizer.md` — the families, the session options, the static-link build, and the Docker recipe |
| How do packages get installed and managed? | `docs/model_manager.md` |
| What does the server answer, and on what route? | `app/server/api.md`, with `app/server/README.md` beside it |
| How do I run it in a container? | `docs/docker.md` |
| What is this model, and what does it need? | `docs/models/<family>.md` — one page per family, 243 markdown files under `docs/` in all |
| How do the reusable pieces fit together? | `docs/framework/README.md` |
| What changed in this release? | `README.md`, which carries the current version's highlights and links to each |

**Two rules about using them.** First, they describe the ENGINE, and this package reads the engine over HTTP — so a
page that describes a build flag, a session option or a config key is a fact about the node, and this file stays
silent on it rather than restating it. Second, **a page is a description of a version, and the nodes run the
version their own checkout reads** (`git describe` on it). Where a page and a node disagree, the node is right and
the page is a pointer to verify — the same rule this package applies to its own records.

## 3. The three test creations, in this order

The order is not decoration. The first line is the one a person recognises as "the plugin is working", and
the last is the one that costs the most lane time. The durations are the ones the operator named for this
procedure (2026-11-14): the voice line is not given a length at all, the effect is asked for **5 seconds**,
and the music track is asked for **3 minutes**.

**The three starters ship with the package.** Their titles, as the picker shows them: under the voice folder
**"Deepamp, it really whips the lamas ass!"**, under the effect folder **"deepamp starter - the lama"**, under
the music folder **"deepamp starter - trance"**. A store that has none of them gets them written into
`texts/presets/<folder>/` the first time the preset list is read (`CHANGELOG.md` T-907, at the operator's word
"we should ship with our presets we defined as first setup play items , voice + sfx + music"); a starter a
person already has is left exactly as it is, so a setup that edited one keeps its edit. A starter is an ordinary
preset file: it can be renamed, edited or deleted, and nothing about the procedure depends on the name.

1. **The voice line, first.** The starter preset under the voice folder is picked and rendered as a plain
   single-voice take: **no length is named** — a spoken line renders at the length the words take. The
   model is the small speech package named in **§5 item 4**, or — if that node carries nothing from the set —
   the smallest speech model its catalog does list; the slot's own list stays the gate (`AGENTS.md` 5.2).
   The speaker is **that model's own default speaker** —
   the built-in the engine declares for it — not a registry clone, because a new setup has no registry yet.
   A model that declares no speakers at all is not the model for this step; say so and pick another.
2. **The effect, second.** The starter preset under the effect folder is picked and rendered with
   **`duration_seconds: 5`**. The prompt of that starter is a short caption that names **one** sound and says what
   must not be in it. That is the shape the operator ruled on 2026-11-15 (`CHANGELOG.md` T-866), and it **reverses
   the one-word rule this file carried** — a one-word prompt was measured answering with music, and a caption naming
   one event answered with the sound. Keep it to one event, and keep the length short: a longer window is filled with
   silence, not with more of the sound. The ten renders behind this are in `docs/FACTS.md`, "What an effect prompt
   has to say for the stable-audio family to answer it". A generator family that refuses a length (the option
   gate drops the key and the row says it was dropped) is a different shape of model — read the row's note
   instead of forcing the number. The generator for this step is the small effect package named in §5 item 4 —
   a five-second test does not need the largest generator the node carries, and the load and the download are both
   paid by the package size.
3. **The music track, third.** The starter preset under the music folder is picked and rendered with
   **`duration_seconds: 180`**. Then **offer the person a second and third take of the same prompt** and let
   them keep the one they like: a generated take is not deterministic, and the first one of a prompt is not
   necessarily the one. The operator's own words for why this is part of the procedure, recorded on
   `CHANGELOG.md` T-840: "not every generation is Beethoven". Say plainly what a repeat costs — a
   three-minute take is three minutes of the lane, and with one model resident per endpoint it is three
   minutes nothing else on that slot can use.

**One model per step, and what a switch costs.** With one model resident per endpoint (`AGENTS.md` 5.21),
**every different model across these three steps is a cold load**, and the first row after a quiet period pays it.
Measured on one CPU node on 2026-11-24 for the same one-sentence ask: a 289 MB speech package loaded in 2.9 s and
generated in 3.1 s; a 2.7 GB one in 21.4 s; a 5.9 GB one in 38.1 s. The set in §5 item 4 exists partly for that
reason. A slow first row after a quiet period is the load and not a fault — read `elapsed_load` off the row before
reporting anything.

**What a pick does, and what it does not.** The panel reads the side a preset carries off the folder it lives in and
prefills the length from that side — 5 s under the effect folder, 180 s under the music one — and the pick says out
loud what it wrote. A session going through the verbs names the number itself, which is what §4 item 2 asks for. What a
pick does not do in a first setup is choose the generator: with no pairing recorded nothing moves, and the panel says
that rather than leaving you to guess. The generator comes from the catalog read in §2 item 3, and a session says why it
chose the one it chose.

**A fourth creation is not part of this procedure.** A first setup proves the speech lane and the generator
lane. A multi-voice batch scene and a transcription are separate checks with their own costs, and they are
not asked for here.

## 4. Lengths: who decides what

1. A length a person or a session **names** is sent, and it is never replaced.
2. A generated take that names **no** length is filled from the model's own capability record, and the row
   names the record it came from (`AGENTS.md` section 5 item 17, `CHANGELOG.md` T-837). A first setup that
   wants the numbers above **names them**; it does not rely on that fill.
3. The generation ceiling gates a length a caller asked for. If a named length is over the ceiling the
   request is refused and says what the ceiling is — that is not a defect to work around by asking for less
   without telling the person.

## 5. Running a local engine: the localhost routine, measured 2026-11-14

Local or remote is the setup's choice, and this plugin cannot tell the difference and does not care
(`docs/FACTS.md`, "Where an audio.cpp engine runs"). What the plugin never does is start an engine,
download a model or install a service — so a local setup is an **agent action outside the plugin**, and it
needs the operator's word before a session does it. **When a setup installs or starts a service, ask the person
whether it should be enabled on boot** (`systemctl enable` on that node): a unit that is not enabled does not come
back after a reboot and its endpoint stays offline until someone starts it by hand — say that consequence plainly
and record the answer either way, because a lane that silently drops every slot on the next reboot is the expensive
version of this question. **And no helper script for any of it ships in this package** —
not for starting an engine, not for restarting one, not for building one. Node administration lives outside the
repository, on the node, with that node's own scripts; this package talks HTTP. The measured shape of that routine, from the run
recorded in `CHANGELOG.md` T-840:

1. **Build.** The engine is its own checkout and its own build tree; a built tree carries
   `build/bin/audiocpp_server`. **Check out the latest upstream release tag, not the main branch:**
   list the tags with `git ls-remote --tags <remote>` and check out the highest one — a release is
   the build a later session can name, rebuild and compare against, and a main-branch tip is a
   moving target no two installs share. A node's version is read from that checkout, never from a
   document. One reporting note, measured 2026-12-07: the engine's own version string is a CMake
   default (`dev`) whatever the checkout is, so a build's identity is the `git` and `git_date`
   fields its `/health` answers — a full clone with tags carries them; a shallow checkout may
   answer neither, and the slot then reports a bare `dev` that tells two builds apart not at all.
2. **Config.** The server **refuses to start without `--config`**, and a static config with an **empty
   `models` array is refused unless `ui_management` is enabled** — the engine's own answer says so.
   `ui_management` on a build that has the native model manager lets a server run with no models declared
   and install them later.
   **That pair — an empty `models` array plus `ui_management: true`, with the node's own model directory named on
   the unit's `ExecStart` — is the vanilla shape this guide recommends, and it carries no hand-written model rows.**
   With it `GET /v1/models` answers an empty list at boot: that door lists the models **registered** in that process
   (a config row, or a package loaded by id since the boot), and an empty answer is the engine answering, not a
   broken engine. That door is a **boot-and-load history, not a statement of what the node can do**: an entry it
   gained from a package load stays in the list after the engine has unloaded that model and returned its memory,
   and it is gone again after a restart of the unit. A model a person declares by hand in their own config sits in
   the same list and keeps working — that is their choice, not a fault to chase, and the shape asked for here only
   means this package never depends on that list being populated. What lists the node's packages is the catalog door — `endpoint_library` (a GET: `?fn=&id=`, no body; a POST answers 405) answers the catalog
   and every package installed under that root — and `load_model {package_id}` is what turns one of them into a model
   this lane can be given. Measured across four units on 2026-12-02, the day every hand-written row came out of this
   fleet's configs: each unit booted with `models: 0`, the catalog door answered 88 installed packages on one node
   and 25 on the other, and one load per unit made that model appear in `/v1/models`.
   **The same door is what makes a clone or a convert possible at all.** A voice sample is staged to the engine
   with `POST /v1/ui/upload`, and that route is served only while the engine runs with its WebUI on **or** with
   `--ui-management` on; with neither, the engine answers `UI uploads are disabled`, the sample never gets there,
   and no voice can be registered or converted against that slot (`CHANGELOG.md` T-908). A setup that is going to
   clone turns one of the two on — and a setup that will not can leave both off.
   **One placement rule for the Vulkan backend on a UMA machine — a GPU that shares system memory with the
   CPU, as an integrated GPU does — worth knowing before the first big compute model: prefer host-visible/GTT
   memory over device-local placement. On these machines device-local and GTT are the same system RAM, so the
   host-visible path costs nothing here, and it is what avoids the compute-ring wedge that device-local
   placement causes under sustained generation load — measured on a weak iGPU node in 2026-12: a large q8
   generation hung the compute ring and lost the Vulkan context four times with device-local placement, and
   rendered clean, transcribed to real speech, on the host-visible path. **Scoped by memory topology later the
   same day, at the operator's measurement (2026-12-18): on a UMA node the key is the default on every unit; on
   a discrete card with real device-local memory, hold it for models that do not fit or as the wedge remedy —
   small models measured slower placed off VRAM than in it. Set `GGML_VK_PREFER_HOST_MEMORY=1` as an
   `Environment=` line in a systemd drop-in for each unit — e.g. a `gtt.conf` beside the unit holding
   `[Service]` plus that line — then `daemon-reload` and restart the unit; a running process keeps its old
   environment until it restarts, so a unit that was already up needs the restart to carry the key. The knob is
   the engine's own (upstream ggml Vulkan), not a fleet invention; the drop-in shape and the fleet's measurement
   of it are in `LOCALHOSTS.md` §12 on this machine. The remedy is scoped to the wedge class it was measured
   on: an oversized model can still lose context with the key on (measured 2026-12-18, a 6.3 GiB music package
   on an 8 GiB card), so size the model to the machine as well.**
3. **Model root.** With `ui_management` on, the model root defaults to **`<directory of the binary>/models`**,
   and the server **fails at boot if a file sits at that path** ("cannot create directories: Not a
   directory"). Measured on a checkout where `build/bin/models` was a 0-byte file.
   **Name the node's own model directory on the unit's `ExecStart` as `--models-root <dir>`.** The engine's own flag
   help calls it "default WebUI models folder; overrides config models_root", so one argument on the unit is the
   whole setting and the server config stays free of machine-specific paths; `models_root` in that node's JSON is the
   other vanilla place, and a unit needs one of the two, not both. **No helper script belongs in this step.** A
   start-up hook that POSTs `/v1/ui/models-root` after the unit is up moves the same fact to a second place and adds
   a silent failure mode — a start where the hook does not run leaves the node on the default root, and the boot
   still looks healthy. The check that the argument answered is the engine's own read: `GET /v1/ui/models-root`
   answers the current root, the startup default and `is_default`, and `is_default: true` means the node is running on
   what the unit told it. The root can still be moved at runtime by that verb; it is not a plugin setting either way.
   **A shared network path for models is an installation choice, not a requirement, and an installing agent should
   treat it as optional.** The engine reads its models from its own model root, and that root defaults to a directory
   beside the binary on that machine. A mount that several nodes read — the shape this fleet runs, where one downloaded
   package serves several engines and the same file is not copied to each box — is model **re-use over a network share**,
   and a setup with a local model directory on each node needs no share at all. Nothing in this plugin asks for one: the
   lane is HTTP, and a model path is the engine's business. Mounting a share, like a build or a unit edit, is node
   administration and not a plugin step.
 4. **Put the models there with the engine's own manager — a step the agent runs, on the node.** The tool that
   installs a package lives in that node's checkout: `tools/model_manager_v2.py` (`list`, `info`, `sizes`,
   `installed`, `install`, `uninstall`, `clean-partial`). The global flag comes first — `--specs-dir <checkout>/model_specs` —
   and `--models-root <root>` belongs to the sub-command; getting that order wrong is the usual first failure.
   The sequence, all of it run on a node on 2026-11-24: `installed` to see what is there; `sizes <id> …` for the
   cost **before** paying — it answers `size_bytes`, `installed` and `version_state` from the download source, and
   it answers for packages that are not on the machine too; `install <id> --models-root <root> --dry-run`; then
   `--check` to verify the remote files without downloading, then the install itself, with `--progress` when the
   download is worth watching; `clean-partial` if a download broke. Then `POST load_model {fn, package_id,
   endpoint_id}` — with no hand-written row in that node's config an installed package is **not yet a model**: the
   load is what registers it in that process, and `POST endpoint_models {fn,id}` is the read that shows it. A model
   the engine has never been told about is not a model this plugin can be given.
   **Which packages: the sets this package suggests, by role and by the size of the machine that has to
carry them.** The node's own spec directory is the authority for
   what exists — measured on 2026-11-24: 153 spec files on one node against 130 in a checkout on the DSH host, so
   read the node and never a copy — and the slot's catalog stays the gate (`AGENTS.md` 5.2). What this package
   suggests for the three creations, with what each costs:

   | Step | Suggested package | Size | Status on this lane |
   |---|---|---|---|
   | the voice line | `kitten_tts_mini_0_8_orig` | 289 MB | **proven** — rendered through the starter line on 2026-11-24: load 2.9 s, generated 3.1 s, 4.07 s of audio |
   | the voice line, if a smaller package is wanted | `pocket_tts_english_q8_0` | 134 MB | **proven 2026-12-04** — rendered twice on a CPU node on the 320-character known-good sample: 18.56 s of audio in 13.57 s on the engine's built-in speaker, 16.80 s in 18.32 s on a registered clone voice, both re-read to **0.955** of the sample's 55 words. Its prompt handling moved upstream in the week it was listed |
   | the effect | `stable_audio_3_small_sfx_q8_0` | 1.68 GB | **proven** — the 5 s starter prompt answered 5 s: load 1.9 s, generated 22.0 s on a CPU node |
   | the music track | `stable_audio_3_medium_q8_0` | 3.58 GB | **proven** — a 300 s take answered in 1 532 s on a CPU node |

   A package that node's specs do not offer is skipped and said; nothing in this table overrides the node. **What the small set deliberately leaves out:** the large effect and music packages on the same nodes (12.6 GB,
   10 GB, 8.4 GB, 7.7 GB) and the 5.9 GB speech package. Those are work choices for a real job. A first setup that
   reaches for one of them has paid a download and a cold load to prove a wiring, which is exactly what this section
   is meant to avoid.

   **A mid-size node — one that carries real work, not only a wiring proof.** Sizes below are the engine's own
   `size_bytes` read as **binary GiB**; the small set above prints that same field in decimal GB, so `1.68 GB` there
   and `1.57 GiB` here are one package (`CHANGELOG.md` T-981). Every line is a suggestion; the node's catalog outranks
   it, and a package it does not offer is skipped and said.

    | Role | Suggested package | Size | Status on this lane |
    |---|---|---|---|
    | **the multi-voice dialogue default** | `moss_ttsd_q8_0_codec_f16` | 12.15 GiB | **proven, and the one to suggest** — the checked-in two-voice scene rendered whole: 94.48 s of audio, its transcript **300 words against the script's 300**, ending on the script's last word; 18.4 s of wall per second of audio on a CPU node (2026-12-01) |
    | the same family, one quant smaller | `moss_ttsd_q4_k_codec_f16` | 9.50 GiB | **proven, and refused as the default by what it did to the text** — same scene: 94.32 s of audio, but the take **stopped short of the script** (293 of 300 words, the last sentence broke mid-clause) and it sounded worse; 15.5 s/s, so it wins on wall only |
    | the same family, one quant larger | `moss_ttsd_bf16_codec_f16` | 18.88 GiB | **rendered 2026-12-04** — 19.76 s of audio in **412 s** of generation on a CPU node (20.9x realtime, load 0.3 s), re-read **0.927**, 0.010 *below* the q8 build on the same words: the build 6.7 GiB larger bought no measurable gain in what the transcription lane heard. The multi-voice half is still `TODOS.md` part one item 176 |
    | a voice from a description rather than a sample | `qwen3_tts_1_7b_voicedesign_q8_0` | 2.62 GiB | **rendered 2026-12-04** — 22.96 s of audio in 103.1 s on a CPU node (4.5x realtime), re-read **0.936**. Beside it: the family's `base` package cost **6.7x** on the same sample, and its `customvoice` package was refused **by the engine** for want of a speaker (`Qwen3 custom voice prefill requires speaker`) after this door accepted a registered voice |
    | transcription | `qwen3_asr_1_7b_q8_0` | 2.30 GiB | **proven at 94 s** — 300 words out of a 300-word script, and it ended where the audio ended. Re-measured 2026-12-04 on a CPU node over a 21.20 s generated take: **45.2 s, 56 words, 0.937** — the same figure that node's 21.74 GiB package answered for the same take |
    | transcription, full precision | `qwen3_asr_1_7b_f16` | 3.81 GiB | installed 2026-12-01, **unproven here** — the quality step for difficult audio, not a fix for a long transcript |
    | isolating one voice out of a source | `voice_isolator_offline_f32` | 0.24 GiB | installed 2026-12-01, **unproven here** — the dedicated model for the pass `AGENTS.md` 5.14 keeps optional unless asked |
    | separating two speakers | `mossformer2_ss_16k_f16` | 0.10 GiB | **proven** — the separator the diarization chain runs with |
    | pulling music or vocals out of a mix | `bs_roformer_q8_0`, `mel_band_roformer_f16`, `htdemucs_q8_0` | 0.16 / 0.43 / 0.06 GiB | **measured on a CPU node 2026-12-04**: the f16 roformer made 25.12 s of audio in **754 s** (30.0x realtime, two stems), `htdemucs_q8_0` made 21.20 s in 77.1 s (**3.6x**, four stems) — and both only after this side's rate bridge made a 44 100 Hz copy, because the source arrived at 24 000 Hz. The `bs_roformer_q8_0` leg of the same pass had been running 35 minutes on a 21-second source when this was written. **All three are MUSIC separators**; none of them is voice cleanup — that row is the isolator above |
    | the effect, the music track | as in the small set | 1.57 / 3.34 GiB | **proven** |

   **A full-size node — kept for work, and only for it.** `nemotron_transcribe_q4_k` 21.74 GiB (installed here,
   **never run**: the multi-speaker series, `TODOS.md` part one item 178), `moss_tts_v15_bf16_codec_f16` 19.13 GiB,
   `controlfoley_large_44k_q8_0` 11.69 GiB, `fish_drama3_q4_experts_q8_backbone` 22.91 GiB. What to keep **off a CPU
   node** on size alone: `minimax_h3` 30.2, `firered_audio` 23.3, `ming3_audio` 18.8, `kugelaudio` 16.1,
   `audio_flamingo` 15.4, `sam_audio` 14.3 GiB.

   **What a bigger package costs before it renders anything — one measured pair, kept with its caveat.** On a CPU node
   on 2026-12-01 the 9.50 GiB dialogue package cold-loaded in **327 s** and the 12.15 GiB one of the same family in
   **2 460 s**. Do not read a curve into that: the smaller file had just been downloaded, so the page cache is the
   likely difference, and these are one reading each. What it supports is the old rule — a cold load is paid per model
   per endpoint, so reaching for a bigger quant is a setup decision, not a runtime one.

5. **The wall on a long take is this plugin's own.** An engine request from this plugin is a shell call, and since
   `CHANGELOG.md` T-912 it is run with **no deadline from the harness executor** (`onExpiry: 'none'`) and with this
   plugin's own wall instead — `job_timeout_sec`, default 3600 s, Config range 30 … 7200, read with
   `GET job_timeout`. Nothing in the profile has to be raised to make a long take payable. What this replaced is
   worth one line of history because an installing agent will otherwise be told the opposite by older notes: on a
   stock profile the executor ends a shell call at 600 000 ms, and a first **music** take on a CPU node — which
   runs past ten minutes before it answers — was cut at ten minutes with no answer from the engine at all. Short
   calls (probes, model loads, the ffmpeg legs) keep the executor's deadline, and that is safe because every one of them
   asks for a number well under 600 000 ms — the largest is 300 000 ms, and `tests/host.test.cjs` refuses any call that
   asks for more without going through the own wall. The **capture download** is the exception and now follows the
   same rule as an engine request: it asks 900 000 ms, which is above the stock clamp, so it runs with no executor
   deadline and this plugin's own wall at that 900 s, and the row names the capture wall (`CHANGELOG.md` T-930). A row
   that ends at the wall names the wall, and the number it named is read with `GET job_timeout`
   (`AGENTS.md` 6, `CHANGELOG.md` T-908 for the wording of that row).
6. **Start and probe the engine directly.** `GET /health` answers the backend and how many models the config
   declares; `GET /v1/models` lists them with `loaded:false` until one is loaded. A model whose path does
   not exist on that machine is listed anyway — which is how you see the difference between "the engine is
   healthy" and "the engine has something to render".
7. **Then the plugin half.** `endpoint_add {fn,url}` → `POST endpoint_health {fn,id}` → `POST endpoint_models
   {fn,id}`. All three worked against a local CPU server on this host. The registry id it got was a new one
   from the global sequence, and it was enabled by default — **an enabled slot takes placements**, so a test
   slot is removed or paused as soon as the test is over, and the registry is re-read to show it is gone.
   `route` on that verb defaults to `speech`; the other answer is `tasks` — the panel names them **`speech route`**
   and **`tasks route`**, and they are the two paths a **render** is posted on: `speech` is `/v1/audio/speech`,
   `tasks` is `/v1/tasks/run`. **It gates that dispatch only.** A transcription slot is not moved by the choice:
   the transcription lane posts `/v1/audio/transcriptions/details` first and `/v1/audio/transcriptions` after it,
   and a diarisation goes to `/v1/batches/transcriptions` or `/v1/tasks/run` whatever the entry says (the row
   records which one). So a slot meant to serve generated takes or cloning on an engine that answers on the task
   route is added with `route: "tasks"`, and a transcription slot needs no such decision. Read which route that
   engine answers on — do not read it off a version number, and do not append `/speech` or `/tasks` to an address:
   measured 2026-12-04 on every slot of this fleet, the engine answers `unknown endpoint` to both (`docs/FACTS.md`).
   **The audio shape the transcription lane is fed is a setting** (`GET|POST stt_feed`, or the panel's
   transcription-feed control), and since 2026-12-11 its shipped default is the source's own shape — the source's
   rate and channels, no processing (`CHANGELOG.md` T-1037). A diarisation ignores that setting and is fed 16 kHz
   mono always. An empty transcript names the shape it was fed, and for a model measured answering empty at some
   rates the error hints at the setting.
   **A promote drops that slot's catalog read.** `endpoint_promote {fn,id}` moves the entry to the primary lane
   and discards the model list read against `e-<n>`, so the procedure **ends** with `POST endpoint_models
   {fn:"tts", id:"primary"}` and the same for `stt` — the list every later step reads is `primary`.
8. **Where the routine stops without a model.** A dispatch pinned to that slot reached the engine and came
   back with the engine's own sentence carried through unchanged: `model path does not exist: <the path the
   config names>`. That is the whole boundary: build, config, start, register, health, catalog and dispatch
   all work with no model present; only the render does not.
9. **What a local render needs is a model file on that machine**, and on this host the shared model store is
   not mounted and no model file sits under the home directory. Say that plainly rather than copying
   gigabytes over the network without being asked.
   **A model file is not the only thing a node needs: some families need a SYSTEM LIBRARY, and no model install
   reaches it.** Several families phonemise through eSpeak-ng, which the engine loads at run time by soname —
   `libespeak-ng.so.1` from the distro library directories, then the bare name. A node without it refuses those
   families **at dispatch**, with `Could not load eSpeak-ng; install the shared library or provide its path`,
   and that sentence is a node maintenance step, not a dispatch problem: **the engine's install door installs model
   files, so no `model_install` can settle it.** The fix is a package from the distro — on Debian,
   `apt install libespeak-ng1 espeak-ng-data`, both in `main`. **The dependency is per-FAMILY, not per-node**, so a
   node that renders one family may still refuse another, and a node can be missing it while every model on it
   looks installed. **Upstream documents all of this, and its page is the better source — read
   `docs/espeak_phonemizer.md` in the engine's own repo** (`github.com/0xShug0/audio.cpp`): it names the families
   that use the adapter (Kokoro, SanoTTS through both its E2M and Piper front ends, and Inflect v2), gives the
   session options `espeak_library_path` / `espeak_data_path` for an install outside the standard paths, documents
   `AUDIOCPP_ESPEAK_LIBRARY` as the environment override of the soname search, and describes
   `AUDIOCPP_STATIC_ESPEAK=ON` — a build that statically links the pinned eSpeak-ng 1.52.0 source so **no shared
   library is needed at all**. It also records that the published Docker images do **not** install it, with the
   derived-image recipe. **Read it on the node, never from a document**: whether it is present is a `dpkg -l` and an
   `ls` of the library directory, and the nodes of a fleet do not share a model root or a package set
   (`docs/FACTS.md`, "eSpeak-ng is a system shared library the engine loads at run time, not a model package").
   A refusal of that shape after a library was installed means the unit has not been restarted since — that is the
   operator's call, not something a session does unasked.
10. **Clean up after the test.** `endpoint_remove` (or `endpoint_pause`) the slot you added, re-read
   `endpoint_registry` and show the answer, and stop the server you started. A failed test row stays in the
   lane with its error, and that is fine — a slot left enabled is not.

## 6. What to report when the setup is done

1. The row ids, in order, each with its status, the length it asked for and the length it produced.
2. Which slot each row ran on and which model answered — read from the row, not from what you meant to
   dispatch.
3. For the generator rows, whether a length was filled by the plugin and from which record.
4. What failed, in the engine's own words, and whether it was a capacity answer, a capability refusal or a
   missing model.
5. What you left changed: a slot added or removed, a preset read, the pairing a preset run wrote, nothing else.
6. If a row was **cut** rather than answered, say which wall cut it, and say it from the row: an engine row is cut
   at this plugin's own `job_timeout_sec`, which the row names, and the number it names today is read with
   `GET job_timeout` (`CHANGELOG.md` T-912; the wording that names the wall is T-908). Say
   with it that a cut call does not stop the engine generating: the slot reads free while the node is still
   working on the take (`AGENTS.md` 6).
7. The last thing a setup leaves is a **fresh catalog of the primary slot on both lanes** — `POST endpoint_models
   {fn:"tts", id:"primary"}` and the same for `stt` — taken after any promote, because a promote discards the
   list read against the numbered slot (§5 item 7).

## 7. What this file deliberately does not carry

1. No model name, no address, no port, no count of slots, no statement about which machine is in play.
   Those are read (§2), and a document that carries them is wrong the next time the setup changes.
   **The one exception is the suggested package sets in §5 item 4** — the small set added at the operator's word of
   2026-11-24, and the mid-size and full-size sets added at the operator's word of 2026-12-01 ("revert the rule - that
   makes no sense: we actually do suggest different sets of models for the setup in different sizes"). This file may
   name suggested packages **by role and by the size of the machine that has to carry them**, and it says what each
   costs and when it was measured. Nothing else in the package names a model, and even here the node is the gate — a
   suggestion is not a choice, and a package that node does not offer is skipped and said.
2. No version number and no target. Version targets live in `TODOS.md`.
3. No promise that a first setup is fast. A three-minute generated take is a lane reservation, and with one
   resident model per endpoint it is the most expensive line in this file.
4. No silent extra steps. A voice isolation pass, a batch scene, a transcription, a benchmark: none of them
   is part of a first setup, and a session that does one says which and why.
5. No name of a machine, no path of this machine, no account handle and no local id. A first setup is the same
   procedure on any machine; the names that make it run on this one are in `LOCALHOSTS.md`, which git does not track,
   and a store root is written as `<home>/.dsh/deepamp-audio` (`AGENTS.md` 8.10, the operator's ruling of 2026-11-15).
6. No script as a setup step. The helpers under `scripts/` are local analysis aids — line budget, transcription-to-script, canvas-log rendering; the five that rode HTTP were deprecated 2026-12-19 (`CHANGELOG.md` T-1095). Normal operation needs none of them: the panel, the five tools and the verbs are the whole operating surface, and a first setup touches no script.

## Installing model packages through the engine's own door

Added 2026-11-29 at the operator's word — "we do not want to copy and register the models manually - we also
want to test your ability to use the audio.cpp interface to let it download the current model files automatically".
This section is the route, and the two walls on it, both measured that evening.

1. **Ask the endpoint which door it has, before planning an install.** The engine's own `/health` answer carries
   `ui_management` and `ui`. An engine with `ui_management: true` also registers the package routes: `POST
   /v1/ui/models/install {"id": "<package id>"}`, `/v1/ui/models/install/stop` and `/v1/ui/models/delete`. The
   install answer is a progress record — `state`, `downloaded_bytes`, `total_bytes`, `progress_percent`,
   `started_at_ms`, `finished_at_ms` — so a download is polled, not waited on. The plugin's own verb for this is
   `model_install {fn, package_id[, endpoint_id]}`: it asks that engine's install door and puts a row of its own kind
   in the playlist, which carries the engine's progress answer under the engine's own keys and words — no state of a
   remote engine is re-worded on this side — and polls it on a bounded re-arming timer. One install runs per machine
   at a time; a second ask is refused naming the row that holds the machine. The row takes no audio slot and spends no
   take, so the lane keeps rendering beside it. `load_model {package_id}` is then what makes an installed package a
   live model (`AGENTS.md` 5.12, `docs/FACTS.md` items 17 and 18).
2. **A slot that answers `ui_management: false` was installed by hand, and its model list is a static array in
   its own server config.** That is how a package gets onto such a node today: the file placed on that node's
   model directory and named in that array, then the unit restarted. Where a node has no shared store mounted,
   the file has to travel to it — which is exactly the manual path this section exists to retire.
3. **Do not turn the key on until the build supports it.** The flag **defaults OFF** in the engine's CMakeLists,
   so a fresh build must pass `-DAUDIOCPP_BUILD_NATIVE_MODEL_MANAGER=ON` explicitly or the install door is missing
   and the plugin's `model_install` has nothing to ask. On a server binary built without the native model
   manager, adding `"ui_management": true` to that node's config makes the unit **refuse to start** —
   `UI model management is not available in this build; reconfigure with -DAUDIOCPP_BUILD_NATIVE_MODEL_MANAGER=ON`
   — and the endpoint crash-loops until the config is restored. Measured 2026-11-29 on a CPU slot: the unit was
   down for about a minute, nothing was queued, and a copy taken before the edit was what brought it back. So the
   order is: read `/health`; if the flag is absent, the build needs the model-manager flag before the config key;
   take a copy of the config first; and re-read `endpoint_health` and `endpoint_models` after any restart of a unit.
4. **A package already installed on one node is not installed on another.** Catalogs are read per slot
   (`endpoint_library`, a GET), and an installed list that names a package says nothing about the slot next to
   it. Ask the slot you mean to install on.


5. **Name the engine's model root — on the unit's `ExecStart` as `--models-root <dir>`, or as `models_root` in that
   unit's server config — and own the directories it writes.** Left unset in both places, the root defaults to a
   `models` directory **beside the executable** — on a service that is not where its models
   live, and the two halves of the engine disagree about where a package goes. This is a read, not a guess: the engine
   prints the root it chose at boot, in its own startup log. The consequence reaches this plugin directly: on a slot
   whose config named no model root, the plugin's per-slot library read answered that the store was unreadable, and
   naming the key moved it to a complete answer listing the catalog and every package installed on that node. **And
   every directory the engine writes — the model root, and its own scratch under the system temp directory — must
   belong to the account the unit runs as.** A scratch directory owned by another account does not fail as a refusal:
   the load fails inside the engine with a filesystem error, which reads like an engine fault and is a permissions
   fault. One `stat` on each directory, one `chown`, before the first install.

6. **Install is a request the server runs itself; making a package is a load request. Neither needs a config
   edit or a restart.** The engine's package lifecycle lives in a separate executable — `audiocpp_model_manager`, with
   `list | info | install | clean | remove`, each taking the model root and the repository root, and the package
   catalog compiled in — that CLI is how a model root is worked **from a shell**, and it is what an operator runs to
   clean or remove a package by hand. **The server's install door needs no worker process beside it: the engine spawns
   its own worker thread in the same call that answers the ask** (measured 2026-11-29 in the source the node runs,
   `app/server/model_installer.cpp` — the transient message `Waiting for model preparation worker` written at :344,
   the `std::thread` started at :352), and a 2 MB package went `queued → running → complete` in **1.6 s** on a CPU
   node, `exit_code 0`, files in the model root. A reading written earlier the same day — that a queued job waits for
   a worker process that never arrives — was **wrong**; it came from a job whose queued state was never followed to
   an end, and why that one stayed queued was never established, so it is not a rule to carry. So: `state:"queued"`
   with `started_at_ms:0` is a state that lasts milliseconds on a healthy endpoint, and what an agent does with it is
   **follow the row, not interpret it**. `model_install` asks the door, the row carries the engine's `state` and
   `message` unchanged, and one machine runs one install at a time — a second ask queues behind the first rather than
   being turned away. The engine itself refuses a second install of the *same* package while one is running.
   **The door is per unit, not per node.** Each unit's own server JSON decides whether it serves an install: one
   unit on a CPU node answered `ui_management: false` — no door — while its sibling on the SAME machine answered
   `true`. So an agent that wants both lanes of a machine to install sets `ui_management` in **each** unit's config and names the
   model root on **each** unit's `ExecStart`, taking a config copy first and restarting that unit (the unit is normally not in use; say
   which unit, which node, and that the restart drops its loaded models). And the install line this plugin keeps is
   **per machine**: an install asked on one lane waits behind an install running on the other lane of the same host,
   measured with two packages on the two units of one node. **A node's units share a binary and a model root but not a config**, so an engine update or a key wanted on
   both lanes means each unit of that node gets its own edit and its own restart, and every slot on that node is
   re-read afterwards (`AGENTS.md` 5.15).
   Once the files are on disk, the package becomes a live model with **one load request naming the package id and
   nothing else** — `POST load_model {fn, package_id, endpoint_id}`. The engine's package resolver supplies the file,
   the family and the session options from the package, and a body naming a path beside a package id is refused by the
   engine (`CHANGELOG.md` T-870, T-871). Only where no package is readable does a caller name the file and family
   itself, and then the path must be **absolute** — a relative one resolves against the executable's directory, not
   the model root. The engine then answers that model as loaded, listed, and usable.
   **And the engine never supplies the session.** Its package resolver fills the file, the family and the option maps
   at load, and leaves the task at its config default, which is `tts`; a load naming an ASR package and no task is
   built as a tts session and that family's own loader refuses it — measured 2026-11-29 as
   `load failed: Qwen3 ASR only supports the Asr task`. So the task and mode are part of what makes a package usable,
   and what states them for a package is that package's family spec (`tasks` / `modes`). Through this plugin the whole
   call is `load_model {fn, package_id}`: the name, the file, the family and the session all come from the package and
   its spec, and the answer says which record the session came from. A caller who wants a different session of a
   multi-task family names `task`.

7. **A config entry is only what makes a model appear at boot — and nothing in this plugin should write one.** The
   engine offers no route that writes its server config; its own web UI does not have one either. So the last step of
   the lifecycle is not a door at all, and a session should stop looking for it. What the lane needs instead is to
   re-load the package when it needs it: the same load request works after a unit restart, and it is idempotent, so a
   plugin that reads the node's installed packages and loads what a request asks for works on a vanilla install the
   person made by hand — no remote shell, no config edit, no restart. Say plainly, when a model was loaded this way,
   that it is live until that unit restarts, and that naming it in the node's model list is the person's choice to
   make it survive a boot.

8. **A basic dependency comes from the machine's own package manager, and a missing right is asked of the person**
   (the operator's ruling of 2026-11-29, verbatim: "do not install random static builds from random binaries locally
   that are outside of apt or other update pipelines! ... on Deepamp setup - if the agent is missing the rights
   needed to install the needed basic depends like ffmpeg, ask the user for help instead of downloading random
   binaries from the internet"). This plugin's local legs need `curl` and `ffmpeg`; the capture leg needs a `yt-dlp`
   binary its Config names. All three are answered by the distro's package manager, and that is what keeps them
   versioned, updated and visible to the machine. A static build pulled off the internet is none of those: it is
   outside every update pipeline on that machine, and a later session cannot tell where it came from. So an agent
   never satisfies a dependency by downloading a binary. Where the rights to install a package are missing — no
   `sudo`, a refused package command — the agent **stops and asks**, naming the package and the feature it gates, and the lane runs without that feature until the person installs it.

   The one written exception, ruled 2026-11-30 at the operator's word (verbatim: "mark yt-dlp as an optional exception to be authorized by user prior
   to install"): the capture binary may come from upstream rather than the distro package, **but only after the person in front of the session authorises that
   install** — asked by name, with the release named and where the binary will go. Without that word the rule above stands and the capture leg stays unavailable.
   The capture binary is **read**, not assumed: `GET ytdlp_path` answers the configured path, whether it resolves, and the version that binary last
   reported (`checked_at` says when). That read is what tells a session whether a capture failure is a stale binary or a dead link — the row carries the
   version it ran with, and a failed capture carries the binary's own sentence unchanged. An empty path is the person's Settings field to fill; the refusal
   says so, and it carries a second field aimed at an agent (`agent_note`) telling it to ask rather than go looking for a binary.
   Measured the same evening: an ffmpeg that had
   arrived as a static build was removed and replaced with the distro package by the operator, and nothing in this
   package's code or documents asked for anything other than the ordinary one.

9. **A license-gated upstream repo needs the user's token and acceptance — ask before touching units.** Some catalog
   rows point at license-restricted Hugging Face repos (measured 2026-12-19: `kyutai/pocket-tts` and the three
   `stabilityai/stable-audio-3-*` repos answer `"gated":"auto"`; their GGUF twins ride public community repos). An
   anonymous download to a gated repo answers 401/403, and the catalog row answers "Hugging Face access and a valid
   token are required". The suggested set in §5 item 4 avoids all of them — every entry is a public package. When an
   installing user wants a gated original, or meets the anonymous rate-limit wall (HTTP 429 on consecutive installs),
   **ask whether they would like an HF token set on the audio.cpp system units** — via systemd `Environment=` /
   `EnvironmentFile=`, **never in ExecStart or the command line**, since a token in a command is visible to every
   account that can run `ps`. The engine's CLI model manager reads `HF_TOKEN` / `HUGGING_FACE_HUB_TOKEN` from the
   environment and handles gated repos; the server's door installer does not read a token as of engine
   v0.9.8-mr3-acemusic (source-verified: no token or gated handling in `app/server/model_installer.cpp` or
   `app/model_manager/`), so gated packages install through the CLI path on such a node — door-side token support is
   an open upstream question, tracked for a later version.

## The engine's idle-unload knob — off by default, and a setup turns it on

Added 2026-12-10 at the operator's word: idle unload is "already a feature we just have to set," and it belongs in
this guide. It returns a model's memory after the model has sat idle, and the ruling for this lane pairs it with
`max_loaded_models 1` (`AGENTS.md` §5.21, the operator's word of 2026-11-15; the card is `CHANGELOG.md` T-1019).
The mechanism is measured in the engine's source and on the node — `docs/FACTS.md`, "How a node notices a model
file changed, and what the engine's load and unload knobs do" — and a setup needs three facts from it:

1. **It is off by default.** The engine's own default is `idle_unload_ms = 0` (`app/server/config.h`). A setup that
   wants the memory returned sets the value; the value ruled for this lane is read on the node, not carried here.
2. **It sits on the unit's `ExecStart` as `--idle-unload-ms <ms>`, not in the server JSON** — so a reader who checks
   only the JSON reports it unset. Before calling any knob unset, read the node in both places (the server JSON and
   `systemctl cat <unit>` / the live process cmdline), and a drop-in edit needs `daemon-reload` before a restart
   sees it (`AGENTS.md` §5.21).
3. **Only a load or a run resets the idle clock.** A catalog read (`GET /v1/models`) and a health probe do not, so
   this plugin's own polling never holds a model resident — and a model that is busy is never unloaded
   mid-inference; the next idle pass retries it.

The cost of turning it on is one cold reload — a few seconds on a CPU node, measured in `docs/FACTS.md` — on the
first ask after a quiet period.
