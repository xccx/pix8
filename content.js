// PIX8 content script - injects into pages

(function() {
  'use strict';

  console.log('PIX8: content script loaded on', location.href);

  // don't inject into extension pages or iframes
  if (window !== window.top) {
    console.log('PIX8: skipping iframe');
    return;
  }
  if (location.protocol === 'chrome-extension:') {
    console.log('PIX8: skipping extension page');
    return;
  }

  let root = null;
  let isOpen = false;
  let currentTag = null;
  let currentView = null;
  let tagHistory = [];
  let CFG = { WRAP: true, FLICK: true, SQUARE: true };

  // --- Storage (chrome.storage.local instead of IndexedDB for simplicity) ---

  async function loadData() {
    return new Promise(resolve => {
      chrome.storage.local.get(['pix8_items', 'pix8_views', 'pix8_history', 'pix8_lastTag'], resolve);
    });
  }

  async function saveItems(items) {
    return chrome.storage.local.set({ pix8_items: items });
  }

  async function saveViews(views) {
    return chrome.storage.local.set({ pix8_views: views });
  }

  async function saveHistory(history) {
    return chrome.storage.local.set({ pix8_history: history });
  }

  async function saveLastTag(tag) {
    return chrome.storage.local.set({ pix8_lastTag: tag });
  }

  // --- UI ---

  function createUI() {
    if (root) return root;

    root = document.createElement('div');
    root.id = 'pix8-root';
    root.innerHTML = `
      <div class="pix8-bar">
        <span class="pix8-hamburger">☰</span>
        <input class="pix8-tag-input" placeholder="tag">
        <span class="pix8-gear">⚙</span>
      </div>
      <div class="pix8-menu"></div>
      <div class="pix8-cfg">
        <span class="pix8-cfg-title">ONFF</span>
        <div class="pix8-onff"><span class="pix8-onff-name">WRAP</span><span class="pix8-onff-toggle on" data-key="WRAP">ON</span></div>
        <div class="pix8-onff"><span class="pix8-onff-name">FLICK</span><span class="pix8-onff-toggle on" data-key="FLICK">ON</span></div>
        <div class="pix8-onff"><span class="pix8-onff-name">SQUARE</span><span class="pix8-onff-toggle on" data-key="SQUARE">ON</span></div>
      </div>
      <div class="pix8-carousel"></div>
      <div class="pix8-lightbox"><img src="" alt=""></div>
    `;

    document.documentElement.appendChild(root);

    // event handlers
    const hamburger = root.querySelector('.pix8-hamburger');
    const tagInput = root.querySelector('.pix8-tag-input');
    const menu = root.querySelector('.pix8-menu');
    const carousel = root.querySelector('.pix8-carousel');
    const gear = root.querySelector('.pix8-gear');
    const cfg = root.querySelector('.pix8-cfg');

    hamburger.addEventListener('click', toggleMenu);

    gear.addEventListener('click', (e) => {
      e.stopPropagation();
      cfg.classList.toggle('open');
      menu.classList.remove('open');
    });

    cfg.addEventListener('click', (e) => {
      const toggle = e.target.closest('.pix8-onff-toggle');
      if (toggle) {
        const key = toggle.dataset.key;
        CFG[key] = !CFG[key];
        toggle.classList.toggle('on', CFG[key]);
        toggle.classList.toggle('off', !CFG[key]);
        toggle.textContent = CFG[key] ? 'ON' : 'OFF';
        applyConfig();
        chrome.storage.local.set({ pix8_cfg: CFG });
      }
    });

    tagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const tag = tagInput.value.trim();
        if (tag) loadTag(tag);
      }
    });

    menu.addEventListener('click', (e) => {
      const item = e.target.closest('.pix8-menu-item');
      if (item?.dataset.tag) {
        loadTag(item.dataset.tag);
        menu.classList.remove('open');
      }
    });

    // drag and drop from page
    root.addEventListener('dragover', (e) => {
      e.preventDefault();
      root.classList.add('dragover');
    });
    root.addEventListener('dragleave', () => {
      root.classList.remove('dragover');
    });
    root.addEventListener('drop', handleDrop);

    // close menus on outside click
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && e.target !== hamburger) {
        menu.classList.remove('open');
      }
      if (!cfg.contains(e.target) && e.target !== gear) {
        cfg.classList.remove('open');
      }
    });

    // lightbox close on click
    const lightbox = root.querySelector('.pix8-lightbox');
    lightbox.addEventListener('click', () => {
      lightbox.classList.remove('open');
    });

    // arrow keys scroll in WRAP OFF
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (!isOpen || CFG.WRAP) return;
      if (e.target.tagName === 'INPUT') return;
      e.preventDefault();
      const carousel = root.querySelector('.pix8-carousel');
      const scrollAmt = 100;
      carousel.scrollLeft += e.key === 'ArrowRight' ? scrollAmt : -scrollAmt;
      console.log('PIX8: arrow scroll', e.key, carousel.scrollLeft);
    });

    // load saved config
    loadConfig();

    return root;
  }

  async function toggleMenu() {
    const menu = root.querySelector('.pix8-menu');
    const data = await loadData();
    const views = data.pix8_views || {};
    const history = data.pix8_history || [];

    const tags = Object.keys(views);
    if (!tags.length) {
      menu.innerHTML = '<span class="pix8-menu-item" style="color:#555">no tags</span>';
    } else {
      // sort by history (LIFO)
      const sorted = [...tags].sort((a, b) => {
        const ai = history.indexOf(a);
        const bi = history.indexOf(b);
        if (ai === -1 && bi === -1) return 0;
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      });
      menu.innerHTML = sorted.map(t =>
        `<span class="pix8-menu-item" data-tag="${t}">${t}</span>`
      ).join('');
    }
    menu.classList.toggle('open');
  }

  async function loadTag(tag) {
    const data = await loadData();
    const views = data.pix8_views || {};
    const items = data.pix8_items || {};
    let history = data.pix8_history || [];

    currentTag = tag;
    root.querySelector('.pix8-tag-input').value = tag;

    // update history (LIFO)
    history = history.filter(t => t !== tag);
    history.unshift(tag);
    history = history.slice(0, 50);
    await saveHistory(history);
    await saveLastTag(tag);

    // get or create view
    if (!views[tag]) {
      views[tag] = [];
      await saveViews(views);
    }
    currentView = views[tag];

    // render thumbs
    renderThumbs(items);
  }

  function renderThumbs(items) {
    const carousel = root.querySelector('.pix8-carousel');
    carousel.innerHTML = '';

    for (const id of currentView) {
      const item = items[id];
      if (!item) continue;

      const thumb = document.createElement('div');
      thumb.className = 'pix8-thumb';
      thumb.dataset.id = id;
      thumb.innerHTML = `<img src="${item.src}" draggable="false">`;
      thumb.draggable = true;

      thumb.addEventListener('dragstart', onThumbDragStart);
      thumb.addEventListener('dragend', onThumbDragEnd);
      thumb.addEventListener('dragover', onThumbDragOver);
      thumb.addEventListener('drop', onThumbDrop);
      thumb.addEventListener('dblclick', () => showLightbox(item.src));
      thumb.addEventListener('pointerdown', onPointerDown);

      carousel.appendChild(thumb);
    }
  }

  // --- Config ---

  function applyConfig() {
    const carousel = root.querySelector('.pix8-carousel');
    carousel.classList.toggle('nowrap', !CFG.WRAP);

    // SQUARE mode
    const thumbs = root.querySelectorAll('.pix8-thumb');
    thumbs.forEach(t => {
      t.style.width = CFG.SQUARE ? '90px' : '120px';
    });
  }

  function loadConfig() {
    chrome.storage.local.get(['pix8_cfg'], (data) => {
      if (data.pix8_cfg) {
        CFG = { ...CFG, ...data.pix8_cfg };
        // update toggles
        root.querySelectorAll('.pix8-onff-toggle').forEach(toggle => {
          const key = toggle.dataset.key;
          toggle.classList.toggle('on', CFG[key]);
          toggle.classList.toggle('off', !CFG[key]);
          toggle.textContent = CFG[key] ? 'ON' : 'OFF';
        });
        applyConfig();
      }
    });
  }

  // --- Lightbox ---

  function showLightbox(src) {
    const lightbox = root.querySelector('.pix8-lightbox');
    const img = lightbox.querySelector('img');
    img.src = src;
    lightbox.classList.add('open');
  }

  // --- Drag/Drop for reordering ---

  let draggedThumb = null;

  function onThumbDragStart(e) {
    draggedThumb = e.target.closest('.pix8-thumb');
    draggedThumb.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  }

  function onThumbDragEnd() {
    if (draggedThumb) {
      draggedThumb.classList.remove('dragging');
      draggedThumb = null;
    }
  }

  function onThumbDragOver(e) {
    e.preventDefault();
    if (!draggedThumb) return;
  }

  async function onThumbDrop(e) {
    e.preventDefault();
    if (!draggedThumb) return;

    const target = e.target.closest('.pix8-thumb');
    if (target && target !== draggedThumb) {
      target.before(draggedThumb);
      await saveCurrentOrder();
    }
  }

  // --- Flick (pointer-based logarithmic jumps) ---

  let flickEl = null;
  let flickStartY = 0;
  let flickMode = false;
  let flickTimer = null;

  function onPointerDown(e) {
    const thumb = e.target.closest('.pix8-thumb');
    if (!thumb) return;

    flickEl = thumb;
    flickStartY = e.clientY;
    flickMode = false;

    // enter flick mode after 150ms hold
    flickTimer = setTimeout(() => {
      if (flickEl) {
        flickMode = true;
        flickEl.classList.add('dragging');
      }
    }, 150);

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
  }

  function onPointerMove(e) {
    if (!flickEl || !flickMode) return;
    const dy = e.clientY - flickStartY;
    flickEl.style.transform = `translateY(${dy}px)`;
  }

  async function onPointerUp(e) {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    clearTimeout(flickTimer);

    if (!flickEl) return;

    if (flickMode && CFG.FLICK) {
      const dy = e.clientY - flickStartY;
      const carousel = root.querySelector('.pix8-carousel');
      const thumbs = [...carousel.querySelectorAll('.pix8-thumb')];
      const currentIdx = thumbs.indexOf(flickEl);
      let newIdx = currentIdx;

      if (dy < -20) {
        // flick UP = promote: halve position
        newIdx = Math.floor(currentIdx / 2);
      } else if (dy > 20) {
        // flick DOWN = demote: double position
        newIdx = currentIdx === 0 ? 1 : Math.min(currentIdx * 2, thumbs.length - 1);
      }

      if (newIdx !== currentIdx) {
        flickEl.remove();
        const remaining = [...carousel.querySelectorAll('.pix8-thumb')];
        if (newIdx >= remaining.length) {
          carousel.appendChild(flickEl);
        } else {
          remaining[newIdx].before(flickEl);
        }
        await saveCurrentOrder();
      }
    }

    if (flickEl) {
      flickEl.style.transform = '';
      flickEl.classList.remove('dragging');
    }
    flickEl = null;
    flickMode = false;
  }

  async function saveCurrentOrder() {
    const thumbs = root.querySelectorAll('.pix8-thumb');
    currentView = [...thumbs].map(t => t.dataset.id);

    const data = await loadData();
    const views = data.pix8_views || {};
    views[currentTag] = currentView;
    await saveViews(views);
  }

  // --- Drop images from page ---

  async function handleDrop(e) {
    e.preventDefault();
    root.classList.remove('dragover');

    // check for image URL in dataTransfer
    const url = e.dataTransfer.getData('text/uri-list') ||
                e.dataTransfer.getData('text/plain');

    if (url && url.match(/\.(jpg|jpeg|png|gif|webp|svg)/i)) {
      await addImage(url);
    }

    // check for dropped files
    const files = e.dataTransfer.files;
    for (const file of files) {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => addImage(reader.result);
        reader.readAsDataURL(file);
      }
    }
  }

  async function addImage(src) {
    if (!currentTag) {
      console.log('PIX8: no tag loaded');
      return;
    }

    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

    const data = await loadData();
    const items = data.pix8_items || {};
    const views = data.pix8_views || {};

    items[id] = { id, src };
    currentView.push(id);
    views[currentTag] = currentView;

    await saveItems(items);
    await saveViews(views);

    renderThumbs(items);
  }

  // --- Toggle ---

  function toggle() {
    console.log('PIX8: toggle() called, root exists:', !!root);
    if (!root) {
      createUI();
      console.log('PIX8: UI created, root:', root);
    }
    isOpen = !isOpen;

    if (isOpen) {
      root.classList.add('open');
      document.documentElement.classList.add('pix8-active');
      console.log('PIX8: opened, html classes:', document.documentElement.className);
      // load last tag
      loadData().then(data => {
        if (data.pix8_lastTag) {
          loadTag(data.pix8_lastTag);
        }
      });
    } else {
      root.classList.remove('open');
      document.documentElement.classList.remove('pix8-active');
      console.log('PIX8: closed');
    }
  }

  // --- Message handler ---

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    console.log('PIX8: received message', msg);
    if (msg.action === 'toggle') {
      console.log('PIX8: toggling, isOpen was', isOpen);
      toggle();
      console.log('PIX8: toggled, isOpen now', isOpen);
    } else if (msg.action === 'addImage') {
      if (!isOpen) toggle();
      addImage(msg.src);
    }
  });

  console.log('PIX8: message listener registered');

})();
