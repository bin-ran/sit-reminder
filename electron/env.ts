import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** dist-electron 目录（打包后 main.js 所在目录） */
export const DIST_ELECTRON = path.dirname(fileURLToPath(import.meta.url))
export const APP_ROOT = path.join(DIST_ELECTRON, '..')
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const RENDERER_DIST = path.join(APP_ROOT, 'dist')
export const PUBLIC_DIR = VITE_DEV_SERVER_URL
  ? path.join(APP_ROOT, 'public')
  : RENDERER_DIST

process.env.APP_ROOT = APP_ROOT
process.env.VITE_PUBLIC = PUBLIC_DIR
