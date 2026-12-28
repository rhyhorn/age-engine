# Input

The console has one controller: a D-pad and ten more buttons. The game gets the
button state through `ctx.input` in `update`.

The game does not know whether the player uses a keyboard or a gamepad. The
platform reduces everything to console buttons, and the game code is the same
for both.

## `Button`

| Button          | Keyboard     | Gamepad |
|-----------------|--------------|---------|
| `Button.Up`     | ↑ or W       | D-pad up or left stick up |
| `Button.Down`   | ↓ or S       | D-pad down or left stick down |
| `Button.Left`   | ← or A       | D-pad left or left stick left |
| `Button.Right`  | → or D       | D-pad right or left stick right |
| `Button.A`      | Z or Space   | bottom button (Xbox **A**, PlayStation **✕**) |
| `Button.B`      | X            | right button (Xbox **B**, PlayStation **○**) |
| `Button.Start`  | Enter        | Start / Menu / Options |
| `Button.Select` | right Shift  | Back / View / Share |
| `Button.L`      | Q            | left bumper or trigger (Xbox **LB**, **LT**, PlayStation **L1**, **L2**) |
| `Button.R`      | E            | right bumper or trigger (Xbox **RB**, **RT**, PlayStation **R1**, **R2**) |
| `Button.X`      | C            | left button (Xbox **X**, PlayStation **□**) |
| `Button.Y`      | V or Y       | top button (Xbox **Y**, PlayStation **△**) |

The keyboard and the gamepad work at the same time; a button counts as pressed
if any of its keys or gamepad buttons is pressed. For example, A stays pressed
while Z or Space is held. Several gamepads can be connected; they all control
the single console controller.

The stick triggers when tilted more than halfway. A gamepad becomes visible to
the browser after any of its buttons is first pressed on the page; browsers
require this.

## `DPAD`

The four D-pad directions in one table, so that each game does not have to
write its own "button → step" list:

```ts
type DpadDirection = 'up' | 'down' | 'left' | 'right';

interface DpadEntry {
  button: ButtonMask;        // Button.Up, Button.Down, ...
  direction: DpadDirection;  // direction name
  dx: number;                // grid step: -1, 0 or 1
  dy: number;                // y grows downwards: up is -1
}

const DPAD: readonly DpadEntry[]; // up, down, left, right
```

```ts
import { DPAD } from 'age';

// a grid cursor that repeats while held
for (const { button, dx, dy } of DPAD) {
  if (input.isRepeated(button)) cursor = { x: cursor.x + dx, y: cursor.y + dy };
}

// the first pressed direction (if several at once, the first in the list)
const pressed = DPAD.find(({ button }) => input.isPressed(button));
if (pressed) face(pressed.direction);
```

## `Input`

| Method | Description |
|--------|-------------|
| `isDown(button)` | The button is held at this step. For smooth movement, continuous fire. |
| `axis(negative, positive)` | Direction from a pair of buttons: `-1` if the first is held, `1` if the second, `0` if neither or both. For [free movement](#free-movement). |
| `isPressed(button)` | The button was pressed at exactly this step (it was up at the previous one). For single actions: confirm, jump. |
| `heldTicks(button)` | How many steps in a row the button has been held, including the current one: `1` at the step of the press, `0` when released. For telling a short press from a hold. For an action that triggers once the button has been held long enough, use [`ButtonHold`](#buttonhold). |
| `isRepeated(button, delay?, interval?)` | Like a held keyboard key: triggers at the moment of the press, then, if the button is held longer than `delay` steps, every `interval` steps. For moving by cells and scrolling through menus. |

```ts
update({ input }) {
  player.x += input.axis(Button.Left, Button.Right);
  if (input.isPressed(Button.A)) player.jump();
}
```

### Free movement

`DIAGONAL` is the speed multiplier for each axis when moving diagonally (1/√2).
Without it the player would move 1.4 times faster diagonally than straight.

```ts
import { Button, DIAGONAL } from 'age';

const dx = input.axis(Button.Left, Button.Right);
const dy = input.axis(Button.Up, Button.Down);
const speed = dx !== 0 && dy !== 0 ? SPEED * DIAGONAL : SPEED;
player.x += dx * speed;
player.y += dy * speed;
```

### Repeat while held

By default `delay` = `REPEAT_DELAY` (15 steps, ¼ second) and `interval` =
`REPEAT_INTERVAL` (6 steps, 10 triggers per second):

```
step:     1 ... 16 ... 22 ... 28 ...
          ↑     ↑      ↑      ↑
        press   repeats every 6 steps
```

```ts
// one cell per press; keeps going while held
if (input.isRepeated(Button.Right)) player.col++;

// slower: repeat after half a second, 5 times per second
if (input.isRepeated(Button.Down, 30, 12)) list.next();
```

`isRepeated` takes a single button, not a combination.

[`Menu`](ui.md#menu) moves through its items exactly this way: while ↑/↓ is
held, the selection runs by itself.

### Other details

A short press that began and ended between two steps is not lost: at the next
step the button counts as pressed.

Reading `input` only makes sense in `update`: in `draw` the state is the same as
at the last step.

## `ButtonHold`

An action triggered by holding a button, for things that must not happen from an
accidental press: ending a turn, discarding a hand. Release too early, and it
starts over.

```ts
import { Button, ButtonHold, drawGauge } from 'age';

const endTurn = new ButtonHold(Button.X);

// in update:
if (endTurn.update(input, isPlayerTurn)) finishTurn();

// in draw: the gauge fills while the button is held
drawGauge(screen, 130, 224, 60, 8, endTurn.progress, GAUGE);
```

| Member | Description |
|--------|-------------|
| `new ButtonHold(button, duration?)` | `duration` is how many steps to hold, `DEFAULT_HOLD_TICKS` by default (45, i.e. 0.75 seconds). Less than 1 is an error. |
| `update(input, isAllowed?)` | Call every step. Returns `true` at the step when the button has been held long enough. `isAllowed: false` means the action is currently unavailable: holding does not count, and a hold in progress is reset. |
| `progress` | What share of the required time has been held, from 0 to 1; for a [gauge](ui.md#drawgauge). |
| `isHolding` | Whether a hold is in progress now. |
| `button`, `duration` | The constructor parameters. |

Counting starts only from a new press. After it triggers, the button must be
released; a button that was pressed down while the action was unavailable does
not count.
