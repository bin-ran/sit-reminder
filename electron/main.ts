import { app } from 'electron'
import { startApp } from './app'
import { initStore } from './store'
import { showMainWindow } from './windows'

// 单实例：重复启动时唤起已有窗口
const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => showMainWindow())

  app.whenReady().then(() => {
    initStore()
    startApp()
  })

  // 常驻托盘，关闭所有窗口也不退出
  app.on('window-all-closed', () => {})
}
