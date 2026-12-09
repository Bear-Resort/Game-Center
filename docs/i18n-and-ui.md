# i18n and UI

## Brand

| English | Chinese |
|---------|---------|
| Bear Resort: Game Center | 小熊樂園：游戏中心 |

UI copy uses **Simplified Chinese**. The brand name **小熊樂園** stays Traditional; everything else in `zh` strings is Simplified.

Visual language matches [Bear-Resort/religion](https://github.com/Bear-Resort/religion): warm brown / gold, Fraunces display, IBM Plex Sans + Noto Serif SC.

## Tokens

Defined in [`src/index.css`](../src/index.css):

| Token | Day | Role |
|-------|-----|------|
| `--primary` | `#6b4a1f` | Brand brown |
| `--secondary` | `#f7ed9f` | Gold accent |
| `--background` | `#eaeaea` | Page ground |
| `--foreground` | `#202020` | Body text |

Night mode uses the `.night` class on `<html>` (not Tailwind `dark`). Toggle via TopBar; persisted in cookie `theme`.

Fonts:

- `--font-display`: Fraunces
- `--font-sans`: IBM Plex Sans / PingFang / Noto Sans SC
- `--font-serif`: Noto Serif SC

Utilities: `.glass-nav`, `.chrome-light`, `.font-display`, `.fade-in`.

## Language

- Atom: `$language` in [`src/lib/states.ts`](../src/lib/states.ts) — `"en" | "zh"`.
- Cookie: `language`.
- Strings: [`src/lib/i18n.ts`](../src/lib/i18n.ts) — `t(key, language)`.

### Adding a string

1. Add a key to the `strings` object with `{ en, zh }`.
2. Call `t("yourKey", language)` in the component.
3. Write `zh` in Simplified Chinese (`游戏`, `房间`). Keep only `小熊樂園` in Traditional.

## Components

shadcn-style primitives under `src/components/ui/` (`button`, `card`, `input`, `label`). Prefer these over one-off styled divs for interactive chrome.

TopBar: brand + `icon.gif`, **UserCenter** (nickname), **GameSettings** (two-tap place for mobile/tablet), language toggle, day/night, link back to Bear Resort.

In-game actions (Pass, Resign, …) use a shared fixed **GameActionBar** at the bottom (`src/components/GameActionBar.tsx`) so other games can reuse the same chrome.

Hub games use an **Enter** button that opens a setup/join dialog (create room + join code for Go; coming-soon detail for 军舰棋).
