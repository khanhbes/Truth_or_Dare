import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CARD_ART_BOXES, CARD_IMAGE_BOXES } from '../data/cardArtBoxes';
import { INITIAL_CARDS } from '../data/cards';
import { POSITION_GLYPHS, TYPE_MARKS, positionGlyphFor } from '../data/cardMarks';
import {
  CARD_ART_FILL,
  CARD_EMBLEM_SHARE,
  CARD_ICON_SHARE,
  CARD_TEXT_PX,
  getCardArtRange,
  getCardTextSize,
  getCardTextStep,
  pickCardArt,
  placeCardArt,
  scaleCardPx,
} from './cardFace';

const text = (length: number, hint = 0) => ({ content: 'a'.repeat(length), hint: hint ? 'b'.repeat(hint) : undefined });

test('text steps follow the length of the content and the hint together', () => {
  assert.equal(getCardTextStep(text(70)), 'short');
  assert.equal(getCardTextStep(text(60, 11)), 'medium');
  assert.equal(getCardTextStep(text(150)), 'medium');
  assert.equal(getCardTextStep(text(151)), 'long');
  assert.equal(getCardTextStep(text(260)), 'long');
  assert.equal(getCardTextStep(text(261)), 'longest');
});

test('longer texts are set smaller, the hint a little smaller than the text', () => {
  const sizes = [text(40), text(120), text(200), text(340)].map(getCardTextSize);
  for (let index = 1; index < sizes.length; index += 1) assert.ok(sizes[index].textPx < sizes[index - 1].textPx);
  for (const size of sizes) assert.ok(size.hintPx < size.textPx);
  assert.equal(CARD_TEXT_PX.short, 20);
});

test('sizes scale with the card and never go under the floor', () => {
  assert.equal(scaleCardPx(20, 480), 20);
  assert.equal(scaleCardPx(20, 600), 25);
  assert.equal(scaleCardPx(13, 272, 12), 12);
});

test('the picture box takes the room the words leave, between a floor and a ceiling by card height', () => {
  assert.deepEqual(getCardArtRange(600), { min: 0.3, max: 0.6 });
  assert.deepEqual(getCardArtRange(400), { min: 0.3, max: 0.6 });
  assert.deepEqual(getCardArtRange(399), { min: 0.26, max: 0.55 });
  assert.deepEqual(getCardArtRange(340), { min: 0.26, max: 0.55 });
  // A phone on its side (the app at 844×390): 332px.
  assert.deepEqual(getCardArtRange(332), { min: 0.2, max: 0.5 });
  // The collection grid fades long words out, so its pictures keep a larger floor at any height.
  assert.deepEqual(getCardArtRange(233, 'grid'), { min: 0.34, max: 0.58 });
  for (const height of [272, 332, 380, 480, 600]) {
    const range = getCardArtRange(height);
    assert.ok(range.min < range.max);
  }
});

test('line icons and the Position emblem are drawn large in their box', () => {
  assert.equal(CARD_ICON_SHARE, 0.75);
  assert.equal(CARD_EMBLEM_SHARE, 0.55);
});

test('a picture fills the box on its limiting side, centred, uncropped', () => {
  // A wide drawing in the middle of a square file.
  const box = [0.1, 0.3, 0.8, 0.4, 1] as const;
  const place = placeCardArt(box, 300, 200);
  const visibleWidth = 0.8 * place.width;
  const visibleHeight = 0.4 * place.height;
  assert.ok(Math.abs(visibleWidth - 300 * CARD_ART_FILL) < 1e-6, 'the width is the limiting side');
  assert.ok(visibleHeight <= 200);
  const visibleLeft = place.left + 0.1 * place.width;
  const visibleTop = place.top + 0.3 * place.height;
  assert.ok(Math.abs(visibleLeft + visibleWidth / 2 - 150) < 1e-6);
  assert.ok(Math.abs(visibleTop + visibleHeight / 2 - 100) < 1e-6);
});

test('what a card shows: its picture, a couple picture, the emblem for Position cards, else its icon', () => {
  const iconFor = () => 'heart';
  const isArt = (name: string) => name.endsWith('_art');
  const isIcon = (name: string) => name === 'heart' || name === 'flame';
  const base = { content: 'Ôm nhau', deck: 'standard' as const, position: null };
  assert.equal(pickCardArt({ ...base, customImage: 'data:image/png;base64,x' }, iconFor, isArt, isIcon).kind, 'image');
  assert.deepEqual(pickCardArt({ ...base, icon: 'couple_embrace_art' }, iconFor, isArt, isIcon), {
    kind: 'art',
    name: 'couple_embrace_art',
    box: CARD_ART_BOXES.couple_embrace_art,
  });
  assert.deepEqual(pickCardArt({ ...base, icon: 'flame' }, iconFor, isArt, isIcon), { kind: 'icon', name: 'flame' });
  assert.deepEqual(pickCardArt({ ...base, deck: 'position', icon: 'flame' }, iconFor, isArt, isIcon), { kind: 'emblem' });
  assert.deepEqual(pickCardArt(base, iconFor, isArt, isIcon), { kind: 'icon', name: 'heart' });
});

test('a Position card without a picture shows the glyph of its family; Have Sex keeps the gold ✦', () => {
  const iconFor = () => '';
  const no = () => false;
  const position = (family: string, customLabel?: string) => ({
    content: 'x', deck: 'position' as const,
    position: { family, customLabel, recipient: 'both', orderGroup: 1, rarity: 'luxury', difficultyStars: 3 },
  }) as never;
  assert.deepEqual(pickCardArt(position('oral'), iconFor, no, no), { kind: 'emblem', glyph: 'together' });
  assert.deepEqual(pickCardArt(position('blowjob'), iconFor, no, no), { kind: 'emblem', glyph: 'giving' });
  assert.deepEqual(pickCardArt(position('handjob'), iconFor, no, no), { kind: 'emblem', glyph: 'touch' });
  assert.deepEqual(pickCardArt(position('have_sex'), iconFor, no, no), { kind: 'emblem' });
  assert.equal(positionGlyphFor(position('other', 'Massage')), 'massage');
  assert.equal(positionGlyphFor(position('other', 'Ôm sát')), 'embrace');
  assert.equal(positionGlyphFor(position('other', 'Nhịp đôi')), 'rhythm_pair');
  assert.equal(positionGlyphFor(position('other', 'Dẫn nhịp')), 'rhythm');
  assert.equal(positionGlyphFor(position('other', 'Kết nối sâu')), 'connect_deep');
  assert.equal(positionGlyphFor(position('other', 'Kết nối')), 'connect');
  assert.equal(positionGlyphFor(position('other', 'Tên lạ do Admin đặt')), 'constellation');
  // Every built-in Position card that is not Have Sex gets a glyph, and every glyph draws something.
  for (const card of INITIAL_CARDS.filter((item) => item.position && item.position.family !== 'have_sex')) {
    assert.ok(positionGlyphFor(card), card.id);
  }
  for (const strokes of [...Object.values(POSITION_GLYPHS), ...Object.values(TYPE_MARKS)]) {
    assert.ok(strokes.length > 0 && strokes.every((stroke) => /^M[-\d.]+ [-\d.]+/.test(stroke.d)));
  }
});

test('every picture of the catalog and every bundled picture has a measured box', () => {
  const bundle = JSON.parse(readFileSync(new URL('../../data/catalog/seed-bundle.json', import.meta.url), 'utf8')) as {
    assets: { id: string }[];
  };
  for (const asset of bundle.assets) assert.ok(CARD_IMAGE_BOXES[asset.id], `no box for ${asset.id}`);
  const icons = readFileSync(new URL('../components/CardIcons.tsx', import.meta.url), 'utf8');
  const images = icons.match(/const ICON_IMAGES: Record<string, string> = \{([\s\S]*?)\};/)?.[1] ?? '';
  const names = [...images.matchAll(/^\s*(\w+): \w+,$/gm)].map((match) => match[1]);
  assert.ok(names.length > 0);
  for (const name of names) assert.ok(CARD_ART_BOXES[name], `no box for ${name}`);
  for (const box of [...Object.values(CARD_IMAGE_BOXES), ...Object.values(CARD_ART_BOXES)]) {
    const [left, top, width, height, aspect] = box;
    assert.ok(left >= 0 && top >= 0 && width > 0 && height > 0 && aspect > 0);
    assert.ok(left + width <= 1.001 && top + height <= 1.001);
  }
});
