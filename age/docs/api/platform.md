# Platform

Games do not need this section: a game does not see the platform and works the
same everywhere. It is for those porting AGE to a new device (a browser, a
native host, tests).

## `Platform`

Everything the engine needs from a device. The platform's entry point passes
the implementation to `runGame(platform, game)`.

| Member | What it does |
|--------|--------------|
| `present(frame)` | Show a 320×240 frame (`Uint32Array`, bytes R, G, B, A). |
| `readInput()` | A snapshot of the buttons for this step (`InputState`). |
| `submitAudio(samples)` | [Play samples](#sound). |
| `loadAsset(path)` | Bytes of a file from the game's `assets/` folder. |
| `readSave()` | The game save: the string as `writeSave` wrote it, or `null`. |
| `writeSave(data)` | Write a string in place of the previous one; `null` erases it. Does not throw; an interrupted write must not corrupt the previous save. |
| `now()` | Monotonic time, ms. |
| `run(step)` | Run the loop: call `step` on every display frame. |
| `memoryUsage?()` | Used JS heap in bytes, or `null`. Optional. |
| `rasterizer?` | [`Rasterizer`](#rasterizer): fast drawing loops. Optional. |

### Sound

`submitAudio` receives a `Float32Array`: mono, `SAMPLE_RATE` (24,000) samples
per second, from −1 to 1. Each elapsed logic step accounts for 400 samples; one
chunk covers 1–5 steps. The engine reuses the array, so the platform copies it
immediately. The call must not delay the frame.

- Chunks are played back to back. In silence there are no calls, and the queue
  drains by itself.
- Frames arrive unevenly, so a margin is needed before the first chunk after
  silence: about 40 ms of silence.
- If more than 150 ms of samples have accumulated, extra chunks are dropped:
  otherwise the sound would lag behind the picture.
- If there is no sound, the call does nothing.

## `Rasterizer`

The inner drawing loops of `FrameBuffer` (fills, copying, sprites, rotated
sprites, lines, color replacement, text glyphs) that a platform can run faster
than a JS interpreter; for example, the native host does them in C. If there is
no `rasterizer`, the engine draws in JS itself; this is how the browser works.

The engine does the clipping at the buffer edges itself and passes ready-made
rectangles, so the implementation only copies pixels. The exception is `line`:
the implementation itself clips the line's thickness, across the line. There is
one requirement: the result must be **pixel-for-pixel** the same as that of the
engine's JS path. The methods and their arguments are described in
`age/src/graphics/Rasterizer.ts`; for the native host, `npm run check:raster`
verifies the match.
