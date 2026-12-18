# Azur Lane Juustagram (JUUs动态) — Visual & UI Reference

This document summarizes the authentic in-game visual language, layout geometry, color palette, typography, and interaction cues of **Juustagram (JUUs动态)** in *Azur Lane*, serving as the shared design reference for the Juustagram Maker web app.

---

## 1. Overall Aesthetic & Window Architecture

In-game, Juustagram opens as a **bright, crisp, light-mode social feed modal** floating above the blurred naval port scene. It contrasts cleanly with Azur Lane's usual metallic/tactical navy HUD by adopting an airy, pastel-accented anime SNS aesthetic inspired by Instagram and Weibo.

- **Outer Backdrop**: Dark naval slate (`#182235` → `#22304A`) with soft depth blur / subtle marine texture, keeping focus squarely on the bright Juustagram modal.
- **Juustagram Modal Window (`#juustagram-window`)**:
  - Clean white/pearl card surface (`#FFFFFF`) with soft off-white secondary surfaces (`#F6F7FB`), rounded corners (`16px–20px`), and crisp layered elevation shadow.
  - Divided into a **Top Brand Header Bar** + **Two-Column In-Game Split Layout**:
    1. **Left Column — Feed Sidebar (~290px–320px)**:
       - Scrollable list of posts (`全部动态` / `已点赞` filter tabs + post counter).
       - Each item displays a **circular Q-chibi head avatar (`qicon`)**, bold **character ID**, one-line caption snippet, mini square photo preview thumbnail, timestamp, and heart icon + like count.
       - The active/selected post carries a signature **coral-pink / Azur Lane sky-blue left accent bar** and tinted highlight background.
    2. **Right Column — Active Post Detail Card**:
       - Horizontal split inside the post view (matching in-game Juustagram's expanded landscape modal):
         - **Left Pane (Photo Stage)**: Crisp framed photograph (`1:1` square default; also supports `4:3` and `3:4`), subtle inner border, clean zoom/pan framing and optional photo filters.
         - **Right Pane (Author + Caption + Engagement + Comments)**:
           - **Author Header**: 48px circular **Q-chibi head (`qicon`)** with a subtle crisp ring, bold **Character ID** (defaulting to official English ship name, e.g., `Enterprise`, with one-click toggle to official in-game Juustagram handle like `Belfast_inService` or `akashi_TUUHAN`, or any custom ID), subtle Chinese name / faction subtitle, and relative timestamp (`刚刚`, `10分钟前`, etc.).
           - **Post Caption**: Readable dark charcoal slate (`#263147`), preserving line breaks, with `#hashtags` highlighted in authentic Juustagram blue (`#3A82F6`) and `@mentions` accented in rose-pink (`#FF5C8A`).
           - **Engagement Action Bar**: Signature Juustagram **Heart button** (hollow outline → vibrant coral-pink `#FF5C8A` fill with playful pop animation on like), tabular like count, and comment bubble count.
           - **Threaded Comment Section**: Separated by a delicate warm-gray divider (`#ECEEF4`). Each comment displays a **34px circular Q-chibi head (`qicon`)**, bold commenter ID, optional `回复 @Target` tag, and clean comment text. **Commander (`指挥官`)** replies receive a distinct soft Azur Lane navy/sky tint and subtle `指挥官` pill badge so player replies stand out just like in-game.
           - **Quick Reply Footer**: Clickable commenter Q-chibi avatar (opens Character Picker to speak as any shipgirl or the Commander), clean rounded input field, and send button.

---

## 2. Authentic Color Palette

| Role | Token / Usage | Hex | Notes |
|---|---|---|---|
| **Modal Surface** | Primary card background | `#FFFFFF` | Pure crisp white for photo & text clarity |
| **Secondary Surface** | Feed list / subtle panels | `#F6F7FB` | Soft cool off-white |
| **Hairline Border** | Dividers & card frames | `#E6E9F2` | Subtle, never harsh black |
| **Primary Ink** | Character IDs & body copy | `#263147` | Deep naval charcoal (softer than `#000`) |
| **Secondary Ink** | Timestamps & CN subtitles | `#7A869F` | Cool slate gray |
| **Juustagram Heart / Accent** | Like heart, active badge, selection | `#FF5C8A` / `#F26D85` | Iconic Azur Lane coral-rose pink |
| **Juustagram Blue / Hashtag** | `#hashtags`, Commander badge, links | `#3A82F6` / `#4A8FE7` | Bright naval sky blue |
| **Manjuu Chick Yellow** | Header emblem & mascot accents | `#FFD447` / `#FFB82E` | Cheerful Manjuu chick yellow + orange beak `#FF8A3D` |
| **Naval Deep Backdrop** | Outer studio canvas frame | `#1B2436` | Azur Lane port UI dark slate |

### Faction Accent Colors (used for subtle dots & pills in Character Picker)
- **Eagle Union (`uss`)**: `#3B82F6` (Blue)
- **Royal Navy (`hms`)**: `#E11D48` (Crimson Rose)
- **Sakura Empire (`ijn`)**: `#EC4899` (Sakura Pink)
- **Iron Blood (`kms`)**: `#475569` (Steel Slate / Crimson Accent `#DC2626`)
- **Dragon Empery (`roc`)**: `#EF4444` (Vermilion Red)
- **Iris / Vichya (`ffnf`)**: `#6366F1` (Iris Indigo)
- **Northern Parliament (`sn`)**: `#0EA5E9` (Glacier Cyan)
- **Sardegna (`rn`)**: `#10B981` (Emerald Green)
- **Special (`special`)**: `#F59E0B` (Manjuu Gold)

---

## 3. Header & Brand Identity

- **Wordmark**: `JUUSTAGRAM` (clean geometric/display wordmark paired with a crisp yellow **Manjuu chick / camera badge** icon on the left).
- **Accent Detail**: Subtle coral-pink / gold accent underline or corner indicator reminiscent of the in-game notification dot.
- **Navigation Tabs**: Compact pill tabs (`全部动态`, `已点赞`) with live count badge.

---

## 4. Q-Chibi Head Avatars (`qicon`) Treatment

All built-in shipgirl avatars in `assets/qicon/*.png` are **authentic in-game Azur Lane `qicon` PNG assets** (circular Q-version chibi heads extracted from official game skin resources).

- **Rendering Rule**: Always use `object-fit: contain` (or slightly padded `cover` inside a circular container with soft neutral/pastel background `#F4F6FB`) so hair ornaments, fox ears (Akagi/Kaga/Shinano/Musashi), bunny ears (Laffey/Shimakaze/New Jersey), horns (Ägir), and hats (Hood/Bismarck/Jean Bart) are **never clipped awkwardly**.
- **Character Picker Grid**: Displays every character's **Q-chibi head (`68px–76px`)** prominently above their **ID** (defaulting to official English name, e.g., `Enterprise`, with an instant switch to official in-game Juustagram handles like `Belfast_inService`, `P.Eugen`, `AYANAMIN`, `Lafite.82`, `BlackDragon`, `akashi_TUUHAN`) plus subtle Chinese name and faction indicator.

---

## 5. Typography Guidelines

- **UI & Chinese Body**: `"PingFang SC"`, `"Microsoft YaHei"`, `"Noto Sans SC"`, system sans-serif.
- **Character IDs & Wordmark**: Clean geometric sans (`"Inter"`, `"Segoe UI"`, `"Helvetica Neue"`, sans-serif), bold (`700`) with tight letter-spacing (`-0.01em`) for crisp English IDs.
- **Numbers (Likes / Counts)**: `font-variant-numeric: tabular-nums` so counters never jitter when toggling likes.
