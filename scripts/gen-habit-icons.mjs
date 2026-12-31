#!/usr/bin/env node
/**
 * Regenerates the iOS widget's Lucide icon assets from the curated
 * HABIT_ICONS list (src/lib/habit-icons.ts) and keeps the widget's
 * name → asset map in WidgetViews.swift in sync.
 *
 * Run after adding or removing an entry in HABIT_ICONS:
 *   node scripts/gen-habit-icons.mjs
 *
 * Writes:
 *   src-tauri/gen/apple/Sources/PacedWidget/Assets.xcassets/lucide-<kebab>.imageset/
 *   src-tauri/gen/apple/Sources/PacedWidget/WidgetViews.swift (the `assets` dict)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ICON_LIST = path.join(root, 'src/lib/habit-icons.ts');
const LUCIDE_DIR = path.join(root, 'node_modules/@lucide/svelte/dist/icons');
const ASSETS_DIR = path.join(root, 'src-tauri/gen/apple/Sources/PacedWidget/Assets.xcassets');
const SWIFT = path.join(root, 'src-tauri/gen/apple/Sources/PacedWidget/WidgetViews.swift');

// Legacy stored values that normalise differently from the current icon name.
const LEGACY_ALIASES = { home: 'House' };

const kebab = (s) =>
	s
		.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
		.replace(/([a-zA-Z])(\d)/g, '$1-$2')
		.toLowerCase();

const normalise = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function attrs(obj) {
	return Object.entries(obj)
		.map(([k, v]) => `${k}="${String(v).replace(/"/g, '&quot;')}"`)
		.join(' ');
}

function svgFor(kebabName) {
	const file = path.join(LUCIDE_DIR, `${kebabName}.svelte`);
	if (!fs.existsSync(file)) throw new Error(`@lucide/svelte has no icon "${kebabName}"`);
	const src = fs.readFileSync(file, 'utf8');
	const m = src.match(/const iconNode = (\[.*?\]);/s);
	if (!m) throw new Error(`no iconNode in ${file}`);
	const inner = JSON.parse(m[1])
		.map(([tag, a]) => `<${tag} ${attrs(a)}/>`)
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>\n`;
}

function contentsJson(kebabName) {
	return `{
  "images": [
    {
      "filename": "lucide-${kebabName}.svg",
      "idiom": "universal"
    }
  ],
  "info": {
    "author": "xcode",
    "version": 1
  },
  "properties": {
    "template-rendering-intent": "template"
  }
}
`;
}

const names = [...fs.readFileSync(ICON_LIST, 'utf8').matchAll(/'([A-Za-z0-9]+)'/g)].map(
	(m) => m[1]
);
if (names.length === 0) throw new Error('no icons found in habit-icons.ts');

const written = [];
const expectedDirs = new Set();
const CHECK = process.argv.includes('--check');
const drift = [];
const rel = (p) => path.relative(root, p);

function writeIfChanged(file, content) {
	if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return;
	if (CHECK) {
		drift.push(rel(file));
		return;
	}
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
}

for (const name of names) {
	const k = kebab(name);
	expectedDirs.add(`lucide-${k}.imageset`);
	const dir = path.join(ASSETS_DIR, `lucide-${k}.imageset`);
	writeIfChanged(path.join(dir, `lucide-${k}.svg`), svgFor(k));
	writeIfChanged(path.join(dir, 'Contents.json'), contentsJson(k));
	written.push(k);
}

// Remove imagesets for icons no longer in the list
const removed = [];
for (const entry of fs.readdirSync(ASSETS_DIR)) {
	if (!entry.startsWith('lucide-') || !entry.endsWith('.imageset')) continue;
	if (!expectedDirs.has(entry)) {
		if (CHECK) drift.push(`${rel(path.join(ASSETS_DIR, entry))}/ (stale)`);
		else fs.rmSync(path.join(ASSETS_DIR, entry), { recursive: true, force: true });
		removed.push(entry.replace('.imageset', ''));
	}
}

// Rebuild the Swift name → asset map
const entries = new Map();
for (const name of names) entries.set(normalise(name), `lucide-${kebab(name)}`);
for (const [alias, target] of Object.entries(LEGACY_ALIASES))
	entries.set(alias, `lucide-${kebab(target)}`);

const sorted = [...entries.entries()].sort(([a], [b]) => a.localeCompare(b));
const lines = [];
for (let i = 0; i < sorted.length; i += 3) {
	const row = sorted
		.slice(i, i + 3)
		.map(([k, v]) => `"${k}": "${v}"`)
		.join(', ');
	lines.push(`        ${row}`);
}
const block = `    private static let assets: [String: String] = [\n${lines.join(',\n')}\n    ]`;

const swift = fs.readFileSync(SWIFT, 'utf8');
const re = /\n {4}private static let assets: \[String: String\] = \[[\s\S]*?\n {4}\]/;
if (!re.test(swift)) throw new Error('assets dictionary not found in WidgetViews.swift');
writeIfChanged(SWIFT, swift.replace(re, `\n${block}`));

if (CHECK) {
	if (drift.length > 0) {
		console.error(
			`Habit icon assets are out of date with HABIT_ICONS (${drift.length} file(s)):\n  ${drift.join('\n  ')}\nRun \`pnpm run gen:icons\` and commit the result.`
		);
		process.exit(1);
	}
	process.stdout.write(
		`Habit icon assets in sync (${names.length} icons, ${entries.size} widget mappings)\n`
	);
} else {
	process.stdout.write(
		`${written.length} iconsets written, ${removed.length} removed${removed.length ? ` (${removed.join(', ')})` : ''}, ` +
			`${entries.size} Swift asset mappings (${names.length} icons)\n`
	);
}
