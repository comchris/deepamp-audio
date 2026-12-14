# The document map

**What this file is.** The full map of the deepamp-audio package: every file in it and beside it, what lives
there, and what that file is authoritative for. It was moved out of `AGENTS.md` §10 on 2026-12-05 in the guide's
trim pass (that item's own rule: the guide states the rules and points, and the rest has homes), and the guide
keeps a short form plus the pointer here.

**It is a map, not a rule.** `AGENTS.md` stays the only guide and the authority for how to act inside this
package; a row below says what a given file is authoritative for, and where a row says "nothing", that file is
not authority for anything in this package.

| Where | What lives there | Is it authority for |
|---|---|---|
| *(beside the repository, not in it)* — a project index | which projects sit next to this one, where each lives, and where that project’s own guide and tracker are | nothing inside this package. It is not a guide, and it never carries a DEEPAMP rule, measurement or open item |
| *(beside the repository, not in it)* — the local-harness fact sheet | how this machine’s harness is installed and mounted: the profile, the link-installed bundles, the restart mechanics, the instruction-file discovery rule | nothing inside this package. Harness state is **read** (`plugin_manager`, the inspect providers), never carried — and a file about the harness is not a guide |
| `README.md` | the plugin and its usage: what it is, the three doors into it, where each document lives. Its superseded form is **not** carried in the package; the dated card in `CHANGELOG.md` is the record of that change | what a person or a git host sees first. It carries no coding quick start (operator ruling 2026-11-08) and no explanation of its own pictures (operator ruling 2026-11-11). **It is the operator-s file: a session proposes a change to it and the operator verifies it before it is written** (operator ruling 2026-11-26, `TODOS.md` part one item 115) |
| `AGENTS.md` | the rules of the package — what the plugin does, what it refuses, the working rules, and the pointer to this map | the only guide, and the authority for how to act inside this package |
| `CHANGELOG.md` | completed cards, newest first | what changed and what was measured, as history |
| `docs/FACTS.md` | verified facts and dated measurements | a fact to cite instead of re-investigating — a dated line is a pointer to verify, not a current answer |
| `docs/ENGINE_OPS.md` | the engine and node operation detail the agent guide points at — the package-load session, the model-list bound, the preset-control corollaries and its named exception | nothing. It carries no rule; `AGENTS.md` §5 is the authority for the rules those rows explain |
| `voices/<name>.transcript` in the plugin store | one file per registered voice, holding that voice-s reference transcript — private data, beside the sample it belongs to | nothing. It is data, and `AGENTS.md` §8.10 names the class it belongs to |
| `docs/MODELS_TABLE.md`, `docs/MODELS_REMOTE.md`, `docs/MODEL_PROVENANCE.md`, `docs/MODELS_TEST_MATRIX.csv` | the measured model records | a dated measurement, never a model choice |
| `docs/TROUBLESHOOT_VULKAN.md` | the Vulkan troubleshooting reference for an audio.cpp endpoint: where the backend puts memory, what each `GGML_VK_*` switch does, how to read a device-lost answer, and the order to try things in | a method for a Vulkan node, and the meaning of the engine-s own memory log. It carries no machine name and no model choice, and it is the first of a set: a CUDA entry and a CPU entry are the intended companions |
| `docs/TROUBLESHOOT_DEEPAMP.md` | the symptom-first index for this plugin: a paused lane, a held slot, a parked row, a short model list, a carried engine sentence, a bounded answer, and what each restart costs | what a person sees in the panel and the one read that explains it. It points into §5 instead of restating it, and names no machine, model or path |
| `docs/VERBS.md` | the verb table: one row per route, with the method it accepts | what a verb is named and how it is called — `tests/verb_contract.test.cjs` reads this file against the host and fails when the two disagree, so it is a test input and not a description |
| `docs/DETAILS_*.md` | one user-facing guide per panel section, with that section-s screenshot; one of them also carries a frame of the window that section opens | today: all eleven carry their guide text. The layout they take is `docs/PROMPT_DOC_UPDATE.md` section 5, re-ruled 2026-11-14 (`CHANGELOG.md` T-858, T-859, T-861) |
| `docs/screenshots/` | the images the documents actually use, one directory per plugin version | what the panel looked like in a named version. Never a debugging dump: playwright-cli's working output stays in `scratch/shots_<date>/` |
| `docs/PROMPT_DOC_UPDATE.md` | the standing instructions for a document pass | how to update README and the section guides, what a screenshot must show, how the shot files are named, the tone |
| `docs/PROMPT_CODING.md` | the doorway for a coding pass: the commands, what a green run does and does not say, what a change needs to go live, the read order | where a session that is here to change the code starts. It is a pointer file: the rules it points at are in this file, and this file stays the authority. Added 2026-11-08 at the operator's ruling that the landing page carries usage, not a coding quick start |
| `docs/PROMPT_FIRST_SETUP.md` | the doorway for a first setup: what to read before anything is dispatched, the three test creations and the lengths they are asked for, how a model is chosen for each, and the local-engine routine with what it needs and where it stops | where a session that is setting this plugin up for the first time starts. Added 2026-11-14 at the operator's word on `TODOS.md` item 24 — the starter presets stay as they are and become instructions for an installing agent, and this file is where those instructions live |
| `docs/DESIGN_PACKAGE_ENDPOINT_OVERHAUL.md` | the design and implementation plan for the unified package/count layer and the endpoint overhaul: the count circle, the consolidated scope across versions, the target shape (one number, one source, one name), the phasing, the backup instructions, the test updates and the effort estimate | what the overhaul is and the order it lands in. It is the entry point a coding session is pointed at for that work; the rules stay in `AGENTS.md` and the coding workflow in `docs/PROMPT_CODING.md` |
| `TODOS.md` (this package) | the plugin’s open work: part one the open-cards index (one line each), part two the version-targets section, moved here whole in 2026-11-12 from a tracker that is now retired and read by nothing in this package. **Named in this package’s `.gitignore`, like `LOCALHOSTS.md`: it is the local half of the package, so a clone, a tag and a published package carry no open-work index** | what is open on this plugin, and the only place a version target is written |
| `examples/` | one checked-in multi-voice batch document and the guide that says how to use a sample and what a sample may not carry | what a batch document looks like to a session that has never built one. It is not a test input and not a fixture: no suite reads it, and a fixture belongs under `tests/fixture/` |
| `scratch/` | this package's logs, pre-change copies, dumps | nothing. Temp state |

The layout, the naming rules and the tone rules were ruled by the operator on 2026-11-06 and are written
in `docs/PROMPT_DOC_UPDATE.md`. **The screenshot round was RUN 2026-11-10** against `0.1.0`: `docs/screenshots/v0.1.0/`
holds one shot per panel section plus the player-window hero, named by the rule in that prompt file, with
`manifest.json` naming where each frame came from, and README carries the hero and the section index. Working frames
that were not chosen are in `scratch/shots_20261110_docs/`. The text of the eleven `DETAILS_*.md` guides was the half
that round left open — the shots are their frames, not their content. All eleven carry it now, written 2026-11-14
under the layout re-ruled that day (`CHANGELOG.md` T-858, T-859, T-861).
