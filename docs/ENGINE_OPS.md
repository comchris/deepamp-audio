# Engine and node operations — the detail behind the guide

**What this file is.** The mechanism and measured detail that `AGENTS.md` §5.15 and §5.21 used to carry inline.
It moved here on 2026-12-05 in the guide's trim pass, on that item's own rule: the guide states the rules and
points, and the measured history has a home. **The rules stayed in the guide; this file is what a session reads
when it needs the mechanism behind one of them.** It carries no rule of its own — where a sentence here reads as
a constraint, `AGENTS.md` §5 is the authority.

The measured records this points beside are in `docs/FACTS.md`: "How a node notices a model file changed, and what
the engine's load and unload knobs do", and "Are these engines vanilla audio.cpp?".

## The session a package load asks for (`T-952`, 2026-11-29)

**And the session a load asks for (`T-952`, 2026-11-29): the engine's package resolver supplies the file, the family and the options and never the task, whose config default is `tts` — so a package load takes task and mode from that package's own family spec (`tasks` / `modes`), a caller may name `task` to pick another session of a multi-task family, and the answer says which record decided it; with no spec record readable here no task is sent and the answer says so.**

---

And the model a load makes listable is the model the model-list bound dropped, because the engine appends it last (`CHANGELOG.md` T-875 for the fault shape, T-889 for the reporting half): that bound is **128** since the operator's ruling of 2026-11-16 (`CHANGELOG.md` T-875), which covers what the engines on this fleet answer today — the silent cut above the bound and the shape of the fault (a bounded answer read as a capability bar) are still open on that item.

---

The mechanism is `docs/FACTS.md`, "How a node notices a model file changed, and what the engine's load and unload knobs do"; the engine's vanilla state and the measured load/unload round trip are `docs/FACTS.md`, "Are these engines vanilla audio.cpp?".

## The preset-control rule's named exception (`T-830`, `T-847`)

**One named exception, stated so this rule is not read as a claim about every preset list in the panel: the player
   window's quick music line offers the music side, and only the music side.** It is not a second copy of the preset
   row — it drives the same picker function and the same dispatch the form uses — but its list is the music folder
   only, and a preset under `presets/sfx/` or any other folder is not on that line and stays on the form's own
   picker. That is the approved shape, not an oversight: the finding was raised 2026-11-14 in the client review as a
   conflict with the sentence above, and the operator's word was "Your recommendations for 1,2,3,4 sound good,
   implement accordingly" on the recommendation to **name the line as an exception rather than widen it**. A line of
   one height in the player is not a form's preset row, and this rule does not reach it; what the rule reaches is a
   second copy of the preset row itself. The card is `CHANGELOG.md` T-847.

## Detail moved out of the guide on 2026-12-05

(this machine's path for it
    is named in `LOCALHOSTS.md`; the first archive was made the same day: 6.9 MB, 149 entries, all 26 suites inside)

**Why this pairing is the right one for this lane:** one resident model with idle unload off is the state in which a node holds a model's memory after the work has finished *and* keeps serving bytes older than a model file the engine's own webui replaced on the shared store; with idle unload on the memory is returned when the lane is quiet and the next request reads the current file.


**a move inside one filesystem frees nothing**,
    which is exactly what the first pass of this measured: the same free space before and after.

Two corollaries were ruled in the
   same breath: **one load field** — a clear door acts on the preset that field is showing and carries no second copy
   of the store — and **all kinds offered in every form** ("Leave it as today: all kinds everywhere"), which is a
   decision and not an oversight, and the panel names which field a pick went to instead of moving it silently. The
   card is `CHANGELOG.md` T-830.