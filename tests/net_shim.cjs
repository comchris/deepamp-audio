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

function readerOf(init) {
  try {
    var h = init && init.headers;
    if (!h) return '';
    if (typeof h.get === 'function') return String(h.get('x-deepamp-reader') || '');
    return String(h['x-deepamp-reader'] || h['X-Deepamp-Reader'] || '');
  } catch (e) { return ''; }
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

function fakeRes(status, body, contentLength) {
  var txt = (body === null || body === undefined) ? '' : String(body);
  return {
    status: status,
    headers: {
      get: function (name) {
        return String(name).toLowerCase() === 'content-length' && contentLength !== null && contentLength !== undefined
          ? String(contentLength) : null;
      },
    },
    text: function () { return Promise.resolve(txt); },
  };
}

function toPromise(ans) {
  if (ans && typeof ans.reject === 'string') return Promise.reject(new Error(ans.reject));
  return Promise.resolve(fakeRes(ans.status, ans.body, ans.contentLength));
}

// Route by path suffix + query + reader label. Suffix matching keeps a lane url that carries a
// base path working exactly as the old command-string matchers did.
function routeOf(path, query, reader) {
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
    default: return null;
  }
}

function record(bag, info) {
  if (!bag.netReads) bag.netReads = [];
  bag.netReads.push({ url: info.url, reader: info.reader, route: info.route });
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
    var route = routeOf(pi.path, pi.query, reader);
    if (!route) {
      return Promise.reject(new Error('deepamp net_shim: no route answers ' + pi.url));
    }
    var info = { url: pi.url, origin: pi.origin, path: pi.path, query: pi.query, reader: reader, route: route, entry: entry };
    var ans = tryAnswer(entry, info);
    if (ans === null || ans === undefined) {
      return Promise.reject(new Error('deepamp net_shim: bag context answers nothing for ' + pi.url));
    }
    record(entry.bag, info);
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
