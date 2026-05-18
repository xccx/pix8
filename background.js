// PIX8 background service worker

// set badge so icon is visible
chrome.action.setBadgeText({ text: '8' });
chrome.action.setBadgeBackgroundColor({ color: '#4a4' });

// toggle PIX8 on extension icon click
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { action: 'toggle' }).catch(() => {
    // content script not available on this page (chrome://, etc)
  });
});

// context menu: add image to PIX8
chrome.runtime.onInstalled.addListener(() => {
  // ensure badge is set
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
    chrome.tabs.sendMessage(tab.id, {
      action: 'addImage',
      src: info.srcUrl
    }).catch(() => {});
  }
});
