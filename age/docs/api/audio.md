# Sound

A game does not load sounds from files: it builds them from simple waves while
loading and then plays them through `ctx.audio`. The engine mixes them itself,
so they sound the same on all platforms.

```ts
import { synthesize } from 'age';

// once, in init or in resources.ts
const jump = synthesize([
  { wave: 'square', frequency: 220, endFrequency: 660, seconds: 0.15, volume: 0.3 },
]);

// in update
if (input.isPressed(Button.A)) ctx.audio.play(jump);
```

## `synthesize`

```ts
synthesize(tones: readonly Tone[]): Sound
```

Builds a sound from tones: they are added together, and the sum is clipped to
volume 1. This is slow (tens of milliseconds on a handheld), so create sounds
while loading, not in `update`.

### `Tone`

Time is in seconds, frequency in hertz.

| Field | Default | Description |
|-------|---------|-------------|
| `wave` | — | `'sine'` is a pure tone, `'triangle'` is soft, `'square'` and `'saw'` are harsh, "console-like", `'noise'` is noise: hits, explosions, rustling. |
| `frequency` | — | The pitch of the tone. For noise, how often it changes: 9000 is a hiss, 500 a dull rumble. |
| `endFrequency` | `frequency` | The frequency the tone smoothly reaches by its end: up for a jump, down for a fall. |
| `seconds` | — | Duration including the fade-out. |
| `delay` | `0` | How long to wait from the start of the sound: this is how tones form a melody. |
| `volume` | `1` | Volume from 0 to 1. |
| `attack` | `0.002` | How long the tone takes to reach its volume. Without a ramp-up you hear a click. |
| `hold` | `0` | How long full volume is held. After that the tone fades until the end of `seconds`. |

## `ctx.audio`

The type is `SoundPlayer`.

| Member | Description |
|--------|-------------|
| `play(sound, options?)` | Start a sound. The same sound can play several times at once. |
| `volume` | Volume of the whole game from 0 to 1, initially 1. |
| `stopAll()` | Cut off all sounds. |

### `PlayOptions`

| Field | Default | Description |
|-------|---------|-------------|
| `volume` | `1` | Volume from 0 to 1. |
| `pitch` | `1` | How many times higher the sound is, and that many times shorter. `2` is one octave up, `2 ** (n / 12)` is `n` semitones up. |

At most `MAX_VOICES` (8) sounds play at the same time; the ninth cuts off the
one that started earliest. Loud sounds distort when added together, so leave
headroom: a volume of 0.3–0.5 is typical.

Sounds that repeat in a row are nicer to hear when they differ slightly in
pitch: for example, each next coin rings higher.

## `Sound`

| Member | Description |
|--------|-------------|
| `new Sound(samples)` | A sound from ready-made samples: `Float32Array`, mono, `SAMPLE_RATE` per second, from −1 to 1. |
| `samples` | The samples. |
| `seconds` | Duration. |

`SAMPLE_RATE` is 24,000 samples per second.

## Platform specifics

- The browser enables sound only after the first key press or mouse click.
  Anything the game played before that is lost. A gamepad button does not count
  as such a press.
- If the device has no sound, the game works as usual, just silently.
