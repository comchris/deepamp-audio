// DEEPAMP audio tools: five model-facing tools that drive the audio lane through the
// service the host half of this package provides (`ctx.provide('audioPlay', ...)` in
// lib/index.js).
//
// WHY THIS IS A SEPARATE COMPONENT AND NOT MORE CODE IN lib/index.js
// The DSH way of deciding who may use a tool is composition, not per-agent code: a tool belongs to
// a plugin row and the profile or the preset decides whether that row mounts (measured 2026-11-03 on
// the installed harness's shipped tool plugins: 85 `ctx.tools.register(` call sites against two each
// of `ctx.tools.restrict(` and `.guard(` — subtraction is the exception, a row is the rule). So this
// file is its own subpath plugin with its own row in cordis.patch.yml beside `deepamp-host`.
// That is what makes it work for someone who has only the default presets: they get the lane where
// they enable the row, the panel keeps working when they do not, the token cost follows a
// composition the operator controls, and nothing here depends on a private preset existing.
//
// WHAT THIS FILE DOES NOT OWN
// No audio behaviour. Every tool call goes to `lane()`, which calls the host service, which hands
// the request to the same dispatcher the browser panel's RPCs go through. The validation, the model
// catalog gate, the endpoint placement, the queue, the refusals — all of it is the plugin's existing
// single implementation, reached through a different front door. A tool that reimplemented a verb
// would be a second thing that can be wrong.
//
// WHAT THIS FILE DOES OWN
// The model-facing shape only: what to ask for, what to leave out, how much comes back, and when an
// action must ask the operator first. The card's rule is "low token overhead", and the two levers
// that decide it are the parameter rules (a model that has to guess makes an extra call, a model
// that is told does not) and the size of what a call returns (bounded, with the id or path that
// retrieves the rest, never a log or a JSON dump).
//
// The tools are registered per agent, on `agent.ctx`, and the disposer for each is held in this
// plugin's own effect too, so unloading this component and disposing an agent both remove it.
import z from '@deepseek-ai/schemastery';

// Declared so the loader parks this component until every one of these is live: the host row of
// this package provides `audioPlay`, so when that row is not mounted this one parks and registers
// nothing, instead of throwing in a profile that has no audio lane.
const inject = ['agents', 'tools', 'systemPrompt', 'audioPlay'];

// Each tool is its own switch, which is how the Settings page shows them and how an operator turns
// one off without turning the lane off. Every field is optional with a default: the loader validates
// the row config through this schema before apply() sees it, and a wrong-typed declared value throws
// at activation, so a row that declares nothing gets the whole set and a row that declares one
// boolean keeps the others at their default.
export const Config = z.object({
  render: z.boolean().default(true).description('Offer the tool that puts a job on the audio lane.'),
  status: z.boolean().default(true).description('Offer the read-only tool that reports what the lane is doing.'),
  voices: z.boolean().default(true).description('Offer the voice-registry tool.'),
  control: z.boolean().default(true).description('Offer the tool that asks the browser panel to play, stop, or clear.'),
  // T-1041 (2026-12-12): the registry-mutation door, a standalone switch, default ON.
  registry: z.boolean().default(true).description('Offer the tool that adds, updates or removes an endpoint slot.'),
  // T-1103 (2026-12-19): the debug/ops group — one switch per the operator's ruling, default OFF. Off is
  // zero tokens; who is in the group is a version decision, not runtime config.
  debug: z.boolean().default(false).description('Offer the gated debug group: verification ingest, media ops and diagnostic reads.'),
  // T-903 (2026-11-20, at the operator's word): the default moved to OFF. The ask duplicated a decision the operator
  // had already made by naming the scene and the model, and the rule it stood for — a scene is never re-rendered
  // without the operator saying so — is what their own request satisfies. A row that wants the ask declares
  // `config: { scene_guard: true }`, and the gate itself is unchanged.
  scene_guard: z.boolean().default(false).description('Ask the operator before an agent renders a scene or episode. Off by default since T-903; declare it to turn the ask back on.'),
});

// --- the one door to the lane ---------------------------------------------------------------
// `via:'agent'` is what lets the host tell an agent-made change apart from a panel click: the lane
// records agent actions and holds agent instructions for the panel; the host side of that is the
// `via:'agent'` handling in lib/index.js. The host service's own bounded grace is what a call waits
// on; no tool declares a `timeoutMs` because a lane call cannot be cooperatively cancelled from
// here, and a deadline this code cannot honour is a claim about behaviour that is not true.
function lane(audioPlay, verb, opts) {
  return audioPlay.call(verb, Object.assign({}, opts, { via: 'agent' }));
}

// Bounded output, stated as bounded. Every verb here answers an object; arrays are cut to a length
// that fits a context and the answer says how many it left out, so a partial read is never read as
// a complete one. The id or the path a kept entry carries is how the rest is retrieved — that is
// the point of the bound, not a side effect of it.
var ARRAY_MAX715 = 200;
var ITEMS_MAX715 = 200;
var TEXT_MAX715 = 400;
var DEPTH_MAX715 = 6;

function bounded715(value) {
  var dropped = 0;
  var kept715 = 0;
  function trim(v, depth) {
    if (Array.isArray(v)) {
      // Two limits, and both are needed: a per-list cap keeps one list readable, and the answer-wide
      // cap bounds a payload made of many lists (T-1025 widened both). What was left out is counted
      // either way, so a short answer never reads like a complete one.
      var room715 = Math.max(0, Math.min(ARRAY_MAX715, ITEMS_MAX715 - kept715));
      var keep715 = v.slice(0, room715);
      kept715 += keep715.length;
      if (v.length > keep715.length) dropped += v.length - keep715.length;
      return keep715.map(function (x) { return trim(x, depth + 1); });
    }
    if (v && typeof v === 'object') {
      if (depth >= DEPTH_MAX715) { dropped++; return '[deeper than ' + DEPTH_MAX715 + ' levels — ask for one id]'; }
      var out = {};
      Object.keys(v).forEach(function (k) { out[k] = trim(v[k], depth + 1); });
      return out;
    }
    if (typeof v === 'string' && v.length > TEXT_MAX715) { dropped++; return v.slice(0, TEXT_MAX715) + '...'; }
    return v;
  }
  var trimmed = trim(value, 0);
  if (dropped > 0) {
    if (trimmed && typeof trimmed === 'object' && !Array.isArray(trimmed)) {
      trimmed.bounded = { dropped: dropped, array_max: ARRAY_MAX715, items_max: ITEMS_MAX715,
        note: 'this read was cut short. Ask for one id, one slot, or one path for the full record.' };
    } else {
      trimmed = { value: trimmed, bounded: { dropped: dropped } };
    }
  }
  return trimmed;
}

// The canonical output declaration every tool must carry. The values are the lane's own answers,
// which differ per verb, so the schema declares the shape an answer holds — an `ok` — without
// requiring it: a bounded answer comes back wrapped. A caller of the tool is given the render, not
// the value, so the render says the answer — and the bound above is what keeps that text a size.
// T-1085: booleans can arrive stringified on the tool transport; coerce the schema-declared
// booleans at this boundary so the host gate stays strict and still receives a boolean.
function boolArg716(v) {
  if (typeof v === 'string') { var s = v.trim().toLowerCase(); if (s === 'true') return true; if (s === 'false') return false; }
  return v;
}

function jsonOut715() {
  return {
    schema: {
      type: 'object',
      additionalProperties: true,
      properties: { ok: { type: 'boolean' } },
    },
    render: function (_args, value) { return [{ type: 'text', text: JSON.stringify(value) }]; },
  };
}

// A tool's answer is the lane's answer, bounded. A call that could not reach the lane at all is
// said as a fault rather than as an empty result, because an empty result reads like "nothing is
// running" and that is a different fact.
function laneAnswer715(answer) {
  if (!answer || !answer.json) {
    return { ok: false, error: 'the lane gave no answer' + (answer && answer.status ? ' (http ' + answer.status + ')' : '') };
  }
  return bounded715(answer.json);
}

// T-1106: the settings door's read side - every family's own GET answer, merged raw under its key. No shape
// knowledge lives here, so this can never drift from what the verbs answer; the precedence chain rides in the note.
var SETTINGS_FAMILIES715 = ['limit_one_per_host', 'prefer_primary', 'stt_feed', 'job_timeout', 'generation_ceiling', 'voice_ceiling', 'takes_limit'];
function settingsList715(audioPlay) {
  return Promise.all(SETTINGS_FAMILIES715.map(function (fam) {
    return lane(audioPlay, fam, { method: 'GET' }).then(laneAnswer715, function (err) {
      return { ok: false, error: String((err && err.message) || err || 'the family gave no answer') };
    });
  })).then(function (answers) {
    var families = {};
    SETTINGS_FAMILIES715.forEach(function (fam, i) { families[fam] = answers[i]; });
    return bounded715({ ok: true, settings: families,
      note: 'each family\'s own current answer; precedence is environment > declared Config > persisted setting > default.' });
  });
}

// T-1106: the write side's closed vocabulary - one entry per key, its parse turning the tool's single string
// value into that verb's own body. What a parse cannot read is refused here with its shape named; what passes
// still meets the verb's own validation, which names every bound. origin_policy is deliberately absent: its
// confirm-word door stays with the panel.
var SETTING_SHAPES715 = {
  limit_one_per_host: { parse: function (raw) {
    if (raw === 'true' || raw === 'false') return { body: { enabled: raw === 'true' } };
    return { error: 'limit_one_per_host wants "true" or "false" - the machine-cap switch is a boolean.' };
  } },
  prefer_primary: { parse: function (raw) {
    if (raw === 'true' || raw === 'false') return { body: { enabled: raw === 'true' } };
    return { error: 'prefer_primary wants "true" or "false" - the placement switch is a boolean.' };
  } },
  job_timeout: { parse: function (raw) {
    if (/^-?\d+(\.\d+)?$/.test(raw.trim())) return { body: { seconds: Number(raw.trim()) } };
    return { error: 'job_timeout wants a number of seconds; the verb names its range when it refuses.' };
  } },
  generation_ceiling: { parse: function (raw) {
    if (/^\d+$/.test(raw.trim())) return { body: { ceiling_s: Number(raw.trim()) } };
    return { error: 'generation_ceiling wants a whole number of seconds - 0 lifts the ceiling.' };
  } },
  voice_ceiling: { parse: function (raw) {
    if (/^\d+$/.test(raw.trim())) return { body: { voices: Number(raw.trim()) } };
    return { error: 'voice_ceiling wants a whole number of distinct voices.' };
  } },
  stt_feed: { parse: function (raw) {
    var parsed; try { parsed = JSON.parse(raw); } catch (e715) {
      return { error: 'stt_feed wants a JSON object, e.g. {"rate":"source","channels":"mono"}; a retired mode key is refused by the verb.' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: 'stt_feed wants a JSON object with rate and/or channels.' };
    var body715 = {};
    if (parsed.rate !== undefined) body715.rate = parsed.rate;
    if (parsed.channels !== undefined) body715.channels = parsed.channels;
    if (body715.rate === undefined && body715.channels === undefined) return { error: 'stt_feed wants at least one of rate or channels.' };
    return { body: body715 };
  } },
  takes_limit: { parse: function (raw) {
    var parsed; try { parsed = JSON.parse(raw); } catch (e715) {
      return { error: 'takes_limit wants a JSON object, e.g. {"mode":"limit","max_bytes":1073741824}.' };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: 'takes_limit wants a JSON object with mode and/or max_bytes.' };
    var body715 = {};
    if (parsed.mode !== undefined) body715.mode = parsed.mode;
    if (parsed.max_bytes !== undefined) body715.max_bytes = parsed.max_bytes;
    if (body715.mode === undefined && body715.max_bytes === undefined) return { error: 'takes_limit wants mode and/or max_bytes.' };
    return { body: body715 };
  } },
  set_save_path: { parse: function (raw) {
    var d = raw.trim();
    if (d.charAt(0) !== '/') return { error: 'set_save_path wants an absolute path - the verb additionally refuses quotes and metacharacters; empty resets to the default at the panel.' };
    return { body: { dir: d } };
  } },
};

// --- the five tools -------------------------------------------------------------------------
// Each definition below follows one rule set: describe behaviour rather than implementation, put a
// parameter's rule on the parameter, state each fact once, and leave out the constraints that are
// obvious from the parameter's own name and type. The names are the ones agreed for this lane, and a
// tool name is part of its contract: renaming one changes what every session has already been told.

function renderTool715(audioPlay) {
  return {
    name: 'audio_render',
    description:
      'Put one job on the DEEPAMP audio lane: a single-voice take, a generated take from a prompt, a multi-voice scene, a plan for a scene, a transcription of an audio file, or a voice conversion of a row that already holds audio. The lane queues its work — the answer is the job row and its id, and the audio arrives later, never in this conversation. A model the slot does not serve is refused.',
    parameters: {
      kind: {
        type: 'string', required: true,
        enum: ['take', 'generate', 'scene', 'plan', 'transcribe', 'analysis', 'convert', 'model_install', 'load_model', 'import'],
        description:
          'What kind of job. take is one voice speaking text. generate is one generated take from a prompt — music or a sound effect, whichever side of the generator the model you name serves; the row cannot say which side it got. scene is a multi-voice dialogue rendered as a batch. plan works a scene out and answers what it would do, dispatching nothing. transcribe turns an audio file into text. analysis reads an audio file through the speaker-tagged chain: the speakers are separated and each one\'s words are transcribed. convert turns audio that already exists on the lane into a registered voice: source_job_id names the row holding the audio, target_voice names the voice to convert into. model_install asks one endpoint to install one engine package through that engine\'s own door and opens a lane row that follows the engine\'s own progress answer. load_model asks one endpoint to load an already-installed engine package as a model — the step that makes an installed package dispatchable. import brings an outside source into the store as a row: an http(s) url through the capture door (needs a declared yt-dlp path), any other text as a local path through the import door (its outside-store reach needs the import switch). The shape picks the door.',
      },
      text: { type: 'string', description: 'For take: the words to render. For generate: the prompt that says what to generate.' },
      voice: {
        type: 'string',
        description:
          'For take: a voice name from the registry (audio_voices, list). Leave it out for a model that needs no voice. A design model takes no voice at all — its voice is shaped by instructions, and a voice given with it is dropped. A name the registry holds is used as a sample; any other name is passed to the engine as a name, and a refusal about it is the engine\'s, after the row exists.',
      },
      instructions: { type: 'string', description: 'For a design model: how the voice should sound.' },
      duration_seconds: {
        type: 'number',
        description:
          'For generate: how long the take should be, in seconds. Leave it out and the length comes from that model\'s own capability record, named on the row; a length you name is never replaced.',
      },
      speed: {
        type: 'number',
        description:
          'For take: speech speed multiplier, e.g. 1.2. It rides only where the model\'s own record declares a speed option; elsewhere the dispatch is refused before a row exists and names why. Leave it out and the model\'s own default pace applies.',
      },
      model: {
        type: 'string',
        description:
          'A model the slot this job aims at actually serves. Read it with audio_status (slot_models) first — naming a model from memory is the usual reason a dispatch is refused. On analysis this names the transcription model; the speaker-separation model is the lane\'s own and is not named here. Leaving it out is refused for every kind, a voice take included, and the refusal names the read that lists what the slot serves.',
      },
      package_id: { type: 'string', description: 'For model_install and load_model: the engine package, named exactly as that slot\'s own catalog names it. This tool chooses no package.' },
      fn: { type: 'string', description: 'For model_install and load_model: which lane the package belongs to — tts or stt. Leave it out and it defaults to tts.' },
      file_path: { type: 'string', description: 'For transcribe and analysis: an absolute path to an audio file the plugin may read.' },
      dialogue: {
        type: 'array',
        description: 'For scene and plan: the ordered lines of the scene. Give either dialogue or file, not both — a dialogue array is used when both are present.',
        items: {
          type: 'object',
          properties: {
            voice: { type: 'string', description: 'A registry voice name for this line. Every line must name its speaker: a line with no voice is refused before any part row exists.' },
            text: { type: 'string', description: 'What this speaker says. A [S1]-style marker at the front is removed: the lane writes those markers itself.' },
          },
        },
      },
      file: { type: 'string', description: 'For scene and plan: an absolute path to a batch document the plugin can read.' },
      source: { type: 'string', description: 'For import only: an http(s) url or a local file path — the shape of the text picks which door carries it.' },
      source_job_id: {
        type: 'string',
        description:
          'For convert: the row that holds the audio to convert — from audio_status (recent), or a row this session dispatched.',
      },
      target_voice: {
        type: 'string',
        description:
          'For convert: the registered voice to convert the source into (audio_voices, list).',
      },
      title: { type: 'string', description: 'For scene and plan: the name the render is filed under.' },
      endpoint_id: {
        type: 'string',
        description:
          'Only when the operator has named a slot: primary, or an e-<digits> id from audio_status (slots). A pin is evaluated alone and never falls back to another slot; it aims at the lanes that endpoint serves. Leave it out and the lane places the job itself.',
      },
    },
    output: jsonOut715(),
    execute: function (args) {
      var kind = args.kind;
      if (kind === 'take') {
        var takeBody1137 = {
          text: args.text, voice: args.voice, model: args.model, instructions: args.instructions,
          endpoint_id: args.endpoint_id,
        };
        // T-1137: a named speed rides under options — the key the host's option gate reads; unset sends nothing.
        var spd1137 = Number(args.speed);
        if (args.speed !== undefined && args.speed !== null && isFinite(spd1137) && spd1137 > 0) {
          takeBody1137.options = { speed: String(args.speed) };
        }
        return lane(audioPlay, 'dispatch_tts', { method: 'POST', body: takeBody1137 }).then(laneAnswer715);
      }
      // A generated take goes to the task route, not the speech route: it is the one lane where the
      // plugin's own placement, ceilings and option rules apply. A length is sent only when one was named,
      // and it goes under options.duration_seconds — the key the host's ceiling gate and option gate read.
      // With no length named nothing is added here, which is the case the host fills from the model record.
      if (kind === 'generate') {
        var genBody715 = { task_kind: 'gen', model: args.model, text: args.text, endpoint_id: args.endpoint_id };
        var genLen715 = Number(args.duration_seconds);
        if (args.duration_seconds !== undefined && args.duration_seconds !== null && isFinite(genLen715) && genLen715 > 0) {
          genBody715.options = { duration_seconds: String(args.duration_seconds) };
        }
        return lane(audioPlay, 'dispatch_task', { method: 'POST', body: genBody715 }).then(laneAnswer715);
      }
      if (kind === 'scene' || kind === 'plan') {
        var body = { model: args.model, dialogue: args.dialogue, file: args.file, title: args.title, endpoint_id: args.endpoint_id };
        return lane(audioPlay, kind === 'scene' ? 'dispatch_batch' : 'batch_plan', { method: 'POST', body: body }).then(laneAnswer715);
      }
      // T-892 (TODOS item 74, the operator-s answer of 2026-11-19: "Refuse at the door like T-890 — the tools must name
      // the model from the slot-s catalog"). The host door refuses an unnamed transcription now; this half refuses one
      // before the tool asks the lane for anything, and names the read that answers the question.
      if ((kind === 'transcribe' || kind === 'analysis') && !String(args.model || '')) {
        return Promise.resolve({ ok: false, error: 'a transcription and a speaker analysis both need a model named — this tool carries no default for it. Read what the slot you aim at serves with audio_status {what:"slot_models", fn:"stt"} and name one of those.' });
      }
      if (kind === 'transcribe') {
        return lane(audioPlay, 'dispatch_stt', { method: 'POST', body: {
          file_path: args.file_path, model: args.model, endpoint_id: args.endpoint_id,
        } }).then(laneAnswer715);
      }
      if (kind === 'analysis') {
        return lane(audioPlay, 'dispatch_speaker_asr', { method: 'POST', body: {
          file_path: args.file_path, asr_model: args.model, endpoint_id: args.endpoint_id,
        } }).then(laneAnswer715);
      }
      // T-899 (TODOS part one item 83(a), the operator-s word of 2026-11-20: "usually 1 - explain in more detail
      // and tag for current - still v0.1.0"). Voice exchange — turning audio that already exists into a registered
      // voice — is a route the host door has driven for a while (dispatch_task, task_kind "vc"): it stages the
      // reference sample, places the row, honours a pin, and refuses before the row exists on a family that cannot
      // read a speaker reference at all. What was missing was the door on the agent side, so the route was reachable
      // only through a raw verb — and a raw verb leaves to the caller the things this plugin already knows how to do.
      // Nothing new is built here: this maps onto the same verb, so there is one request path, one staging leg, one
      // capability bar, rather than a second copy of them living in the tool half.
      if (kind === 'convert') {
        // Three refusals at the door, each naming the read that answers the question, none of them carrying a
        // default. This is the shape T-890 and T-892 settled for the other kinds: refuse before the lane is asked
        // for anything, and never invent a model — a tool cannot know which family a model name belongs to, and a
        // guess about a conversion family is exactly the fault the host bar exists to stop.
        if (!String(args.source_job_id || '')) {
          return Promise.resolve({ ok: false, error: 'a conversion needs the row that holds the audio — source_job_id. Read it with audio_status (recent), or name a row this session dispatched.' });
        }
        if (!String(args.target_voice || '')) {
          return Promise.resolve({ ok: false, error: 'a conversion needs a target voice — a registered voice name, from audio_voices (list). This tool sends no sample and no path: the lane stages the voice-s own sample onto the endpoint that renders the take.' });
        }
        if (!String(args.model || '')) {
          return Promise.resolve({ ok: false, error: 'a conversion needs a model named — this tool carries no default for it. Read what the slot you aim at lists with audio_status (slot_models); the lane refuses a model that slot does not list, and refuses a family that cannot read a speaker reference, before a row exists.' });
        }
        return lane(audioPlay, 'dispatch_task', { method: 'POST', body: {
          task_kind: 'vc', model: args.model, source_job_id: args.source_job_id,
          target_voice: args.target_voice, endpoint_id: args.endpoint_id,
        } }).then(laneAnswer715);
      }
      if (kind === 'model_install') {
        // No package is chosen here: what a slot can install is that slot's own answer.
        if (!String(args.package_id || '')) {
          return Promise.resolve({ ok: false, error: "an install needs a package_id — the id that slot's own catalog names it by. endpoint_library {fn, id} answers what a slot can install; this tool chooses no package and no model." });
        }
        return lane(audioPlay, 'model_install', { method: 'POST', body: {
          fn: args.fn || 'tts', package_id: args.package_id, endpoint_id: args.endpoint_id,
        } }).then(laneAnswer715);
      }
      if (kind === 'load_model') {
        // No package is chosen here: what a slot has installed is that slot's own answer. This is the load
        // half model_install points at — an installed package becomes a dispatchable model through it.
        if (!String(args.package_id || '')) {
          return Promise.resolve({ ok: false, error: "a load needs a package_id — the id that slot's own catalog names it by. endpoint_library {fn, id} answers what a slot has installed; this tool chooses no package and no model." });
        }
        return lane(audioPlay, 'load_model', { method: 'POST', body: {
          fn: args.fn || 'tts', package_id: args.package_id, endpoint_id: args.endpoint_id,
        } }).then(laneAnswer715);
      }
      if (kind === 'import') {
        // T-1120: one agent door over the two existing source verbs — the shape of `source` picks
        // the door and each verb keeps its own gate. No new route, no lib change.
        var src = String(args.source || '');
        if (!src) {
          return Promise.resolve({ ok: false, error: 'an import needs a source — an http(s) url, fetched by the capture door (needs a declared yt-dlp path), or a local file path, imported by the import door. The shape of the text picks the door; nothing left the lane and no row exists.' });
        }
        if (/^https?:\/\//i.test(src)) {
          return lane(audioPlay, 'capture_url', { method: 'POST', body: { url: src } }).then(laneAnswer715);
        }
        return lane(audioPlay, 'import_path', { method: 'POST', body: { path: src } }).then(laneAnswer715);
      }
      return Promise.resolve({ ok: false, error: 'unknown kind' });
    },
  };
}

function statusTool715(audioPlay) {
  return {
    name: 'audio_status',
    description:
      'Read what the audio lane is doing now: what is queued or running, which slots exist, whether a slot answers, what one slot serves, or one job by its id. A read changes nothing. A long list is cut short and says how much it left out; the id or path it names is how you get the rest.',
    parameters: {
      what: {
        type: 'string', required: true,
        enum: ['lane', 'slots', 'slot_health', 'slot_models', 'lane_models', 'job', 'models', 'storage', 'settings', 'recent'],
        description:
          'lane is queue state across both lanes, including which machines already hold jobs. slots is the endpoint registry for one lane — each entry names the lanes it serves. slot_health probes whether a slot answers, right now. slot_models is what one slot serves (needs id). job is one job row (needs job_id). models is the plugin\'s model audit across its slots. storage is what the store holds. settings is what every persisted setting family answers right now, merged from each family\'s own GET. recent is what the lane tools have already done.',
      },
      fn: { type: 'string', enum: ['tts', 'stt'], description: 'Which lane. slots, slot_models and lane_models need it; lane answers both lanes at once; slot_health without it reads both.' },
      id: { type: 'string', description: 'For slot_models: the slot to ask about, from slots — primary, or an e-<digits> id. For slot_health it is optional, and with no id that read covers the primary and every registered entry of the lane it is asked of.' },
      job_id: { type: 'string', description: 'For job: the row id, as a render answer or a recent entry named it.' },
    },
    output: jsonOut715(),
    execute: function (args) {
      var what = args.what;
      if (what === 'lane') return lane(audioPlay, 'queue_status', {}).then(laneAnswer715);
      if (what === 'slots') return lane(audioPlay, 'endpoint_registry', { query: { fn: args.fn || 'tts' } }).then(laneAnswer715);
      if (what === 'slot_health') return lane(audioPlay, 'endpoint_health', { method: 'POST', body: { fn: args.fn, id: args.id } }).then(laneAnswer715);
      if (what === 'slot_models') return lane(audioPlay, 'endpoint_models', { method: 'POST', body: { fn: args.fn, id: args.id } }).then(laneAnswer715);
      // T-946: one list across the slots of a lane, each row naming the slots that declare it. This is the
      // read that answers "what can this fleet actually do", which no single slot's list can.
      // T-1151: the tool surface declares no refresh parameter; the host-s refresh path stays reachable by direct verb call.
      if (what === 'lane_models') return lane(audioPlay, 'get_models', { query: { fn: args.fn || 'tts', scope: 'all', refresh: '' } }).then(laneAnswer715);
      if (what === 'job') return lane(audioPlay, 'job_status', { query: { job_id: args.job_id } }).then(laneAnswer715);
      if (what === 'models') return lane(audioPlay, 'models_audit', {}).then(laneAnswer715);
      if (what === 'storage') return lane(audioPlay, 'storage_status', {}).then(laneAnswer715);
      // T-1106: one read across the persisted settings families an agent debugs with — raw merged answers.
      if (what === 'settings') return settingsList715(audioPlay);
      if (what === 'recent') return lane(audioPlay, 'lane_activity', { query: { since: 0 } }).then(laneAnswer715);
      return Promise.resolve({ ok: false, error: 'unknown what' });
    },
  };
}

function voicesTool715(audioPlay) {
  return {
    name: 'audio_voices',
    description:
      'The voice registry this plugin holds: list it, register a voice from a WAV the plugin can read, remove one, ask what kind of voice request a model can serve, or measure how much of a voice sample is sound. A voice is a name plus the sample and transcript this plugin stores; nothing here is copied to an engine by hand.',
    parameters: {
      what: {
        type: 'string', required: true,
        enum: ['list', 'register', 'remove', 'modes', 'measure'],
        description:
          'list is the registry as this plugin holds it. register adds a voice from a sample. remove takes one out. modes answers what kinds of voice request one model can serve. measure reports how much of a voice sample is sound rather than silence.',
      },
      name: { type: 'string', description: 'For register: the new name — letters, digits, underscore and hyphen, starting with a letter or digit, at most 64 characters. The same shape gates the speaker a batch line names. For remove and measure: the voice to act on.' },
      file_path: { type: 'string', description: 'For register: an absolute path to a WAV the plugin can read.' },
      asr_model: { type: 'string', description: 'For register: the transcription model that reads the sample for its reference text. A model the slot does not serve is refused.' },
      overwrite: { type: 'boolean', description: 'For register: true replaces a voice that already holds that name — the sample and its reference text are re-read from the file named. Without it an existing name is refused.' },
      model: { type: 'string', description: 'For modes: the model to ask about.' },
      endpoint_id: { type: 'string', description: 'For modes: the slot to ask about it on, from audio_status (slots) — primary or an e-<digits> id. A model a second slot declares has its answer on that slot; asked of the wrong one it reads unknown.' },
      fn: { type: 'string', enum: ['tts', 'stt'], description: 'For modes: which lane the model is on. Leave it out to ask about the tts lane.' },
      all: { type: 'boolean', description: 'For measure: true measures the whole registry once instead of one voice.' },
    },
    output: jsonOut715(),
    execute: function (args) {
      var what = args.what;
      if (what === 'list') return lane(audioPlay, 'voice_registry', {}).then(laneAnswer715);
      if (what === 'register') {
        // T-892: registering a voice asks the lane to transcribe the sample, so this tool names the model that does it.
        if (!String(args.asr_model || '')) {
          return Promise.resolve({ ok: false, error: 'register needs an asr_model named — this tool carries no default for it. Read what the transcription slot serves with audio_status {what:"slot_models", fn:"stt"} and name one of those.' });
        }
        var body949 = { name: args.name, file_path: args.file_path, asr_model: args.asr_model };
        // T-949: the host door names its replacement flag; without the flag an existing name is refused.
        if (boolArg716(args.overwrite) === true) body949.overwrite = true;
        return lane(audioPlay, 'save_voice', { method: 'POST', body: body949 }).then(laneAnswer715);
      }
      if (what === 'remove') return lane(audioPlay, 'delete_voice', { method: 'POST', body: { name: args.name } }).then(laneAnswer715);
      if (what === 'modes') return lane(audioPlay, 'voice_modes', { query: { fn: args.fn || 'tts', model: args.model, endpoint_id: args.endpoint_id } }).then(laneAnswer715);
      if (what === 'measure') return lane(audioPlay, 'voice_speech_probe', { method: 'POST', body: { name: args.name, all: boolArg716(args.all) } }).then(laneAnswer715);
      return Promise.resolve({ ok: false, error: 'unknown what' });
    },
  };
}

function controlTool715(audioPlay) {
  return {
    name: 'audio_control',
    description:
      'Ask the browser panel to do its own transport: play one finished take, stop what it is playing, or clear its finished rows. It can also arm or disengage the panel\'s auto-generation chain (auto_gen with a mode). The instruction is held for the panel and carried out only while the panel is open — the answer says that, instead of claiming it happened. It also carries host-side row controls - cancel, abort, halt, halt_lane, retry, flag, unflag - which act on rows directly through the same verbs the panel uses; those are not held for the panel.',
    parameters: {
      what: {
        type: 'string', required: true,
        enum: ['play', 'stop', 'clear', 'auto_gen', 'cancel', 'abort', 'halt', 'halt_lane', 'lane', 'retry', 'flag', 'unflag', 'set_setting'],
        description:
          'play starts one finished row in the panel (needs job_id; a queued or failed row has no take to hear). stop is the panel\'s own stop button: it stops the take, or the station when the station is what is playing. clear retires finished rows; a row still waiting in the queue is taken out of the line first, so no queued row survives a clear, and that costs the endpoint nothing. A row the lane is running is left alone — only its own control stops it. No audio file is deleted. Row controls, host-side and not held for the panel: cancel asks a running row to be killed; abort takes a queued row out of the line; halt reads the row first and does the right thing - dequeue when it waits, kill when it runs, an honest answer when there is nothing left to stop; halt_lane kills what the named lane runs now (needs fn); lane holds or releases a lane queue via action - pause parks it, resume runs it again (needs fn); retry re-runs an error or aborted row faithfully; flag marks a row for a human with a token and a note; unflag clears the marks.',
      },
      mode: { type: 'string', description: 'For auto_gen only: "on" arms the panel\'s chain (its next press of generate is what starts it, which is the shape that control has) or "off" disengages it. Rows the chain already dispatched keep running either way. auto_gen without a mode is refused.' },
      job_id: { type: 'string', description: 'For play: the id of a finished row, from an audio_render answer or audio_status (recent). For the row controls (cancel, abort, halt, retry, flag, unflag): the row acted on.' },
      fn: { type: 'string', description: 'For halt_lane and lane: tts or stt - the lane this acts on.' },
      action: { type: 'string', enum: ['pause', 'resume'], description: 'For lane only: pause parks the queue, resume lets it run again.' },
      flag: { type: 'string', description: 'For flag / unflag: the token naming what the mark is for, e.g. retry-questioned.' },
      note: { type: 'string', description: 'For flag only: one short sentence a human reads beside the token.' },
      key: { type: 'string', enum: ['limit_one_per_host', 'prefer_primary', 'stt_feed', 'job_timeout', 'generation_ceiling', 'voice_ceiling', 'takes_limit', 'set_save_path'], description: 'For set_setting only: the setting family to write. Booleans (limit_one_per_host, prefer_primary) take "true" or "false"; the seconds families (job_timeout, generation_ceiling, voice_ceiling) take a number; stt_feed and takes_limit take a JSON object string whose shape their refusals name; set_save_path takes an absolute path - its current value is read from the storage op because the verb is POST-only.' },
      value: { type: 'string', description: 'For set_setting only: the new value in the grammar its key names. The verb\'s own validation is the final gate and names every bound; agent-made changes are recorded through the same via tagging the row controls use.' },
    },
    output: jsonOut715(),
    execute: function (args) {
      // The transport set stays held for the panel; the row controls (T-1097) act host-side through the same
      // verb seam every other tool rides, and the unified halt reads the row before it chooses.
      var what = args.what;
      if (what === 'play' || what === 'stop' || what === 'clear' || what === 'auto_gen') {
        var held = audioPlay.ask(args.what, { job_id: args.job_id, mode: args.mode });
        return Promise.resolve(bounded715(held));
      }
      if (what === 'halt_lane') {
        if (args.fn !== 'tts' && args.fn !== 'stt') {
          return Promise.resolve(bounded715({ ok: false, error: 'halt_lane needs fn - tts or stt, the lane whose running work is killed' }));
        }
        return lane(audioPlay, 'abort_fn', { method: 'POST', body: { fn: args.fn } }).then(laneAnswer715);
      }
      // T-1116: lane hold/release rides the pause_fn / resume_fn verbs the panel uses; lane query stays in audio_status.
      if (what === 'lane') {
        if (args.fn !== 'tts' && args.fn !== 'stt') {
          return Promise.resolve(bounded715({ ok: false, error: 'lane needs fn - tts or stt, the lane whose queue is held or released' }));
        }
        if (args.action !== 'pause' && args.action !== 'resume') {
          return Promise.resolve(bounded715({ ok: false, error: 'lane needs an action - pause parks the queue, resume lets it run again' }));
        }
        return lane(audioPlay, args.action === 'pause' ? 'pause_fn' : 'resume_fn', { method: 'POST', body: { fn: args.fn } }).then(laneAnswer715);
      }
      // T-1106: the settings door's write side - a closed key vocabulary riding each family's own verb.
      if (what === 'set_setting') {
        var fam715 = String(args.key || '');
        var shape715 = SETTING_SHAPES715[fam715];
        if (!shape715) {
          return Promise.resolve(bounded715({ ok: false, error: 'set_setting knows these keys only: ' + Object.keys(SETTING_SHAPES715).join(', ') + '. origin_policy is not among them - its confirm-word door stays with the panel.' }));
        }
        if (args.value === undefined || args.value === null || String(args.value) === '') {
          return Promise.resolve(bounded715({ ok: false, error: 'set_setting needs a value for ' + fam715 + ' - its grammar is named in the key description.' }));
        }
        var parsed715 = shape715.parse(String(args.value));
        if (parsed715.error) return Promise.resolve(bounded715({ ok: false, error: parsed715.error }));
        return lane(audioPlay, fam715, { method: 'POST', body: parsed715.body }).then(laneAnswer715);
      }
      if (typeof args.job_id !== 'string' || !args.job_id) {
        return Promise.resolve(bounded715({ ok: false, error: (what || 'that operation') + ' needs job_id - the row it acts on' }));
      }
      if (what === 'cancel') return lane(audioPlay, 'cancel_job', { method: 'POST', body: { job_id: args.job_id } }).then(laneAnswer715);
      if (what === 'abort') return lane(audioPlay, 'abort_job', { method: 'POST', body: { job_id: args.job_id } }).then(laneAnswer715);
      if (what === 'retry') return lane(audioPlay, 'retry_job', { method: 'POST', body: { job_id: args.job_id } }).then(laneAnswer715);
      if (what === 'flag') return lane(audioPlay, 'job_flag', { method: 'POST', body: { job_id: args.job_id, flag: args.flag, note: args.note } }).then(laneAnswer715);
      if (what === 'unflag') return lane(audioPlay, 'job_flag_clear', { method: 'POST', body: { job_id: args.job_id, flag: args.flag } }).then(laneAnswer715);
      if (what === 'halt') {
        return lane(audioPlay, 'job_status', { query: { job_id: args.job_id } }).then(function (st) {
          // A status read arrives with the row flat or nested under job; both shapes are read.
          var answer = st && st.json ? st.json : null;
          var row = answer && answer.job ? answer.job : answer;
          var status = row && typeof row.status === 'string' ? row.status : '';
          if (status === 'queued') return lane(audioPlay, 'abort_job', { method: 'POST', body: { job_id: args.job_id } }).then(laneAnswer715);
          if (status === 'running') return lane(audioPlay, 'cancel_job', { method: 'POST', body: { job_id: args.job_id } }).then(laneAnswer715);
          if (status) return bounded715({ ok: false, error: 'the row is already ' + status + ' - nothing left to stop' });
          return bounded715(answer || { ok: false, error: 'the lane gave no row for that job_id' });
        });
      }
      return Promise.resolve(bounded715({ ok: false, error: 'unknown what' }));
    },
  };
}

// T-1041 (2026-12-12): the registry-mutation door — add / update / remove / promote, a standalone switch,
// default ON at the operator's word. The verbs it reaches are the panel's own, with their validation
// untouched; reads stay in audio_status. T-1118 (2026-12-21): promote joins the door at the operator's
// word — endpoint_promote is now one of its kinds, and it still displaces the current primary.
function registryTool715(audioPlay) {
  return {
    name: 'audio_registry',
    description:
      'The endpoint registry this plugin holds — the slots a lane places work on. add registers a slot the operator has named; update changes a slot-s own flags, its endpoint row and — for id "primary" — its url and route too (the guards set_endpoint applies); remove takes one out; promote makes one of them the primary. An endpoint row carries the lanes the endpoint serves, its models root, how many models it holds at once, and whether an api key is set (the key itself is never logged and never answered back). A write decides where the lane can send work, so it is for machines the operator has admitted: never add a slot to work around a hold, and a held or disabled slot takes its whole machine with it. Reads — what slots exist, which lanes each serves, whether one answers, what one serves — are in audio_status; this tool changes the registry and nothing else.',
    parameters: {
      what: {
        type: 'string', required: true,
        enum: ['add', 'update', 'remove', 'promote'],
        description:
          'add registers a new slot on one lane. update changes a slot-s own flags. remove takes a slot out; on the primary it needs clear:true and UNSETS the primary — the fresh-install state. promote makes one registry slot the primary and displaces the current one into the registry.',
      },
      fn: { type: 'string', enum: ['tts', 'stt'], description: 'Which lane the slot is on — tts or stt. Every kind needs it.' },
      url: { type: 'string', description: 'For add: the engine-s own address, http://host[:port]. A url that IS the primary, or that another entry already holds, is refused — one url is one endpoint. For update: moves the slot to a new address.' },
      route: { type: 'string', enum: ['speech', 'tasks'], description: 'For add and update: which route the engine answers on — "speech" (the default) or "tasks".' },
      id: { type: 'string', description: 'For update, remove and promote: the slot to act on — "primary" or an e-<digits> id, from audio_status (slots). For promote it is the e-<digits> slot to make primary. On the primary only its flags move here; its url and route belong to another door.' },
      enabled: { type: 'boolean', description: 'For update: true puts the slot back in placement and clears its hold; false takes it out and signs the hold as the operator-s own. Its queued rows stay queued — a disabled slot is a wait, not a failure.' },
      batch_allowed: { type: 'boolean', description: 'For update: whether the slot may take batch work. Leave it out to leave it as it is.' },
      models: {
        type: 'array',
        items: { type: 'string' },
        description: 'For add and update: a declared model list — only what the operator has named; the usual answer is to leave it out and let audio_status (slot_models) read the engine-s own.',
      },
      backend: { type: 'string', description: 'For add and update: the engine-s own kind — audio.cpp. Defaults to audio.cpp.' },
      lanes: {
        type: 'array',
        items: { type: 'string', enum: ['tts', 'stt'] },
        description: 'For add and update: the lanes this endpoint serves — one or both. An endpoint that serves both is one endpoint, not two slots. Defaults to the fn named.',
      },
      models_root: { type: 'string', description: 'For add and update: the absolute path of the model root on that machine. An empty string clears it.' },
      max_loaded_models: { type: 'number', description: 'For add and update: how many models this endpoint holds at once — a whole number of 0 or more, or null for unread (scheduling then falls back to its default cap).' },
      api_key: { type: 'string', description: 'For add and update: the engine-s api key. Never logged and never answered back — the registry row says whether a key is set (api_key_set), not the key. An empty string clears it.' },
      alias: { type: 'string', description: 'For add and update: the host-s display name for this endpoint (letters, digits, dot, underscore or hyphen, at most 64). Display only — the host is keyed by its url, so two adds naming one machine group together whether or not an alias was typed. An empty string clears it.' },
      clear: { type: 'boolean', description: 'For remove on the primary: true unsets the primary — the fresh-install state. Without it the primary cannot be removed.' },
    },
    output: jsonOut715(),
    execute: function (args) {
      // T-1085: the presented schema and this implementation disagreed on the discriminator name; accept both.
      var what = args.what || args.action;
      if (what === 'add') {
        if (typeof args.url !== 'string' || !args.url.trim()) {
          return Promise.resolve({ ok: false, error: 'add needs a url — the engine-s own address, http://host[:port]. A url that IS the primary, or that another entry already holds, is refused; one url is one endpoint. The registry as it stands is audio_status {what:"slots"}.' });
        }
        return lane(audioPlay, 'endpoint_add', {
          method: 'POST',
          body: { fn: args.fn, url: args.url, route: args.route, enabled: boolArg716(args.enabled), batch_allowed: boolArg716(args.batch_allowed), models: args.models, backend: args.backend, lanes: args.lanes, models_root: args.models_root, max_loaded_models: args.max_loaded_models, api_key: args.api_key, alias: args.alias },
        }).then(laneAnswer715);
      }
      if (what === 'update' || what === 'remove') {
        if (typeof args.id !== 'string' || !args.id) {
          return Promise.resolve({ ok: false, error: what + ' needs the slot to act on — id, "primary" or an e-<digits> id, from audio_status {what:"slots"}.' });
        }
        var verb715 = what === 'update' ? 'endpoint_update' : 'endpoint_remove';
        var body715 = what === 'update'
          ? { fn: args.fn, id: args.id, url: args.url, route: args.route, enabled: boolArg716(args.enabled), batch_allowed: boolArg716(args.batch_allowed), models: args.models, backend: args.backend, lanes: args.lanes, models_root: args.models_root, max_loaded_models: args.max_loaded_models, api_key: args.api_key, alias: args.alias }
          : { fn: args.fn, id: args.id, clear: boolArg716(args.clear) };
        return lane(audioPlay, verb715, { method: 'POST', body: body715 }).then(laneAnswer715);
      }
      if (what === 'promote') {
        // T-1118: endpoint_promote is the set-as-primary verb; it names the registry slot to promote, never "primary".
        if (typeof args.id !== 'string' || !args.id) {
          return Promise.resolve({ ok: false, error: 'promote needs the slot to make primary — an e-<digits> registry id from audio_status {what:"slots"}; the current primary is not promoted to itself.' });
        }
        return lane(audioPlay, 'endpoint_promote', { method: 'POST', body: { fn: args.fn, id: args.id } }).then(laneAnswer715);
      }
      return Promise.resolve({ ok: false, error: 'what is one of add, update, remove, promote — this tool changes the registry and nothing else.' });
    },
  };
}

// --- the standing rule that is enforced rather than remembered --------------------------------
// A scene or an episode is never re-rendered without the operator's word, and the rule is enforced
// rather than remembered: a `tools/pre-execute` listener is where that belongs — it may await, and it
// may answer `ask`, which is the decision that puts the question to the operator before the call
// runs. A `ctx.tools.guard()` cannot do it — a guard is synchronous and can only deny. The listener
// owns nothing else, so every other call goes straight through `next()`, which is what a waterfall
// listener that does not own the decision must return.
// T-903 (2026-11-20): what this gate is mounted ON is now something a row declares. The shipped default is off, so
// the rule is carried by the operator naming the scene and the model, and this listener is what an operator adds
// when they want the question asked out loud before the call runs.
function sceneGuard715(ctx) {
  ctx.on('tools/pre-execute', function (exec, next) {
    if (exec.name !== 'audio_render') return next();
    var args = exec.arguments || {};
    if (args.kind !== 'scene') return next();
    return Promise.resolve({
      kind: 'ask',
      reason: 'a scene or episode render is the operator\'s call, not the agent\'s',
      displayReason: {
        en: 'Render this scene or episode? A scene is rendered as a batch of takes, and the standing rule is that one is never re-rendered without the operator saying so.',
      },
    });
  });
}

// The lane-level facts no single tool definition can carry. Kept short on purpose: the rules of each
// tool live in that tool's own description and parameters, and repeating them here would be a second
// place for the same fact to drift.
// No central section name fits an audio lane (the central allocation ends at MCP_SERVERS 3100 and
// resumes at TOOLS_SDK 5000), so this position is chosen inside the tool band, after its last
// central entry. A number is a plain number in that allocation; ties are broken by section name.
var LANE_SECTION_ORDER715 = 3050;

function laneSection715(scoped) {
  return scoped.systemPrompt.section({
    name: 'deepamp:lane',
    order: LANE_SECTION_ORDER715,
    text:
      'The DEEPAMP audio lane is a queue, not a call that returns audio: a render answers with a job id and the lane runs it, so do not wait for audio inside a turn and do not ask again for a take you already hold an id for. What the lane holds — its slots, what each one serves, its voices, its settings — is the operator\'s control surface: read it with the audio tools rather than assuming it.'
      + 'Auto-generation is the panel keeping a generation running ahead of what is playing. Its state is reported to you: the lane read carries auto_gen (armed, off, or unknown when no panel is reporting), and a row the chain started carries auto_started on it. Read it rather than inferring it - a chain lives in a browser and this plugin runs none. After a first setup you have done for the operator (an endpoint that answers and a take that came back well) it is worth mentioning once, in plain words, as something they can turn on: arming it is their press, or yours through audio_control (auto_gen, mode on) while the panel is open, and the chain starts on the next press of a generation control either way.'
      + 'On a first run - a slot that has just been added, a voice registry that is empty, a lane that has rendered nothing yet - the procedure is a document in this package: docs/PROMPT_FIRST_SETUP.md, the same file the agent guide points at. It carries the three test creations in order and the length each one is asked for, how a model is chosen for each from the catalog rather than from that file, and the routine for an engine on this machine with what it needs and where it stops. Read it before setting a machine up instead of inventing an order of your own.',
  });
}

// T-1103: the gated debug group — one tool row behind the `debug` switch, its op enum naming the verbs
// the lane already keeps for exactly this work: verification ingest, the media ops, and the diagnostic
// reads. Each op IS its verb's name; params ride as the query (GET-shaped ops) or the body (POST).
function debugTool715(audioPlay) {
  var OPS1103 = ['batch_audit_attach', 'slice_job', 'resample_audio', 'convert_item', 'diar_to_chunks',
    'mix_audio', 'remux_video', 'wave_peaks', 'job_flags', 'log_tail', 'perf_stats', 'perf_tail',
    'endpoint_failures', 'endpoint_failures_clear'];
  var GET1103 = { wave_peaks: 1, job_flags: 1, log_tail: 1, perf_stats: 1, perf_tail: 1,
    endpoint_failures: 1 };   // T-1151: clearing verdicts is a mutating act - the host gate takes POST only
  return {
    name: 'audio_debug',
    description:
      'The gated debug group, offered only when the operator declares it: verification ingest, media ops and diagnostic reads. Each op is the verb of its own name — batch_audit_attach ingests a verification verdict; slice_job, resample_audio, convert_item, diar_to_chunks, mix_audio and remux_video are the media operations; wave_peaks plus job_flags, log_tail, perf_stats, perf_tail, endpoint_failures and endpoint_failures_clear are the diagnostic reads. params carries that verb\'s own fields as docs/VERBS.md documents them.',
    parameters: {
      op: {
        type: 'string', required: true, enum: OPS1103,
        description:
          'The group member to run — it names the verb of its own name. Omitted params ride as an empty query or body.'
      },
      params: {
        type: 'object',
        description:
          'The verb\'s own fields for this op, exactly as docs/VERBS.md documents them — sent as the query for the GET-shaped ops (wave_peaks, job_flags, log_tail, perf_stats, perf_tail, endpoint_failures) and as the body for the rest (endpoint_failures_clear among them: clearing verdicts is a mutating act).'
      }
    },
    output: jsonOut715(),
    execute: function (args) {
      var op = String((args && args.op) || '');
      if (OPS1103.indexOf(op) < 0) {
        return Promise.resolve(bounded715({ ok: false, error: 'unknown debug op — the enum lists the group' }));
      }
      var p = (args && args.params && typeof args.params === 'object' && !Array.isArray(args.params)) ? args.params : {};
      var opts = GET1103[op] ? { query: p } : { method: 'POST', body: p };
      return lane(audioPlay, op, opts).then(laneAnswer715);
    }
  };
}

// --- per-agent installation -----------------------------------------------------------------
// Registered on the agent's own scope, so one agent's tools are removed with that agent, and held
// here as well, so unloading this component removes them too. Both halves are needed: unloading a
// plugin does not by itself dispose what was registered on an agent context.
function install(agent, ctx, config) {
  var scoped = agent.ctx;
  var audioPlay = ctx.audioPlay;
  var disposers = [];
  var register = function (disposer) { disposers.push(disposer); };
  try {
    // The section is about the tools. With none of them mounted it would describe a lane this agent
    // has no way to touch, so it is registered only when at least one tool is.
    if (config.render || config.status || config.voices || config.control || config.registry || config.debug) register(laneSection715(scoped));
    if (config.render) register(scoped.tools.register(renderTool715(audioPlay)));
    if (config.status) register(scoped.tools.register(statusTool715(audioPlay)));
    if (config.voices) register(scoped.tools.register(voicesTool715(audioPlay)));
    if (config.control) register(scoped.tools.register(controlTool715(audioPlay)));
    if (config.registry) register(scoped.tools.register(registryTool715(audioPlay)));
    if (config.debug) register(scoped.tools.register(debugTool715(audioPlay)));
  } catch (e) {
    for (var i = disposers.length - 1; i >= 0; i--) { try { disposers[i](); } catch (e2) { /* already gone */ } }
    throw e;
  }
  return function () {
    for (var j = disposers.length - 1; j >= 0; j--) { try { disposers[j](); } catch (e3) { /* already gone */ } }
  };
}

function apply(ctx, config) {
  var resolved = {
    render: config.render !== undefined ? config.render : true,
    status: config.status !== undefined ? config.status : true,
    voices: config.voices !== undefined ? config.voices : true,
    control: config.control !== undefined ? config.control : true,
    registry: config.registry !== undefined ? config.registry : true,
    scene_guard: config.scene_guard !== undefined ? config.scene_guard : false,   // T-903: off unless a row declares it
    debug: config.debug !== undefined ? config.debug : false,                     // T-1103: the group is off unless declared
  };
  var installed = new Map();
  var maybeInstall = function (agent) {
    if (installed.has(agent)) return;
    installed.set(agent, install(agent, ctx, resolved));
  };
  for (var agent of ctx.agents.list()) maybeInstall(agent);
  ctx.on('agent/created', function (payload) { maybeInstall(payload.agent); });
  ctx.on('agent/disposed', function (payload) {
    var dispose = installed.get(payload.agent);
    if (dispose) dispose();
    installed.delete(payload.agent);
  });
  if (resolved.scene_guard) sceneGuard715(ctx);
  ctx.effect(function () {
    return function () {
      installed.forEach(function (dispose) { dispose(); });
      installed.clear();
    };
  }, 'deepamp-tools.scopedTools()');
}

export { apply, inject };
