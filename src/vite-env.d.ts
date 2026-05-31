/// <reference types="vite/client" />

import type { ImageSurfaceShapeProps, MockupShapeProps } from './types'

declare module '@tldraw/tlschema' {
  interface TLGlobalShapePropsMap {
    'image-surface': ImageSurfaceShapeProps
    mockup: MockupShapeProps
  }
}
