const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('paker', { desktop: true, version: process.env.npm_package_version || '' });
