'use strict';
// T-1113 stage 2 (card id only; the ruling lives in CHANGELOG.md): the host's engine reads speak
// HTTP in-process (lib netRead), so the suites answer them HERE, at the fetch seam, instead of
// intercepting curl command strings. ONE installer per suite process; every makeCtx registers its
// bag on creation and unregisters it on release; with no bag active the real fetch answers.
// Routing is URL path + query + the x-deepamp-reader request header — the two readers that ask the
// SAME engine path are told apart by their label ('voice-params' vs 'cap-page') — into the same
// opts-driven answers the shell matcher used to give. A fake response carries only what lib's
// readBodyCapped reads: status, headers.get('content-length'), text(). Answer strings stay lib's
// own; a transport failure rides as a fetch rejection whose message is the old curl stderr line,
// so every user-visible sentence above the seam is unchanged.
//
// WHICH bag answers is the async context of the verb call, not registration order: a suite calls
// release() mid-scenario to let a held engine leg finish and keeps driving the SAME host instance
// after it, so release cannot mean "this bag stops answering". Every suite call is wrapped in
// runInBag (AsyncLocalStorage), and a read answers from the store its call chain carries — the
// same per-instance attribution the per-ctx shell stubs always gave. The registry stack below is
// lifecycle bookkeeping: no bag ever registered, or none left, falls back to the real fetch.
const { AsyncLocalStorage } = require('async_hooks');
const als = new AsyncLocalStorage();

var active = [];        // registration stack, newest last
var patchedFetch = null; // this process's original fetch, once patched

function sourceOf(init) {
  try {
    var h = init && init.headers;
    if (!h) return '';
    if (typeof h.get === 'function') return String(h.get('x-deepamp-source') || '');
    return String(h['x-deepamp-source'] || '');
  } catch (e) { return ''; }
}
function readerOf(init) {
  try {
    var h = init && init.headers;
    if (!h) return '';
    if (typeof h.get === 'function') return String(h.get('x-deepamp-reader') || '');
    return String(h['x-deepamp-reader'] || h['X-Deepamp-Reader'] || '');
  } catch (e) { return ''; }
}

// T-1133: the window a leg's dispatcher carries, read off the plain field production tags it with; null when
// the leg rides the stock transport defaults.
function windowMsOf(init) {
  try {
    var d = init && init.dispatcher;
    return d && typeof d.windowMs === 'number' ? d.windowMs : null;
  } catch (e) { return null; }
}

function parseUrl(url) {
  var s = String(url);
  var qi = s.indexOf('?');
  var head = qi < 0 ? s : s.slice(0, qi);
  var query = qi < 0 ? '' : s.slice(qi + 1);
  var mi = head.indexOf('://');
  var slash = mi >= 0 ? head.indexOf('/', mi + 3) : -1;
  var origin = mi >= 0 ? (slash < 0 ? head : head.slice(0, slash)) : '';
  var path = slash < 0 ? '/' : head.slice(slash);
  return { url: s, origin: origin, path: path || '/', query: query };
}

function fakeRes(status, body, contentLength, bytes) {
  var txt = (body === null || body === undefined) ? '' : String(body);
  var raw = bytes !== null && bytes !== undefined ? Uint8Array.from(bytes) : Uint8Array.from(Buffer.from(txt, 'utf8'));
  return {
    status: status,
    headers: {
      get: function (name) {
        return String(name).toLowerCase() === 'content-length' && contentLength !== null && contentLength !== undefined
          ? String(contentLength) : null;
      },
    },
    text: function () { return Promise.resolve(txt); },
    // T-1135: a bytes leg lands its reply through the fs service, so the fake response also carries
    // arrayBuffer() — the raw bytes when the answer supplies them, else the text's own utf8 bytes.
    arrayBuffer: function () { return Promise.resolve(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)); },
  };
}

function toPromise(ans) {
  if (ans && typeof ans.reject === 'string') return Promise.reject(new Error(ans.reject));
  return Promise.resolve(fakeRes(ans.status, ans.body, ans.contentLength, ans.bytes));
}

// Route by path suffix + query + reader label. Suffix matching keeps a lane url that carries a
// base path working exactly as the old command-string matchers did.
function routeOf(path, query, reader, method) {
  // T-1114 stage C: the write legs answer at this seam too. POST routes are told apart by path; the
  // chain seams inside tasks/run are told apart by the body, which the dispatcher carries along.
  if (method !== 'GET') {
    if (/\/v1\/tasks\/run$/.test(path)) return 'tasksRun';
    if (/\/v1\/audio\/speech$/.test(path)) return 'speech';   // T-1135: the render leg rides fetch now
    if (/\/v1\/batches\/transcriptions$/.test(path)) return 'diarBatches';
    if (/audio\/transcriptions/.test(path)) return 'asrFeed';
    if (/\/v1\/ui\/upload$/.test(path)) return 'upload';
    if (/\/v1\/models\/(load|unload)$/.test(path)) return 'modelOp';
    if (/\/v1\/ui\/models\/install$/.test(path)) return 'install';
    if (/\/v1\/ui\/models\/delete$/.test(path)) return 'modelDelete';
    if (/\/v1\/tasks\/unload_all_models$/.test(path)) return 'unloadAll';
    return null;
  }
  if (/\/v1\/ui\/models-root$/.test(path)) return 'modelsRoot';
  if (/\/health$/.test(path)) return 'health';
  if (/\/v1\/models$/.test(path)) {
    if (reader === 'voice-params') return 'voiceParams';
    if (reader === 'cap-page') return 'capPage';
    return 'models';
  }
  if (reader === 'cap-page' && /\/v1\/models$/.test(path)) return 'capPage';
  if (reader === 'cap-page' && /\/$/.test(path)) return 'capRoot';
  if (/\/v1\/ui\/models\/package-sizes$/.test(path)) return 'census';
  if (/\/v1\/ui\/models\/install-status$/.test(path)) return 'installStatus';
  return null;
}

// ---- shared answer table, mirroring the old run() branch order per route ----------------------

function voiceParamsAnswer(bag, info) {
  var opts = bag.opts || {};
  if (opts.modelsFail) return { reject: 'curl: (7) Failed to connect' };
  var vp = JSON.stringify(opts.modelsPayload || { object: 'list', data: [] });
  var n = Buffer.byteLength(vp, 'utf8');
  if (opts.engineVoiceParamsTruncate) vp = vp.slice(0, Math.max(0, n - 40));
  return { status: 200, body: vp, contentLength: n };
}

function capPageText(opts, url) {
  if (typeof opts.capabilityPage === 'function') return String(opts.capabilityPage(url));
  if (opts.capabilityPage === undefined) return null;
  return String(opts.capabilityPage);
}

function capFailAnswer(opts) {
  var cf = opts.capabilityFail;
  if (!cf) return null;
  // A timed-out fetch rejects the way an aborted request does: lib reads /abort/i off the message
  // and answers its own timeout sentence. partialBytes had no file to land in once the temp-file
  // transport went with T-1113; the timeout and the refusal keep their sentences.
  if (cf.timedOut) return { reject: 'This operation was aborted' };
  return { reject: String(cf.stderr || 'curl: (7) Failed to connect') };
}

function capPageAnswer(bag, info) {
  var opts = bag.opts || {};
  var failAns = capFailAnswer(opts);
  if (failAns) return failAns;
  var page = capPageText(opts, info.url);
  if (page === null) {
    // The root read falls to the suite's own page fixture when it has one (host: SPEC_PAGE_986);
    // a param-table read with no page fixture answered what the generic fall-through gave.
    if (info.route === 'capRoot' && info.entry && info.entry.adapters.capRootPage) {
      var rootPage = info.entry.adapters.capRootPage(opts, info);
      if (rootPage !== null && rootPage !== undefined) page = String(rootPage);
    }
    if (page === null) return { reject: 'no http status in the answer' };
  }
  var status = (opts.capabilityHttpStatus === undefined) ? 200 : Number(opts.capabilityHttpStatus);
  var n = Buffer.byteLength(page, 'utf8');
  var clen = (opts.capabilityContentLength === undefined) ? n : Number(opts.capabilityContentLength);
  return { status: status, body: page, contentLength: clen };
}

function modelsAnswer(bag, info) {
  var opts = bag.opts || {};
  if (opts.modelsFail) return { reject: 'curl: (7) Failed to connect' };
  if (opts.modelsByUrl999) {
    var keys999 = Object.keys(opts.modelsByUrl999);
    for (var i999 = 0; i999 < keys999.length; i999++) {
      if (info.url.indexOf(keys999[i999]) >= 0) return { status: 200, body: JSON.stringify(opts.modelsByUrl999[keys999[i999]]) };
    }
  }
  if (opts.audit && !opts.modelsPayload) {
    // The audit catalog fixture is suite-local; the host bag supplies it through its adapter.
    if (info.entry.adapters.modelsCfgRows) {
      var rows = info.entry.adapters.modelsCfgRows(opts, info);
      if (rows) return { status: 200, body: JSON.stringify({ data: rows }) };
    }
  }
  if (opts.modelsAnswer745) {
    var a745 = opts.modelsAnswer745();
    if (a745 === 'fail745') return { reject: 'curl: (7) Failed to connect to engine port 8963: Connection refused' };
    return { status: 200, body: JSON.stringify(a745) };
  }
  if (opts.wireModelsById54) {
    var keys54 = Object.keys(opts.wireModelsById54);
    for (var i54 = 0; i54 < keys54.length; i54++) {
      if (info.url.indexOf(keys54[i54]) >= 0) return { status: 200, body: JSON.stringify(opts.wireModelsById54[keys54[i54]]) };
    }
  }
  if (opts.modelsPayload) return { status: 200, body: JSON.stringify(opts.modelsPayload) };
  return { status: 200, body: JSON.stringify({ data: [{ id: 'qwen3-tts', loaded: true }, { id: 'voxcpm2', loaded: false }] }) };
}

function healthAnswer(bag, info) {
  var opts = bag.opts || {};
  if (opts.healthFail) return { reject: 'curl: (7) Failed to connect to host 10.0.0.10 port 8963: Connection refused' };
  if (opts.healthOk) {
    var body = '{"status":"ok","backend":"cpu","models":45,"ui":true' + (opts.healthNoUi953 ? '' : ',"ui_management":true') + '}';
    return { status: 200, body: body };
  }
  // The generic fall-through answered a bare body with no status line, which a probe reads as
  // offline; the fetch-seam equivalent of that shape is a read that never produced a status.
  return { reject: 'no http status in the answer' };
}

function censusAnswer(bag, info) {
  // A suite's census fixture rides the adapter slot under this route's own name — the dispatcher
  // consults it before this table. What is left here is the generic fall-through: a body with no
  // status triple, which the census reader read as no status at all.
  return { reject: 'no http status in the answer' };
}

function installStatusAnswer(bag) {
  var opts = bag.opts || {};
  if (opts.installSeed953) {
    opts.installPolls953 = (opts.installPolls953 || 0) + 1;
    var st = opts.installPolls953 >= 2
      ? { state: 'complete', message: 'Package is installed', downloaded_bytes: 2048, total_bytes: 2048,
          progress_percent: 100, started_at_ms: 111, finished_at_ms: 222 }
      : { state: 'running', message: 'Downloading', downloaded_bytes: 512, total_bytes: 2048,
          progress_percent: 25, started_at_ms: 111, finished_at_ms: 0 };
    return { status: 200, body: JSON.stringify(st) };
  }
  return { status: 200, body: '{"ok":true}' };
}

// ---- dispatch ----------------------------------------------------------------------------------

function headerOf(init, name) {
  try {
    var h = init && init.headers;
    if (!h) return '';
    if (typeof h.get === 'function') return String(h.get(name) || '');
    return String(h[name] || '');
  } catch (e) { return ''; }
}
// T-1114 stage C builders: mirrors of the shell branches these routes replace, opts-driven with the
// same keys and the same side-effect records (sasrDiarBodies / sasrAsrBodies / uploads).
function heldAnswer(bag, ans) {
  // holdDiar parks the answer until bag.release() drains it, exactly as the shell branch's held.push did.
  var list = bag.__netHeld || (bag.__netHeld = []);
  return new Promise(function (res) { list.push(function () { res(ans); }); });
}
function tasksRunAnswer(bag, info) {
  var opts = bag.opts || {};
  // T-1114 stage C: the speechHoldMs seam held the first speech OR tasks/run leg once per bag — the
  // tasks leg is a net leg now, so the hold rides here, on the bag's own flag (the shell seam and this
  // one share it: whichever leg fires first holds, the other does not, exactly as before).
  // T-1135: the speech leg rides fetch now and holds in speechAnswer on the same shared flag.
  if (opts.speechHoldMs && !bag.speechHeldOnce) {
    bag.speechHeldOnce = true;
    var msHold = Number(opts.speechHoldMs) || 0;
    return new Promise(function (res) { setTimeout(function () { res(tasksRunAnswerInner(bag, info)); }, msHold); });
  }
  return tasksRunAnswerInner(bag, info);
}
function tasksRunAnswerInner(bag, info) {
  var opts = bag.opts || {};
  var body = String(info.bodyText || '');
  // T-1129: a transport headers-window rejection on a gen leg, injected so the classifier change is pinned
  // against the live sentence shape rather than against a source regex alone.
  if (opts.headersWindowErr) return { reject: 'fetch failed: Headers Timeout Error' };
  if (opts.sasrDiarPayload !== undefined && /"return_frame_probabilities":"true"/.test(body)) {
    bag.sasrDiarBodies.push(JSON.parse(body));
    if (opts.holdDiar) return heldAnswer(bag, { status: 200, body: JSON.stringify(opts.sasrDiarPayload) });
    if (opts.sasrDiarErr) return { status: 500, body: opts.sasrDiarErr };
    return { status: 200, body: JSON.stringify(opts.sasrDiarPayload) };
  }
  if (opts.sasrAsrPayload !== undefined && /"speaker_probabilities":/.test(body)) {
    bag.sasrAsrBodies.push(JSON.parse(body));
    if (opts.sasrAsrErr) return { status: 500, body: opts.sasrAsrErr };
    return { status: 200, body: JSON.stringify(opts.sasrAsrPayload) };
  }
  // T-1114 stage C: the T-192 task-lane diar seams, in the shell branch's order — the failure seam
  // first, so a fixture can set both and still get the failure.
  if (opts.diarTaskErr && /"task":"diar"/.test(body)) return { status: 500, body: String(opts.diarTaskErr) };
  if (opts.diarTaskPayload && /"task":"diar"/.test(body)) return { status: 200, body: JSON.stringify(opts.diarTaskPayload) };
  if (opts.sepRateErr && new RegExp(opts.namedModel || 'sep').test(body)) {
    if (!bag.sepRateErrSeen) {
      bag.sepRateErrSeen = true;
      return { status: 500, body: JSON.stringify({ error: { message: opts.sepRateErr, type: 'server_error' } }) };
    }
    return { status: 200, body: JSON.stringify({ named_audio_outputs: opts.namedOutputs }) };
  }
  if (opts.namedOutputs && new RegExp(opts.namedModel || 'sep').test(body)) {
    return { status: 200, body: JSON.stringify({ named_audio_outputs: opts.namedOutputs }) };
  }
  // T-1114 stage C: the generic tasks/run answer, in the shell branch's own shape — a bare take's
  // audio. The knob branches above answer the chains; this is what an unknobbed leg always got.
  return { status: 200, body: JSON.stringify(opts.tasksAnswer || { audio: 'AAAA' }) };
}
function diarBatchesAnswer(bag, info) {
  var opts = bag.opts || {};
  // T-1114 stage C: the batches-leg failure seam (T-166's capability answer that re-routes the diar
  // through the task lane), in the shell branch's own shape — the engine's body, HTTP-failed.
  if (opts.diarBatchErr) return { status: 500, body: String(opts.diarBatchErr) };
  var ad = (bag.__netShimEntry && bag.__netShimEntry.adapters) || {};
  var body = opts.diarPayload !== undefined ? String(opts.diarPayload) : String(ad.diarDefault || '');
  return { status: 200, body: body };
}
function asrFeedAnswer(bag) {
  // T-1114 stage C: the transcription leg answers at this seam now, so the bag knobs the shell branch
  // of this leg consumed (conn fail, empty replies, a 500 body, hold) are consumed here, in its order.
  var opts = bag.opts || {};
  var okAns = { status: 200, body: JSON.stringify(opts.asrPayload || { text: 'hello transcript' }) };
  if (bag.connFail) return { reject: 'curl: (7) Failed to connect' };
  if (bag.slowEmptyMs > 0) {
    var ms = bag.slowEmptyMs; bag.slowEmptyMs = 0;
    return new Promise(function (res) {
      setTimeout(function () { res({ reject: 'fetch failed: other side closed' }); }, ms);
    });
  }
  if (bag.bootReplies > 0) { bag.bootReplies -= 1; return { reject: 'fetch failed: other side closed' }; }
  if (bag.failBody) return { status: 500, body: String(bag.failBody) };
  // T-1114 stage C: the holdShell knob parked the speech AND transcription curls until release — the
  // transcription leg is a net leg now, so it parks here, with the released answer in the shell
  // branch's own shape. T-1135: the speech half left the shell seam too and parks in speechAnswer.
  if (opts.holdShell) {
    return heldAnswer(bag, { status: 200, body: JSON.stringify(Object.assign({ text: 'released take transcript words' }, opts.asrPayload || {})) });
  }
  if (bag.holdNext > 0) { bag.holdNext -= 1; return heldAnswer(bag, okAns); }
  if (bag.hold) return heldAnswer(bag, okAns);
  return okAns;
}
// T-1135: the speech render leg answers at this seam now, so the knobs its shell branch consumed are
// consumed here in their order, and the ok answer carries BYTES — what the leg lands through the fs
// service instead of a curl redirect. The release shape mirrors the shell branch's own.
function speechAnswer(bag, info) {
  var opts = bag.opts || {};
  if (opts.speechHoldMs && !bag.speechHeldOnce) {
    bag.speechHeldOnce = true;
    var msHold = Number(opts.speechHoldMs) || 0;
    return new Promise(function (res) { setTimeout(function () { res(speechBytesAnswer(opts)); }, msHold); });
  }
  // T-206/T-767 family: the failure knobs this leg's shell branch consumed, in its own order — opts read at
  // call time, so one instance can flip answers between dispatches. The shapes map onto what the fetch seam
  // expresses; T-869's partOnly distinction dissolved with the leg (the body rides the record itself).
  if (opts.speechFail) {
    var sf = (Array.isArray(opts.speechFail) && opts.speechFail.length > 1)
      ? opts.speechFail[Math.min((bag.speechCallIdx767 = (bag.speechCallIdx767 === undefined ? -1 : bag.speechCallIdx767) + 1), opts.speechFail.length - 1)]
      : opts.speechFail;
    // T-649 kill shape: the signal-aware reject — lib reads outer.aborted off its own row signal at the seam,
    // so the record lands {aborted:true} exactly as the shell branch's did. Fixtures using this knob end the
    // row with cancel_job, which is how the live lane ended it too.
    if (sf.abort) {
      return new Promise(function (_res, rej) {
        var sig = info.init && info.init.signal;
        var fire = function () { rej(new Error('This operation was aborted')); };
        if (sig) { if (sig.aborted === true) fire(); else sig.addEventListener('abort', fire); }
      });
    }
    // T-765 wall shape: the seam's own rejection vocabulary for a call this plugin ended — lib reads the
    // timedOut flag, where every classifier looked before too.
    if (sf.timeout) return { reject: 'This operation was aborted' };
    var sfPre = (typeof sf.sleepMs === 'number' && sf.sleepMs > 0)
      ? new Promise(function (r) { setTimeout(r, sf.sleepMs); }) : Promise.resolve();
    return sfPre.then(function () {
      if (sf.conn) return { reject: 'curl: (7) Failed to connect to host 10.0.0.10 port 8963: Connection refused' };
      if (bag.connFail) return { reject: 'curl: (7) Failed to connect to host 10.0.0.10 port 8963: Connection refused' };
      if (opts.speechErr) return { status: 500, body: String(opts.speechErr) };
      return { status: 500, body: (sf.body === undefined ? '' : String(sf.body)) };
    });
  }
  if (bag.connFail) return { reject: 'curl: (7) Failed to connect' };
  if (opts.speechErr) return { status: 500, body: String(opts.speechErr) };
  // T-245/T-253 session knobs moved here with the leg (T-1135): the shell branch parsed the command
  // string; the record carries the same facts — the body text and the origin.
  if (opts.engineSession || opts.engineSessionAt) {
    var esBody = {};
    try { esBody = JSON.parse(String(info.bodyText || '{}')); } catch (e) { esBody = {}; }
    bag.speechBodies = bag.speechBodies || [];
    bag.speechBodies.push(esBody);
    bag.speechUrls = bag.speechUrls || [];
    bag.speechUrls.push(info.origin || '');
    var esPaths = [];
    if (esBody.voice_ref && typeof esBody.voice_ref === 'object' && esBody.voice_ref.path) esPaths.push(String(esBody.voice_ref.path));
    else if (typeof esBody.voice_ref === 'string') esPaths.push(esBody.voice_ref);
    if (esBody.options && typeof esBody.options.voice_samples === 'string') {
      esBody.options.voice_samples.split(',').forEach(function (x) { if (x.trim()) esPaths.push(x.trim()); });
    }
    var esDir = function (p) { var i = String(p).lastIndexOf('/'); return i > 0 ? String(p).slice(0, i) : ''; };
    if (opts.engineFailAlways) return { status: 500, body: opts.engineFailAlways };
    var esStale = esPaths.filter(function (p) {
      var ec253 = (opts.engineSessionAt && info.origin) ? opts.engineSessionAt(info.origin, false) : opts.engineSession;
      return opts.enginePoison || esDir(p) !== ec253.dir;
    });
    if (esStale.length) {
      return { status: 500, body: JSON.stringify({ error: { message: 'could not open WAV input: ' + esStale[0], type: 'server_error' } }) };
    }
    return speechBytesAnswer(opts);
  }
  // T-1135: the bag-level knobs the speech leg's shell branch consumed, mirrored from asrFeedAnswer's own
  // order and from the suite families' shell branches (connFail reads first, above): the empty-reply pair
  // (one-shot slow, counting fast), then failBody. The single-consumer semantics are the shell matcher's:
  // whichever leg fires first consumes the counter, speech and transcription alike. The empty reply rejects
  // with the transport fact lib's T-1114 vocabulary maps to the exit-52 sentence unchanged.
  if (bag.slowEmptyMs > 0) {
    var msSE = bag.slowEmptyMs; bag.slowEmptyMs = 0;
    return new Promise(function (res) { setTimeout(function () { res({ reject: 'fetch failed: other side closed' }); }, msSE); });
  }
  if (bag.bootReplies > 0) { bag.bootReplies -= 1; return { reject: 'fetch failed: other side closed' }; }
  if (bag.failBody) return { status: 500, body: String(bag.failBody) };
  // T-1114 holdShell knob: the speech half parks here now — it left the shell seam with T-1135.
  if (opts.holdShell) return heldAnswer(bag, speechBytesAnswer(opts));
  // T-1135: the bag-level hold family, in the shell branch's order — holdNext counts down first, then the
  // standing hold; release() drains both lists, exactly as the held.push shape it replaces did.
  if (bag.holdNext > 0) { bag.holdNext -= 1; return heldAnswer(bag, speechBytesAnswer(opts)); }
  if (bag.hold) return heldAnswer(bag, speechBytesAnswer(opts));
  return speechBytesAnswer(opts);
}
function speechBytesAnswer(opts) {
  var raw = opts.speechBytes !== undefined ? opts.speechBytes : 'RIFFfakewavbytes';
  var u = typeof raw === 'string' ? Uint8Array.from(Buffer.from(raw, 'utf8')) : Uint8Array.from(raw);
  return { status: 200, bytes: u, contentLength: u.length };
}
function uploadAnswer(bag, info) {
  var opts = bag.opts || {};
  var fname = headerOf(info.init, 'X-Audiocpp-Filename');
  // T-1114 stage C: the T-191 artifact seam — the diar timeline staged back onto the engine as a
  // .safetensors names the remote path the fixture gives, and the record the suite reads.
  if (opts.sasrArtifactRemotePath && /\.safetensors$/.test(String(fname || ''))) {
    bag.sasrUploads = bag.sasrUploads || [];
    bag.sasrUploads.push({ command: '', filename: fname, local: info.source || '' });
    return { status: 200, body: JSON.stringify({ path: opts.sasrArtifactRemotePath, bytes: 16000 }) };
  }
  var esS = (opts.engineSessionAt && info.origin) ? opts.engineSessionAt(info.origin, true) : opts.engineSession;
  if (esS) {
    if (opts.engineSessionAt && info.origin) {
      // T-1114 stage C: when the fixture owns the session (engineSessionAt), IT counts the upload and
      // applies its own restarts — the shim only walks the slot counter and builds the path. Counting
      // twice here would skip the restart's own `at` number.
      esS.n = (esS.n || 0) + 1;
    } else {
      // T-1114 stage C: the T-245 session-identity seam in the shell branch's own order — the upload
      // counter is what opts.restarts counts, and a restart between two legs of ONE take swaps the root.
      esS.total = (esS.total || 0) + 1;
      var rs253 = (opts.restarts || []).filter(function (x) { return !x.done && x.at === esS.total; })[0];
      if (rs253) { rs253.done = true; esS.dir = rs253.to; esS.n = 0; }
      esS.n = (esS.n || 0) + 1;
    }
    var esPath = esS.dir + '/' + esS.n + '-' + (fname || 'input.wav');
    bag.uploads.push({ command: '', url: info.origin, filename: fname, local: info.source || '', path: esPath, root: esS.dir });
    return { status: 200, body: JSON.stringify({ path: esPath, bytes: 4096 }) };
  }
  if (opts.uploadFail) {
    // T-1114 stage C: the record is of every upload the plugin BUILT — the failure is the answer, not
    // a missing record (the T-217(c) claim: the failed upload is still the one upload that happened).
    // The failure shape is the shell branch's own: an HTTP 500 the engine refused with, NOT a dead
    // connection — a refused upload is a definite answer, and a connection-shaped failure would read
    // as transient and buy retries the shell branch never spent.
    bag.uploads.push({ command: '', url: info.origin, filename: fname, local: info.source || '', path: '', root: '' });
    return { status: 500, body: opts.uploadErr ? String(opts.uploadErr) : '{"error":"The requested URL returned error: 500"}' };
  }
  bag.uploads.push({ command: '', url: info.origin, filename: fname, local: info.source || '', path: '/tmp/upload/1-test.wav', root: '' });
  return { status: 200, body: JSON.stringify({ path: '/tmp/upload/1-test.wav', bytes: 4096 }) };
}
function modelOpAnswer(bag) {
  var opts = bag.opts || {};
  if (opts.loadAnswer745) {
    var a = opts.loadAnswer745();
    if (a === 'forbid745') return { status: 403, body: JSON.stringify({ error: 'Dynamic model management is disabled on this server' }) };
    // T-1130 fixture extension: an object carrying __status answers with that status and body — the load-leg
    // failure answers a pin needs (a capacity sentence at 503, a non-capacity refusal at 500). The old shapes
    // are untouched: 'forbid745' still answers 403, a plain object still answers 200.
    if (a && typeof a === 'object' && a.__status) {
      var b1130 = a.body !== undefined ? a.body : a;
      return { status: a.__status, body: JSON.stringify(b1130) };
    }
    if (a && typeof a === 'object') return { status: 200, body: JSON.stringify(a) };
  }
  return { status: 200, body: '{}' };
}
function unloadAllAnswer867(bag) {
  var opts = bag.opts || {};
  if (opts.unloadAllAnswer867) {
    var a = opts.unloadAllAnswer867();
    if (a === 'fail867') return { reject: 'Connection refused' };
    return { status: 200, body: JSON.stringify(a) };
  }
  return { status: 200, body: '{}' };
}
function installAnswer953(bag) {
  // T-1114 stage C: the T-953 install-door fixture, in the shell branch's own shape — the engine's
  // install-job words carried as they are, and the ask counter the suite reads.
  var opts = bag.opts || {};
  if (!opts.installSeed953) return { status: 200, body: '{}' };
  opts.installAsks953 = (opts.installAsks953 || 0) + 1;
  return { status: 200, body: JSON.stringify({
    id: 'installme_pkg', state: 'queued', message: 'Waiting for model preparation worker',
    downloaded_bytes: 0, total_bytes: 2048, progress_percent: 0, started_at_ms: 0, finished_at_ms: 0,
  }) };
}
function modelDeleteAnswer961(bag) {
  // T-1114 stage C: the T-961 removal-door fixture, in the shell branch's own shape.
  var opts = bag.opts || {};
  if (!opts.modelOpSeed961) return { status: 200, body: '{}' };
  opts.removeAsks961 = (opts.removeAsks961 || 0) + 1;
  return { status: 200, body: JSON.stringify({
    id: 'holdme_pkg', removed: true, message: 'Removed holdme_pkg -> /suite/models/Holdme-GGUF',
  }) };
}
function modelsRootAnswer(bag) {
  // T-1114 stage C: the shell branch this route replaced, opts-for-opts — the audit fixture's root,
  // its default and the 403 variant — so the audit reads the same facts it always did.
  var opts = bag.opts || {};
  if (!opts.audit) return null;
  if (opts.auditRootForbidden) return { status: 403, body: '' };
  return { status: 200, body: JSON.stringify({
    models_root: '/mnt/llama/audio.cpp',
    default_models_root: require('os').homedir() + '/gits/audio-cpp/build/linux-cpu-release/bin/models',
    is_default: false,
  }) };
}
function tryAnswer(entry, info) {
  var adapters = entry.adapters || {};
  var fn = adapters[info.route];
  if (typeof fn === 'function') {
    // Adapters are opts-driven: they take the bag's opts first, the read's info second.
    var a = fn((entry.bag && entry.bag.opts) || {}, info);
    if (a !== null && a !== undefined) return a;
  }
  switch (info.route) {
    case 'health': return healthAnswer(entry.bag, info);
    case 'voiceParams': return voiceParamsAnswer(entry.bag, info);
    case 'capPage':
    case 'capRoot': return capPageAnswer(entry.bag, info);
    case 'models': return modelsAnswer(entry.bag, info);
    case 'census': return censusAnswer(entry.bag, info);
    case 'installStatus': return installStatusAnswer(entry.bag);
    case 'tasksRun': return tasksRunAnswer(entry.bag, info);
    case 'speech': return speechAnswer(entry.bag, info);
    case 'diarBatches': return diarBatchesAnswer(entry.bag, info);
    case 'asrFeed': return asrFeedAnswer(entry.bag);
    case 'upload': return uploadAnswer(entry.bag, info);
    case 'modelOp': return modelOpAnswer(entry.bag);
    case 'install': return installAnswer953(entry.bag);
    case 'modelDelete': return modelDeleteAnswer961(entry.bag);
    case 'unloadAll': return unloadAllAnswer867(entry.bag);
    case 'modelsRoot': return modelsRootAnswer(entry.bag);
    default: return null;
  }
}

// T-1114 stage C: a multipart leg hides its fields inside the body, so the record carries them beside
// the body text — a file part by its filename (the full local path rides the source header), a plain
// field by name and value. The suites' request records read this shape.
function formFieldsOf(init) {
  try {
    var b = init && init.body;
    if (!b || typeof b.append !== 'function' || typeof b.forEach !== 'function') return null;
    var out = [];
    b.forEach(function (value, name) {
      if (value && typeof value === 'object' && typeof value.arrayBuffer === 'function') {
        out.push({ name: name, file: String(value.name || '') });
      } else {
        out.push({ name: name, value: String(value) });
      }
    });
    return out.length ? out : null;
  } catch (e) { return null; }
}

function record(bag, info) {
  if (!bag.netReads) bag.netReads = [];
  bag.netReads.push({ url: info.url, reader: info.reader, route: info.route,
    method: info.method || 'GET', bodyText: info.bodyText || '', source: info.source || '',
    formFields: formFieldsOf(info.init), windowMs: windowMsOf(info.init),
    // T-1135: the leg's own signal rides the record — a pin that used to read it off a shell spec reads it here now.
    // The write policy is not a fetch field: it fences the landing door, and the door records it (bag.writeCalls).
    hasSignal: !!(info.init && info.init.signal) });
  if ((info.route === 'capPage' || info.route === 'capRoot')) {
    if (!bag.capabilityCalls) bag.capabilityCalls = [];
    bag.capabilityCalls.push(info.url);
  }
  if (info.route === 'voiceParams') {
    if (!bag.engineVoiceParamsCalls) bag.engineVoiceParamsCalls = [];
    bag.engineVoiceParamsCalls.push(info.url);
  }
}

function installNetShim() {
  if (patchedFetch) return;
  patchedFetch = globalThis.fetch;
  globalThis.fetch = function (url, init) {
    var target = (url && typeof url === 'object' && url.url) ? url.url : url;
    var entry = als.getStore();
    if (!entry) {
      // No bag in this call's context: nothing was ever registered, or every bag left the
      // registry — the real fetch answers, exactly as an unmocked runtime would.
      if (!active.length) return patchedFetch(url, init);
      // Bags ARE registered but this read carries no suite context: say so loudly rather than
      // letting a real engine call leak out of a static-and-mock suite or guessing a bag.
      return Promise.reject(new Error('deepamp net_shim: engine read ' + String(target) + ' left no bag context; wrap the driving call in runInBag'));
    }
    var reader = readerOf(init);
    var pi = parseUrl(target);
    var method = (init && init.method) || 'GET';
    var bodyText = typeof (init && init.body) === 'string' ? init.body : '';
    var route = routeOf(pi.path, pi.query, reader, method);
    if (!route) {
      return Promise.reject(new Error('deepamp net_shim: no route answers ' + pi.url));
    }
    var info = { url: pi.url, origin: pi.origin, path: pi.path, query: pi.query, reader: reader, route: route, entry: entry };
    // T-1114: the answer builders read the body and the headers — they are filled BEFORE the answer is
    // asked for, or a builder that discriminates on the body answers blind.
    info.method = method;
    info.bodyText = bodyText;
    info.source = sourceOf(init);
    info.init = init;
    var ans = tryAnswer(entry, info);
    if (ans === null || ans === undefined) {
      return Promise.reject(new Error('deepamp net_shim: bag context answers nothing for ' + pi.url));
    }
    record(entry.bag, info);
    if (ans && typeof ans.then === 'function') return ans.then(toPromise);
    return toPromise(ans);
  };
}

// runInBag(bag, fn) runs fn with `bag` as this process's fetch-context identity. Suites wrap
// every handler invocation (their call() helpers) so every read a verb chain makes — timers and
// delayed promises included — answers from THAT bag's opts. A bag with no registration answers
// through the real fetch.
function runInBag(bag, fn) {
  var entry = bag && bag.__netShimEntry;
  if (!entry) return fn();
  return als.run(entry, fn);
}

// registerBag joins ONE host instance to the process registry. adapters is optional per-route
// suite-local fixture supply ({ health, census, modelsCfgRows, capRootPage, ... }); a route an
// adapter does not name falls to the shared table above. Returns the unregister function.
//
// LIFECYCLE: these suites call bag.release() MID-SCENARIO (it lets a held engine leg finish and the
// same host instance keeps being driven after it), so release is NOT teardown here and the suites
// do not wire it to unregister — a bag stays registered exactly as long as its shell stub used to
// live: for the process. The returned unregister exists for a true teardown, if one is ever needed.
function registerBag(bag, adapters) {
  installNetShim();
  var existing = bag && bag.__netShimEntry;
  if (existing) {
    // A suite may register a second time to ADD a local fixture (mk198's health stub, mk243's
    // per-port catalog swap): the adapters merge into the one entry, no second registration.
    Object.keys(adapters || {}).forEach(function (k) { existing.adapters[k] = adapters[k]; });
    return function unregisterBag() {};
  }
  var entry = { bag: bag, adapters: adapters || {} };
  bag.__netShimEntry = entry;
  active.push(entry);
  var done = false;
  return function unregisterBag() {
    if (done) return;
    done = true;
    if (bag.__netShimEntry === entry) delete bag.__netShimEntry;
    var i = active.lastIndexOf(entry);
    if (i >= 0) active.splice(i, 1);
  };
}

function activeBagCount() { return active.length; }

// The shared answer table, exported so a suite fixture can compose it: wrap the opts, call the
// builder the route names, restore. Each builder is (bag, info) -> answer | null.
var shared = {
  health: healthAnswer, models: modelsAnswer, voiceParams: voiceParamsAnswer,
  capPage: capPageAnswer, census: censusAnswer, installStatus: installStatusAnswer,
};

module.exports = { installNetShim: installNetShim, registerBag: registerBag, runInBag: runInBag, activeBagCount: activeBagCount, shared: shared };
