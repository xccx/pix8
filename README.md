# PIX8

Find pix fast. Own pix in own memory.

## What

Chrome extension. Tag and sort images on any webpage. Your data stays local.

## Install

```
chrome://extensions → Developer mode ON → Load unpacked → select this folder
```

## Use

| action | how |
|--------|-----|
| toggle | `Cmd+Shift+E` or click green 8 badge |
| add tag | type tag, enter |
| add image | right-click image → "Add to PIX8" |
| add image | drag image into carousel |
| reorder | drag thumb onto another thumb |
| flick | hold thumb 150ms, drag up (promote) or down (demote) |
| view full | double-click thumb |
| config | click gear |

## Config (gear)

| toggle | effect |
|--------|--------|
| WRAP | on = grid, off = single row + arrow scroll |
| FLICK | logarithmic reorder (up = halve position, down = double) |
| SQUARE | uniform 90px thumbnails with crop |

## Files

| file | purpose |
|------|---------|
| `manifest.json` | MV3 extension config |
| `background.js` | service worker, badge, context menu |
| `content.js` | injects PIX8 into pages |
| `pix8.css` | isolated styles |
| `index.html` | standalone mode (no extension needed) |

## Data

Stored in `chrome.storage.local`. Never leaves your machine.

```
pix8_items   — { id: { id, src } }
pix8_views   — { tag: [id, id, ...] }
pix8_history — [tag, tag, ...] (LIFO)
pix8_cfg     — { WRAP, FLICK, SQUARE }
```

## Todo

- [ ] touch horizontal scroll
- [ ] url list export
- [ ] sort text lists
- [ ] ggif (audio + gif)
- [ ] streams (who sees who)
- [ ] video support

## Branches

| branch | what |
|--------|------|
| `main` | standalone only |
| `extension-inject` | content script injection (ships) |
| `extension-sidepanel` | sidebar approach (parked) |
