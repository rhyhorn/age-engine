import type { Color } from "./color.ts";
import type { Sprite } from "./Sprite.ts";
import type { RichText, TextSpan } from "./text.ts";

/** Имена, которые можно использовать в разметке: цвета для `{имя:текст}` и спрайты для `{@имя}`. */
export interface RichTextNames {
  readonly colors?: Readonly<Record<string, Color>>;
  readonly icons?: Readonly<Record<string, Sprite>>;
}

/**
 * Возвращает функцию разбора разметки в RichText:
 * `{имя:текст}` — текст цветом `colors[имя]`, `{@имя}` — спрайт `icons[имя]`, `{{` — символ `{`.
 * Неизвестное имя или незакрытая скобка — исключение.
 */
export function richText(names: RichTextNames): (source: string) => RichText {
  const colors = names.colors ?? {};
  const icons = names.icons ?? {};

  return (source) => {
    const spans: TextSpan[] = [];
    let plain = "";
    const flushPlain = (): void => {
      if (plain.length > 0) spans.push({ text: plain });
      plain = "";
    };

    let i = 0;
    while (i < source.length) {
      const open = source.indexOf("{", i);
      if (open < 0) {
        plain += source.slice(i);
        break;
      }
      plain += source.slice(i, open);
      if (source[open + 1] === "{") {
        plain += "{";
        i = open + 2;
        continue;
      }
      const close = source.indexOf("}", open);
      if (close < 0) throw new Error(`richText: нет '}' после позиции ${open} в "${source}"`);
      const tag = source.slice(open + 1, close);
      flushPlain();
      spans.push(parseTag(tag, source, colors, icons));
      i = close + 1;
    }
    flushPlain();
    return spans;
  };
}

function parseTag(
  tag: string,
  source: string,
  colors: Readonly<Record<string, Color>>,
  icons: Readonly<Record<string, Sprite>>,
): TextSpan {
  if (tag.startsWith("@")) {
    const name = tag.slice(1);
    const sprite = icons[name];
    if (!sprite) throw new Error(`richText: неизвестная иконка "${name}" в "${source}"`);
    return { sprite };
  }
  const colon = tag.indexOf(":");
  if (colon < 0) throw new Error(`richText: в "{${tag}}" нет ':' — ожидается {цвет:текст} или {@иконка}`);
  const name = tag.slice(0, colon);
  const color = colors[name];
  if (color === undefined) throw new Error(`richText: неизвестный цвет "${name}" в "${source}"`);
  return { text: tag.slice(colon + 1), color };
}
