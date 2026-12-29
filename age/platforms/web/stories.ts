import { runGame, type StorySet } from 'age';
import { StoryPlatform } from './StoryPlatform.ts';

/**
 * Просмотрщик историй: /?game=<имя>&stories, выбранная история — в параметре story.
 * История открывается заново загрузкой страницы, поэтому после правки кода остаётся на месте.
 */
const modules = import.meta.glob<{ default: StorySet }>('../../../games/*/stories/*.stories.ts');

const SPEEDS = [1, 0.5, 0.25];
const SPEED_KEY = 'age:stories:speed';

interface StoryRef {
  readonly set: StorySet;
  readonly name: string;
  /** Как история называется в адресе. */
  readonly id: string;
}

export async function showStories(game: string, assetUrls: ReadonlyMap<string, string>): Promise<void> {
  const sets = await loadSets(game);
  const refs = sets.flatMap((set) => set.names.map((name): StoryRef => ({ set, name, id: `${set.title}/${name}` })));
  if (refs.length === 0) throw new Error(`У игры «${game}» нет историй: добавьте games/${game}/stories/*.stories.ts`);

  const repeated = refs.find((ref, index) => refs.findIndex(({ id }) => id === ref.id) !== index);
  if (repeated) throw new Error(`Две истории с одним именем: «${repeated.id}»`);

  const id = new URLSearchParams(location.search).get('story');
  const current = id === null ? refs[0]! : refs.find((ref) => ref.id === id);
  document.title = `${current?.id ?? 'Истории'} — ${game}`;

  const viewport = element('div', 'story-screen');
  const controls = element('div', 'story-controls');
  const page = element('div', 'stories');
  page.append(createList(game, refs, current), viewport, controls);
  document.body.replaceChildren(page);

  if (!current) {
    viewport.textContent = `Истории «${id}» нет — выберите другую.`;
    return;
  }
  const canvas = document.createElement('canvas');
  viewport.append(canvas);
  const platform = new StoryPlatform(canvas, assetUrls, '', viewport);
  addControls(controls, platform);
  await runGame(platform, current.set.createGame(current.name));
}

async function loadSets(game: string): Promise<StorySet[]> {
  const prefix = `../../../games/${game}/stories/`;
  const paths = Object.keys(modules).filter((path) => path.startsWith(prefix));
  const loaded = await Promise.all(paths.map((path) => modules[path]!()));
  return loaded.map((module) => module.default);
}

/** Наборы с одним заголовком идут одним разделом, истории одной сущности — одной группой. */
function createList(game: string, refs: readonly StoryRef[], current: StoryRef | undefined): HTMLElement {
  const list = element('nav', 'story-list');
  for (const [title, section] of groupBy(refs, ({ set }) => set.title)) {
    const heading = document.createElement('h2');
    heading.textContent = title;
    list.append(heading);
    for (const [group, members] of groupBy(section, ({ name }) => splitName(name).group)) {
      const isSingle = members.length === 1;
      const links = members.map((ref) => createLink(game, ref, isSingle ? group : splitName(ref.name).label, ref === current));
      list.append(isSingle ? links[0]! : createGroup(group, links, members.some((ref) => ref === current)));
    }
  }
  return list;
}

/** «moth/pays more» — история «pays more» в группе «moth»; без черты группа — сама история. */
function splitName(name: string): { readonly group: string; readonly label: string } {
  const slash = name.indexOf('/');
  return slash < 0 ? { group: name, label: name } : { group: name.slice(0, slash), label: name.slice(slash + 1) };
}

function createLink(game: string, { id }: StoryRef, text: string, isCurrent: boolean): HTMLElement {
  const link = document.createElement('a');
  link.href = `?${new URLSearchParams({ game, stories: '', story: id })}`;
  link.textContent = text;
  if (isCurrent) link.setAttribute('aria-current', 'page');
  return link;
}

function createGroup(name: string, links: readonly HTMLElement[], isOpen: boolean): HTMLElement {
  const group = document.createElement('details');
  group.open = isOpen;
  const summary = document.createElement('summary');
  summary.textContent = name;
  // Иначе пробел и Enter сворачивали бы группу вместо кнопок консоли.
  summary.addEventListener('click', () => summary.blur());
  group.append(summary, ...links);
  return group;
}

/** Группы — в порядке первого появления. */
function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

function addControls(controls: HTMLElement, platform: StoryPlatform): void {
  const pause = createButton('', () => setPaused(!platform.isPaused));
  const setPaused = (isPaused: boolean): void => {
    platform.isPaused = isPaused;
    pause.textContent = isPaused ? 'Дальше (P)' : 'Пауза (P)';
  };
  const step = createButton('+1 кадр (.)', () => {
    setPaused(true);
    platform.stepOnce();
  });
  const restart = createButton('Заново (R)', () => location.reload());

  const speeds = SPEEDS.map((speed) => createButton(`${speed}×`, () => setSpeed(speed)));
  const setSpeed = (speed: number): void => {
    platform.speed = speed;
    sessionStorage.setItem(SPEED_KEY, String(speed));
    speeds.forEach((button, index) => button.setAttribute('aria-pressed', String(SPEEDS[index] === speed)));
  };

  setPaused(false);
  const saved = Number(sessionStorage.getItem(SPEED_KEY));
  setSpeed(SPEEDS.includes(saved) ? saved : 1);
  controls.append(restart, pause, step, ...speeds);

  // Эти клавиши не заняты кнопками консоли (bindings.ts).
  const keys: Readonly<Record<string, HTMLButtonElement>> = { KeyR: restart, KeyP: pause, Period: step };
  window.addEventListener('keydown', (e) => {
    if (!e.ctrlKey && !e.metaKey && !e.altKey) keys[e.code]?.click();
  });
}

function createButton(text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', () => {
    onClick();
    // Иначе пробел и Enter нажимали бы её вместо кнопок консоли.
    button.blur();
  });
  return button;
}

function element(tag: string, className: string): HTMLElement {
  const result = document.createElement(tag);
  result.className = className;
  return result;
}
