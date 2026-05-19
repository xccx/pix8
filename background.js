// PIX8 side panel background service worker

// set badge
chrome.action.setBadgeText({ text: '8' });
chrome.action.setBadgeBackgroundColor({ color: '#4a4' });

// open side panel on click
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// context menu: add image to PIX8
chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setBadgeText({ text: '8' });
  chrome.action.setBadgeBackgroundColor({ color: '#4a4' });

  chrome.contextMenus.create({
    id: 'pix8-add',
    title: 'Add to PIX8',
    contexts: ['image']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'pix8-add') {
    // open panel and send image
    chrome.sidePanel.open({ tabId: tab.id });
    // store image URL for panel to pick up
    chrome.storage.local.set({ pix8_pending: info.srcUrl });
  }
});
