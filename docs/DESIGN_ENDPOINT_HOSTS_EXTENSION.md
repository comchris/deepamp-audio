# The hosts–endpoints extension: alias, lane selection on add, localhost and IPv6-safe parsing

Written 2026-12-14 at the operator's word, after Phase B of `docs/DESIGN_PACKAGE_ENDPOINT_OVERHAUL.md` landed
(`CHANGELOG.md` T-1062) and the operator confirmed the midterm consolidation had not happened yet. This extension
makes the consolidation reachable from the panel and hardens the url chain for IPv6 and localhost.

## 1. The operator's spec, and the one ruling taken

Verbatim shape: *"hosts-endpoints (alias name + url as dns or ip+port) -> selection on add if sst or tts or both ->
1 or 2 endpoints … should also support 127.0.0.1 … and be detected as localhost"* and *"make ip parsing ipv6 safe !
- do analysis after implementation for the parsing chain accordingly"*.

The fork put to the operator and answered 2026-12-14: on add with the lane selection set to **both**, the registry
creates **one endpoint carrying both lanes** (`lanes: ["tts","stt"]`) — the consolidation shape from day one, not
two single-lane endpoints. A single-lane selection creates one endpoint with that lane. A host therefore holds
**one or two endpoints**: one when every add picks a single lane or both, two when a host is added once per lane
(the shape the live fleet carries today until a node is consolidated).

## 2. Data model — what changes and what does not

- **Host alias.** Each endpoint entry carries an optional `alias`: the host's display name, given at add, editable
  at update, ≤64 chars of letters/digits/`._-`. It is display identity only — the host key stays derived from the
  url, so two adds naming the same machine group under one host whether or not the alias was typed. The hosts
  store keeps its `{hostKey -> [entry]}` shape; the alias rides on the entry, so **no state-shape migration and no
  version bump**: a restored entry without an alias reads as the empty string, the same way `lanes` and
  `max_loaded_models` already default.
- **localhost.** One canonical loopback identity. The host set `{127.0.0.1, ::1, localhost}` canonicalizes to the
  key `localhost`, and the entry view carries `local: true`. Detection is a read fact, not a behaviour switch: the
  local rule stands (nothing here starts a local engine), there is no ssh/unit door for a local endpoint (there
  never was one in the plugin), and health and model reads are the same plain HTTP they are for any endpoint.
- **lanes.** Unchanged from Phase B: an entry carries its lane set; `both` is `["tts","stt"]`; the chip renders
  when the set has more than one lane; placement, pins and capacity already read the set.

## 3. The parsing chain — one helper, bracket-safe, loopback-aware

Three sites parse or key a url today, and two of them are hand-rolled:

| Site | Today | After |
|---|---|---|
| `isSafeUrl` / `URL_RE` (:7467) | regex `[A-Za-z0-9._-]+` host — **refuses brackets and colons**, so `http://[::1]:8963` is refused | WHATWG `URL` parse; bracketed IPv6 accepted, bare IPv6 and zone ids (`%…`) refused with a reason naming the fix |
| `hostKeyOf` (:7820) | hand-rolled regex; port regex unsafe on IPv6; no canonicalization | WHATWG parse first (parser strips brackets and lowercases), then `canonicalHostKey`; legacy regex kept only as a fallback for input the parser refuses |
| `canonicalAuthority935` (origin policy) | WHATWG-based, deliberately strict | untouched — it is an allow-list door, and its strictness on an unbracketed IPv6 is intended |

`canonicalHostKey(host)` is the single place loopback and case are decided: lowercase, brackets stripped, the
loopback set mapped to `localhost`, everything else returned as the parser gave it. Every host-keyed read — the
machines view, the census, the install-machine lock, the promote path — keeps calling `hostKeyOf`, so canonicalization
lands everywhere at once and the live fleet's keys (dns names and IPv4) are unchanged by it: the parser returns
those identically, so **no host key moves and no migration is needed**.

The url gate itself (`cleanEndpointRouteInput`'s url half) keeps its refusal shape and its message family; only the
test behind it changes, and a refusal now names which half of an IPv6 literal broke it (unbracketed, zone id,
userinfo, path) rather than the generic "must look like http(s)://host[:port]".

## 4. The add flow — panel, verb, tool

- **Panel add form.** Three controls become four: **alias** (text, optional), **url**, **lane** (`tts` / `stt` /
  `both`), **route** (`speech` / `tasks`). `both` sends `lanes: ["tts","stt"]` with `fn` set to the first lane; the
  host owns the rest. The form's hover stops pointing at a field the form did not have — it names what the control
  does.
- **Verb.** `endpoint_add` / `endpoint_update` accept `alias` beside the fields Phase B added; `lanes` already
  carries `["tts","stt"]`. No new verb.
- **Tool.** `audio_registry` carries `alias` on add and update beside `lanes`; `audio_status` slots and the view
  answer `alias` and `local`.
- **Row and edit form.** A row whose entry carries an alias shows it as the host's name beside the slot label; the
  edit form carries the alias and the lane set, which is the consolidation path: editing a single-lane endpoint's
  lanes to both, once its engine serves both routes on its one url.

## 5. Tests and re-cuts

New assertions inside the plumbing cap (8–12 per region): IPv6 literal accepted at the gate and keyed canonically;
unbracketed IPv6 and zone id refused with the reason naming the fix; `127.0.0.1` / `::1` / `localhost` canonicalize
to one key and answer `local: true`; alias round-trips add → view → update; the add form's `both` selection sends
the two-lane set (panel suite). Re-cuts, dated per AGENTS.md §8 item 5, only where a refusal string or a key moves;
none dropped. The host suite runs as a background job read by its exit code.

## 6. The post-implementation analysis (the operator's PS)

The whole parsing chain, audited site by site after the code landed. Per site: is it IPv6-safe, does it
canonicalize loopback, and what gap was found.

- **The url gate and `isSafeUrl` / `urlRefusal`** — rewritten on the WHATWG parser, and now the one place that
  decides both safety and the reason. A bracketed IPv6 literal (`http://[::1]:8963`) is accepted; a bare IPv6
  literal is refused with a reason naming the fix; an IPv6 zone id is refused; userinfo is refused. A path is
  allowed here — that is the pinned `shell_safety` contract, which holds `isSafeUrl` accepts a url with a path —
  and is refused one door up, at the endpoint gate. The old `URL_RE`, whose host class excluded brackets and
  colons and so refused every IPv6 literal, is gone.
- **`hostKeyOf`** — parser-first: the WHATWG parser strips brackets and lowercases, then `canonicalHostKey` folds
  the loopback forms; a scheme-less or unparseable input falls back to the legacy regex reading and the same
  canonicalization. IPv6-safe and loopback-canonical at every call site that keys a machine — registry filing,
  restore, the placement caps, job stamps, the machines view, census resolution and the promote path.
- **`canonicalHostKey`** — the single place that decides case, brackets and loopback: lowercase, strip a bracket
  pair, fold `127.0.0.1`, `::1` and `localhost` to one key. The live fleet's dns and IPv4 keys are unchanged by
  it, so nothing migrates.
- **The endpoint gate** — answers `urlRefusal`'s named reason, then refuses a path: an endpoint url is
  host[:port], and a path would send every engine call to the wrong place.
- **The origin allow-list (`canonicalAuthority935`)** — unchanged, and its strictness is intended: its canonical
  form drops the brackets the parser strips, so a bracketed IPv6 authority never equals its raw form and is
  refused. An IPv6 authority in `allowed_origins` is therefore not accepted. It is a security door and the lane
  is reached over IPv4 and dns in practice, so it is left as ruled; closing it would mean bracket-preserving
  canonicalization of a security matcher.
- **The Host/loopback fence (`hostAdmitted983`)** — already IPv6-safe: it strips a bracket pair and admits `::1`,
  `0:0:0:0:0:0:0:1`, `localhost`, any `.localhost` name and any `127.x.x.x`. No gap found, no change made.
- **The client's display** — shows the url and the derived host; the alias and the loopback marker ride on the
  entry view as `alias` and `local` and are drawn on the row (§4).

**Found and closed:** a bare IPv6 literal is refused with a reason naming the fix; loopback is one key at every
host-keyed site; IPv6 literals pass the gate and `hostKeyOf`. **Left by design:** the origin allow-list does not
accept an IPv6 authority (a security door with a strict canonical form).

## 7. Sequencing

Region chunks under ~200 lines in-session (no subagent while a GPU slot is in play, AGENTS.md §8 item 4): (1) the
parsing helper and the gate, (2) the alias field and the view keys, (3) the panel form and row, (4) the tool
parameters, (5) tests and re-cuts, (6) the parsing-chain analysis. A snapshot before the first edit of each file and
at every green checkpoint (§8 item 1); the commit follows the operator's word and the operator's look at the new
form (§8 items 11 and 14).