import { readFileSync } from "node:fs";

const css = readFileSync("src/styles/global.css", "utf8");
const blocks = new Map();
const blockPattern =
  /(^:root|^\.dark|^\[data-theme="[^"]+"\](?:\.dark)?)\s*\{([\s\S]*?)^\}/gm;

for (const match of css.matchAll(blockPattern)) {
  const [, selector, body] = match;
  const tokens = Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(rgb\([^;]+\));/g)].map(
      ([, key, value]) => [key, value],
    ),
  );
  const faint = body.match(
    /--foreground-faint:\s*color-mix\(\s*in srgb,\s*var\(--foreground\)\s*([\d.]+)%/s,
  );
  blocks.set(selector, {
    ...blocks.get(selector),
    ...tokens,
    faintPct: faint ? Number.parseFloat(faint[1]) : undefined,
  });
}

function luminance(rgb) {
  const channels = rgb
    .match(/\d+/g)
    .map(Number)
    .map((value) => {
      const normalized = value / 255;
      return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
    });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

/** Solid mix of fg over bg at 0..1 (resolves --foreground-faint). */
function mixForeground(foreground, background, percent) {
  const amount = percent / 100;
  const fg = foreground.match(/\d+/g).map(Number);
  const bg = background.match(/\d+/g).map(Number);
  const mixed = fg.map((value, index) =>
    Math.round(value * amount + bg[index] * (1 - amount)),
  );
  return `rgb(${mixed[0]}, ${mixed[1]}, ${mixed[2]})`;
}

const root = blocks.get(":root");
const themes = [
  "cyberpunk",
  "void",
  "matrix",
  "bubblegum",
  "doom",
  "claude",
  "bladerunner",
];
const variants = [
  ["cyberpunk dark", root],
  ["cyberpunk light", { ...root, ...blocks.get(".dark") }],
  ...themes.slice(1).flatMap((theme) => [
    [`${theme} light`, { ...root, ...blocks.get(`[data-theme="${theme}"]`) }],
    [
      `${theme} dark`,
      {
        ...root,
        ...blocks.get(`[data-theme="${theme}"]`),
        ...blocks.get(`[data-theme="${theme}"].dark`),
      },
    ],
  ]),
];

const pairs = [
  ["background", "foreground"],
  ["card", "card-foreground"],
  ["primary", "primary-foreground"],
  ["accent", "accent-foreground"],
  ["muted", "muted-foreground"],
  // Nav cells / SocialLinks hover fill: secondary bg + secondary-fg text/icons.
  ["secondary", "secondary-foreground"],
  // Real text usages caught by the browser audit (H1/M1/M2/M3):
  // easter-egg comment, badges on solid --background, cat-labels,
  // email/decrypted/time links, nav-active/pill/B on --card,
  // descriptions use muted-foreground ON card.
  ["background", "chart-5"],
  ["background", "primary"],
  ["background", "accent"],
  ["card", "accent"],
  ["card", "muted-foreground"],
  // CTA hover/active fills: education years (primary on muted), Resume
  // cat-labels and project src badge (primary on card).
  ["muted", "primary"],
  ["card", "primary"],
];
const failures = [];

for (const [name, tokens] of variants) {
  for (const [background, foreground] of pairs) {
    const ratio = contrast(tokens[background], tokens[foreground]);
    if (ratio < 4.5) {
      failures.push(
        `${name}: ${background}/${foreground} is ${ratio.toFixed(2)}:1`,
      );
    }
  }
  // --foreground-faint resolves per variant (65 % default, per-theme
  // overrides for doom/claude light). It backs meta labels, placeholders
  // and the contact success line, so it must pass on both surfaces.
  const faint = mixForeground(
    tokens["foreground"],
    tokens["background"],
    tokens["faintPct"] ?? 65,
  );
  for (const surface of ["background", "card"]) {
    const ratio = contrast(tokens[surface], faint);
    if (ratio < 4.5) {
      failures.push(
        `${name}: ${surface}/foreground-faint is ${ratio.toFixed(2)}:1`,
      );
    }
  }
}

// H2 regression guard: the primary CTA must keep a per-variant
// foreground (var(--accent-foreground)), never a fixed dark ink that
// goes unreadable on the mid-tone light accents (doom/matrix/
// bladerunner/bubblegum/claude/void/cyberpunk light all < 4.5).
const btnPrimary =
  css.match(/@utility btn-primary \{([\s\S]*?)^\}/m)?.[1] ?? "";
if (!/color:\s*var\(--accent-foreground\)/.test(btnPrimary)) {
  failures.push("btn-primary: color must be var(--accent-foreground) (H2)");
}
if (/rgb\(8[\s,]+12[\s,]+28\)/.test(btnPrimary)) {
  failures.push("btn-primary: fixed rgb(8 12 28) ink regressed (H2)");
}

// H4 regression guard: the outline CTA (btn-accent) must fill solid on
// hover/active with var(--accent-foreground) text. The old 18 % tint kept
// accent text on its own tint and fell below 4.5 in 8 of 14 variants.
const btnAccent = css.match(/@utility btn-accent \{([\s\S]*?)^\}/m)?.[1] ?? "";
if (!/color:\s*var\(--accent-foreground\)/.test(btnAccent)) {
  failures.push(
    "btn-accent: hover/active must use var(--accent-foreground) on solid fill (H4)",
  );
}
if (/color-mix\(in srgb, var\(--accent\) 18%/.test(btnAccent)) {
  failures.push("btn-accent: 18 % tint hover regressed (H4)");
}

if (failures.length > 0) {
  console.error("Theme contrast check failed:\n" + failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Theme contrast check passed for ${variants.length} variants.`);
}
