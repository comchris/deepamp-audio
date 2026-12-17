# audio.cpp on a Vulkan node — what the memory is doing, and what the knobs do

A troubleshooting reference for an audio.cpp endpoint whose backend is Vulkan. It carries how the backend
places memory, what each `GGML_VK_*` switch changes, and how to read a failure instead of guessing at one.
It names no machine and no path: which node runs which backend is read in the session that needs it
(`endpoint_registry`, `endpoint_health`), and this package's own machine names live in `LOCALHOSTS.md`.
Every number here was measured against an engine at **v0.9.6 (`04a37f2e`)** on one AMD Navi10 card with
8 GiB of VRAM, on 2026-11-28. Read it as a method, and re-measure the numbers.

**This file is the Vulkan entry of a set that does not exist yet.** A CUDA entry and a CPU entry are the
intended companions; the layout below is written so they can sit beside it.

**Who this is for.** A later user or agent at a Vulkan endpoint. It carries no open work and no
tracker reference: what is settled is described, what is not ours to fix is named as upstream, and
what is dated is dated so a reader can re-measure it.

## 1. Start with what upstream says the backend is

The engine prints it at start, and it is the frame for everything else:

> `audio.cpp is optimized for CUDA. The vulkan server backend is intended for portability and testing, but
> performance and model coverage may be lower than CUDA.`

So on a Vulkan node, "the model loaded" is not the same claim as "the model runs". A load is a memory
mapping; a run is a queue of compiled compute kernels. Most of this file is about telling those apart.

## 2. The three places memory can be, and how to see which one is being used

Under Vulkan a buffer is either in **device memory** (VRAM) or in **host memory the device can address** —
on an AMD card that is the GTT aperture, system RAM the GPU reaches over the bus. Which one a buffer got is
not a guess: the backend can be made to report every allocation.

`GGML_VK_MEMORY_LOGGER=1` prints, for every allocation and free, a line of this shape:

```
ggml_vulkan memory: ggml_backend_vk_buffer_type_alloc_buffer(1275068416)
ggml_vulkan memory: Vulkan0: +1216.02 MiB device at 0x…. Total device: 10.81 GiB, total host: 1.19 GiB
```

Reading it is the whole skill:

- **`device` / `host` on the delta line** — which pool *this* buffer came from.
- **`Total device` / `total host`** — the running totals. The maximum `Total device` reached is the working
  set the card was asked to hold. Compare it with the card's own figure, read on the node at
  `/sys/class/drm/cardN/device/mem_info_vram_total` (and `mem_info_vram_used` for what is in it now).
- A **negative** delta is a free, and the totals after it are the point: a model that "loaded" and then freed
  most of its buffers was never resident.

Measured, engine at defaults, one 9.5 GB audio package: the weights alone put **9.75 GiB in device memory**
and the run reached **10.81 GiB total device** with single allocations up to **1.28 GiB** — on a card with
8 GiB. The load still reported success. That is the trap: an over-committed device is not a refusal.

Measured, the same node with `GGML_VK_PREFER_HOST_MEMORY=1`, one 12.15 GB package of the same family: the
logger reported **`Total device: 0 B`** with **`total host: 10.34 GiB`**. With that switch on, **everything —
weights and the KV / cache buffers alike — is host (GTT) memory, and VRAM is left alone.** That is the answer
to "where does the KV live with this option": wherever the buffers live, and with this switch they are all
host. It is also the way to leave VRAM to another process on the same card.

## 3. The failure signature, and what it is not

What the caller sees from this plugin is one engine sentence:

```
vk::Queue::submit: ErrorDeviceLost
```

and the userspace driver's line beside it:

```
radv/amdgpu: The CS has been cancelled because the context is lost. This context is innocent.
```

"On this context is innocent" means the command stream was cancelled by something the driver decided
elsewhere — a reset, not a rejection of this work. **It is not an allocation error.** The kernel side names
the actual cause, and it is worth reading there:

```
amdgpu …: ring comp_1.3.0 timeout, signaled seq=…, emitted seq=…
amdgpu …: Process audiocpp_server pid …
amdgpu …: Starting comp_1.3.0 ring reset
amdgpu …: Ring comp_1.3.0 reset succeeded
amdgpu …: [drm] device wedged, but recovered through reset
```

That is a **compute-ring timeout**: a kernel in the model's graph did not finish, the driver reset the ring,
and every submit in flight came back `DEVICE_LOST`. The GPU recovered; the process did not — it keeps
answering `/health` and keeps reporting its model `loaded:true` while its GPU context is gone. That is the
wedge this package's guide describes, and on these units **a restart of the engine's own service is what
clears it**.

Two consequences that save a session the loop this one went through:

1. **After a device-lost row, restart the unit before testing anything else on that machine.** Every later
   row inherits the dead context, so a small model that runs in a second will appear to fail in half a
   second, and it will look like two faults when it is one.
2. **Kernel logs are not always reachable over ssh.** One node's journald carried no kernel source at all
   (`journalctl -k` answered nothing), so the reset was invisible from here and a conclusion was drawn from
   an absent record. Ask for the host's log rather than concluding from silence.

## 4. The switches the build honours, and what each one is for

All of these are environment variables for the engine process. Read them off the binary rather than
trusting a list — `strings -n 8 <server binary> | grep '^GGML_VK_'` prints what that build accepts;
the set below is what v0.9.6 accepted. A systemd unit carries them as `Environment=` lines in a drop-in,
and **a drop-in edit needs `daemon-reload` before a restart will see it**.

### Where buffers live

| Switch | What it does | Measured here |
|---|---|---|
| `GGML_VK_PREFER_HOST_MEMORY=1` | Allocates the model's buffers in host memory the device addresses (GTT), leaving VRAM to others. | The decisive one for a card smaller than the package: device total went from 9.75 GiB to **0 B**, host to 10.34 GiB. KV included. |
| `GGML_VK_ALLOW_SYSMEM_FALLBACK=1` | Lets allocations fall back to system memory when device memory is short. | Setting it alongside the above changed nothing about the outcome — see §5. |
| `GGML_VK_DISABLE_HOST_VISIBLE_VIDMEM=1` | Stops VRAM being mapped into the address space the CPU can see. | Untested here. |
| `GGML_VK_ENABLE_MEMORY_PRIORITY=1` | Hints the driver that buffers differ in how hot they are. | Untested here. |
| `GGML_VK_FORCE_MAX_ALLOCATION_SIZE=<bytes>`, `GGML_VK_FORCE_MAX_BUFFER_SIZE=<bytes>` | Caps what one allocation may ask for. | Untested here. A cap is a way to turn a wedge into an early refusal, not a way to fit a model. |
| `GGML_VK_SUBALLOCATION_BLOCK_SIZE=<bytes>` | The granularity of the internal allocator. A previous session on one node carried a 256 MiB value for this, since disabled. | A tuning knob, not a capacity knob. |

### Numerics and kernels — the ones that change whether a kernel runs at all

| Switch | What it does |
|---|---|
| `GGML_VK_DISABLE_F16=1` | Disables fp16 compute. The device line at start prints `fp16: 0` instead of `fp16: 1`. This is the knob for an integrated or odd GPU; on a discrete card it was **not** the cause of a failure and removing it changed nothing. |
| `GGML_VK_DISABLE_BFLOAT16=1` | Same for bf16 (the device line printed `bf16: 0` on this card already). |
| `GGML_VK_DISABLE_COOPMAT=1`, `GGML_VK_DISABLE_COOPMAT2=1`, `GGML_VK_FORCE_MMVQ=1`, `GGML_VK_DISABLE_MMVQ=1`, `GGML_VK_DISABLE_INTEGER_DOT_PRODUCT=1`, `GGML_VK_DISABLE_MULTI_ADD=1` | Turn individual kernel families off. The place to look when one op class hangs a ring. |
| `GGML_VK_DISABLE_FUSION=1`, `GGML_VK_DISABLE_GRAPH_OPTIMIZE=1` | Turn off kernel fusion / graph optimisation. A hang that disappears with these is a compiler-path fault, not a memory one. |
| `GGML_VK_DISABLE_ASYNC=1`, `GGML_VK_ASYNC_USE_TRANSFER_QUEUE=1`, `GGML_VK_ALLOW_GRAPHICS_QUEUE=1` | The async/queue shape: disable async submission, use a transfer queue, allow the graphics queue. |

### Reading the run

| Switch | What it does |
|---|---|
| `GGML_VK_MEMORY_LOGGER=1` | The allocation log described in §2. The one to turn on first when a model "loads" and then dies. |
| `GGML_VK_PERF_LOGGER=1`, `…_CONCURRENT`, `…_FREQUENCY`, `GGML_VK_PIPELINE_STATS` | Per-op timing. The way to see which kernel is slow enough to time out a ring. |
| `GGML_VK_DEBUG_MARKERS=1` | Names the work in the command stream, for a driver-side trace. |

## 5. What was measured, stated as a result and not a rule

One family (`moss_ttsd`) on one 8 GiB Navi10 card, engine at v0.9.6, one attempt per configuration, each
the smallest possible two-speaker request (5.4 s of audio, 67 frames):

| configuration | packages tried, by size | outcome |
|---|---|---|
| engine defaults | 9.50 GB (q4_k) | device lost after 34–124 s of generation, peak device 10.81 GiB |
| `GGML_VK_DISABLE_F16=1` | 9.50 GB | device lost after 34 s |
| `GGML_VK_PREFER_HOST_MEMORY=1` + `GGML_VK_ALLOW_SYSMEM_FALLBACK=1` | 9.50 GB | device lost after 54 s; kernel side: `ring comp_1.3.0 timeout`, ring reset, device recovered |
| `GGML_VK_PREFER_HOST_MEMORY=1` | 12.15 GB | **device lost after 151 s — and the logger said `Total device: 0 B`, `total host: 13.43 GiB` the whole time.** Nothing was in VRAM, and the run still died the same way. This is the measurement that rules memory placement out.

Beside it, on the same card and the same backend: a 100 M single-voice model renders in **~1 s of
generation**, and a 1.7 B model **loads** (≈30 s cold) and reaches a capability-level answer from the engine
rather than a device fault. So: **the backend and the card are not broken; that family's graph times out a
compute ring on this driver, and no memory switch moved it.** Larger packages of the same family (12.15 GB,
18.88 GB) were not reached, and no fp8 package of it exists on the model store.

The order this suggests for a Vulkan node, in one line each:

1. Read the card's own VRAM figure, and the package's size. A package larger than VRAM is a decision, not a
   surprise.
2. Turn on the memory logger and load the model. `Total device` at load is the number that matters.
3. If the totals say the card was over-committed: `GGML_VK_PREFER_HOST_MEMORY=1` moves everything — weights
   and KV — to GTT and leaves VRAM free. Expect it to be slower.
4. If the totals say the card was *not* over-committed and the run still dies: it is a kernel/ring fault.
   Read the host's kernel log for `ring … timeout`, then bisect the kernel switches in §4 (fusion, graph
   optimisation, the op families), and report it upstream with the family, the quant, the card and the
   measured peak.
5. Either way, restart the engine's service before drawing a conclusion from the next row.


### Re-read 2026-12-04 — the card is shared, and the free figure is the one to plan against

Read on the node, not from this side: its two Vulkan units run an engine `git describe` calls **v0.9.7** (`b913f2e4`, stamped 2026-11-30), so every number in §2, §4 and §5 was measured one version earlier, at v0.9.6, and is re-measurable rather than current. The card read at the same minute: `mem_info_vram_total` **8.57 GB**, `mem_info_vram_used` **7.44 GB** — **while neither engine on that node held a model**. Something else was holding 87 % of the card before any audio work started, which is the state a Vulkan node is commonly in on this fleet.

So step 1 of the order above needs the line this file did not carry: **on a shared card, plan against free VRAM, not total VRAM.** A package that fits the card does not fit the card that is left. Read `mem_info_vram_used` beside the total, and read it at the moment the run would start.

The failure signature reproduced, and §3 consequence 1 confirmed from the other side: a bounded run of seven small packages on that slot put **four `http.error vk::Queue::submit: ErrorDeviceLost` lines into the engine's own log** (read on the node), the loss landing mid-run — the package that had rendered fine minutes earlier failed with that same line afterwards, while `/health` answered `http 200` on both units throughout and the tts slot kept listing the packages its process had loaded by id. `journalctl -k` answered nothing over ssh, as §3 consequence 2 says it can. **What was not re-measured:** the memory-logger totals, the switch table and §5-s configuration matrix — those stay v0.9.6 numbers until someone runs them again.

## 6. Where the rest lives

The engine's own words are in its source (`app/server/parallel_runtime.cpp`, the backend notice) and in its
docs; the plugin's rules about a wedged endpoint, the endpoint brake and the resource knobs are
`AGENTS.md` §5 items 7, 12 and 21; the measured history of one node's attempts is in `CHANGELOG.md`. Nothing here is authority for which model to run — that is read from the slot
(`endpoint_models`), never carried.
