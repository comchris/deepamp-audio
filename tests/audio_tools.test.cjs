// T-715 (tools half): drives tools/index.js with a stub agents/tools/systemPrompt/audioPlay, the
// same way host.test.cjs drives lib/index.js. What it holds the component to:
//   1. the Config the loader validates (defaults, a switch off, a wrong type refused);
//   2. per-agent registration on agent.ctx, from agents.list() AND from agent/created, removed by
//      agent/disposed AND by this component's own effect teardown;
//   3. that each tool is a ToolDefinition the harness will accept (name, description, parameters with
//      the rules on the parameter, an output declaration), and that no tool claims a deadline it cannot honour;
//   4. that every call goes to the lane verb the panel would use, marked via:'agent';
//   5. that what comes back is bounded, and that a missing answer is reported as a fault;
//   6. the standing rule for a scene render, enforced as a tools/pre-execute `ask`.
const path = require('path');
  // T-744 (2026-11-07): the suite reads the renamed key first and the name it had before that
  // date after it, so an environment that still exports the old name points this run at the
  // copy it was meant to point at. The plugin itself follows the same order.
const TOOLS = process.env.DEEPAMP_TOOLS || process.env.AUDIO_PLAY_TOOLS || path.join(__dirname, '..', 'tools', 'index.js');

// A stand-in for the host service the host half provides. Every call is recorded so a test can say
// exactly which verb the lane was asked to run, with what body, and whether it came from an agent.
function makeLane715(answer) {
  const calls = [];
  const asks = [];
  return {
    calls: calls,
    asks: asks,
    service: {
      call(verb, opts) {
        calls.push({ verb: verb, opts: opts || {} });
        return Promise.resolve(answer === undefined ? { status: 200, json: { ok: true, verb: verb } } : answer(verb, opts));
      },
      ask(action, args) {
        asks.push({ action: action, args: args || {} });
        return { ok: true, held: true, action: action };
      },
    },
  };
}

// The scoped services of one agent, and the plugin ctx that owns them. Disposal is real here: a
// disposer taken from a scoped register actually removes what was registered, because the tests that
// ask about teardown are exactly the ones that need it to be true.
function makeToolCtx(lane, agents) {
  const bag = {
    registered: [],
    sections: [],
    events: {},
    effects: [],
    agents: agents || [],
  };
  function scoped() {
    return {
      tools: {
        register(def) {
          bag.registered.push(def);
          return function () {
            const i = bag.registered.indexOf(def);
            if (i >= 0) bag.registered.splice(i, 1);
          };
        },
      },
      systemPrompt: {
        section(spec) {
          bag.sections.push(spec);
          return function () {
            const i = bag.sections.indexOf(spec);
            if (i >= 0) bag.sections.splice(i, 1);
          };
        },
        getSectionOrder(name) { return 0; },
        getContextOrder(name) { return 0; },
      },
    };
  }
  const ctx = {
    audioPlay: lane.service,
    agents: { list: function () { return bag.agents.slice(); } },
    on(ev, cb) { (bag.events[ev] || (bag.events[ev] = [])).push(cb); },
    effect(fn, label) {
      const dispose = fn();
      bag.effects.push({ label: label, dispose: typeof dispose === 'function' ? dispose : function () {} });
      return function () {};
    },
  };
  bag.newAgent = function (name) { const a = { name: name, ctx: scoped() }; bag.agents.push(a); return a; };
  bag.fire = function (ev, payload) { return Promise.all((bag.events[ev] || []).map(function (cb) { return cb(payload); })); };
  bag.byName = function (name) { return bag.registered.filter(function (d) { return d.name === name; })[0]; };
  bag.toolNames = function () { return bag.registered.map(function (d) { return d.name; }).sort(); };
  return { ctx: ctx, bag: bag };
}

(async function main() {
  const mod = await import('file://' + TOOLS);
  let pass = 0, fail = 0;
  function ok(label, cond, extra) {
    if (cond) { pass++; console.log('  PASS  ' + label); }
    else { fail++; console.log('  FAIL  ' + label + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 300) : '')); }
  }
  // T-1041 contract change (2026-12-12): the tool set grew from four to five — the registry-mutation
  // door, at the operator's settled defaults: "another standalone group ... default to on for
  // installation - the security risk is minor." The defaults, counts and name lists below move with it.
  const NAMES = ['audio_control', 'audio_registry', 'audio_render', 'audio_status', 'audio_voices'];

  // ---- 1. the Config, through the door the loader actually uses -----------------------------
  console.log('--- T-715 a: the Config the loader validates ---');
  ok('T-715 a1: the component declares the services it needs, including the host service by name',
    Array.isArray(mod.inject) && ['agents', 'tools', 'systemPrompt', 'audioPlay'].every(function (n) { return mod.inject.indexOf(n) >= 0; }),
    mod.inject);
  ok('T-715 a2: apply and inject are exported and Config is a schema', typeof mod.apply === 'function' && !!mod.Config && typeof mod.Config['~standard'] === 'object');

  const empty715 = mod.Config['~standard'].validate(undefined);
  // (T-903 contract change, 2026-11-20, at the operator's word: "that "scene door" makes no sense to me at all, why
  // should the user have to verify the agent triggering a batch/scene render ? can we deactivate it by default ?".)
  // The four tool switches keep their `true`. The switch this card moved is `scene_guard`, and it moved to OFF.
  ok('T-715 a3 (T-903 contract change): a row that declares nothing gets the whole tool set, and the scene ask is off',
    !empty715.issues && empty715.value.render === true && empty715.value.status === true
    && empty715.value.voices === true && empty715.value.control === true
    && empty715.value.registry === true && empty715.value.scene_guard === false, empty715);
  const oneOff715 = mod.Config['~standard'].validate({ control: false });
  ok('T-715 a4: one switch off is honoured, and the fields it does not name keep their defaults',
    !oneOff715.issues && oneOff715.value.control === false && oneOff715.value.render === true, oneOff715.value);
  const badType715 = mod.Config['~standard'].validate({ render: 'yes' });
  ok('T-715 a5: a switch that is not a boolean is refused with the field named',
    !!badType715.issues && badType715.issues.some(function (i) { return (i.path || []).join('.') === 'render'; }), badType715.issues);
  const guardOn715b = mod.Config['~standard'].validate({ scene_guard: true });
  ok('T-903: the ask is a switch, not a word — a row that declares scene_guard:true still gets it, and the four tool switches beside it keep their defaults',
    !guardOn715b.issues && guardOn715b.value.scene_guard === true && guardOn715b.value.render === true
    && guardOn715b.value.control === true, guardOn715b.value);
  // What the loader door really does with a name this Config does not declare (measured for T-716 in
  // the installed cordis core): the validated object CARRIES it through. So the contract to hold this
  // component to is the one that matters to a row author — an undeclared name must not act like a
  // switch, and it must not take a tool away or add one. What it does not do, and is stated rather
  // than asserted here, is write an audit line the way the host half does: the Settings page only
  // offers the five declared fields, so an undeclared name can only come from a hand-written row.
  const unknown715 = mod.Config['~standard'].validate({ not_a_tool: true });
  const laneA6 = makeLane715();
  const A6 = makeToolCtx(laneA6);
  A6.bag.newAgent('a6');
  mod.apply(A6.ctx, unknown715.value);
  ok('T-715 a6: a name this Config does not declare is carried through and changes nothing at all',
    unknown715.value.not_a_tool === true && A6.bag.toolNames().join(',') === NAMES.join(','), A6.bag.toolNames());

  // ---- 2. per-agent registration, and both ways it is removed -------------------------------
  console.log('--- T-715 b: registration is per agent, and both teardowns remove it ---');
  const laneB = makeLane715();
  const B = makeToolCtx(laneB);
  B.bag.newAgent('existing'); // an agent that is already here when the component mounts
  mod.apply(B.ctx, empty715.value);
  ok('T-715 b1: an agent that already exists when the component mounts gets the tools',
    B.bag.toolNames().join(',') === NAMES.join(','), B.bag.toolNames());
  ok('T-715 b2: the lane facts are said once, in one scoped section, not in every tool',
    B.bag.sections.length === 1 && typeof B.bag.sections[0].text === 'string', B.bag.sections.length);
  ok('T-715 b3: the section is placed inside the tool band and after its last central entry',
    B.bag.sections[0].order === 3050, B.bag.sections[0].order);

  const created715 = B.bag.newAgent('fresh');
  await B.bag.fire('agent/created', { agent: created715 });
  ok('T-715 b4: an agent created later is given the same set on its own scope',
    B.bag.registered.length === 10, B.bag.registered.length);
  await B.bag.fire('agent/disposed', { agent: created715 });
  ok('T-715 b5: disposing that agent removes what was registered on it, and only that',
    B.bag.registered.length === 5, B.bag.registered.length);
  const teardownB = B.bag.effects.filter(function (e) { return /deepamp-tools/.test(String(e.label)); })[0];
  ok('T-715 b6: the component holds its own effect, named, so unloading it is a thing that can be seen',
    !!teardownB, B.bag.effects.map(function (e) { return e.label; }));
  if (teardownB) teardownB.dispose();
  ok('T-715 b7: unloading the component removes what was registered on the agents that remain',
    B.bag.registered.length === 0 && B.bag.sections.length === 0, [B.bag.registered.length, B.bag.sections.length]);

  // ---- 3. Config gating: a switch off means that tool is not offered ------------------------
  console.log('--- T-715 c: each tool is its own switch ---');
  const laneC = makeLane715();
  const C = makeToolCtx(laneC);
  C.bag.newAgent('c');
  mod.apply(C.ctx, oneOff715.value);
  ok('T-715 c1: with control off the panel-control tool is not registered and the rest still is',
    !C.bag.byName('audio_control') && ['audio_render', 'audio_status', 'audio_voices', 'audio_registry'].every(function (n) { return !!C.bag.byName(n); }),
    C.bag.toolNames());
  const allOff715 = mod.Config['~standard'].validate({ render: false, status: false, voices: false, control: false, registry: false }).value;
  const laneC2 = makeLane715();
  const C2 = makeToolCtx(laneC2);
  C2.bag.newAgent('c2');
  mod.apply(C2.ctx, allOff715);
  ok('T-715 c2: with every tool off nothing is registered, and no section describes tools that are not there',
    C2.bag.registered.length === 0 && C2.bag.sections.length === 0, [C2.bag.registered.length, C2.bag.sections.length]);

  // ---- 4. each definition is a tool the harness will accept ---------------------------------
  // Built on a context with every switch on: what a shape test describes is the shipped shape, and a
  // tool that a different test turned off is not the same claim.
  console.log('--- T-715 d: the shape of a ToolDefinition ---');
  // T-903 (2026-11-20): the shipped default now leaves the scene ask off, so the config these later blocks mount
  // names the switch ON. The shipped-default case is asserted where it belongs (g0), not assumed here.
  const allOn715 = mod.Config['~standard'].validate({ scene_guard: true }).value;
  const laneD = makeLane715();
  const D = makeToolCtx(laneD);
  D.bag.newAgent('d');
  mod.apply(D.ctx, allOn715);
  const defs = NAMES.map(function (n) { return D.bag.byName(n); }).filter(Boolean);
  ok('T-715 d1: every definition carries the fields the tool runtime asks for',
    defs.length === 5 && defs.every(function (d) {
      return typeof d.name === 'string' && typeof d.description === 'string' && d.description.length > 40
        && d.parameters && typeof d.parameters === 'object' && d.output && d.output.schema
        && typeof d.output.schema === 'object' && typeof d.output.render === 'function'
        && typeof d.execute === 'function';
    }), defs.map(function (d) { return d && d.name; }));
  ok('T-715 d2: an output declaration renders to content and declares the one thing every lane answer holds',
    defs.every(function (d) {
      const r = d.output.render({}, { ok: true });
      return Array.isArray(r) && d.output.schema.type === 'object'
        && d.output.schema.properties && d.output.schema.properties.ok;
    }));
  ok('T-715 d3: a required parameter says so on the parameter, the way the harness declares one',
    NAMES.every(function (n) {
      const d = D.bag.byName(n);
      const params = Object.keys(d.parameters);
      return params.some(function (k) { return d.parameters[k].required === true; });
    }));
  ok('T-715 d4: no tool claims a deadline it cannot honour (a lane call is not cooperatively cancellable)',
    defs.every(function (d) { return d.timeoutMs === undefined && d.isConcurrencySafe === undefined; }));
  ok('T-715 d5: every action is chosen by a parameter that names its choices out loud',
    NAMES.every(function (n) {
      const d = D.bag.byName(n);
      const keyed = Object.keys(d.parameters).filter(function (k) { return d.parameters[k].required === true; });
      return keyed.length === 1 && Array.isArray(d.parameters[keyed[0]].enum) && d.parameters[keyed[0]].enum.length > 1;
    }), NAMES.map(function (n) { const d = D.bag.byName(n); return d ? Object.keys(d.parameters).filter(function (k) { return d.parameters[k].required; }) : null; }));
  const bytes715 = defs.reduce(function (n, d) { return n + Buffer.byteLength(JSON.stringify({ name: d.name, description: d.description, parameters: d.parameters })); }, 0);
  const sectionBytes715 = Buffer.byteLength(D.bag.sections[0] ? D.bag.sections[0].text : '');
  // The count is printed from the definitions that were actually registered, never written out in words:
  // a label that names a number by hand is a second number that can disagree with the first. The real
  // comparison — this against the bytes the same reads cost through bash and curl on the running host —
  // is measured in scratch/measure_t715_token_cost.mjs and recorded on the T-715 card, not asserted here,
  // because a test that reads the live host is a test that fails when the host is not there.
  console.log('  MEASURE  ' + defs.length + ' tool definitions: ' + bytes715 + ' bytes; one scoped section: ' + sectionBytes715
    + ' bytes; total model-facing text added per agent: ' + (bytes715 + sectionBytes715) + ' bytes');
  // T-1098 contract change (2026-12-19, operator's "job control should be 'defaults' not 'debug'" + "do the
  // unify"): the ceiling rises from 16 000 to 17 500 for the seven row controls on audio_control - counted
  // here and not assumed; measured at the re-cut: 16 519 bytes.
  // T-1116 contract change (2026-12-21, operator's "the agent should have all functions exposed needed to control
  // the job flow by default" + "maybe in a token friendly way ... make it flexible"): one flexible lane action on
  // audio_control (what=lane, action=pause|resume, riding the existing pause_fn/resume_fn verbs) raises the ceiling
  // from 17 500 to 17 800 - counted here and not assumed; measured at the re-cut: 17 719 bytes.
  // T-1118 contract change (2026-12-21, operator's "add endpoint_promote to agent default verbs to allow setting primary"): promote on
  // audio_registry (what=promote, riding the existing endpoint_promote verb) raises the ceiling from 17 800 to 17 900 - counted here
  // and not assumed; measured at the re-cut: 17 874 bytes.
  // T-1120 contract change (2026-12-22, operator's "1,2,3, do as recommended" on the source-import unification): the import kind on
  // audio_render raises the ceiling from 17 900 to 18 300 - counted here and not assumed; measured at the re-cut: 18 295 bytes.
  // T-1131 contract change (2026-12-24, operator's card answers on TODOS item 330: "a but usable for all endpoints ? why just primary?"
  // + "Build now — uniform door"): the primary-s url/route move through endpoint_update and the audio_registry description names it -
  // raises the ceiling from 18 300 to 18 400 - counted here and not assumed; measured at the re-cut: 18 379 bytes.
  ok('T-715 d6 (ceiling re-raised by T-1098 then T-1116 then T-1118 then T-1120 then T-1131 then T-1137 for the take speed knob, counted here): the model-facing text stays under the ceiling this card set for itself',
    bytes715 + sectionBytes715 < 18700, { bytes: bytes715 + sectionBytes715 });
  // T-1137 contract change (2026-12-27): ceiling 18 400 -> 18 700 for one optional parameter on the take
  // kind. Operator ruling, verbatim: "Expose optional speed in audio_render". Measured after the addition:
  // 18 658 bytes; the +300 keeps the headroom shape of the earlier raises.

  // ---- 5. every call goes to the verb the panel would use, marked as an agent call ----------
  console.log('--- T-715 e: the verbs a tool actually asks for ---');
  const laneE = makeLane715();
  const E = makeToolCtx(laneE);
  E.bag.newAgent('e');
  mod.apply(E.ctx, allOn715);
  const run715 = function (name, args) { return E.bag.byName(name).execute(args, {}); };

  await run715('audio_render', { kind: 'take', text: 'hi', voice: 'kael', model: 'm', endpoint_id: 'primary' });
  ok('T-715 e1: a take is dispatch_tts, POST, with the fields named and nothing else',
    laneE.calls[0].verb === 'dispatch_tts' && laneE.calls[0].opts.method === 'POST'
    && laneE.calls[0].opts.body.text === 'hi' && laneE.calls[0].opts.body.voice === 'kael'
    && laneE.calls[0].opts.body.endpoint_id === 'primary', laneE.calls[0]);
  await run715('audio_render', { kind: 'scene', dialogue: [{ voice: 'kael', text: 'a' }], model: 'm', title: 'p-1' });
  await run715('audio_render', { kind: 'plan', file: '/tmp/x.json', model: 'm' });
  // (T-892 contract change, 2026-11-19, TODOS item 74 closed at the operator-s answer "Refuse at the door like T-890":
  // these two calls used to lean on the host filling a transcription model. The verb mapping this assertion measures
  // is unchanged, so the model is named here and the mapping stays under test; the refusal itself is asserted in the
  // T-892 block below, against the tool, where it now happens.)
  await run715('audio_render', { kind: 'transcribe', file_path: '/tmp/a.wav', model: 'qwen3_asr' });
  await run715('audio_render', { kind: 'analysis', file_path: '/tmp/a.wav', model: 'qwen3_asr' });
  // second request path. The verbs this assertion names are unchanged for every kind that came before it.
    ok('T-715 e2: scene is dispatch_batch, plan is batch_plan, transcribe is dispatch_stt, analysis is dispatch_speaker_asr',
    ['dispatch_batch', 'batch_plan', 'dispatch_stt', 'dispatch_speaker_asr'].join(',')
    === laneE.calls.slice(1).map(function (c) { return c.verb; }).join(','), laneE.calls.map(function (c) { return c.verb; }));
  await run715('audio_status', { what: 'slots', fn: 'stt' });
  await run715('audio_status', { what: 'slot_models', fn: 'tts', id: 'e-11' });
  await run715('audio_status', { what: 'job', job_id: 'ap-1' });
  await run715('audio_status', { what: 'recent' });
  ok('T-715 e3: a read asks for the read-only verbs, with the id on the query the host reads it from',
    laneE.calls[5].verb === 'endpoint_registry' && laneE.calls[5].opts.query.fn === 'stt'
    && laneE.calls[6].verb === 'endpoint_models' && laneE.calls[6].opts.body.id === 'e-11'
    && laneE.calls[7].verb === 'job_status' && laneE.calls[7].opts.query.job_id === 'ap-1'
    && laneE.calls[8].verb === 'lane_activity', laneE.calls.slice(5).map(function (c) { return c.verb; }));
  await run715('audio_voices', { what: 'register', name: 'new-voice', file_path: '/tmp/v.wav', asr_model: 'qwen3_asr' });
  await run715('audio_voices', { what: 'remove', name: 'new-voice' });
  await run715('audio_control', { what: 'play', job_id: 'ap-9' });
  ok('T-715 e4: a voice write is save_voice / delete_voice, and a panel request goes to the held-instruction seam, not to a verb',
    laneE.calls[9].verb === 'save_voice' && laneE.calls[9].opts.body.name === 'new-voice'
    && laneE.calls[10].verb === 'delete_voice'
    && laneE.asks.length === 1 && laneE.asks[0].action === 'play' && laneE.asks[0].args.job_id === 'ap-9',
    { verbs: laneE.calls.slice(9).map(function (c) { return c.verb; }), asks: laneE.asks });
  ok('T-715 e5: every lane call says it came from an agent, which is what lets the host tell the two callers apart',
    laneE.calls.every(function (c) { return c.opts.via === 'agent'; }), laneE.calls.map(function (c) { return c.opts.via; }));
  // T-800 (2026-11-12): the agent may arm or disengage the panel's auto-generation chain, at the operator's word
  // "Suggest and be able to arm it". It goes through the same held-instruction seam as play, stop and clear,
  // because only the panel can carry it out, and the prompt section is what tells the agent the state is there to
  // read rather than to guess at.
  const agCtl715 = await run715('audio_control', { what: 'auto_gen', mode: 'on' });
  const agTool715 = E.bag.byName('audio_control');
  const agSection715 = (E.bag.sections || []).map(function (s715) { return String(s715.text || ''); }).join(' ');
  const agAsk715 = laneE.asks.filter(function (a715) { return a715.action === 'auto_gen'; });
  ok('T-800: an arm asked by the agent reaches the held-instruction seam with its mode, like every other panel request, and the prompt section names both halves of what the lane answers - the chain state and the rows it started',
    agTool715.parameters.what.enum.indexOf('auto_gen') >= 0 && !!agTool715.parameters.mode
    && agAsk715.length === 1 && agAsk715[0].args.mode === 'on'
    && /auto_gen \(armed, off, or unknown/.test(agSection715) && /auto_started/.test(agSection715),
    { enum: agTool715.parameters.what.enum, asks: laneE.asks.map(function (a715) { return a715.action; }), prompt_names_chain_state: /auto_gen/.test(agSection715), prompt_names_marked_rows: /auto_started/.test(agSection715), held: agCtl715 });

  // ---- 5b. T-1041: the registry door routes to the panel's own verbs, and refuses at the door ----
  console.log('--- T-1041: the registry-mutation door ---');
  const laneR = makeLane715();
  const R = makeToolCtx(laneR);
  R.bag.newAgent('r');
  mod.apply(R.ctx, allOn715);
  const runR = function (args) { return R.bag.byName('audio_registry').execute(args, {}); };

  const regOff715 = mod.Config['~standard'].validate({ registry: false }).value;
  const laneR2 = makeLane715();
  const R2 = makeToolCtx(laneR2);
  R2.bag.newAgent('r2');
  mod.apply(R2.ctx, regOff715);
  ok('T-1041 a: the registry door is its own switch — a row that turns it off keeps the other four and loses this one',
    !R2.bag.byName('audio_registry') && ['audio_control', 'audio_render', 'audio_status', 'audio_voices'].every(function (n) { return !!R2.bag.byName(n); }),
    R2.bag.toolNames());

  await runR({ what: 'add', fn: 'tts', url: 'http://node-audio-x.lan:8963' });
  ok('T-1041 b: add is endpoint_add, POST, with the fields the verbs clean and nothing else',
    laneR.calls[0].verb === 'endpoint_add' && laneR.calls[0].opts.method === 'POST'
    && laneR.calls[0].opts.body.url === 'http://node-audio-x.lan:8963'
    && laneR.calls[0].opts.body.fn === 'tts' && laneR.calls[0].opts.via === 'agent', laneR.calls[0]);
  await runR({ what: 'update', id: 'e-4', enabled: true });
  ok('T-1041 c: update is endpoint_update, POST, and carries the id and the flag',
    laneR.calls[1].verb === 'endpoint_update' && laneR.calls[1].opts.body.id === 'e-4'
    && laneR.calls[1].opts.body.enabled === true, laneR.calls[1]);
  await runR({ what: 'remove', id: 'e-4' });
  ok('T-1041 d: remove is endpoint_remove, POST, with the id',
    laneR.calls[2].verb === 'endpoint_remove' && laneR.calls[2].opts.body.id === 'e-4'
    && laneR.calls[2].opts.body.clear === undefined, laneR.calls[2]);
  await runR({ what: 'remove', id: 'primary', clear: true });
  ok('T-1041 e: the clear half rides only where the verb asks for it',
    laneR.calls[3].verb === 'endpoint_remove' && laneR.calls[3].opts.body.clear === true, laneR.calls[3]);
  const noUrl715 = await runR({ what: 'add', fn: 'tts' });
  const noId715 = await runR({ what: 'update' });
  // T-1118 contract change (2026-12-21, operator's "add endpoint_promote to agent default verbs to allow setting primary"): promote is no longer an unknown what — it joins the door; the unknown-what check below uses a name still unknown.
  const badWhat715 = await runR({ what: 'frobnicate' });
  ok('T-1041 f: a write missing its key is refused at the door, names the read that answers it, and costs the lane nothing',
    noUrl715.ok === false && /needs a url/.test(noUrl715.error) && /audio_status/.test(noUrl715.error)
    && noId715.ok === false && /needs the slot to act on/.test(noId715.error)
    && badWhat715.ok === false && /add, update, remove/.test(badWhat715.error)
    && laneR.calls.length === 4, { noUrl: noUrl715.error, noId: noId715.error, badWhat: badWhat715.error, calls: laneR.calls.length });
  const regDesc715 = String(R.bag.byName('audio_registry').description || '');
  ok('T-1041 g: the description carries the fleet rule — a write is for machines the operator admitted, never a way around a hold',
    /machines the operator has admitted/.test(regDesc715) && /work around a hold/.test(regDesc715), regDesc715);

  // T-1118 contract change (2026-12-21, operator's "add endpoint_promote to agent default verbs to allow setting primary"): the registry door now reaches endpoint_promote — set-as-primary is an agent action that displaces the current primary.
  await runR({ what: 'promote', fn: 'tts', id: 'e-2' });
  const prom718 = laneR.calls.filter(function (c) { return c.verb === 'endpoint_promote'; }).pop();
  ok('T-1118: promote is endpoint_promote, POST, carrying the fn and the registry slot, marked as an agent call',
    !!prom718 && prom718.opts.method === 'POST' && prom718.opts.body.fn === 'tts'
    && prom718.opts.body.id === 'e-2' && prom718.opts.via === 'agent', prom718);
  const noIdProm718 = await runR({ what: 'promote' });
  ok('T-1118: promote with no slot is refused at the door, says the primary is not promoted to itself, and costs the lane nothing',
    noIdProm718.ok === false && /not promoted to itself/.test(noIdProm718.error)
    && laneR.calls.filter(function (c) { return c.verb === 'endpoint_promote'; }).length === 1,
    { err: noIdProm718.error });

  // ---- 5c. T-1085: both discriminator names reach the door, and stringified booleans are coerced at the boundary ----
  console.log('--- T-1085: both discriminator names, coerced booleans ---');
  await runR({ action: 'update', fn: 'tts', id: 'e-4', enabled: true });
  const upd716 = laneR.calls.filter(function (c) { return c.verb === 'endpoint_update'; }).pop();
  ok('T-1085 a: the presented discriminator name reaches the verb, and a JSON boolean stays a boolean',
    !!upd716 && upd716.opts.body.id === 'e-4' && upd716.opts.body.enabled === true, upd716 && upd716.opts.body);
  await runR({ what: 'update', fn: 'tts', id: 'e-4', enabled: 'true' });
  const upd2716 = laneR.calls.filter(function (c) { return c.verb === 'endpoint_update'; }).pop();
  ok('T-1085 b: a stringified true on the transport is coerced at the tool boundary, not passed through',
    !!upd2716 && upd2716.opts.body.enabled === true && typeof upd2716.opts.body.enabled === 'boolean', upd2716 && upd2716.opts.body);
  await runR({ what: 'update', fn: 'tts', id: 'e-4', enabled: 'yes' });
  const upd3716 = laneR.calls.filter(function (c) { return c.verb === 'endpoint_update'; }).pop();
  ok('T-1085 c: a word that is not true/false passes through untouched — the host gate refuses it, the tool does not invent',
    !!upd3716 && upd3716.opts.body.enabled === 'yes', upd3716 && upd3716.opts.body);
  await runR({ action: 'remove', id: 'primary', clear: 'true' });
  const rem2716 = laneR.calls.filter(function (c) { return c.verb === 'endpoint_remove'; }).pop();
  ok('T-1085 d: the remove door coerces its clear flag the same way',
    !!rem2716 && rem2716.opts.body.clear === true, rem2716 && rem2716.opts.body);
  await R.bag.byName('audio_voices').execute({ what: 'register', name: 'v1', file_path: '/tmp/x.wav', asr_model: 'm', overwrite: 'true' }, {});
  const sv716 = laneR.calls.filter(function (c) { return c.verb === 'save_voice'; }).pop();
  ok('T-1085 e: the voices door coerces its overwrite flag the same way',
    !!sv716 && sv716.opts.body.overwrite === true, sv716 && sv716.opts.body);

  // T-826 (2026-11-13): the operator asked what happens when a row still waiting in the queue is cleared without
  // being cancelled first, and their expectation — "that should result in a cancel prior to clear, right ?" — is what
  // the panel actually does (lib/client.js clearAllRows367 cancels every queued row before it calls playlist_clear).
  // The tool's own sentence said the opposite: "running and queued rows stay". These four read the DEFINITION an
  // agent is handed, not the source text, because the definition is what an agent acts on.
  const whatDesc826 = String(agTool715.parameters.what.description || '');
  const toolDesc826 = String(agTool715.description || '');
  const srcFile826 = require('fs').readFileSync(TOOLS, 'utf8');
  const cnt826 = function (re826) { return (srcFile826.match(re826) || []).length; };
  ok('T-826: the clear half of that parameter says what the panel does — a row still waiting is taken out of the line first, so no queued row survives a clear, and doing so costs the endpoint nothing',
    /a row still waiting in the queue is taken out of the line first/.test(whatDesc826)
    && /no queued row survives a clear/.test(whatDesc826)
    && /costs the endpoint nothing/.test(whatDesc826),
    { clear_half: whatDesc826.slice(whatDesc826.indexOf('clear retires')) });
  ok('T-826: and the sentence that was wrong is gone — no line in this component still claims a queued row stays through a clear',
    cnt826(/running and queued rows stay/g) === 0 && /no queued row survives a clear/.test(whatDesc826),
    { old_claim_count: cnt826(/running and queued rows stay/g) });
  ok('T-826: the boundary is stated beside it — a row the lane is running is left alone, and only that row-s own control stops it',
    /A row the lane is running is left alone/.test(whatDesc826) && /only its own control stops it/.test(whatDesc826),
    { boundary_named: /A row the lane is running is left alone/.test(whatDesc826) });
  ok('T-826: the fact is said once — it lives on the parameter, not in the tool description, not in the scoped prompt section, not in the Config line that offers the tool',
    cnt826(/taken out of the line/g) === 1 && !/taken out of the line/.test(toolDesc826)
    && !/taken out of the line/.test(agSection715),
    { occurrences_in_the_component: cnt826(/taken out of the line/g), in_tool_description: /taken out of the line/.test(toolDesc826), in_prompt_section: /taken out of the line/.test(agSection715) });

  // ---- 6. bounded output, and a missing answer said as a fault ------------------------------
  console.log('--- T-715 f: bounded output ---');
  const wide715 = { ok: true, items: [], note: 'x'.repeat(1200) };
  for (let i = 0; i < 250; i++) wide715.items.push({ id: 'ap-' + i });
  const laneF = makeLane715(function () { return { status: 200, json: wide715 }; });
  const F = makeToolCtx(laneF);
  F.bag.newAgent('f');
  mod.apply(F.ctx, allOn715);
  const bounded715 = await F.bag.byName('audio_status').execute({ what: 'lane' }, {});
  // (T-1025 contract change 2026-12-08) the bound widened to 200 per list and 200 per answer; the
  // fixture grows past the new cap so the cut is still exercised. Operator: "the function call for
  // agents should maybe be not 'cut at 40' -> make 200 maybe ?" 50 dropped array entries plus the
  // one long string below = 51. The number counts every cut the bound made, which is the honest
  // figure: a count of "what was array-only" would read as a complete answer to anyone wondering
  // whether anything else was taken out.
  ok('T-715 f1 (T-1025 contract change): a long list is cut short, and the answer says how much it left out',
    bounded715.items.length === 200 && bounded715.bounded && bounded715.bounded.dropped === 51
    && bounded715.bounded.array_max === 200, bounded715.bounded);
  ok('T-715 f2: a long string is cut, and the cut is visible as a cut',
    bounded715.note.length <= 404 && /\.\.\.$/.test(bounded715.note), String(bounded715.note).length);
  const laneG = makeLane715(function () { return { status: 502, json: null }; });
  const G = makeToolCtx(laneG);
  G.bag.newAgent('g');
  mod.apply(G.ctx, allOn715);
  const fault715 = await G.bag.byName('audio_status').execute({ what: 'lane' }, {});
  ok('T-715 f3: a call the lane did not answer is reported as a fault, not as an empty lane',
    fault715.ok === false && /no answer/.test(String(fault715.error)), fault715);

  // A payload made of many lists is the case a per-list limit does not bound. This is the shape the
  // live model-catalog read actually has, and the second limit is what makes the answer bounded.
  const many715 = { ok: true, groups: [] };
  for (let g715 = 0; g715 < 10; g715++) {
    const rows715 = [];
    for (let i715 = 0; i715 < 20; i715++) rows715.push({ id: 'm-' + g715 + '-' + i715 });
    many715.groups.push({ name: 'g' + g715, rows: rows715 });
  }
  const laneH2 = makeLane715(function () { return { status: 200, json: many715 }; });
  const H2 = makeToolCtx(laneH2);
  H2.bag.newAgent('h2');
  mod.apply(H2.ctx, allOn715);
  const manyOut715 = await H2.bag.byName('audio_status').execute({ what: 'lane' }, {});
  // (T-1025 contract change 2026-12-08) the answer-wide cap moved 40 -> 200; the rows per group grow
  // to 20 so the second limit still bites. The budget counts every entry the answer carries,
  // containers included — 10 group objects plus the 190 rows that fit in what is left is 200, which
  // is the whole point: the ANSWER has a limit.
  const inner715 = manyOut715.groups.reduce(function (n, g) { return n + g.rows.length; }, 0);
  ok('T-715 f4 (T-1025 contract change): many lists are bounded as one answer, not one list at a time, and the cut is still counted',
    manyOut715.groups.length === 10 && inner715 === 190 && (manyOut715.groups.length + inner715) === 200
    && manyOut715.bounded.dropped === 10 && manyOut715.bounded.items_max === 200,
    { inner: inner715, bounded: manyOut715.bounded });
  ok('T-715 f5: a bounded answer is smaller than the answer it came from, which is the point of the bound',
    JSON.stringify(manyOut715).length < JSON.stringify(many715).length,
    { bounded: JSON.stringify(manyOut715).length, original: JSON.stringify(many715).length });

  // ---- 7. the standing rule for a scene render, enforced -------------------------------------
  // T-903 (2026-11-20, at the operator's word — quoted at a3 above): the ask is OFF unless a row declares it, so this
  // block mounts its own ctx that declares `scene_guard:true` and reads the listener from THERE. The shipped default
  // is not left unasserted: g0 reads it off B, the ctx this suite mounted from a row that declares nothing.
  console.log('--- T-715 g: a scene render asks first, when the row asks for the ask ---');
  const guardOn715g = mod.Config['~standard'].validate({ scene_guard: true }).value;
  const laneBG = makeLane715();
  const BG = makeToolCtx(laneBG);
  BG.bag.newAgent('guarded');
  mod.apply(BG.ctx, guardOn715g);
  ok('T-903: the shipped shape installs no scene ask at all — a row that declares nothing gets four tools and no gate',
    (B.bag.events['tools/pre-execute'] || []).length === 0, B.bag.events['tools/pre-execute'] || []);
  const guardEvents = BG.bag.events['tools/pre-execute'] || [];
  ok('T-715 g1 (T-903: read off a ctx that declares the switch): the component registers one tools/pre-execute listener, on the plugin ctx',
    guardEvents.length === 1, guardEvents.length);
  const SENTINEL715 = { kind: 'next-was-called' };
  const next715 = function () { return Promise.resolve(SENTINEL715); };
  const askScene715 = await guardEvents[0]({ name: 'audio_render', arguments: { kind: 'scene', title: 'b-161107' } }, next715);
  ok('T-715 g2: a scene render returns ask, with the reason the operator sees in their own language',
    askScene715 && askScene715.kind === 'ask' && !!askScene715.reason
    && askScene715.displayReason && typeof askScene715.displayReason.en === 'string' && askScene715.displayReason.en.length > 20,
    askScene715);
  const take715 = await guardEvents[0]({ name: 'audio_render', arguments: { kind: 'take', text: 'hi' } }, next715);
  const other715 = await guardEvents[0]({ name: 'bash', arguments: { command: 'ls' } }, next715);
  ok('T-715 g3: everything else goes through next(), which is what a waterfall listener that does not own the decision must return',
    take715 === SENTINEL715 && other715 === SENTINEL715, [take715, other715]);
  const laneH = makeLane715();
  const H = makeToolCtx(laneH);
  H.bag.newAgent('h');
  const noGuard715 = mod.Config['~standard'].validate({ scene_guard: false }).value;
  mod.apply(H.ctx, noGuard715);
  ok('T-715 g4: an operator who turns the guard off gets no listener — the rule is a switch, not a wall',
    (H.bag.events['tools/pre-execute'] || []).length === 0, H.bag.events['tools/pre-execute'] || []);

  // ---- 8. T-839: the tools can ask for a generated take, and a length is the caller's ---------
  {
    console.log('--- T-839: a generated take through the tools, with an optional length ---');
    const laneI9 = makeLane715();
    const I9 = makeToolCtx(laneI9);
    I9.bag.newAgent('i9');
    mod.apply(I9.ctx, allOn715);
    const run9 = function (name, args) { return I9.bag.byName(name).execute(args, {}); };
    const renderDef9 = I9.bag.byName('audio_render');
    const kinds9 = (renderDef9.parameters.kind || {}).enum || [];
    // (T-899 contract change, 2026-11-20 Berlin, `TODOS.md` part one item 83(a) at the operator-s word
    // "usually 1 - explain in more detail and tag for current - still v0.1.0". The enum was six and is seven:
    // `convert` joins the kinds it joins, in the position a new kind takes — appended, never replacing one.
    // What the assertion guarded is unchanged, and it is still the order plus the count, so a kind that
    // displaced another would still fail here.
    // (T-953 contract change, 2026-11-29 Berlin, `TODOS.md` item 27 card C2: the enum is eight. `model_install`
    // is appended in the same shape — a job put on the lane and tracked as a row, here a package install an
    // endpoint runs through its own door. Nothing was replaced, and the order-plus-count guard is intact.)
    // (T-1059 contract change, 2026-12-13 Berlin, operator's word "fix as suggested": the enum is nine.
    // `load_model` is appended in the same shape — the load half model_install points at, an installed package
    // becoming a dispatchable model through the host's own door, a job put on the lane and tracked as a row.
    // Nothing was replaced, and the order-plus-count guard is intact.)
    // (T-1120 contract change, 2026-12-22 Berlin, operator's word "1,2,3, do as recommended" on the
    // source-import unification shapes of 2026-12-21: the enum is ten. `import` is appended in the same
    // shape — one agent door over the two existing source verbs, no new route. Nothing was replaced, and
    // the order-plus-count guard is intact.)
    ok('T-839 a1 (T-899 seven, T-953 eight, T-1059 nine, T-1120 ten: each new kind appended beside the rest): the render tool offers a generation kind, and it sits with the kinds it joins rather than replacing one',
      kinds9.join(',') === 'take,generate,scene,plan,transcribe,analysis,convert,model_install,load_model,import' && kinds9.length === 10, kinds9);
    ok('T-839 a2: the new kind is described as what it is — one generated take from a prompt, and the row cannot name which side of the generator answered',
      /generate is one generated take from a prompt/.test(String(renderDef9.parameters.kind.description || ''))
      && /row cannot say which side it got/.test(String(renderDef9.parameters.kind.description || ''))
      && /a generated take from a prompt/.test(String(renderDef9.description || '')),
      { kind_description: String(renderDef9.parameters.kind.description || '').slice(0, 200) });
    ok('T-839 a3: the length rule lives on the parameter it governs, and it says both halves: leaving it out takes the length the model-s record declares, naming one is never replaced',
      !!renderDef9.parameters.duration_seconds && renderDef9.parameters.duration_seconds.type === 'number'
      && /Leave it out and the length comes from that model's own capability record, named on the row/.test(String(renderDef9.parameters.duration_seconds.description || ''))
      && /a length you name is never replaced/.test(String(renderDef9.parameters.duration_seconds.description || ''))
      && /For generate: how long the take should be, in seconds/.test(String(renderDef9.parameters.duration_seconds.description || '')),
      renderDef9.parameters.duration_seconds);
    ok('T-839 a4: the prompt field names both jobs it now serves, so a caller is not left guessing which kind it is for',
      /For take: the words to render\. For generate: the prompt that says what to generate/.test(String(renderDef9.parameters.text.description || '')),
      renderDef9.parameters.text);

    await run9('audio_render', { kind: 'generate', model: 'a_gen_model', text: 'a train passing under a bridge' });
    const c9a = laneI9.calls[0] || {};
    const c9aBody = (c9a.opts && c9a.opts.body) || {};
    ok('T-839 b1: a generated take goes to the task route with task_kind gen, marked as an agent call — not to the speech route a voice take uses',
      c9a.verb === 'dispatch_task' && c9a.opts && c9a.opts.method === 'POST' && c9aBody.task_kind === 'gen'
      && c9aBody.model === 'a_gen_model' && c9aBody.text === 'a train passing under a bridge'
      && c9a.opts && c9a.opts.via === 'agent', c9a);
    ok('T-839 b2: with no length named the tool adds NO options at all — the case the host fills from the model record is left exactly as the host expects it',
      c9a.verb === 'dispatch_task' && c9aBody.options === undefined && !('options' in c9aBody), c9aBody);
    await run9('audio_render', { kind: 'generate', model: 'a_gen_model', text: 'a glass bottle breaks on a tile floor', duration_seconds: 7, endpoint_id: 'e-11' });
    const c9b = laneI9.calls[1] || {};
    const c9bBody = (c9b.opts && c9b.opts.body) || {};
    ok('T-839 b4: the named length reaches the verb as options.duration_seconds, and a pin travels with it',
      c9b.verb === 'dispatch_task' && c9bBody.options && c9bBody.options.duration_seconds === '7'
      && c9bBody.endpoint_id === 'e-11' && c9b.opts && c9b.opts.via === 'agent', c9b.opts);
    await run9('audio_render', { kind: 'generate', model: 'a_gen_model', text: 'a take with no length asked', duration_seconds: 0 });
    const c9c = laneI9.calls[2] || {};
    const c9cBody = (c9c.opts && c9c.opts.body) || {};
    ok('T-839 b5: a length of zero is not a length — it is not sent, so the record fill still applies rather than a zero reaching the engine',
      c9c.verb === 'dispatch_task' && (c9cBody.options === undefined || !('duration_seconds' in (c9cBody.options || {}))), c9cBody);
    ok('T-839 b6: a generated take carries no voice and no file — it is not a voice render and not a transcription, and the tool does not offer those fields to it',
      c9b.verb === 'dispatch_task' && !('voice' in c9bBody) && !('file_path' in c9bBody) && !('dialogue' in c9bBody), c9bBody);

    const guardI9 = I9.bag.events['tools/pre-execute'] || [];
    const genAsk9 = await guardI9[0]({ name: 'audio_render', arguments: { kind: 'generate', model: 'm', text: 'x' } }, next715);
    ok('T-839 c1: the scene guard passes a generated take through — the standing ask is about a scene or an episode, and one take is neither',
      genAsk9 === SENTINEL715, genAsk9);

    const sec9 = (I9.bag.sections || []).map(function (s) { return String(s.text || ''); }).join(' ');
    ok('T-839 c2: the lane section claims only reads a tool can actually make — no playlist read is promised to an agent, and the chain state is still said as something to read and never to guess at',
      !/[Pp]laylist/.test(sec9) && /the lane read carries auto_gen/.test(sec9) && /auto_started/.test(sec9)
      && /Read it rather than inferring it/.test(sec9), sec9.slice(0, 300));

    const srcT9 = require('fs').readFileSync(TOOLS, 'utf8');
    ok('T-839 d1: the tool speaks the length under one name only — the wire key the host reads, never the name the capability record spells — and it reaches the host through that one key',
      /options = \{ duration_seconds: String\(args\.duration_seconds\) \}/.test(srcT9)
      && !/duration_sec(?!onds)\b/.test(srcT9), { wire_key_only: !/duration_sec\b/.test(srcT9) });

    // T-953 (2026-11-29): the agent can put a package install on the lane too, and it chooses no package.
    await run9('audio_render', { kind: 'model_install', fn: 'stt', package_id: 'installme_pkg', endpoint_id: 'e-7' });
    const c953 = laneI9.calls[laneI9.calls.length - 1] || {};
    const c953Body = (c953.opts && c953.opts.body) || {};
    ok('T-953 e1: the install kind asks the host verb of the same name with the slot and the package the caller named, and nothing of its own choosing',
      c953.verb === 'model_install' && c953.opts && c953.opts.method === 'POST' && c953.opts.via === 'agent'
      && c953Body.fn === 'stt' && c953Body.package_id === 'installme_pkg' && c953Body.endpoint_id === 'e-7',
      c953);
    const asksBefore953 = laneI9.calls.length;
    const noPkg953 = await run9('audio_render', { kind: 'model_install', endpoint_id: 'e-7' });
    ok('T-953 e2: an install with no package named is refused at the tool door, pointed at the read that lists what a slot can install, and the lane is asked for nothing',
      noPkg953 && noPkg953.ok === false && /needs a package_id/.test(String(noPkg953.error))
      && /endpoint_library \{fn, id\}/.test(String(noPkg953.error)) && laneI9.calls.length === asksBefore953,
      noPkg953);

    // T-1059 (2026-12-13): the agent can ask one endpoint to load an already-installed package too — the load
    // half model_install points at — and it chooses no package.
    await run9('audio_render', { kind: 'load_model', fn: 'tts', package_id: 'loaded_pkg', endpoint_id: 'e-4' });
    const c1059 = laneI9.calls[laneI9.calls.length - 1] || {};
    const c1059Body = (c1059.opts && c1059.opts.body) || {};
    ok('T-1059 f1: the load kind asks the host verb of the same name with the lane, the slot and the package the caller named, and nothing of its own choosing',
      c1059.verb === 'load_model' && c1059.opts && c1059.opts.method === 'POST' && c1059.opts.via === 'agent'
      && c1059Body.fn === 'tts' && c1059Body.package_id === 'loaded_pkg' && c1059Body.endpoint_id === 'e-4',
      c1059);
    const asksBefore1059 = laneI9.calls.length;
    const noPkg1059 = await run9('audio_render', { kind: 'load_model', endpoint_id: 'e-4' });
    ok('T-1059 f2: a load with no package named is refused at the tool door, pointed at the read that lists what a slot has installed, and the lane is asked for nothing',
      noPkg1059 && noPkg1059.ok === false && /needs a package_id/.test(String(noPkg1059.error))
      && /endpoint_library \{fn, id\}/.test(String(noPkg1059.error)) && laneI9.calls.length === asksBefore1059,
      noPkg1059);

    // T-1120 (2026-12-22): one agent door over the two existing source verbs — the shape of the text
    // picks the door, each verb keeps its own gate, and no new route was added for it.
    await run9('audio_render', { kind: 'import', source: 'https://example.invalid/a-song.mp4' });
    const c1120a = laneI9.calls[laneI9.calls.length - 1] || {};
    ok('T-1120 a1: an http(s) source is the capture door — capture_url, POST, carrying the url and nothing else, marked as an agent call',
      c1120a.verb === 'capture_url' && c1120a.opts && c1120a.opts.method === 'POST' && c1120a.opts.via === 'agent'
      && c1120a.opts.body.url === 'https://example.invalid/a-song.mp4' && Object.keys(c1120a.opts.body).length === 1,
      c1120a);
    await run9('audio_render', { kind: 'import', source: '/home/deepamp-test/incoming/take.wav' });
    const c1120b = laneI9.calls[laneI9.calls.length - 1] || {};
    ok('T-1120 a2: any other text is the import door — import_path, POST, carrying the path and nothing else, marked as an agent call',
      c1120b.verb === 'import_path' && c1120b.opts && c1120b.opts.method === 'POST' && c1120b.opts.via === 'agent'
      && c1120b.opts.body.path === '/home/deepamp-test/incoming/take.wav' && Object.keys(c1120b.opts.body).length === 1,
      c1120b);
    const asksBefore1120 = laneI9.calls.length;
    const noSrc1120 = await run9('audio_render', { kind: 'import' });
    ok('T-1120 a3: an import with no source is refused at the tool door, names both doors and their gates, and costs the lane nothing',
      noSrc1120 && noSrc1120.ok === false && /an import needs a source/.test(String(noSrc1120.error))
      && /yt-dlp path/.test(String(noSrc1120.error)) && /import door/.test(String(noSrc1120.error))
      && laneI9.calls.length === asksBefore1120,
      noSrc1120);
  }

  // ---- 9. T-852: the four descriptions read against the host, and the facts put where they belong ----
  {
    // ---- T-1137 (2026-12-27, the operator-s answers on the item-338 cards: "Expose optional speed in audio_render",
    // "State speed only when it rides", "Leave the honest silence"): the speed knob joins the take kind as one
    // optional parameter. It rides under options - the key the host's option gate reads - and only when a positive
    // number was named; unset sends nothing, so the model-s own default pace applies. ----
    console.log('--- T-1137: the optional speed knob on a voice take ---');
    const laneK37 = makeLane715();
    const K37 = makeToolCtx(laneK37);
    K37.bag.newAgent('k37');
    mod.apply(K37.ctx, allOn715);
    const runK37 = function (name, args) { return K37.bag.byName(name).execute(args, {}); };
    const rDef37 = K37.bag.byName('audio_render');
    ok('T-1137 a: the speed parameter sits with the other optional knobs and its rule is on it - declared-only riding, refusal before a row, default pace untouched when unset',
      !!rDef37.parameters.speed && rDef37.parameters.speed.type === 'number'
      && /For take: speech speed multiplier/.test(String(rDef37.parameters.speed.description || ''))
      && /rides only where the model's own record declares a speed option/.test(String(rDef37.parameters.speed.description || ''))
      && /Leave it out and the model's own default pace applies/.test(String(rDef37.parameters.speed.description || '')),
      rDef37.parameters.speed);
    const lastCall37 = function () { return laneK37.calls[laneK37.calls.length - 1] || {}; };
    await runK37('audio_render', { kind: 'take', model: 'a_tts_model', text: 'a sentence for the speed pin', voice: 'af_heart', speed: 1.2 });
    const body37 = (lastCall37().opts && lastCall37().opts.body) || {};
    ok('T-1137 b1: a named speed reaches the speech verb under options.speed, and the rest of the take is unchanged',
      lastCall37().verb === 'dispatch_tts' && body37.options && body37.options.speed === '1.2'
      && body37.model === 'a_tts_model' && body37.text === 'a sentence for the speed pin' && body37.voice === 'af_heart',
      { verb: lastCall37().verb, options: body37.options });
    await runK37('audio_render', { kind: 'take', model: 'a_tts_model', text: 'an ordinary take', voice: 'af_heart' });
    const body37b = (lastCall37().opts && lastCall37().opts.body) || {};
    ok('T-1137 b2: an unset speed sends nothing - the body carries no options key at all, so the model-s own default pace applies',
      body37b.options === undefined && body37b.text === 'an ordinary take',
      { options: body37b.options });
    await runK37('audio_render', { kind: 'take', model: 'a_tts_model', text: 'a zero-speed probe', voice: 'af_heart', speed: 0 });
    const body37c = (lastCall37().opts && lastCall37().opts.body) || {};
    ok('T-1137 b3: a speed of zero is not a speed - it is not sent, exactly as a length of zero is not a length',
      body37c.options === undefined, { options: body37c.options });

    console.log('--- T-852: the pre-release read of the tool text, and the sentences it corrected ---');
    const laneJ9 = makeLane715();
    const J9 = makeToolCtx(laneJ9);
    J9.bag.newAgent('j9');
    mod.apply(J9.ctx, allOn715);
    const runJ9 = function (name, args) { return J9.bag.byName(name).execute(args, {}); };
    const rDef = J9.bag.byName('audio_render');
    const sDef = J9.bag.byName('audio_status');
    const vDef = J9.bag.byName('audio_voices');
    const srcJ9 = require('fs').readFileSync(TOOLS, 'utf8');
    // Every claim below is a claim about the host, so every one is checked against the host source in
    // the same breath. A tool description that agrees with nothing but itself is how this drift was made.
    const HOST = require('fs').readFileSync(path.join(__dirname, '..', 'lib', 'index.js'), 'utf8');

    ok('T-852 A: a batch line-s speaker is stated as required, because the host refuses a line without one — and the sentence that promised an invented speaker is gone',
      /Every line must name its speaker/.test(rDef.parameters.dialogue.items.properties.voice.description)
      && !/invent that speaker/.test(rDef.parameters.dialogue.items.properties.voice.description)
      && /has no voice\/name — every batch line must say who speaks/.test(HOST),
      rDef.parameters.dialogue.items.properties.voice.description);

    // T-949 (2026-11-29): the register door refused an existing name and named a flag this tool could not send,
    // so the only way to replace a voice was the raw verb. One optional boolean closes that.
    ok('T-949 a: the register door declares the replacement flag, and its sentence says what leaving it out does',
      !!vDef.parameters.overwrite && vDef.parameters.overwrite.type === 'boolean'
      && /replaces a voice that already holds that name/.test(vDef.parameters.overwrite.description)
      && /Without it an existing name is refused/.test(vDef.parameters.overwrite.description),
      vDef.parameters.overwrite && vDef.parameters.overwrite.description);

    await runJ9('audio_voices', { what: 'register', name: 'vv949', file_path: '/tmp/v949.wav', asr_model: 'qwen3_asr', overwrite: true });
    await runJ9('audio_voices', { what: 'register', name: 'vv949b', file_path: '/tmp/v949b.wav', asr_model: 'qwen3_asr' });
    const c949 = laneJ9.calls.filter(function (c) { return c.verb === 'save_voice'; });
    ok('T-949 b: the flag reaches the host door when it is named, and a plain register carries no overwrite key at all',
      c949.length === 2 && c949[0].opts.body.overwrite === true && !('overwrite' in c949[1].opts.body),
      c949.map(function (c) { return c.opts.body; }));

    ok('T-949 c: the flag is the host-s own wording, so the tool sentence cannot drift from the door it points at',
      /already exists \(overwrite:true to replace\)/.test(HOST), HOST.match(/already exists \(overwrite:true to replace\)/));

    ok('T-852 B: the model parameter says what leaving it out actually does, and the outcomes it names are the ones the host really runs (T-875 contract change, 2026-11-16: the batch half of that sentence moved — the operator-s ruling on TODOS item 62 was "No default: the caller names a model", so a scene or a plan is now one of the outcomes that is REFUSED without a model. The description and the host are still pinned to each other; only which outcome they pin moved.)',
      // (T-930 contract change, 2026-11-26, at the operator-s word "2.2 ok" on the ruling "Cut only the
      // duplication, not the warnings - the refusal text is where the fact belongs": the same rule was
      // restated per kind across the parameters of one tool. It is stated once now. Re-expressed, not dropped -
      // AGENTS.md 8.5.)
      // (T-933 contract change, 2026-11-26, at the operator-s word "fix 3" on a read of the README: the exception this
      // clause pinned was true when T-852 wrote it (2026-11-14) and died with T-890 (2026-11-19), which made an
      // unnamed take refuse at the door like every other kind — `a take needs a model named` at `lib/index.js:15367`,
      // itself pinned at `tests/host.test.cjs:2305` and driven from the tool at line 527 below. Re-expressed to what
      // the host runs now, not dropped — AGENTS.md 8.5.)
      /Leaving it out is refused for every kind, a voice take included/.test(rDef.parameters.model.description)
      && /the refusal names the read that lists what the slot serves/.test(rDef.parameters.model.description)
      // (T-892 contract change, 2026-11-19: this clause pinned the carried name on the transcription kinds. The tool
      // now refuses those kinds instead, so the same clause pins the sentence that replaced it. Re-expressed, not
      // dropped — AGENTS.md 8.5.)
      // (T-930 contract change, same ruling: that per-kind sentence is one sentence now, so this clause pins what
      // replaces it — the pointer to the read the refusal itself names. The host-side clauses below still pin the
      // door: no carried default on either leg.)
      && /audio_status \(slot_models\)/.test(rDef.parameters.model.description)
      && /if \(!body\.model \|\| !isSafeToken\(body\.model\)\)/.test(HOST)
      // T-875 contract change (2026-11-16). This clause pinned the carried default on the batch leg. The
      // operator-s ruling on TODOS item 62 was "No default: the caller names a model", so the same clause now
      // pins the opposite fact on the same two sides of the seam: the default is gone from the host, the
      // refusal that replaces it is there, and the description names that outcome. Nothing else here moved.
      // (T-930 contract change, 2026-11-26, same ruling: the per-kind sentence — scene, plan, transcription, take,
      // generate — is one sentence now, so this clause pins that sentence. The host-side clauses below still pin
      // the fact this card was about: no leg of the lane carries a carried default.)
      // (T-933 contract change, 2026-11-26, same ruling as the clause above: the voice-take exception is gone. The
      // host-side clauses here still pin the door — no leg of the lane carries a carried default.)
      && /Leaving it out is refused for every kind, a voice take included/.test(rDef.parameters.model.description)
      && !/body\.model \|\| 'moss_ttsd'/.test(HOST)
      && /a batch needs a model named/.test(HOST)
      // (T-892 contract change, 2026-11-19: this clause pinned the transcription door-s carried name on the host side.
      // The door refuses now, so the clause pins the refusal in its place and the chain fills the ruling left alone.)
      && !/body\.model \|\| 'qwen3_asr'/.test(HOST)
      && /a transcription needs a model named — this plugin carries no default for it/.test(HOST)
      && /body\.asr_model \|\| 'qwen3_asr'/.test(HOST)
      && /var sobj = \{ model: job\.model,/.test(HOST),
      rDef.parameters.model.description.slice(0, 400));

    ok('T-852 B, the behaviour half: this is a description change, not a new behaviour — an omitted model still reaches the lane exactly as it did before this card',
      (function () {
        laneJ9.calls.length = 0;
        runJ9('audio_render', { kind: 'take', text: 'no model named here' });
        runJ9('audio_render', { kind: 'generate', text: 'a door closing' });
        const b0 = (laneJ9.calls[0] || {}).opts && ((laneJ9.calls[0].opts || {}).body || {});
        const b1 = (laneJ9.calls[1] || {}).opts && ((laneJ9.calls[1].opts || {}).body || {});
        return ((laneJ9.calls[0] || {}).verb === 'dispatch_tts') && b0.model === undefined
          && ((laneJ9.calls[1] || {}).verb === 'dispatch_task') && b1.model === undefined;
      })(), laneJ9.calls.map(function (c) { return c.verb; }));

    // T-892 (2026-11-19). The agent half of the same ruling, asserted where it happens: the tool turns the omission
    // away before it asks the lane for anything, so no verb is called and no row can exist.
    laneJ9.calls.length = 0;
    const out892 = await Promise.all([
      runJ9('audio_render', { kind: 'transcribe', file_path: '/tmp/x.wav' }),
      runJ9('audio_render', { kind: 'analysis', file_path: '/tmp/x.wav' }),
      runJ9('audio_voices', { what: 'register', name: 'vv892', file_path: '/tmp/v.wav' }),
    ]);
    ok('T-892: a transcription, a speaker analysis and a voice registration each name the model they want the lane to transcribe with, or this tool refuses them without making a single lane call (TODOS item 74, the operator-s word "the tools must name the model from the slot-s catalog")',
      laneJ9.calls.length === 0 && out892.length === 3 && out892.every(function (o) {
        return o && o.ok === false && /need(s)? a model named|needs an asr_model named/.test(String(o.error || ''))
          && /slot_models/.test(String(o.error || ''));
      }),
      out892.map(function (o) { return String((o || {}).error || '').slice(0, 130); }));

    // (T-880 contract change, 2026-11-16, at the operator's batch word "4. yes, go now!" on TODOS item 47: the chain's
    // last-resort constants now carry the ids the engines answer, hyphenated. The tool text this assertion reads is
    // unchanged; only the host default it cross-checks moved spelling. Re-expressed, not dropped — AGENTS.md 8.5.)
    ok('T-852 C: on analysis the model names the transcription model, and the speaker-separation model is named as something this tool does not name — which is what the host carries',
      /On analysis this names the transcription model/.test(rDef.parameters.model.description)
      && /speaker-separation model is the lane's own and is not named here/.test(rDef.parameters.model.description)
      && /asr_model: args\.model/.test(srcJ9)
      && /var DIAR_DEFAULT_MODEL663 = 'nemotron-3-diar'/.test(HOST),
      rDef.parameters.model.description.slice(0, 400));

    ok('T-852 D: the analysis kind is described as the chain it is — the speakers separated and then each one-s words transcribed',
      /analysis reads an audio file through the speaker-tagged chain/.test(rDef.parameters.kind.description)
      && /each one's words are transcribed/.test(rDef.parameters.kind.description)
      && !/analysis separates the speakers in an audio file/.test(rDef.parameters.kind.description),
      rDef.parameters.kind.description);

    ok('T-852 E: the refusal-before-a-row claim is narrowed to the gate that exists, and the voice half moved onto the voice parameter, where the host-s own branch lives',
      !/A model or a voice the lane does not have is refused/.test(rDef.description)
      && /A model the slot does not serve is refused/.test(rDef.description)
      // (T-930 contract change, 2026-11-26, at the operator-s word "2.2 ok" on the ruling "Cut only the
      // duplication, not the warnings - the refusal text is where the fact belongs": the same rule was
      // restated per kind across the parameters of one tool. It is stated once now. Re-expressed, not dropped -
      // AGENTS.md 8.5.)
      && /A name the registry holds is used as a sample/.test(rDef.parameters.voice.description)
      && /any other name is passed to the engine as a name/.test(rDef.parameters.voice.description)
      && /pluginVoiceFor\(voice\) \? 'upload' : 'name'/.test(HOST),
      { tool_description: rDef.description, voice_description: rDef.parameters.voice.description });

    ok('T-852 F: a health read with no slot id is stated as the whole-lane read it is, and the lane field no longer claims that read needs it',
      /For slot_health it is optional/.test(sDef.parameters.id.description)
      && /covers the primary and every registered entry/.test(sDef.parameters.id.description)
      && /slot_health without it reads both/.test(sDef.parameters.fn.description)
      && /var hId = body\.id;/.test(HOST) && /if \(hId === undefined\)/.test(HOST),
      { id: sDef.parameters.id.description, fn: sDef.parameters.fn.description });

    ok('T-852 G: the voice-name shape the tool states is the shape the host enforces — underscore allowed, and the 64-character cap said out loud',
      /underscore/.test(vDef.parameters.name.description)
      && /at most 64 characters/.test(vDef.parameters.name.description)
      && /\[a-z0-9\]\[a-z0-9_-\]\{0,63\}/.test(HOST)
      && !/\[a-z0-9-\]\./.test(vDef.parameters.name.description),
      vDef.parameters.name.description);

    const descTextsJ9 = [rDef, sDef, vDef, J9.bag.byName('audio_control')].map(function (d) { return String(d.description || ''); });
    ok('T-852: each new fact is said once — none of these sentences is repeated in a tool description or in the scoped lane section',
      !descTextsJ9.some(function (t) { return /must name its speaker|Leaving it out is not one behaviour|staged to the engine as a sample/.test(t); })
      && !/must name its speaker|Leaving it out|sent to the engine as a name|For slot_health it is optional/.test(String(J9.bag.sections[0].text || '')),
      { places_checked: descTextsJ9.length + 1 });

    const shownJ9 = [rDef, sDef, vDef, J9.bag.byName('audio_control')].reduce(function (n, d) {
      return n + String(d.description || '').length + String(d.name || '').length
        + Object.keys(d.parameters || {}).reduce(function (m, k) {
          return m + k.length + String((d.parameters[k] || {}).description || '').length;
        }, 0);
    }, 0) + String(J9.bag.sections[0].text || '').length;
    // (T-899, 2026-11-20. The ratchet moves: the convert kind adds one enum entry, two parameter descriptions
    // and three door refusals to what these four tools hand an agent. This is the same form of check the hover
    // measure carries — the number is counted from the definitions that were actually registered, and a rise
    // has to be a decision written down, not a drift. Measured on this card: 9 512 bytes of definitions plus
    // 1 653 of scoped section, and the figure below is the part this assertion has always counted.)
    // T-1098 contract change (2026-12-19): the ceiling rises again, from 10 000 to 11 000, for the job-control
    // defaults on audio_control ("job control should be 'defaults' not 'debug'" + "do the unify") - counted here
    // and not assumed; measured at the re-cut: 10 222 bytes handed to one agent.
    // T-1116 contract change (2026-12-21, operator's "the agent should have all functions exposed needed to control
    // the job flow by default"): the flexible lane action on audio_control raises this from 11 000 to 11 200 -
    // counted here and not assumed; measured at the re-cut: 11 107 bytes handed to one agent.
    // T-1120 contract change (2026-12-22, operator's "1,2,3, do as recommended" on the source-import unification):
    // the import door on audio_render raises this from 11 200 to 11 500 - counted here and not assumed; measured
    // at the re-cut: 11 479 bytes handed to one agent.
    // T-1137 contract change (2026-12-27): ceiling 11 500 -> 11 800 for one optional parameter on the take
    // kind. Operator ruling, verbatim: "Expose optional speed in audio_render". Measured after the addition:
    // 11 720 bytes handed to one agent; the +300 keeps the headroom shape of the earlier raises.
    ok('T-852 (T-899 raised 9 000 to 10 000 for the conversion door; T-1098 raises 10 000 to 11 000 for the row controls; T-1116 raises 11 000 to 11 200 for the lane action; T-1120 raises 11 200 to 11 500 for the import door; T-1137 raises 11 500 to 11 800 for the take speed knob - counted here and not assumed): the overhead rule this component is built to keep still holds after the additions — what these four tools and their prompt section hand one agent, counted here',
      shownJ9 > 7000 && shownJ9 < 11800, { bytes_handed_to_one_agent: shownJ9 });

    ok('T-852: no verb, no route, no parameter name, no enum value and no tool name moved — the calls still land where they landed before',
      (function () {
        laneJ9.calls.length = 0;
        runJ9('audio_render', { kind: 'scene', dialogue: [{ voice: 'a_voice', text: 'line one' }] });
        runJ9('audio_render', { kind: 'plan', dialogue: [{ voice: '', text: 'a line with no speaker' }] });
        runJ9('audio_render', { kind: 'analysis', file_path: '/tmp/a.wav', model: 'an_asr_model' });
        const verbs = laneJ9.calls.map(function (c) { return c.verb; });
        const b1 = ((laneJ9.calls[1] || {}).opts || {}).body || {};
        const b2 = ((laneJ9.calls[2] || {}).opts || {}).body || {};
        return verbs.join(',') === 'dispatch_batch,batch_plan,dispatch_speaker_asr'
          && Array.isArray(b1.dialogue) && b1.dialogue[0].voice === ''
          && b2.asr_model === 'an_asr_model' && !('model' in b2);
      })(), laneJ9.calls.map(function (c) { return c.verb; }));
  }

  // ---- 10. T-879 (2026-11-16): the lane-call grace is one named number, and it is ratcheted ----
  // The operator tracked the work of better tool-call timeouts for v0.1.2+ ("please track for v 0.1.2+
  // that we implement better timeouts for the tool calls on the plugin side to prevent stuck agents",
  // TODOS.md part one item 65, version-targets item 24). This card builds none of that. What it closes
  // is the fact named when the item was opened: the 120 000 ms lane-call grace was pinned by no suite,
  // so it could drift silently before the v0.1.2 card ever opens. Every assertion here states today's
  // shape; a card that changes one of them re-expresses it with a dated (T-NNN contract change) note
  // (AGENTS.md 8.5) — the ratchet is the notice, not the design.
  {
    console.log('--- T-879: the lane-call grace is one named number, and a tool call cannot wait past it silently ---');
    const HOSTG = require('fs').readFileSync(path.join(__dirname, '..', 'lib', 'index.js'), 'utf8');
    const TOOLSG = require('fs').readFileSync(TOOLS, 'utf8');
    const declG = HOSTG.match(/var LANE_CALL_GRACE715 = \d+;/g) || [];
    ok('T-879 a1: the lane-call grace is declared exactly once, at 120000 ms — the number the operator asked to have tracked before it changes',
      declG.length === 1 && declG[0] === 'var LANE_CALL_GRACE715 = 120000;', declG);
    const usesG = (HOSTG.match(/LANE_CALL_GRACE715/g) || []).length;
    ok('T-879 a2: the constant appears exactly three times in the host half — its declaration, the watchdog, and the error sentence it names — so a fourth use (a per-verb override, a second door) lands here as a change, not absorbed',
      usesG === 3, { occurrences: usesG });
    const callBodyG = (function () {
      const m = /function laneCall715\(verb, opts\) \{[\s\S]*?\n  \}/.exec(HOSTG);
      return m ? m[0] : '';
    })();
    ok('T-879 a3 RE-CUT (T-1153 contract change 2026-12-30 — grace card option 1 "route answers early with row id at expiry", operator: "do as suggested now"): the watchdog uses the constant and not a literal, its answer names the number it waited for, and the settled guard means a late row answer cannot overwrite the fault the caller was given — the expiry answer is built once as ans715 and extended with the registered row; the sentence, the constant-as-argument and the settled guard are unchanged',
      /var ans715 = \{ ok: false, error: 'the lane did not answer within ' \+ LANE_CALL_GRACE715 \+ ' ms' \};/.test(callBodyG)
      && /ans715\.job_id = callState715\.row\.id;/.test(callBodyG)
      && /, LANE_CALL_GRACE715\);/.test(callBodyG) && /if \(settled715\) return;/.test(callBodyG),
      callBodyG.slice(0, 120));
    ok('T-879 a4: the grace is one number for every verb — no per-verb timeout, no per-verb branch inside the lane call — which is exactly the shape the v0.1.2 item names to change, and the change must pass through this line',
      !!callBodyG && !/timeoutMs/.test(callBodyG) && !/switch \(verb\)|verbGrace|GRACE_FOR/.test(callBodyG),
      { lane_call_body_bytes: callBodyG.length });
    ok('T-879 a5 RE-CUT (T-1153 contract change 2026-12-30 — grace card option 1): reaching the grace is still a reported fault with no cancellation attached — the answer carries ok:false and its reason, plus when the verb registered a blocking row that row-s id, live status and a job_status note; the lane call holds no abort or cancel call, and the row keeps running for the caller to read with job_status',
      /error: 'the lane did not answer within /.test(callBodyG)
      && /ans715\.job_id = callState715\.row\.id;/.test(callBodyG)
      && !/\babort\b|cancelJob|\.cancel\(/.test(callBodyG),
      { cancels_inside_lane_call: /\babort\b|cancelJob|\.cancel\(/.test(callBodyG) });
    ok('T-879 a6: the watchdog is unref-ed — waiting on the lane never holds the process open — so a stuck agent is never made into a stuck host',
      /typeof watchdog715\.unref === 'function'\) watchdog715\.unref\(\);/.test(callBodyG), callBodyG.slice(-160));
    ok('T-879 a7: the tool half still declares no timeoutMs and still says why — the word occurs once, inside that reason sentence, and nowhere as an option — so the sentence the v0.1.2 card must change is pinned where it stands',
      (TOOLSG.match(/timeoutMs/g) || []).length === 1 && !/timeoutMs\s*:/.test(TOOLSG)
      && /no tool declares a `timeoutMs` because a lane call cannot be cooperatively cancelled from/.test(TOOLSG),
      { timeoutMs_occurrences: (TOOLSG.match(/timeoutMs/g) || []).length });
    ok('T-1153 a8: the blocking verbs register their row for the grace — dispatch_stt and the speaker-analysis chain each hand their job to the per-call registry, the first registration wins so an expired chain call names the verb-s own row rather than a later leg, and the lane call runs handleApi inside that registry-s context',
      (HOSTG.match(/registerBlockingRow715\(job\);/g) || []).length === 2
      && /function registerBlockingRow715\(job\) \{/.test(HOSTG)
      && /if \(st715 && !st715\.row\) st715\.row = job;/.test(HOSTG)
      && /als715\.run\(callState715, function \(\) \{ return handleApi\(req715, res715\); \}\)/.test(callBodyG),
      null);
    ok('T-1153 a9: the registry rides node-s own AsyncLocalStorage and nothing else new — one import, one instance, three references to it',
      /import \{ AsyncLocalStorage \} from 'node:async_hooks';/.test(HOSTG)
      && (HOSTG.match(/new AsyncLocalStorage\(\)/g) || []).length === 1
      && (HOSTG.match(/als715/g) || []).length === 3,
      null);
  }


  // ---- T-899 (2026-11-20, `TODOS.md` part one item 83(a), the operator-s word "usually 1 - explain in more
  // detail and tag for current - still v0.1.0"): the door onto voice exchange. The host has driven this route for
  // a while (dispatch_task, task_kind "vc" — it stages the reference sample, places the row, honours a pin, and
  // refuses before a row exists on a family that cannot read a speaker reference). What was missing was the tool
  // half, so an agent reached the route only through a raw verb. ----
  {
    const laneK9 = makeLane715();
    const K9 = makeToolCtx(laneK9);
    K9.bag.newAgent('k9');
    mod.apply(K9.ctx, allOn715);
    const runK9 = function (n9, a9) { return K9.bag.byName(n9).execute(a9, {}); };
    const cvRun9 = await runK9('audio_render', { kind: 'convert', source_job_id: 'ap-7', target_voice: 'kael', model: 'a_vc_model', endpoint_id: 'e-11' });
    const cvBody9 = (laneK9.calls[0] || {}).opts || {};
    ok('T-899: convert asks the SAME task route the verb asks — dispatch_task with task_kind vc, the source row, the registered voice, the model and the pin, and nothing else in the body',
      laneK9.calls.length === 1 && laneK9.calls[0].verb === 'dispatch_task' && cvBody9.method === 'POST'
      && cvBody9.body.task_kind === 'vc' && cvBody9.body.source_job_id === 'ap-7'
      && cvBody9.body.target_voice === 'kael' && cvBody9.body.model === 'a_vc_model' && cvBody9.body.endpoint_id === 'e-11',
      { calls: laneK9.calls.map(function (c9) { return c9.verb; }), body: cvBody9.body || null });
    ok('T-899: the tool sends no sample, no path and no text of its own — the body carries five keys, which is what keeps the staging leg and the reference channel the host-s',
      JSON.stringify(Object.keys(cvBody9.body || {}).sort()) === JSON.stringify(['endpoint_id','model','source_job_id','target_voice','task_kind']),
      { keys: Object.keys(cvBody9.body || {}).sort() });
    laneK9.calls.length = 0;
    const cvNoSrc9 = await runK9('audio_render', { kind: 'convert', target_voice: 'kael', model: 'a_vc_model' });
    const cvNoVoice9 = await runK9('audio_render', { kind: 'convert', source_job_id: 'ap-7', model: 'a_vc_model' });
    const cvNoModel9 = await runK9('audio_render', { kind: 'convert', source_job_id: 'ap-7', target_voice: 'kael' });
    ok('T-899: a conversion with no source row is refused by this tool before the lane is asked for anything, and the refusal names the read that answers it',
      cvNoSrc9.ok === false && /source_job_id/.test(String(cvNoSrc9.error)) && /audio_status/.test(String(cvNoSrc9.error))
      && laneK9.calls.length === 0, { error: String(cvNoSrc9.error).slice(0, 180), calls: laneK9.calls.length });
    ok('T-899: a conversion with no target voice is refused naming the voice registry read, and the tool says plainly that it sends no sample itself',
      cvNoVoice9.ok === false && /audio_voices/.test(String(cvNoVoice9.error)) && laneK9.calls.length === 0,
      { error: String(cvNoVoice9.error).slice(0, 180) });
    ok('T-899: a conversion with no model named is refused at the door naming the slot read — this tool carries no default and invents no conversion family',
      cvNoModel9.ok === false && /slot_models/.test(String(cvNoModel9.error)) && /no default/.test(String(cvNoModel9.error))
      && laneK9.calls.length === 0, { error: String(cvNoModel9.error).slice(0, 220), calls: laneK9.calls.length });
    const k9Def = K9.bag.byName('audio_render');
    ok('T-899: the door is described where a caller reads it — the kind sentence and the tool sentence both say a conversion exists, and both say the lane stages the reference',
      /convert turns audio that already exists on the lane into a registered voice/.test(String(k9Def.parameters.kind.description))
      && /voice conversion of a row that already holds audio/.test(String(k9Def.description))
      // (T-930 contract change, at the operator-s word "2.2 ok" on the ruling "cut only the duplication, not the
      // warnings - the refusal text is where the fact belongs"): the staging mechanism left the definition on
      // purpose, so the door is checked for the kind and for the two inputs a caller must name.
      && /the row that holds the audio to convert/.test(String(k9Def.parameters.source_job_id.description))
      && /the registered voice to convert the source into/.test(String(k9Def.parameters.target_voice.description))
      && !/lane stages/.test(String(k9Def.parameters.target_voice.description)),
      { kind: String(k9Def.parameters.kind.description).slice(-180) });
    ok('T-899: the refusals carry no model name and no voice name — the door points at reads, exactly as the other kinds do, so nothing in the tool half becomes a model choice',
      !/[A-Za-z0-9_-]+_vc_model/.test(String(cvNoModel9.error)) && !/kael/.test(String(cvNoVoice9.error)),
      { model_refusal: String(cvNoModel9.error).slice(0, 120), voice_refusal: String(cvNoVoice9.error).slice(0, 120) });
    // T-900 (the pre-freeze sanity pass, 2026-11-20): the boundary the new kind sits beside. `scene_guard` is a
    // tools/pre-execute gate keyed to kind:"scene" and this card did not widen it — a conversion is one voice over
    // audio that already exists, not a batch of takes — so the SAME listener hands the scene to the operator and
    // hands the conversion on to next(). Measured through the listener itself, which is where the decision lives:
    // a tool-s own execute() is not the gate and does not reach it.
    const guardFns9 = (K9.bag.events && K9.bag.events['tools/pre-execute']) || [];
    const nextK9 = function () { return Promise.resolve({ kind: 'next-was-called' }); };
    const guardAsk9 = guardFns9.length ? await guardFns9[0]({ name: 'audio_render', arguments: { kind: 'scene', dialogue: [{ voice: 'kael', text: 'a line' }] } }, nextK9) : null;
    const guardConv9 = guardFns9.length ? await guardFns9[0]({ name: 'audio_render', arguments: { kind: 'convert', source_job_id: 'ap-8', target_voice: 'kael', model: 'a_vc_model' } }, nextK9) : null;
    const guardOther9 = guardFns9.length ? await guardFns9[0]({ name: 'bash', arguments: { command: 'ls' } }, nextK9) : null;
    ok('T-900: the operator-s-call gate is one listener, it reaches a scene and stops there — the scene is put to the operator, the new conversion kind goes on to next(), and a call for another tool is untouched',
      guardFns9.length === 1 && !!guardAsk9 && guardAsk9.kind === 'ask' && !!guardAsk9.reason
      && !!guardConv9 && guardConv9.kind === 'next-was-called'
      && !!guardOther9 && guardOther9.kind === 'next-was-called',
      { listeners: guardFns9.length, scene: (guardAsk9 || {}).kind || null, convert: (guardConv9 || {}).kind || null, other_tool: (guardOther9 || {}).kind || null });
  }

  // T-998 / T-994 / T-995 (the agent half): an agent reads a row through this door, so the fields the cluster
  // added must survive the tool-s own bound. A silent row that reaches a session without its flag is the fault
  // card 215 was filed on, arriving by a different route.
  {
    const laneTA = makeLane715(function (verb) {
      if (verb === 'job_status') {
        return { status: 200, json: { ok: true, job: {
          id: 'ap-0289', status: 'ok', fn: 'tts', model: 'qwen3_tts_1_7b_base_q8_0', size_bytes: 215084,
          silent_body: true, body_levels: { mean_db: -91.0, max_db: -91.0 }, body_levels_note: '',
          loaded_for_dispatch: true, load_via: 'package_id', lane_routed_to: 'tts', route_reason: '',
        } } };
      }
      return { status: 200, json: { ok: true, verb: verb } };
    });
    const CTA = makeToolCtx(laneTA);
    CTA.bag.newAgent('ta');
    mod.apply(CTA.ctx, allOn715);
    const rowTA = await CTA.bag.byName('audio_status').execute({ what: 'job', job_id: 'ap-0289' }, {});
    const jobTA = (rowTA && rowTA.job) || {};
    ok('T-998: audio_status {what:"job"} carries the row-s own level numbers and the silence flag through the tool bound — a silent take does not reach a session as a clean ok',
      jobTA.silent_body === true && !!jobTA.body_levels
      && jobTA.body_levels.mean_db === -91.0 && jobTA.body_levels.max_db === -91.0
      && jobTA.status === 'ok' && jobTA.size_bytes === 215084,
      { silent: jobTA.silent_body, levels: jobTA.body_levels, status: jobTA.status });
    ok('T-994 / T-995: the same read carries how the model was loaded and which lane the row rode',
      jobTA.loaded_for_dispatch === true && jobTA.load_via === 'package_id'
      && jobTA.lane_routed_to === 'tts' && 'route_reason' in jobTA,
      { load_via: jobTA.load_via, routed_to: jobTA.lane_routed_to });
  }

  // T-1098 (2026-12-19): job control is a default surface, at the operator's word ("job control should be
  // 'defaults' not 'debug'" on the grouping table; "do the unify" on the cancel/abort difference). The
  // transport set keeps the held-instruction seam; the row controls ride the same verb seam every other
  // tool rides, and halt reads the row before it chooses between dequeue and kill.
  {
    let jcStatus = 'queued';
    const laneJC = makeLane715(function (verb) {
      if (verb === 'job_status') {
        // Both shapes a status read can arrive in: the row flat, or nested under job.
        if (jcStatus === 'running') return { status: 200, json: { ok: true, id: 'ap-jc', status: 'running' } };
        return { status: 200, json: { ok: true, job: { id: 'ap-jc', status: jcStatus } } };
      }
      return { status: 200, json: { ok: true, verb: verb } };
    });
    const JC = makeToolCtx(laneJC);
    JC.bag.newAgent('jc');
    mod.apply(JC.ctx, allOn715);
    const jcRun = function (args) { return JC.bag.byName('audio_control').execute(args, {}); };
    const jcTool = JC.bag.byName('audio_control');

    const enumJC = (jcTool.parameters.what.enum || []).join(',');
    ok('T-1098: the what set carries the seven row controls beside the four transport whats, and the description says which half is held for the panel',
      ['cancel', 'abort', 'halt', 'halt_lane', 'retry', 'flag', 'unflag'].every(function (w) { return enumJC.indexOf(w) >= 0; })
      && /host-side row controls/.test(String(jcTool.description)) && /not held for the panel/.test(String(jcTool.description))
      && !!jcTool.parameters.fn && !!jcTool.parameters.flag && !!jcTool.parameters.note, enumJC);

    await jcRun({ what: 'cancel', job_id: 'ap-jc' });
    await jcRun({ what: 'abort', job_id: 'ap-jc' });
    await jcRun({ what: 'retry', job_id: 'ap-jc' });
    ok('T-1098: cancel, abort and retry are POSTs to the row verbs they name, from an agent, with the id in the body',
      laneJC.calls[0].verb === 'cancel_job' && laneJC.calls[0].opts.method === 'POST' && laneJC.calls[0].opts.body.job_id === 'ap-jc'
      && laneJC.calls[1].verb === 'abort_job' && laneJC.calls[2].verb === 'retry_job'
      && laneJC.calls.every(function (c) { return c.opts.via === 'agent'; }), laneJC.calls.map(function (c) { return c.verb; }));

    await jcRun({ what: 'flag', job_id: 'ap-jc', flag: 'retry-questioned', note: 'sounds thin' });
    await jcRun({ what: 'unflag', job_id: 'ap-jc', flag: 'retry-questioned' });
    ok('T-1098: flag and unflag ride job_flag / job_flag_clear with the token and the note passed through',
      laneJC.calls[3].verb === 'job_flag' && laneJC.calls[3].opts.body.flag === 'retry-questioned'
      && laneJC.calls[3].opts.body.note === 'sounds thin'
      && laneJC.calls[4].verb === 'job_flag_clear' && laneJC.calls[4].opts.body.flag === 'retry-questioned',
      laneJC.calls.slice(3).map(function (c) { return c.verb; }));

    jcStatus = 'queued';
    await jcRun({ what: 'halt', job_id: 'ap-jc' });
    ok('T-1098: halt on a queued row reads the row first and dequeues it',
      laneJC.calls[5].verb === 'job_status' && laneJC.calls[6].verb === 'abort_job'
      && laneJC.calls[6].opts.body.job_id === 'ap-jc', laneJC.calls.slice(5).map(function (c) { return c.verb; }));

    jcStatus = 'running';
    await jcRun({ what: 'halt', job_id: 'ap-jc' });
    ok('T-1098: halt on a running row kills it instead - and reads the flat status shape too',
      laneJC.calls[7].verb === 'job_status' && laneJC.calls[8].verb === 'cancel_job', laneJC.calls.slice(7).map(function (c) { return c.verb; }));

    jcStatus = 'ok';
    const nBeforeJC = laneJC.calls.length;
    const doneJC = await jcRun({ what: 'halt', job_id: 'ap-jc' });
    ok('T-1098: halt on a finished row answers honestly and spends no second verb call',
      doneJC.ok === false && /already ok/.test(String(doneJC.error)) && laneJC.calls.length === nBeforeJC + 1,
      { ans: doneJC, calls: laneJC.calls.slice(nBeforeJC).map(function (c) { return c.verb; }) });

    await jcRun({ what: 'halt_lane', fn: 'stt' });
    ok('T-1098: halt_lane asks abort_fn for the named lane',
      laneJC.calls[laneJC.calls.length - 1].verb === 'abort_fn' && laneJC.calls[laneJC.calls.length - 1].opts.body.fn === 'stt');
    const nBeforeJC2 = laneJC.calls.length;
    const noFnJC = await jcRun({ what: 'halt_lane' });
    ok('T-1098: halt_lane without a lane is refused at the door and spends no call',
      noFnJC.ok === false && /needs fn/.test(String(noFnJC.error)) && laneJC.calls.length === nBeforeJC2, noFnJC);

    const nBeforeJC3 = laneJC.calls.length;
    const noIdJC = await jcRun({ what: 'cancel' });
    ok('T-1098: a row control without its job_id is refused at the door and spends no call',
      noIdJC.ok === false && /needs job_id/.test(String(noIdJC.error)) && laneJC.calls.length === nBeforeJC3, noIdJC);

    // The transport half keeps its seam: these still go to the panel, not to the lane.
    await jcRun({ what: 'play', job_id: 'ap-jc' });
    ok('T-1098: the transport set is untouched - play still rides the held-instruction seam',
      laneJC.asks.length === 1 && laneJC.asks[0].action === 'play' && laneJC.asks[0].args.job_id === 'ap-jc', laneJC.asks);
  }

  // ---- T-1116: the flexible lane action rides the existing pause_fn / resume_fn verbs ----------------
  {
    console.log('\n--- T-1116: audio_control what=lane holds or releases a lane through the verbs the panel uses ---');
    const laneL = makeLane715();
    const L = makeToolCtx(laneL);
    L.bag.newAgent('l');
    mod.apply(L.ctx, allOn715);
    const lRun = function (args) { return L.bag.byName('audio_control').execute(args, {}); };

    await lRun({ what: 'lane', fn: 'tts', action: 'pause' });
    await lRun({ what: 'lane', fn: 'stt', action: 'resume' });
    ok('T-1116: lane pause and resume are POSTs to pause_fn / resume_fn for the named lane, from an agent',
      laneL.calls[0].verb === 'pause_fn' && laneL.calls[0].opts.method === 'POST' && laneL.calls[0].opts.body.fn === 'tts'
      && laneL.calls[1].verb === 'resume_fn' && laneL.calls[1].opts.body.fn === 'stt'
      && laneL.calls.every(function (c) { return c.opts.via === 'agent'; }), laneL.calls.map(function (c) { return c.verb; }));

    const nBeforeL = laneL.calls.length;
    const noFnL = await lRun({ what: 'lane', action: 'pause' });
    ok('T-1116: lane without fn is refused at the door and spends no call',
      noFnL.ok === false && /needs fn/.test(String(noFnL.error)) && laneL.calls.length === nBeforeL, noFnL);

    const noActL = await lRun({ what: 'lane', fn: 'tts' });
    ok('T-1116: lane without an action is refused at the door and spends no call',
      noActL.ok === false && /needs an action/.test(String(noActL.error)) && laneL.calls.length === nBeforeL, noActL);

    const lTool = L.bag.byName('audio_control');
    ok('T-1116: the what set carries lane beside the row controls, and the action param names pause and resume out loud',
      (lTool.parameters.what.enum || []).indexOf('lane') >= 0
      && !!lTool.parameters.action && (lTool.parameters.action.enum || []).join(',') === 'pause,resume',
      { enum: lTool.parameters.what.enum, action: lTool.parameters.action });
  }

  // ---- T-1103: the gated debug group -----------------------------------------------------------
  {
    console.log('\n--- T-1103: the debug group is zero tokens until declared, and each op rides its own verb ---');
    const laneX = makeLane715();
    const X = makeToolCtx(laneX);
    X.bag.newAgent('x');
    mod.apply(X.ctx, mod.Config['~standard'].validate({ scene_guard: true }).value);
    const offDef = X.bag.byName('audio_debug');
    ok('T-1103 (a): the group is OFF by default — no audio_debug definition registers, so it costs zero tokens',
      !offDef, { names: X.bag.registered.map(function (d) { return d.name; }) });

    const laneY = makeLane715();
    const Y = makeToolCtx(laneY);
    Y.bag.newAgent('y');
    mod.apply(Y.ctx, mod.Config['~standard'].validate({ scene_guard: true, debug: true }).value);
    const defY = Y.bag.byName('audio_debug');
    ok('T-1103 (b): declared on, the group registers with its fourteen members in the ruled grouping',
      !!defY && typeof defY.execute === 'function' && defY.parameters.op.enum.length === 14
      && defY.parameters.op.enum[0] === 'batch_audit_attach' && defY.parameters.op.enum[7] === 'wave_peaks'
      && defY.parameters.op.enum[13] === 'endpoint_failures_clear',
      { names: Y.bag.registered.map(function (d) { return d.name; }) });

    const runY = function (args) { return defY.execute(args, {}); };
    const rUnknown = await runY({ op: 'no_such_op' });
    ok('T-1103 (c): an unknown op answers honestly and calls no verb',
      !!rUnknown && rUnknown.ok === false && /unknown debug op/.test(String(rUnknown.error))
      && laneY.calls.length === 0,
      { r: rUnknown, calls: laneY.calls });

    await runY({ op: 'slice_job', params: { job_id: 'ap-1', start_s: 0, end_s: 2 } });
    await runY({ op: 'job_flags' });
    await runY({ op: 'wave_peaks', params: { job: 'ap-2', slices: 8 } });
    const c0 = laneY.calls[0] || {}, c1 = laneY.calls[1] || {}, c2 = laneY.calls[2] || {};
    ok('T-1103 (d): the POST members ride as a body and the GET-shaped members as a query — params pass through untouched',
      c0.verb === 'slice_job' && c0.opts.method === 'POST' && c0.opts.body && c0.opts.body.job_id === 'ap-1'
      && c1.verb === 'job_flags' && c1.opts.query !== undefined && c1.opts.method === undefined
      && Object.keys(c1.opts.query || {}).length === 0
      && c2.verb === 'wave_peaks' && c2.opts.query.slices === 8,
      { calls: laneY.calls.map(function (c) { return { verb: c.verb, opts: c.opts }; }) });

    await runY({ op: 'perf_tail', params: 'not-an-object' });
    const c3 = laneY.calls[3] || {};
    ok('T-1103 (e): params that are not an object ride as an empty query — the verb keeps its own defaults',
      c3.verb === 'perf_tail' && c3.opts.query !== undefined && Object.keys(c3.opts.query).length === 0,
      { call: c3 });

    const namesY = Y.bag.registered.map(function (d) { return d.name; }).sort();
    ok('T-1103 (f): declaring debug adds the group without touching the five — six definitions, the same five names',
      namesY.length === 6 && namesY.indexOf('audio_debug') >= 0
      && ['audio_control', 'audio_registry', 'audio_render', 'audio_status', 'audio_voices']
        .every(function (n) { return namesY.indexOf(n) >= 0; }),
      { names: namesY });
  }

  // ---- T-1106: the settings door - the list merges every family verb, the write rides the closed vocabulary ----
  {
    const laneZ = makeLane715();
    const Z = makeToolCtx(laneZ);
    Z.bag.newAgent('z');
    mod.apply(Z.ctx, allOn715);
    const runZ = function (name, args) { return Z.bag.byName(name).execute(args, {}); };

    const zList = await runZ('audio_status', { what: 'settings' });
    ok('T-1106 (a): the settings list asks all seven families and merges their own answers under each key',
      laneZ.calls.length === 7 && laneZ.calls.every(function (c) { return c.opts.method === 'GET'; })
      && zList.ok === true && zList.settings && Object.keys(zList.settings).length === 7
      && zList.settings.stt_feed && zList.settings.stt_feed.verb === 'stt_feed',
      { calls: laneZ.calls.map(function (c) { return c.verb; }), keys: zList.settings && Object.keys(zList.settings) });

    await runZ('audio_control', { what: 'set_setting', key: 'limit_one_per_host', value: 'true' });
    ok('T-1106 (b): a boolean family writes its verb body exactly - enabled true, nothing else',
      laneZ.calls[7].verb === 'limit_one_per_host' && laneZ.calls[7].opts.method === 'POST'
      && laneZ.calls[7].opts.body.enabled === true && Object.keys(laneZ.calls[7].opts.body).length === 1, laneZ.calls[7]);

    await runZ('audio_control', { what: 'set_setting', key: 'job_timeout', value: '600' });
    await runZ('audio_control', { what: 'set_setting', key: 'generation_ceiling', value: '120' });
    await runZ('audio_control', { what: 'set_setting', key: 'voice_ceiling', value: '4' });
    ok('T-1106 (c): the seconds families carry their own field names - seconds, ceiling_s, voices',
      laneZ.calls[8].opts.body.seconds === 600 && laneZ.calls[9].opts.body.ceiling_s === 120
      && laneZ.calls[10].opts.body.voices === 4, laneZ.calls.slice(8, 11));

    await runZ('audio_control', { what: 'set_setting', key: 'stt_feed', value: '{"rate":"source","channels":"mono"}' });
    ok('T-1106 (d): stt_feed passes rate and channels through to the verb untouched',
      laneZ.calls[11].verb === 'stt_feed' && laneZ.calls[11].opts.body.rate === 'source'
      && laneZ.calls[11].opts.body.channels === 'mono', laneZ.calls[11]);

    await runZ('audio_control', { what: 'set_setting', key: 'set_save_path', value: '/tmp/deepamp-takes' });
    const zPath = await runZ('audio_control', { what: 'set_setting', key: 'set_save_path', value: 'relative/x' });
    ok('T-1106 (f): the save-path key carries its absolute path to the verb, and a relative one refuses at the tool',
      laneZ.calls[12].verb === 'set_save_path' && laneZ.calls[12].opts.body.dir === '/tmp/deepamp-takes'
      && zPath.ok === false && /absolute/.test(zPath.error || '') && laneZ.calls.length === 13,
      { call: laneZ.calls[12], zPath: zPath.error });

    const zBad = await runZ('audio_control', { what: 'set_setting', key: 'stt_feed', value: 'not json' });
    const zKey = await runZ('audio_control', { what: 'set_setting', key: 'origin_policy', value: '{"allowed":["*"],"confirm":"x"}' });
    const zNoVal = await runZ('audio_control', { what: 'set_setting', key: 'prefer_primary' });
    ok('T-1106 (e): an unparseable value, an out-of-vocabulary key and a missing value all refuse at the tool with their shape named - no verb call spent',
      zBad.ok === false && /JSON object/.test(zBad.error || '')
      && zKey.ok === false && /origin_policy/.test(zKey.error || '')
      && zNoVal.ok === false && laneZ.calls.length === 13,
      { zBad: zBad.error, zKey: zKey.error, zNoVal: zNoVal.error, calls: laneZ.calls.length });
  }

  console.log('\n=== ' + pass + ' pass, ' + fail + ' fail ===');
  process.exitCode = fail ? 1 : 0;
})().catch(function (e) { console.log('HARNESS ERROR', e && e.stack); process.exitCode = 1; });
