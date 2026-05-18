// PIX8 background service worker

// toggle PIX8 on extension icon click
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { action: 'toggle' });
});

// context menu: add image to PIX8
chrome.runtime.onInstalled.addListener(() => {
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
    });
  }
});
