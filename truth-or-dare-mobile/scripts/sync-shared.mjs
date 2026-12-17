#!/usr/bin/env node
/**
 * Keeps src/shared in step with the web app, so both play by the same rules.
 *
 *   npm run sync:shared            copy the shared files from the web
 *   npm run check:shared           exit 1 when the app is behind the web
 *   node scripts/sync-shared.mjs --accept components/game/TableCard.tsx
 *                                  after porting a web change into the app's own version by hand
 *
 * SYNCED files are copied as they are (with a header saying so); edit them on the web.
 * CONVERTED files are copied through a mechanical conversion (plain SVG tags become
 * react-native-svg components); the check converts the web file again and compares.
 * APP_OWNED files are the app's own versions of web files (see the list below). The check
 * reports when one of those web files has changed since the app version was last brought up
 * to date with it; src/shared/sync-manifest.json keeps the hash of that web version.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WEB_SRC = resolve(APP_ROOT, '../truth-or-dare-for-couples/src');
const SHARED = join(APP_ROOT, 'src/shared');
const MANIFEST = join(SHARED, 'sync-manifest.json');

/** Web files (relative to the web src/) that the app uses unchanged, at the same relative path. */
const SYNCED = [
  'types.ts',
  'components/outfitGeometry.ts',
  'data/cardArtBoxes.ts',
  'data/cardMarks.ts',
  'data/cards.ts',
  'data/eventDice.ts',
  'data/eventQuestions.ts',
  'data/expansionCards.ts',
  'data/gameOptions.ts',
  'data/homeGuide.ts',
  'data/legalText.ts',
  'data/quickNotes.ts',
  'data/rulesGuide.ts',
  'data/setupGuide.ts',
  'data/soundBank.ts',
  'data/surpriseCopy.ts',
  'data/tableCopy.ts',
  'data/tableRules.ts',
  'data/welcomeGuide.ts',
  'utils/accountCatalog.ts',
  'utils/cardDirector.ts',
  'utils/cardFace.ts',
  'utils/cardFeedback.ts',
  'utils/cardFrames.ts',
  'utils/cardOrdering.ts',
  'utils/cardSchema.ts',
  'utils/cardSelection.ts',
  'utils/cardTimer.ts',
  'utils/clothingJourney.ts',
  'utils/darkRoom.ts',
  'utils/dynamicClothingScheduler.ts',
  'utils/fetchWithTimeout.ts',
  'utils/gameEvents.ts',
  'utils/gameJournal.ts',
  'utils/gameResolution.ts',
  'utils/gameSession.ts',
  'utils/motionTokens.ts',
  'utils/partnerCards.ts',
  'utils/playHistory.ts',
  'utils/playMetrics.ts',
  'utils/playerSession.ts',
  'utils/playerStorage.ts',
  'utils/positionStarMigration.ts',
  'utils/progression.ts',
  'utils/rewards.ts',
  'utils/surprises.ts',
  'utils/unlockSync.ts',
  'utils/wardrobe.ts',
];

/** SVG elements of the web artwork and the react-native-svg component each one becomes. */
const SVG_COMPONENTS = {
  circle: 'Circle', clipPath: 'ClipPath', defs: 'Defs', ellipse: 'Ellipse', g: 'G', line: 'Line',
  linearGradient: 'LinearGradient', path: 'Path', polygon: 'Polygon', polyline: 'Polyline',
  radialGradient: 'RadialGradient', rect: 'Rect', stop: 'Stop', svg: 'Svg',
};

/** `import name from '../assets/file.png';` in a web component. */
const IMAGE_IMPORT = /^import (\w+) from '\.\.\/assets\/([\w-]+\.png)';$/gm;
/** Where the app keeps its copies of the card pictures, relative to the app root. */
const CARD_ART = 'assets/card-art';

/**
 * Plain SVG in JSX → react-native-svg: every SVG tag becomes its component, imported after React.
 * Comment lines are left alone. Anything the conversion cannot carry over (CSS classes, inline
 * styles, DOM events) stops the sync, so the app never gets a half-converted file.
 */
const svgToNative = (source, path) => {
  // <Image> is not a web tag: only cardIconsToNative writes it, sized with a style.
  const unsupported = source.replace(/<Image\b[^>]*\/>/g, '').match(/\b(className|style|onClick|onKeyDown)=/);
  if (unsupported) throw new Error(`${path}: cannot convert ${unsupported[1]}= to react-native-svg`);
  const used = new Set();
  const tag = new RegExp(`<(/?)(${Object.keys(SVG_COMPONENTS).join('|')})(?=[\\s/>])`, 'g');
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const lines = source.split(/\r?\n/).map((line) => {
    if (/^\s*(\*|\/\*|\/\/)/.test(line)) return line;
    return line.replace(tag, (_, slash, name) => {
      used.add(SVG_COMPONENTS[name]);
      return `<${slash}${SVG_COMPONENTS[name]}`;
    });
  });
  const reactImport = lines.findIndex((line) => /^import React\b/.test(line));
  if (reactImport < 0) throw new Error(`${path}: no "import React" line to put the react-native-svg import after`);
  const named = [...used].filter((name) => name !== 'Svg').sort();
  const svgImport = used.has('Svg')
    ? `import Svg${named.length ? `, { ${named.join(', ')} }` : ''} from 'react-native-svg';`
    : `import { ${named.join(', ')} } from 'react-native-svg';`;
  lines.splice(reactImport + 1, 0, svgImport);
  return lines.join(eol);
};

/**
 * The card icons. Each line icon is an <svg className={className}> drawn in currentColor: in the
 * app it takes a size and a colour instead of CSS classes. The illustrated ones (<img>) become
 * expo-image pictures of the same size, loaded from the app's copies in assets/card-art.
 */
const cardIconsToNative = (source, path) => {
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const steps = [
    // From src/shared/components/ up to the app root.
    [IMAGE_IMPORT, (_, name, file) => `import ${name} from '../../../${CARD_ART}/${file}';`],
    [/interface IconProps \{\n {2}className\?: string;\n\}/, [
      'interface IconProps {',
      '  /** Width and height, in points. */',
      '  size?: number;',
      '  /** The colour the line icons draw in (currentColor); the pictures keep theirs. */',
      '  color?: string;',
      '}',
    ].join('\n')],
    [/\(\{ className \}\) => \(\n(\s*)<img/g, '({ size = 24 }) => (\n$1<img'],
    [/\(\{ className \}\) =>/g, '({ size = 24, color }) =>'],
    [/<img\s+src=\{(\w+)\}[^>]*?\/>/g, '<Image source={$1} contentFit="contain" style={{ width: size, height: size }} accessible={false} />'],
    [/<svg className=\{className\}([^>]*?) xmlns="http:\/\/www\.w3\.org\/2000\/svg">/g, '<svg width={size} height={size} color={color}$1>'],
    // The bundled pictures are assets (numbers), not URLs, and a phone has no DOM Image to
    // decode them ahead of time: expo-image loads them into memory instead.
    [/const ICON_IMAGES: Record<string, string> = \{/, 'const ICON_IMAGES: Record<string, number> = {'],
    [/ {2}const image = new Image\(\);\n {2}image\.src = source;\n {2}void image\.decode\?\.\(\)\.catch\(\(\) => undefined\);/,
      '  void Image.loadAsync(source).catch(() => undefined);'],
  ];
  let code = source.replace(/\r\n/g, '\n');
  for (const [pattern, replacement] of steps) {
    if (!pattern.test(code)) throw new Error(`${path}: the conversion no longer finds ${pattern}`);
    pattern.lastIndex = 0;
    code = code.replace(pattern, replacement);
  }
  const lines = svgToNative(code, path).split('\n');
  const svgImport = lines.findIndex((line) => line.includes("from 'react-native-svg';"));
  lines.splice(svgImport + 1, 0, "import { Image } from 'expo-image';");
  return lines.join(eol);
};

/** Web files the app uses through a conversion, at the same relative path under src/shared. */
const CONVERTED = {
  'components/outfitGarments.tsx': svgToNative,
  'components/CardIcons.tsx': cardIconsToNative,
};

/** Pictures the converted card icons load: web path (under src/) → the app's copy (under the app root). */
const imageCopies = () => [...readWeb('components/CardIcons.tsx').matchAll(IMAGE_IMPORT)]
  .map(([, , file]) => [`assets/${file}`, `${CARD_ART}/${file}`]);

/**
 * Web files the app keeps its own version of: web path → the app files that follow it (relative
 * to the app's src/). They cannot run here unchanged (IndexedDB, Blob, the DOM, Tailwind) or are
 * drawn again for a landscape phone; their logic and words follow the web.
 * Web only, not listed: the Admin pages, adminSession, contentFixes and deckAudit (Admin and the
 * content scripts), useTableShortcuts and the CSS files.
 */
const APP_OWNED = {
  'App.tsx': ['app/index.tsx', 'app/setup.tsx', 'app/game.tsx', 'state/AppData.tsx'],
  'utils/cloudCatalog.ts': ['shared/utils/cloudCatalog.ts'],
  'utils/confetti.ts': ['utils/confetti.ts', 'components/game/ConfettiHost.tsx'],
  // The same calls; the sounds are WAV files rendered from data/soundBank.ts by
  // scripts/render-sounds.mjs. The background music is web only for now.
  'utils/audio.ts': ['utils/audio.ts'],
  // The same drawing (the garments are converted, see CONVERTED), the motion redone in Reanimated.
  'components/OutfitFigure.tsx': ['components/OutfitFigure.tsx'],
  'components/GameTable.tsx': ['screens/GameTable.tsx'],
  // One card face for every card (utils/cardFace.ts): the table, the Collection and its detail view.
  'components/CardFace.tsx': ['components/CardFace.tsx'],
  'components/GameCard.tsx': ['components/GameCard.tsx'],
  'components/RulesModal.tsx': ['components/RulesModal.tsx'],
  // The moving pictures of the rules, redone in Reanimated with the same timing.
  'components/rules/ruleIllustrations.tsx': ['components/rules/RuleArt.tsx'],
  'components/rules/rules.css': ['components/rules/RuleArt.tsx'],
  'components/rules/RuleBlocks.tsx': ['components/rules/RuleBlocks.tsx'],
  'components/ClosingRitual.tsx': ['components/ClosingRitual.tsx'],
  'components/JournalModal.tsx': ['components/JournalModal.tsx'],
  'components/ConfirmDialog.tsx': ['components/game/ConfirmDialog.tsx'],
  'components/QuickHide.tsx': ['components/game/QuickHide.tsx'],
  'components/WelcomeTour.tsx': ['components/WelcomeTour.tsx'],
  // The looping pictures of the welcome, redone in Reanimated with the same timing.
  'components/welcome/WelcomeArt.tsx': ['components/welcome/WelcomeArt.tsx'],
  'components/welcome/welcome.css': ['components/welcome/WelcomeArt.tsx'],
  // The stage of the first screen, redone in Reanimated with the same moments (the welcome's loop).
  'components/intro/IntroStage.tsx': ['components/intro/IntroStage.tsx'],
  'components/intro/intro.css': ['components/intro/IntroStage.tsx'],
  // Setup in five pages: the same pages, words and checks, laid out for a landscape phone; the
  // pictures redone in Reanimated.
  'components/SetupScreen.tsx': ['screens/SetupScreen.tsx'],
  'components/setup/SetupPages.tsx': ['components/setup/SetupPages.tsx'],
  'components/setup/SetupSteps.tsx': ['components/setup/SetupSteps.tsx'],
  'components/setup/SetupArt.tsx': ['components/setup/SetupArt.tsx'],
  'components/setup/setup.css': ['components/setup/SetupArt.tsx'],
  // The clothes of a player on Setup's first page: OutfitEditor, without its own figure (the
  // picture beside it shows the change).
  'components/OutfitConfigurator.tsx': ['components/setup/SetupPages.tsx'],
  'components/PenaltyPrompt.tsx': ['components/dialogs/PenaltyPrompt.tsx'],
  'components/SummaryModal.tsx': ['components/SummaryModal.tsx'],
  // The 18+ tick: Setup's last page and "Chơi lại như cũ" (the summary and the first screen).
  'components/ConsentCheck.tsx': ['components/ConsentCheck.tsx'],
  // The three garment dialogs share an app-only frame, components/dialogs/GarmentDialogParts.tsx.
  'components/GarmentRemovalDialog.tsx': ['components/dialogs/GarmentRemovalDialog.tsx'],
  'components/DualGarmentRemovalDialog.tsx': ['components/dialogs/DualGarmentRemovalDialog.tsx'],
  'components/GarmentSwapDialog.tsx': ['components/dialogs/GarmentSwapDialog.tsx'],
  ...Object.fromEntries([
    'CardBack.tsx', 'CardFeedbackMenu.tsx', 'CardSpark.tsx', 'ChooseType.tsx', 'EventTurn.tsx', 'FamilyPicker.tsx',
    'FinalChoice.tsx', 'GameHeader.tsx', 'GiftBox.tsx', 'LuckyWheel.tsx', 'PaceCheck.tsx', 'PairChoice.tsx', 'PartnerCardsWriter.tsx', 'PauseDialog.tsx', 'PlayerPanel.tsx',
    'PositionConsent.tsx', 'PositionEmpty.tsx', 'SpellTiles.tsx', 'StarBet.tsx', 'TableActions.tsx', 'TableCard.tsx', 'TableDeck.tsx',
    'TableGuide.tsx', 'TableToast.tsx', 'TurnStrip.tsx', 'tableStyles.ts', 'useActionGuard.ts',
    'useHoldToConfirm.ts', 'useUndoWindow.ts', 'useWakeLock.ts',
  ].map((name) => [`components/game/${name}`, [`components/game/${name}`]])),
};

/**
 * Web files the app has not caught up with yet. The check lists them without failing; once one
 * is ported, move it to APP_OWNED and run --accept for it.
 */
const NOT_YET_PORTED = {
  'components/IntroScreen.tsx': 'accounts on the first screen (step 4); the stage, the highlights and "Chơi như lần trước" are in',
  'components/CardCollection.tsx': 'opened and locked cards in the Collection (step 4)',
  'components/CoupleAccountModal.tsx': 'accounts (step 4)',
  'components/PlayerLoginScreen.tsx': 'accounts (step 4)',
  'utils/coupleSession.ts': 'accounts (step 4)',
  'utils/cardImageStore.ts': 'card pictures of an account (step 4)',
};

const toLf = (text) => text.replace(/\r\n/g, '\n');
const hashOf = (text) => createHash('sha256').update(toLf(text)).digest('hex').slice(0, 16);
const headerFor = (path) => [
  `// Synced from truth-or-dare-for-couples/src/${path} by scripts/sync-shared.mjs.`,
  '// Do not edit here: change the web file, then run `npm run sync:shared`.',
  '',
].join('\n');

const readWeb = (path) => {
  const file = join(WEB_SRC, path);
  if (!existsSync(file)) throw new Error(`web file not found: ${file}`);
  return readFileSync(file, 'utf8');
};

/** What the app copy of a synced web file should contain (line endings follow the web file). */
const expectedCopy = (path) => {
  const source = readWeb(path);
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  return headerFor(path).replace(/\n/g, eol) + source;
};

/** What the app copy of a converted web file should contain. */
const expectedConversion = (path) => {
  const source = readWeb(path);
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const header = [
    `// Converted from truth-or-dare-for-couples/src/${path} by scripts/sync-shared.mjs (SVG tags → react-native-svg).`,
    '// Do not edit here: change the web file, then run `npm run sync:shared`.',
    '',
  ].join(eol);
  return header + CONVERTED[path](source, path);
};

/** Every file the app takes from the web as it is or converted, with what it should contain. */
const COPIED = [
  ...SYNCED.map((path) => [path, expectedCopy]),
  ...Object.keys(CONVERTED).map((path) => [path, expectedConversion]),
];

const readManifest = () => (existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { appOwned: {} });
const writeManifest = (manifest) => writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);

const args = process.argv.slice(2);
const mode = args.includes('--check') ? 'check' : args.includes('--accept') ? 'accept' : 'sync';

if (mode === 'accept') {
  const manifest = readManifest();
  for (const path of args.filter((arg) => !arg.startsWith('--'))) {
    if (!(path in APP_OWNED)) throw new Error(`${path} is not an app-owned file (see APP_OWNED)`);
    for (const appPath of APP_OWNED[path]) {
      if (!existsSync(join(APP_ROOT, 'src', appPath))) throw new Error(`app file not found: src/${appPath}`);
    }
    manifest.appOwned[path] = { app: APP_OWNED[path], webHash: hashOf(readWeb(path)) };
    console.log(`recorded the current web version of ${path}`);
  }
  writeManifest(manifest);
  process.exit(0);
}

const problems = [];
let copied = 0;
for (const [path, expected] of COPIED) {
  const target = join(SHARED, path);
  const wanted = expected(path);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
  if (current !== null && toLf(current) === toLf(wanted)) continue;
  if (mode === 'check') {
    problems.push(`${path}: ${current === null ? 'missing in the app' : 'differs from the web'}`);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, wanted);
    copied += 1;
    console.log(`copied ${path}`);
  }
}

const images = imageCopies();
for (const [webPath, appPath] of images) {
  const wanted = readFileSync(join(WEB_SRC, webPath));
  const target = join(APP_ROOT, appPath);
  const current = existsSync(target) ? readFileSync(target) : null;
  if (current?.equals(wanted)) continue;
  if (mode === 'check') {
    problems.push(`${webPath}: ${current === null ? 'missing in the app' : 'differs from the web'} (${appPath})`);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, wanted);
    copied += 1;
    console.log(`copied ${webPath} → ${appPath}`);
  }
}

// The app's sounds are rendered from the sound bank (scripts/render-sounds.mjs).
const SOUNDS_MANIFEST = join(APP_ROOT, 'assets/sounds/sounds.json');
const renderedFrom = existsSync(SOUNDS_MANIFEST) ? JSON.parse(readFileSync(SOUNDS_MANIFEST, 'utf8')).bank : null;
if (renderedFrom !== hashOf(expectedCopy('data/soundBank.ts'))) {
  problems.push(`data/soundBank.ts: the app's sounds ${renderedFrom ? 'come from an older sound bank' : 'were never rendered'}; run npm run render:sounds`);
}

const manifest = readManifest();
for (const [path, appPaths] of Object.entries(APP_OWNED)) {
  const recorded = manifest.appOwned?.[path]?.webHash;
  const now = hashOf(readWeb(path));
  if (recorded !== now) {
    const where = appPaths.map((appPath) => `src/${appPath}`).join(', ');
    problems.push(`${path}: ${recorded ? 'changed on the web since' : 'not yet checked against the web for'} ${where}; port the change, then run --accept ${path}`);
  }
}
const waiting = Object.entries(NOT_YET_PORTED).map(([path, what]) => `${path}: ${what}`);

if (mode === 'sync') console.log(`${copied} file(s) copied, ${COPIED.length + images.length - copied} already up to date.`);
if (mode === 'check' && waiting.length) {
  console.log(`Not ported yet (${waiting.length}, not counted as failures):\n${waiting.map((line) => `  · ${line}`).join('\n')}`);
}
if (problems.length) {
  console.log(problems.map((problem) => `- ${problem}`).join('\n'));
  if (mode === 'check') process.exit(1);
} else if (mode === 'check') {
  console.log(`The app is in step with the web (${SYNCED.length} files synced, ${Object.keys(CONVERTED).length} converted, ${images.length} pictures, ${Object.keys(APP_OWNED).length} app versions up to date).`);
}
