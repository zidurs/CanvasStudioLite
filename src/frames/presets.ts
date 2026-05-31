import type { FramePreset } from '../types'

export const FRAME_PRESETS: FramePreset[] = [
  {
    id: 'taobao-main',
    name: '淘宝主图',
    width: 800,
    height: 800,
    platform: '淘宝',
  },
  {
    id: 'taobao-detail',
    name: '淘宝详情页',
    width: 750,
    height: 3000,
    platform: '淘宝',
  },
  {
    id: 'dewu-product',
    name: '得物商品图',
    width: 1080,
    height: 1440,
    platform: '得物',
  },
  {
    id: 'douyin-product',
    name: '抖音小店商品图',
    width: 1080,
    height: 1440,
    platform: '抖音小店',
  },
  {
    id: 'wechat-product',
    name: '微信小店商品图',
    width: 1080,
    height: 1440,
    platform: '微信小店',
  },
  {
    id: 'xiaohongshu-cover',
    name: '小红书封面',
    width: 1242,
    height: 1660,
    platform: '小红书',
  },
]

export const CUSTOM_FRAME_LIMIT = {
  min: 1,
  max: 8000,
}
