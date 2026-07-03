// The bridge between React and the main process.
// React calls window.api.getItems() etc.; each call is forwarded over IPC.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getItems: () => ipcRenderer.invoke('items:get'),
  addItem: (item) => ipcRenderer.invoke('items:add', item),
  updateItem: (id, item) => ipcRenderer.invoke('items:update', id, item),
  deleteItem: (id) => ipcRenderer.invoke('items:delete', id),
  pickImage: () => ipcRenderer.invoke('image:pick'),
  // AI + settings. Note: React can save or clear the key but never read it.
  hasApiKey: () => ipcRenderer.invoke('settings:hasApiKey'),
  setApiKey: (key) => ipcRenderer.invoke('settings:setApiKey', key),
  clearApiKey: () => ipcRenderer.invoke('settings:clearApiKey'),
  getProfile: () => ipcRenderer.invoke('profile:get'),
  setProfile: (profile) => ipcRenderer.invoke('profile:set', profile),
  tagImage: (filename) => ipcRenderer.invoke('ai:tagImage', filename),
  // Today's Outfit
  getWeather: () => ipcRenderer.invoke('weather:get'),
  suggestOutfit: (params) => ipcRenderer.invoke('stylist:suggest', params),
  addFeedback: (feedback) => ipcRenderer.invoke('feedback:add', feedback),
  getSavedOutfits: () => ipcRenderer.invoke('outfits:saved'),
  removeSavedOutfit: (id) => ipcRenderer.invoke('outfits:removeSaved', id),
  // Shopping advisor
  suggestShopping: () => ipcRenderer.invoke('shopping:suggest'),
  getLatestShopping: () => ipcRenderer.invoke('shopping:latest'),
  // Watch folder
  getWatchStatus: () => ipcRenderer.invoke('watch:status'),
  chooseWatchFolder: () => ipcRenderer.invoke('watch:choose'),
  disableWatchFolder: () => ipcRenderer.invoke('watch:disable'),
  // Subscribe to "a new item arrived from the watch folder" events.
  // Returns a function that unsubscribes (React calls it on unmount).
  onItemAdded: (callback) => {
    const listener = (_event, item) => callback(item);
    ipcRenderer.on('watch:item-added', listener);
    return () => ipcRenderer.removeListener('watch:item-added', listener);
  },
});
