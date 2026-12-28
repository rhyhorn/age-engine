# Debug mode

The engine can show performance and memory counters on top of any game. The
game does not have to do anything for this.

## How to turn it on

| Method | Description |
|--------|-------------|
| **F3** | Turn on / off while the game is running. |
| `?debug=1` in the URL | Turn on right at startup: `http://localhost:5173/?game=hello&debug=1`. |

F3 is a key of the browser platform, not a console button: the game does not
see it.

## What it shows

```
FPS 60  TPS 60
CPU 0.8 ms  MAX 2.1
ASSETS 1.0 KB
HEAP 3.4 MB
```

The values are updated once per second.

| Line | Meaning | Normal value |
|------|---------|--------------|
| `FPS` | Frames per second shown on the screen. Depends on the monitor refresh rate. | the monitor refresh rate (usually 60) |
| `TPS` | Logic steps (`update`) per second. | `60`. Less means the game cannot keep up and slows down. |
| `CPU` | Time of one frame, averaged over a second: all `update` calls of the frame + `draw`. `MAX` is the longest frame of that second. | well below 16.7 ms (the frame budget at 60 Hz) |
| `ASSETS` | How much memory the loaded images take (4 bytes per pixel). Counted exactly by the engine. | — |
| `HEAP` | How much memory the whole game takes in JS. Chrome/Edge only; the value is approximate and updated with a delay. In other browsers it is `n/a`. | — |

The overlay is drawn in the top-left corner over the game frame and covers
part of it; this is expected.

If the browser tab or window is minimized or out of focus, the browser itself
lowers the frame rate, so `FPS` and `TPS` will be low at that moment.

## From game code

The `ASSETS` value is available to the game as `assets.bytesUsed`; see
[assets](api/assets.md).
