// Where the user makes the café their own: the colours, the barista and the pet.

import { isClose, VIEWS } from './cinema.js';
import { CAFES, COLOURS, design, fur, FURS, HAIRS, host, hostKey, isCalm, MODES, OUTFITS, petName, PETS, settled, SHIRTS, SKINS, SWITCH, THEMES, WEARS } from './design.js';
import { t } from './language.js';
import { pet } from './pets.js';
import { figure } from './scenery.js';
import { at, CAT } from './plan.js';

const titled = (name) => name[0].toUpperCase() + name.slice(1);
const ACCENT = '#c9704f';
/** The page is the menu of the café: a dark board, which is the same in the light and in the dark mode of the app. */
const BOARD = { fill: '#33241d', ink: '#f6e9d6', faint: '#c9b29a' };
/**
 * On it a button with words is a piece of lighter wood, a figure stands on paper, on which dark hair and fur can be
 * seen, and a view has no frame of its own. Around what is chosen everything is filled. A terminal has no board.
 */
const WOOD = { fill: '#48342a', line: '#48342a', ink: '#f6e9d6', hover: '#5f4638' };
const REST = { fill: '#ead9c2', line: '#b99f82', ink: '#46322a', hover: '#f7ecdb' };
const CHOSEN = { fill: '#b9583a', line: '#f0b48e', ink: '#ffffff', hover: '#c9704f' };
/** Behind a field, whose words have the colour of the app. This one is the app's own for both modes, as in hooks/rows.js. */
const FIELD = 'userMessageBackground';
/** From this many columns on the names of the pages stand on the left, in so many, and the choices next to them. */
const BESIDE = 60, SIDE = 15;
/** Between the cards of a row, and the pixels of one column in the app. */
const GAP = 2, COLUMN = 7.17;
const SMALL = 'footnote';
const SIZE = 52;

const framed = (svg, [x, y, wide, high]) => svg.replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${wide} ${high}" width="${SIZE * 4}" height="${SIZE * 4}"`);
const [catX, catY] = at(...CAT, 0);
/** Two halves, with a ring around the chosen ones, as for the drops of colour below. */
const swatch = ([soft, hard], isChosen) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52" width="208" height="208">${isChosen ? `<circle cx="26" cy="26" r="24.500" fill="none" stroke="${BOARD.ink}" stroke-width="2.200"/>` : ''}<g transform="translate(26 26) rotate(-45)"><circle r="20" fill="${soft}"/><path d="M-20 0A20 20 0 0 0 20 0Z" fill="${hard}"/></g></svg>`;
/** The sun, the moon, or half of each. */
const day = '<path d="M26 26m-20 0a20 20 0 0 1 40 0a20 20 0 0 1-40 0Z" fill="#fdeec8"/><circle cx="26" cy="26" r="8" fill="#f3b04a"/><g stroke="#f3b04a" stroke-width="2.600" stroke-linecap="round"><path d="M26 11v3M26 38v3M11 26h3M38 26h3M15.400 15.400l2.100 2.100M34.500 34.500l2.100 2.100M15.400 36.600l2.100-2.100M34.500 17.500l2.100-2.100"/></g>';
const night = '<circle cx="26" cy="26" r="20" fill="#33406b"/><path d="M29 13A13.500 13.500 0 1 0 39.500 31 11 11 0 0 1 29 13Z" fill="#fdf0c4"/><g fill="#fff6d8"><circle cx="35" cy="18" r="1.200"/><circle cx="39" cy="24" r=".9"/></g>';
const hour = (mode) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52" width="208" height="208"><defs><clipPath id="dark"><path d="M44 0H52V52H8Z"/></clipPath></defs>${mode === 'dark' ? night : day}${mode === 'auto' ? `<g clip-path="url(#dark)">${night}</g>` : ''}</svg>`;

const ROWS = [
  { what: 'colours', title: () => t('Colours'), all: COLOURS, draw: ({ dots }, name) => swatch(dots, design().colours === name) },
  // Under the name that Claude has at the moment, such as Opus, and in the colours of the rows below.
  { what: 'wear', title: (name) => name, all: WEARS, look: hostKey, draw: (_, wear) => figure(host({ wear })) },
  { what: 'outfit', title: () => 'Barista', all: OUTFITS, draw: figure },
  { what: 'pet', title: () => t('Pet'), all: PETS, across: 4, look: () => design().fur, draw: (look, kind) => framed(pet(true, kind, kind === design().pet ? fur() : FURS[look.fur]), [catX - 24, catY - 44, 52, 52]) },
  // Its picture and its name are those of the chosen pet.
  { what: 'fur', title: petName, all: FURS, look: () => design().pet, draw: (coat) => framed(pet(false, design().pet, coat), [catX - 28, catY - 36, 56, 56]) },
  { what: 'mode', title: () => t('Light or dark'), all: MODES, draw: (look, name) => hour(name) },
];
/**
 * What can be chosen, on short pages with the rows of each. A page fits into the panel: after a press the app takes
 * whoever scrolls back up, and here nobody has to scroll.
 */
const PAGES = {
  whole: { title: () => t('Ready-made cafés'), rows: ['whole'] },
  themes: { title: () => t('Themes'), rows: ['themes'] },
  colours: { title: () => t('Colours'), rows: ['colours', 'mode'] },
  main: { title: (name) => name, rows: ['wear', 'inks', 'name'] },
  people: { title: () => 'Barista', rows: ['outfit'] },
  pets: { title: () => t('Pet'), rows: ['pet', 'fur'] },
  cinema: { title: () => t('Cinema'), rows: ['cinema', 'view', 'record'] },
  days: { title: () => t('Weather'), rows: ['weather', 'special'] },
};
export const FIRST_PAGE = 'whole';
/** What has one colour each, in lines below each other. */
const INKS = { hair: [() => t('Hair'), HAIRS], shirt: [() => t('Clothes'), SHIRTS], skin: [() => t('Skin'), SKINS] };
/** The page with this row. */
export const pageOf = (row) => row in INKS ? 'main' : Object.keys(PAGES).find((name) => PAGES[name].rows.includes(row));
const pictures = new Map();
/** A drop of colour, with a ring around the chosen one. */
const dab = (colour, isChosen) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="112" height="112">${isChosen ? `<circle cx="14" cy="14" r="12.700" fill="none" stroke="${BOARD.ink}" stroke-width="2"/>` : ''}<circle cx="14" cy="14" r="${isChosen ? 9 : 11}" fill="${colour}" stroke="#fff" stroke-opacity=".25"/></svg>`;

/** Something of each café on a hill in its colours, for the row of whole cafés. */
const tree = (x, y, leaves, more = '') => `<g transform="translate(${x} ${y})"><path d="M-1.200 0V-12H1.200V0Z" fill="#7a5138"/><circle cx="-5" cy="-14" r="6.500" fill="${leaves[1]}"/><circle cx="5" cy="-14" r="6.500" fill="${leaves[1]}"/><circle cy="-19" r="8" fill="${leaves[0]}"/>${more}</g>`;
const fir = (x, y, size, green, snow) => `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-1.500 0V-5H1.500V0Z" fill="#6b4632"/><path d="M-10-4H10L0-18ZM-8-12H8L0-25ZM-6-20H6L0-32Z" fill="${green}"/>${snow ? '<path d="M-3-26H3L0-32ZM-4.500-17.500-8-12H8L4.500-17.500 2-15-1-17Z" fill="#fff"/>' : ''}</g>`;
const orange = (x, y) => `<circle cx="${x}" cy="${y}" r="1.700" fill="#ef9440"/>`;
const stalk = (x, high) => `<path d="M${x} 45V${45 - high}" stroke="#7d9c4a" stroke-width="3" stroke-dasharray="8 .8"/><path d="M${x} ${50 - high}q7-7 12-5-4 6-12 5ZM${x} ${58 - high}q-7-7-12-5 4 6 12 5Z" fill="#93b45c"/>`;
const SIGHTS = {
  sunny: ['#fbe3b8', '#e8b88f', `<circle cx="65" cy="13" r="7" fill="#f8b84e"/>${tree(28, 44, ['#8a9a45', '#74863a'], orange(-6, -13) + orange(3, -21) + orange(6, -12))}`],
  cabin: ['#b7cde0', '#f7fafc', `${fir(25, 44, 1.05, '#4f7d63', true)}${fir(56, 46, 0.8, '#5c8a70', true)}${[[8, 10], [42, 9], [70, 16], [74, 34], [40, 26], [12, 28]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.500" fill="#fff"/>`).join('')}`],
  night: ['#26304f', '#3a4872', `<path d="M57 7A9 9 0 1 0 67 20 7.500 7.500 0 1 1 57 7Z" fill="#fdf0c4"/>${fir(24, 45, 1, '#46698c')}${[[10, 9], [40, 12], [74, 30], [44, 27]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.100" fill="#fff6d8"/>`).join('')}`],
  seaside: ['#bfe3ee', '#5f9fc4', '<path d="M49 46 51 18H61L63 46Z" fill="#fff"/><path d="M49.700 36 50.300 27H61.700L62.300 36ZM51 18H61L56 11Z" fill="#dd6a52"/><path d="M8 44Q22 50 34 44L31 50H12Z" fill="#b9694c"/><path d="M21 43V19L33 40Z" fill="#fffaf0"/><path d="M20 43V24L11 40Z" fill="#f0b98a"/>'],
  blossom: ['#fde6ea', '#b9d6c5', `${tree(27, 45, ['#f3a9bd', '#ee92aa'])}${tree(56, 47, ['#f9c5d1', '#f3a9bd'])}`],
  tea: ['#eaf0d2', '#a9bd84', `${stalk(18, 38)}${stalk(31, 30)}<path d="M46 32H66Q66 45 56 45T46 32Z" fill="#fffaf0"/><ellipse cx="56" cy="32" rx="10" ry="2.600" fill="#9ab54e"/>`],
  field: ['#efe4f7', '#a58cd0', `<path d="M27 6A13 13 0 0 1 40 19Q38 28 30 33H24Q16 28 14 19A13 13 0 0 1 27 6Z" fill="#a58cd0"/><path d="M27 6Q34 19 30 33H24Q20 19 27 6Z" fill="#f6e3ee"/><path d="M24 36H30V41H24Z" fill="#a8744b"/>${[46, 54, 62, 70].map((x, i) => `<path d="M${x} 50V${38 - (i % 2) * 4}" stroke="#7f9b62" stroke-width="1.400"/><ellipse cx="${x}" cy="${33 - (i % 2) * 4}" rx="2.600" ry="6.500" fill="#7d5fb8"/>`).join('')}`],
};
/** Something of each theme. */
Object.assign(SIGHTS, {
  newyear: ['#3a2144', '#f3e6ec', `${fir(18, 45, 0.95, '#4f7d63', true)}<g fill="none" stroke-linecap="round" stroke-width="1.300">${[[52, 18, 12, '#ffd98a'], [36, 9, 6, '#9fe3d8'], [70, 32, 6, '#ff9ab4']].map(([x, y, r, colour]) => `<path stroke="${colour}" d="${Array.from({ length: 10 }, (_, i) => { const [a, b] = [Math.cos((i * Math.PI) / 5), Math.sin((i * Math.PI) / 5)].map((v) => v * r); return `M${(x + a * 0.4).toFixed(1)} ${(y + b * 0.4).toFixed(1)}L${(x + a).toFixed(1)} ${(y + b).toFixed(1)}`; }).join('')}"/>`).join('')}</g>`],
  autumn: ['#fbd9a0', '#c98a4a', `<circle cx="64" cy="13" r="7" fill="#ffb85a"/>${tree(24, 44, ['#e08a34', '#c9602c'])}<path d="M52 36q-9 0-9 6t9 6h8q9 0 9-6t-9-6Z" fill="#e0782c"/><path d="M56 36v12M50 37q-3 5 0 11M62 37q3 5 0 11" fill="none" stroke="#b9561c" stroke-width="1.200"/><path d="M56 36q0-4 4-5" fill="none" stroke="#6d7f3e" stroke-width="2.200" stroke-linecap="round"/>`],
  space: ['#1c1740', '#7d74ab', `<circle cx="26" cy="20" r="10" fill="#ffc29a"/><path d="M9 25Q26 27 44 14" fill="none" stroke="#f0bd84" stroke-width="2.400" stroke-linecap="round"/><path d="M59 12Q52 20 54 36H64Q66 20 59 12Z" fill="#efeaf7"/><path d="M59 12Q55 16 54 21H64Q63 16 59 12ZM54 29 49 38H54ZM64 29 69 38H64Z" fill="#d0604c"/><circle cx="59" cy="26" r="2.600" fill="#7fd0e6"/>${[[8, 9], [44, 7], [72, 12], [46, 28], [74, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#fff6d8"/>`).join('')}`],
  neon: ['#2a1a4e', '#171030', `<circle cx="66" cy="11" r="5.500" fill="#ffd9ee"/><path d="M8 46V18H22V46ZM40 46V10H54V46Z" fill="#37366a"/><path d="M24 46V26H38V46ZM57 46V24H72V46Z" fill="#2b4066"/><g stroke-width="2.600" stroke-dasharray="2.600 3" fill="none"><path d="M12 22V42M44 14V42M62 28V42" stroke="#ffd98a"/><path d="M18 25V42M34 30V42M67 28V42" stroke="#7fe3e8"/><path d="M28 30V42M50 17V42" stroke="#ff9ad0"/></g>`],
});
const sight = (name) => {
  const [sky, hill, things] = SIGHTS[name];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 52" width="320" height="208"><rect width="80" height="52" rx="5" fill="${sky}"/><path d="M0 43Q40 34 80 43V47a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5Z" fill="${hill}"/>${things}</svg>`;
};

const CREDIT = 'https://open-meteo.com/';
const RECORDS = [['off', 'Off'], ['window', 'Window'], ['rain', 'Rain'], ['late', 'Late']];

/** The choices of one page as rows of buttons, under the names of all pages. `choose` gets what was pressed, such as `{ fur: 'black' }`. */
export function yours({ Box, Text, Button, Svg, Input }, { page = FIRST_PAGE, width = 68, turnTo, choose, close, share, mainName, hasViews, record, turnRecord, birthday, setBirthday, wrongDay, ownName = '', modelName = mainName, setName, place, search = {}, findPlace, setPlace }) {
  const words = (value, props = {}) => Text({ ...(Svg ? { color: BOARD.ink } : {}), ...props, children: [value] });
  const chosen = design();
  const rest = Svg ? WOOD : REST;
  const isBeside = Svg && width >= BESIDE;
  /** The columns for the choices: without the edge of the board, and the names of the pages if they stand beside them. */
  const room = width - 5 - (isBeside ? SIDE + 3 : 0);
  const spaced = Svg ? { rowGap: 'sm' } : { marginTop: 1 };
  const wrong = Svg ? '#f0a184' : ACCENT;
  const label = (title) => words(title, Svg ? { color: BOARD.faint, size: SMALL } : { bold: true });
  /** The name of a row. The page has that of its first row already. */
  const heading = (title) => (title === PAGES[page].title(mainName) ? [] : [label(title)]);
  /** What a button looks like around its `children`: the surface draws nothing of its own around it. */
  const card = (key, { fill, line, hover }, children, more = {}) => {
    // In a terminal a frame takes two more rows, and the ground alone is enough there.
    return Box({ key: `card-${key}`, backgroundColor: fill, hover: { backgroundColor: hover }, ...(Svg ? { borderStyle: 'round', borderColor: line } : {}), ...more, children });
  };
  /** A button with words. In a terminal the chosen one has a tick as well, for whoever sees few colours. */
  const chip = ({ key, label, onPress }, isChosen = false, more = {}) => Button({ key, label, plain: true, onPress, children: [card(key, isChosen ? CHOSEN : rest, [words(!Svg && isChosen ? `✓ ${label}` : label, { color: (isChosen ? CHOSEN : rest).ink, bold: isChosen, ...(more.width ? { wrap: 'truncate-end' } : {}) })], { paddingX: 1, ...more })] });
  /**
   * A picture, with its name below if that is not only a colour, and so wide that `across` of them fill the row.
   * What is chosen is filled around the picture. `draw` gets the pixels that the picture may have.
   */
  const tile = (press, isChosen, across, draw, name = '') => {
    const columns = Math.max(6, Math.floor((room - GAP * (across - 1)) / across));
    const ring = isChosen ? CHOSEN : { fill: BOARD.fill, line: BOARD.fill, hover: WOOD.hover };
    return Button({ ...press, children: [Box({ flexDirection: 'column', alignItems: 'center', rowGap: 'xs', width: columns, children: [
      card(press.key, ring, [draw(Math.floor(columns * COLUMN) - 12)], { paddingX: 'xs', paddingY: 'xs', width: '100%', flexDirection: 'column', alignItems: 'stretch' }),
      ...(name ? [words(name, { size: SMALL, color: isChosen ? BOARD.ink : BOARD.faint, bold: isChosen, wrap: 'truncate-end' })] : []),
    ] })] });
  };
  /** A figure on paper. */
  const onPaper = (drawing) => Box({ borderStyle: 'round', borderColor: REST.fill, backgroundColor: REST.fill, justifyContent: 'center', children: [drawing] });
  const tiles = (children) => Box({ columnGap: GAP, rowGap: 'md', flexWrap: 'wrap', children });
  const chips = (children, more = {}) => Box({ columnGap: 1, rowGap: Svg ? 'sm' : 1, flexWrap: 'wrap', ...more, children });
  const button = ({ what, draw, look: depends, across = 3 }, name, look) => {
    const isChosen = chosen[what] === name;
    const label = ['pet', 'mode'].includes(what) ? t(look.name) : look?.name ?? titled(name);
    const press = { key: `${what}-${name}`, label, plain: true, onPress: () => choose({ [what]: name }) };
    if (!Svg) return chip(press, isChosen);
    const key = `${press.key} ${depends?.()} ${isCalm()} ${what === 'colours' && isChosen}`;
    if (!pictures.has(key)) pictures.set(key, settled(draw(look, name)));
    const drawn = (size) => Svg({ source: pictures.get(key), alt: label, width: size, height: size });
    // A colour needs no paper, and has its own ring.
    if (what === 'colours') return Button({ ...press, children: [drawn(56)] });
    const picture = (most) => onPaper(drawn(Math.min(most, 64)));
    // Hats and outfits have no names in the language of the user, but these have.
    return tile(press, isChosen, across, picture, ['pet', 'mode'].includes(what) ? label : '');
  };
  const whole = ([name, { name: label, ...choices }], kind = 'whole') => {
    const isChosen = kind === 'themes' ? chosen.colours === name : Object.entries(choices).every(([what, value]) => chosen[what] === value);
    const press = { key: `${kind}-${name}`, label: t(label), plain: true, onPress: () => choose(choices) };
    if (!Svg) return chip(press, isChosen);
    return tile(press, isChosen, kind === 'themes' ? 2 : 3, (wide) => Svg({ source: sight(name), alt: t(label), width: wide, height: Math.round(wide * 0.65) }), t(label));
  };
  /** The name in front of a line. */
  const named = (title, width = 10) => Box({ width, flexShrink: 0, children: [words(title, { ...(Svg ? { color: BOARD.faint, size: SMALL } : { bold: true }), wrap: 'truncate-end' })] });
  const wholes = (kind, title, all) => Box({
    key: `yours-${kind}`, flexDirection: 'column', ...spaced, flexShrink: 0,
    children: [...heading(title), (Svg ? tiles : chips)(all.map((one) => whole(one, kind)))],
  });
  /** A row of words to choose from, without pictures. */
  const plain = (key, title, all, isChosen, press, more = []) => Box({
    key: `yours-${key}`, flexDirection: 'column', ...spaced, flexShrink: 0,
    children: [label(title), chips(all.map(([name, label]) => chip({ key: `${key}-${name}`, label: t(label), onPress: () => press(name) }, isChosen(name)))), ...more],
  });
  const names = (all) => Object.entries(all).map(([name, { name: label }]) => [name, label]);
  const oneOf = (what, title, all, more) => plain(what, title, all, (name) => chosen[what] === name, (name) => choose({ [what]: name }), more);
  const field = (key, value, placeholder, onSubmit) => {
    const input = Input({ key, value, placeholder, onSubmit });
    return Svg ? Box({ key: `field-${key}`, flexGrow: 1, minWidth: 0, borderStyle: 'round', borderColor: FIELD, backgroundColor: FIELD, children: [input] }) : input;
  };
  const weather = () => Box({
    key: 'yours-weather', flexDirection: 'column', ...spaced, flexShrink: 0,
    children: [
      ...heading(t('Weather')),
      ...(place
        ? [Box({ columnGap: 3, alignItems: 'center', children: [words([place.name, place.more].filter(Boolean).join(', '), { wrap: 'truncate-end' }), chip({ key: 'weather-off', label: t('Turn off'), onPress: () => setPlace(null) })] })]
        : [
          field('weather-place', search.words ?? '', t('Your city'), findPlace),
          ...(search.problem ? [words(search.problem, { color: wrong })] : []),
          ...(search.found?.length ? [chips(search.found.map((found, i) => chip({ key: `weather-${i}`, label: [found.name, found.more].filter(Boolean).join(', '), onPress: () => setPlace(found) })))] : []),
        ]),
      words(`${t('Weather data by Open-Meteo.com')} · ${CREDIT}`, { ...(Svg ? { color: BOARD.faint, size: SMALL } : { dimColor: true }), wrap: 'wrap' }),
    ],
  });
  const pages = Object.entries(PAGES).map(([name, { title }]) => chip({ key: `page-${name}`, label: title(mainName), onPress: () => turnTo(name) }, name === page, isBeside ? { width: SIDE } : {}));
  const pictured = (row) => Box({
    key: `yours-${row.what}`, flexDirection: 'column', ...spaced, flexShrink: 0,
    children: [...heading(row.title(mainName)), (Svg ? tiles : chips)(Object.entries(row.all).map(([name, look]) => button(row, name, look)))],
  });
  const inks = () => Box({
    key: 'yours-inks', flexDirection: 'column', rowGap: Svg ? 'md' : 1, ...(Svg ? {} : { marginTop: 1 }), flexShrink: 0,
    children: Object.entries(INKS).map(([what, [title, all]]) => Box({
      key: `inks-${what}`, columnGap: 1, alignItems: 'center',
      children: [named(title()), (Svg ? (children) => Box({ columnGap: 'xs', flexWrap: 'wrap', children }) : chips)(Object.entries(all).map(([name, colour]) => {
        const isChosen = chosen[what] === name;
        const press = { key: `${what}-${name}`, label: titled(name), plain: true, onPress: () => choose({ [what]: name }) };
        return Svg ? Button({ ...press, children: [Svg({ source: dab(colour, isChosen), alt: press.label, width: 23, height: 23 })] }) : chip(press, isChosen);
      }))],
    })),
  });
  /** Each row, or null where the app has nothing for it. */
  const rows = {
    ...Object.fromEntries(ROWS.map((row) => [row.what, () => pictured(row)])),
    whole: () => wholes('whole', t('Ready-made cafés'), Object.entries(CAFES)),
    // The pet and whatever else the user has chosen stays.
    themes: () => wholes('themes', t('Themes'), Object.entries(THEMES).map(([name, { name: label, outfit }]) => [name, { name: label, colours: name, outfit }])),
    inks,
    name: () => (setName ? Box({ key: 'yours-name', columnGap: 1, alignItems: 'center', ...(Svg ? {} : { marginTop: 1 }), flexShrink: 0, children: [named(t('Name')), field('name', ownName, modelName, setName)] }) : null),
    cinema: () => oneOf('cinema', t('Cinema'), names(SWITCH)),
    view: () => (hasViews === undefined ? null : oneOf('view', t('View'), names(VIEWS).filter(([name]) => hasViews || !isClose(name)))),
    record: () => (turnRecord ? plain('record', t('Record'), RECORDS, (name) => (record ?? 'off') === name, (name) => turnRecord(name === 'off' ? null : name)) : null),
    weather: () => (findPlace ? weather() : null),
    special: () => oneOf('special', t('Special days'), names(SWITCH), setBirthday && chosen.special === 'on' ? [Box({ columnGap: Svg ? 1 : 2, alignItems: 'center', children: [Svg ? named(t('Birthday'), 12) : words(t('Birthday')), field('birthday', birthday ? birthday.map((v) => `${v}`.padStart(2, '0')).join('.') : '', '14.03', setBirthday)] }), ...(wrongDay ? [words(wrongDay, { color: wrong })] : [])] : []),
  };
  const chosenRows = PAGES[page].rows.map((what) => rows[what]()).filter(Boolean);
  const ways = [chip({ key: 'latest', label: t('Close'), onPress: close }), ...(share ? [chip({ key: 'share', label: t('Postcard'), onPress: share })] : [])];
  if (!Svg) return [chips(pages, { key: 'yours-pages', marginTop: 1, flexShrink: 0 }), ...chosenRows, Box({ key: 'yours-close', marginTop: 1, flexShrink: 0, columnGap: 1, children: ways })];
  const choices = Box({ key: 'choices', flexDirection: 'column', rowGap: 1, flexGrow: 1, flexShrink: 1, minWidth: 0, children: chosenRows });
  // What closes the page stands below the names of the pages, where it stays while the pages turn.
  const menu = isBeside
    ? Box({ key: 'yours-pages', flexDirection: 'column', rowGap: 'xs', width: SIDE, flexShrink: 0, children: [...pages, Box({ key: 'yours-close', flexDirection: 'column', rowGap: 'xs', alignItems: 'flex-start', marginTop: 1, children: ways })] })
    : chips(pages, { key: 'yours-pages', flexShrink: 0 });
  return [Box({
    key: 'board', flexDirection: 'column', flexShrink: 0, borderStyle: 'round', borderColor: BOARD.fill, backgroundColor: BOARD.fill, paddingX: 2, paddingY: 'lg',
    children: isBeside ? [Box({ columnGap: 3, children: [menu, choices] })] : [menu, Box({ marginTop: 1, children: [choices] }), Box({ key: 'yours-close', marginTop: 1, columnGap: 1, children: ways })],
  })];
}
