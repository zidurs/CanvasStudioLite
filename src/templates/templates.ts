import type { LayoutTemplate } from '../types'

export const BUILT_IN_TEMPLATES: LayoutTemplate[] = [
  {
    id: 'hero-stack',
    name: '标题商品卖点',
    platform: '淘宝',
    targetFrameSize: { width: 800, height: 800 },
    layout: {
      type: 'hero',
      grid: 12,
      safeMarginPercent: 0.06,
    },
    typographyDefaults: {
      title: { min: 6, max: 16, baseSize: 48 },
      selling: { min: 12, max: 30, baseSize: 24 },
    },
    slots: [
      {
        role: 'title',
        textRole: 'title',
        constraint: { xPercent: 0.08, yPercent: 0.06, widthPercent: 0.84, heightPercent: 0.14 },
      },
      {
        role: 'product',
        constraint: { xPercent: 0.18, yPercent: 0.24, widthPercent: 0.64, heightPercent: 0.46 },
      },
      {
        role: 'sellingPoint',
        textRole: 'selling',
        constraint: { xPercent: 0.12, yPercent: 0.76, widthPercent: 0.76, heightPercent: 0.14 },
      },
    ],
  },
  {
    id: 'side-copy',
    name: '左文右图',
    platform: '抖音小店',
    targetFrameSize: { width: 1080, height: 1440 },
    layout: {
      type: 'side',
      grid: 12,
      safeMarginPercent: 0.06,
    },
    typographyDefaults: {
      title: { min: 6, max: 16, baseSize: 52 },
      subtitle: { min: 8, max: 24, baseSize: 34 },
      selling: { min: 12, max: 30, baseSize: 24 },
    },
    slots: [
      {
        role: 'title',
        textRole: 'title',
        constraint: { xPercent: 0.08, yPercent: 0.16, widthPercent: 0.38, heightPercent: 0.2 },
      },
      {
        role: 'subtitle',
        textRole: 'subtitle',
        constraint: { xPercent: 0.08, yPercent: 0.4, widthPercent: 0.34, heightPercent: 0.12 },
      },
      {
        role: 'product',
        constraint: { xPercent: 0.46, yPercent: 0.2, widthPercent: 0.46, heightPercent: 0.52 },
      },
      {
        role: 'sellingPoint',
        textRole: 'selling',
        constraint: { xPercent: 0.1, yPercent: 0.78, widthPercent: 0.8, heightPercent: 0.1 },
      },
    ],
  },
  {
    id: 'center-badges',
    name: '居中标签',
    platform: '小红书',
    targetFrameSize: { width: 800, height: 800 },
    layout: {
      type: 'center',
      grid: 12,
      safeMarginPercent: 0.07,
    },
    typographyDefaults: {
      title: { min: 6, max: 16, baseSize: 46 },
      selling: { min: 12, max: 30, baseSize: 22 },
    },
    slots: [
      {
        role: 'badge',
        textRole: 'selling',
        constraint: { xPercent: 0.1, yPercent: 0.1, widthPercent: 0.22, heightPercent: 0.08 },
      },
      {
        role: 'title',
        textRole: 'title',
        constraint: { xPercent: 0.16, yPercent: 0.08, widthPercent: 0.68, heightPercent: 0.16 },
      },
      {
        role: 'product',
        constraint: { xPercent: 0.16, yPercent: 0.28, widthPercent: 0.68, heightPercent: 0.5 },
      },
      {
        role: 'sellingPoint',
        textRole: 'selling',
        constraint: { xPercent: 0.18, yPercent: 0.82, widthPercent: 0.64, heightPercent: 0.1 },
      },
    ],
  },
  {
    id: 'detail-longform',
    name: '详情页长图',
    platform: '淘宝',
    targetFrameSize: { width: 750, height: 3000 },
    layout: {
      type: 'hero',
      grid: 12,
      safeMarginPercent: 0.05,
    },
    typographyDefaults: {
      title: { min: 6, max: 16, baseSize: 50 },
      subtitle: { min: 8, max: 24, baseSize: 30 },
      price: { min: 2, max: 12, baseSize: 44 },
      detail: { min: 50, max: 140, baseSize: 18 },
      selling: { min: 12, max: 30, baseSize: 24 },
    },
    slots: [
      {
        role: 'title',
        textRole: 'title',
        constraint: { xPercent: 0.08, yPercent: 0.06, widthPercent: 0.72, heightPercent: 0.08 },
      },
      {
        role: 'price',
        textRole: 'price',
        constraint: { xPercent: 0.08, yPercent: 0.15, widthPercent: 0.32, heightPercent: 0.06 },
      },
      {
        role: 'subtitle',
        textRole: 'subtitle',
        constraint: { xPercent: 0.08, yPercent: 0.22, widthPercent: 0.72, heightPercent: 0.08 },
      },
      {
        role: 'product',
        constraint: { xPercent: 0.12, yPercent: 0.34, widthPercent: 0.76, heightPercent: 0.28 },
      },
      {
        role: 'sellingPoint',
        textRole: 'selling',
        constraint: { xPercent: 0.1, yPercent: 0.66, widthPercent: 0.8, heightPercent: 0.08 },
      },
      {
        role: 'detail',
        textRole: 'detail',
        constraint: { xPercent: 0.1, yPercent: 0.78, widthPercent: 0.8, heightPercent: 0.14 },
      },
    ],
  },
]
