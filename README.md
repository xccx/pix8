# PIX8

Find pix fast.

## v1 standalone (this file)

`index.html` — single-file prototype, no build, no server.

**Works:**
- Tag input → enter → creates/loads view from indexeddb
- Paste image URL → adds to current view
- Paste image from clipboard → adds as data URL
- Drag thumb → drop on another → reorders
- All state persists to indexeddb

**Test it:**
```bash
open index.html
# or
python3 -m http.server 8080  # if you need cors for image loading
```

**Flow:**
1. Type a tag, hit enter (creates view if new)
2. Paste image URLs or images to add
3. Drag to reorder (best up, ok down)
4. Tag auto-saves on reorder

**Data model:**
- `items`: {id, src} — the images
- `views`: {path, items:[id,...]} — tags are views, order = sort

**Next:**
- MV3 extension wrapper
- Inject into any page
- Cross-page tag reuse
