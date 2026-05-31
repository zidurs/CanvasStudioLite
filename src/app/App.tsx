import React, { useState, useEffect, useCallback } from 'react';
import { Tldraw, Editor, createShapeId, TLAssetId, TLShapePartial, AssetRecordType, TLShapeId } from 'tldraw';
import 'tldraw/tldraw.css';
import { Sparkles, Download, Check, AlertTriangle, RefreshCw } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';

import { FrameControls } from '../components/FrameControls';
import { FRAME_PRESETS } from '../frames/presets';
import { BUILT_IN_TEMPLATES } from '../templates/templates';
import { MockupShapeUtil } from '../mockup/mockupShape';
import { ImageSurfaceShapeUtil } from '../images/imageSurfaceShape';
import type { FramePreset, TextRoleOption, LayoutReportSummary, CanvasShapeMeta, MockupShapeProps } from '../types';
import type { ExportOptions } from '../export/exportImage';

import {
  getActiveFrame,
  getFrameInfo,
  renameActiveFrame,
  setActiveFramePreset,
  duplicateActiveFrame,
  deleteActiveFrame,
  duplicateAndAdaptActiveFrame,
  canAutoLayout,
  applyTemplateLayout,
  enhanceProductImageCoverage,
  getExportReadiness,
  getLayoutReport,
  getShapesInsideFrame,
} from '../layout/editorLayout';

import {
  saveAssetRecord as dbSaveAssetRecord,
  saveProjectSnapshot as dbSaveProjectSnapshot,
  getLatestProjectSnapshot as dbGetLatestProjectSnapshot,
  clearLatestProjectSnapshot as dbClearLatestProjectSnapshot,
} from '../storage/assetsDb';

import { addImagesToEditor } from '../assets/images';
import { createMockupFromSelection } from '../mockup/mockup';
import { convertSelectedImageToSurface } from '../images/imageSurface';
import { generateSelectedFramePreview, exportSelectedFrameAsImage } from '../export/exportImage';
import { readMeta, sanitizeMeta } from '../layout/constraints';
import { LayoutAssistant } from '../ai-agent/layoutAssistant';

const customShapes = [MockupShapeUtil, ImageSurfaceShapeUtil];

export default function App() {
  // Editor instance
  const [editor, setEditor] = useState<Editor | null>(null);

  // Workspace selections
  const [hasSelectedFrame, setHasSelectedFrame] = useState(false);
  const [hasSelectedText, setHasSelectedText] = useState(false);
  const [hasSelectedImage, setHasSelectedImage] = useState(false);

  // Active Frame status
  const [activeFrameName, setActiveFrameName] = useState('');
  const [activeFrameSizeLabel, setActiveFrameSizeLabel] = useState('');

  // Sidebar controls states
  const [selectedPresetId, setSelectedPresetId] = useState('taobao-main');
  const [customWidth, setCustomWidth] = useState('800');
  const [customHeight, setCustomHeight] = useState('800');
  const [selectedTemplateId, setSelectedTemplateId] = useState('hero-stack');
  const [selectedTextRole, setSelectedTextRole] = useState<TextRoleOption>('title');

  // Text formatting states
  const [selectedTextAlign, setSelectedTextAlign] = useState<'start' | 'middle' | 'end'>('middle');
  const [selectedTextWidth, setSelectedTextWidth] = useState('400');
  const [selectedTextFontSize, setSelectedTextFontSize] = useState('');
  const [selectedTextColor, setSelectedTextColor] = useState('black');
  const [selectedTextFont, setSelectedTextFont] = useState('sans');
  const [selectedTextAutoHeight, setSelectedTextAutoHeight] = useState(false);

  // Status displays
  const [storageStatus, setStorageStatus] = useState('离线存储就绪 (IndexedDB)');
  const [projectStatus, setProjectStatus] = useState('工作区就绪');
  const [toast, setToast] = useState<{ message: string; isError?: boolean } | null>(null);

  // Layout Introspection Reports
  const [layoutReport, setLayoutReport] = useState<LayoutReportSummary | null>(null);
  const [assistantSuggestions, setAssistantSuggestions] = useState<string[]>([]);

  // Selected Mockup configuration state
  const [selectedMockupId, setSelectedMockupId] = useState<string | null>(null);
  const [mockupBlendMode, setMockupBlendMode] = useState<'multiply' | 'overlay' | 'soft-light'>('multiply');
  const [mockupOverlayOpacity, setMockupOverlayOpacity] = useState(0.88);
  const [mockupShadowStrength, setMockupShadowStrength] = useState(0.28);
  const [mockupHighlightStrength, setMockupHighlightStrength] = useState(0.22);
  const [mockupDisplacementStrength, setMockupDisplacementStrength] = useState(0.18);
  const [mockupShowProductBase, setMockupShowProductBase] = useState(true);

  // Export Dialog states
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png');
  const [exportQuality, setExportQuality] = useState(85);
  const [exportBackground, setExportBackground] = useState(true);
  const [exportPixelRatio, setExportPixelRatio] = useState(2);
  const [exportPreviewUrl, setExportPreviewUrl] = useState<string | null>(null);
  const [exportReadiness, setExportReadiness] = useState<{ ready: boolean; messages: string[]; blockers: string[] }>({
    ready: false,
    messages: [],
    blockers: [],
  });

  // Toast handler
  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Action Runner
  const runAction = useCallback(
    async (action: (editor: Editor) => void | Promise<void>, successMessage?: string) => {
      if (!editor) {
        setProjectStatus('画布编辑器尚未就绪');
        return;
      }
      try {
        setProjectStatus('正在执行...');
        await action(editor);
        if (successMessage) {
          setProjectStatus(successMessage);
          showToast(successMessage);
        } else {
          setProjectStatus('执行完成');
        }
      } catch (err: any) {
        console.error(err);
        setProjectStatus(`操作失败: ${err.message}`);
        showToast(err.message || '操作失败', true);
      }
    },
    [editor, showToast]
  );

  const getEditor = useCallback(() => editor, [editor]);

  const getSelectedTemplate = useCallback(() => {
    return BUILT_IN_TEMPLATES.find((t) => t.id === selectedTemplateId) || BUILT_IN_TEMPLATES[0];
  }, [selectedTemplateId]);

  // Update layout diagnoses reports
  const updateLayoutDiagnoses = useCallback((ed: Editor) => {
    try {
      const report = getLayoutReport(ed);
      setLayoutReport(report);

      const assistant = new LayoutAssistant(ed);
      assistant.analyzeAndSuggest().then((res) => {
        setAssistantSuggestions(res.suggestions);
      });
    } catch (err) {
      console.warn('获取布局诊断报告时忽略错误:', err);
    }
  }, []);

  // Selection & Canvas sync listener
  useEffect(() => {
    if (!editor) return;

    const handleSync = () => {
      const selected = editor.getSelectedShapes();
      const hasFrame = selected.some((s) => s.type === 'frame');
      const hasText = selected.some((s) => s.type === 'text');
      const hasImage = selected.some((s) => s.type === 'image' || s.type === 'image-surface');

      setHasSelectedFrame(hasFrame);
      setHasSelectedText(hasText);
      setHasSelectedImage(hasImage);

      // 1. Text Selection Sync
      if (selected.length === 1 && selected[0].type === 'text') {
        const shape = selected[0];
        const meta = readMeta(shape);
        setSelectedTextRole((meta.textRole ?? 'body') as TextRoleOption);
        setSelectedTextAlign((shape.props.textAlign as any) ?? 'middle');
        setSelectedTextWidth(String(shape.props.w ?? '400'));
        setSelectedTextFontSize(String(meta.manualFontSize ?? meta.fontSize ?? ''));
        setSelectedTextColor(shape.props.color ?? 'black');
        setSelectedTextFont(shape.props.font ?? 'sans');
        setSelectedTextAutoHeight(shape.props.autoSize ?? false);
      }

      // 2. Active Frame Sync
      const frame = getActiveFrame(editor);
      if (frame) {
        setActiveFrameName(frame.props.name || 'Frame');
        setActiveFrameSizeLabel(`${Math.round(frame.props.w)}×${Math.round(frame.props.h)}`);
        if (frame.meta && typeof frame.meta === 'object' && 'presetId' in frame.meta) {
          setSelectedPresetId(String(frame.meta.presetId));
        }
      } else {
        setActiveFrameName('');
        setActiveFrameSizeLabel('');
      }

      // 3. Mockup Selection Sync
      if (selected.length === 1 && selected[0].type === 'mockup') {
        const mockup = selected[0];
        setSelectedMockupId(mockup.id as string);
        setMockupBlendMode((mockup.props.blendMode as any) ?? 'multiply');
        setMockupOverlayOpacity(mockup.props.overlayOpacity ?? 0.88);
        setMockupShadowStrength(mockup.props.shadowStrength ?? 0.28);
        setMockupHighlightStrength(mockup.props.highlightStrength ?? 0.22);
        setMockupDisplacementStrength(mockup.props.displacementStrength ?? 0.18);
        setMockupShowProductBase(mockup.props.showProductBase ?? true);
      } else {
        setSelectedMockupId(null);
      }

      // 4. Update Introspection
      updateLayoutDiagnoses(editor);
    };

    handleSync();

    // Listen to editor events (selection/store change is synced via store listen)
    const disposeStore = editor.store.listen(() => handleSync(), {
      source: 'user',
      scope: 'document',
    });

    return () => {
      disposeStore();
    };
  }, [editor, updateLayoutDiagnoses]);

  // Apply shape meta updates
  const updateShapeMeta = useCallback((ed: Editor, shape: any, updates: Partial<CanvasShapeMeta>) => {
    ed.updateShape({
      id: shape.id,
      type: shape.type,
      meta: sanitizeMeta({
        ...readMeta(shape),
        ...updates,
      }),
    } as any);
  }, []);

  // Text shape creator
  const createText = useCallback(() => {
    if (!editor) return;
    const frame = getActiveFrame(editor);
    if (!frame) throw new Error('请先选中或创建一个 Frame');
    const frameInfo = getFrameInfo(frame);

    const textId = createShapeId();
    editor.createShape({
      id: textId,
      type: 'text',
      parentId: frame.id,
      x: frameInfo.width * 0.1,
      y: frameInfo.height * 0.1,
      props: {
        text: '添加文字',
        w: Math.min(400, frameInfo.width * 0.8),
        textAlign: 'middle',
      },
      meta: {
        role: 'body',
        textRole: 'body',
        layoutLocked: false,
      },
    } as TLShapePartial);
    editor.select(textId);
  }, [editor]);

  // Upload Images File handler
  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || !editor) return;
      await runAction(async (ed) => {
        const activeFrame = getActiveFrame(ed);
        const role = activeFrame ? 'product' : undefined;
        await addImagesToEditor(ed, Array.from(files), { role });
      }, '图片已成功上传并添加到画布');
    },
    [editor, runAction]
  );

  // Apply Text Role to Shape
  const handleApplyTextRole = useCallback(() => {
    runAction((ed) => {
      const selected = ed.getSelectedShapes();
      if (selected.length !== 1 || selected[0].type !== 'text') {
        throw new Error('请先在画布中选中一个文本图层');
      }
      const shape = selected[0];
      const roleMap: Record<TextRoleOption, string> = {
        title: 'title',
        subtitle: 'subtitle',
        selling: 'sellingPoint',
        price: 'price',
        badge: 'badge',
        detail: 'detail',
        body: 'body',
      };
      updateShapeMeta(ed, shape, {
        role: roleMap[selectedTextRole] as any,
        textRole: selectedTextRole === 'badge' ? undefined : (selectedTextRole as any),
      });
    }, '文案角色标定已应用');
  }, [runAction, selectedTextRole, updateShapeMeta]);

  // Apply Font Style Formatting
  const handleApplyTextFormatting = useCallback(() => {
    runAction((ed) => {
      const selected = ed.getSelectedShapes();
      if (selected.length !== 1 || selected[0].type !== 'text') {
        throw new Error('请先在画布中选中一个文本图层');
      }
      const shape = selected[0];
      const fontSize = selectedTextFontSize ? Number(selectedTextFontSize) : undefined;
      const width = selectedTextWidth ? Number(selectedTextWidth) : shape.props.w;

      ed.updateShape({
        id: shape.id,
        type: 'text',
        props: {
          ...shape.props,
          w: width,
          autoSize: selectedTextAutoHeight,
          textAlign: selectedTextAlign as any,
          color: selectedTextColor as any,
          font: selectedTextFont as any,
        },
      });

      updateShapeMeta(ed, shape, {
        manualFontSize: fontSize,
        fontSize: fontSize ?? readMeta(shape).fontSize,
      });
    }, '排版样式已更新');
  }, [runAction, selectedTextFontSize, selectedTextWidth, selectedTextAutoHeight, selectedTextAlign, selectedTextColor, selectedTextFont, updateShapeMeta]);

  // Reset Text formatting
  const handleResetTextFormatting = useCallback(() => {
    runAction((ed) => {
      const selected = ed.getSelectedShapes();
      if (selected.length !== 1 || selected[0].type !== 'text') {
        throw new Error('请先在画布中选中一个文本图层');
      }
      const shape = selected[0];
      ed.updateShape({
        id: shape.id,
        type: 'text',
        props: {
          ...shape.props,
          textAlign: 'middle',
          color: 'black',
          font: 'sans',
          autoSize: false,
        },
      });
      updateShapeMeta(ed, shape, {
        manualFontSize: undefined,
        fontSize: undefined,
      });
    }, '排版样式已恢复为引擎自适应默认值');
  }, [runAction, updateShapeMeta]);

  // Image Product Role marker
  const handleSetAsProductImage = useCallback(() => {
    runAction((ed) => {
      const selected = ed.getSelectedShapes();
      if (selected.length !== 1 || (selected[0].type !== 'image' && selected[0].type !== 'image-surface')) {
        throw new Error('请在画布中选中商品底图图层');
      }
      const shape = selected[0];
      const activeFrame = getActiveFrame(ed);
      if (!activeFrame) throw new Error('请先选中一个 Frame');

      const shapes = getShapesInsideFrame(ed, activeFrame);
      shapes.forEach((s) => {
        if (s.id !== shape.id && (s.type === 'image' || s.type === 'image-surface')) {
          const meta = readMeta(s);
          if (meta.role === 'product') {
            updateShapeMeta(ed, s, { role: undefined });
          }
        }
      });

      updateShapeMeta(ed, shape, { role: 'product' });
    }, '商品底图角色已成功绑定');
  }, [runAction, updateShapeMeta]);

  // Snapshot store saves
  const handleSaveProject = useCallback(async () => {
    if (!editor) return;
    try {
      const snapshot = editor.getSnapshot();
      await dbSaveProjectSnapshot(snapshot);
      setStorageStatus('快照写入 IndexedDB 成功');
      showToast('工作区快照保存成功');
    } catch (err: any) {
      showToast(`保存失败: ${err.message}`, true);
    }
  }, [editor, showToast]);

  const handleRestoreProject = useCallback(async () => {
    if (!editor) return;
    try {
      const record = await dbGetLatestProjectSnapshot();
      if (record && record.snapshot) {
        editor.loadSnapshot(record.snapshot);
        setStorageStatus('快照读取成功');
        showToast('已载入本地快照进度');
      } else {
        showToast('未找到历史已保存快照', true);
      }
    } catch (err: any) {
      showToast(`快照恢复失败: ${err.message}`, true);
    }
  }, [editor, showToast]);

  const handleClearProjectSnapshot = useCallback(async () => {
    try {
      await dbClearLatestProjectSnapshot();
      setStorageStatus('本地快照已清除');
      showToast('缓存快照清除成功');
    } catch (err: any) {
      showToast(`清除快照失败: ${err.message}`, true);
    }
  }, [showToast]);

  // Frame programmatic creators
  const createFrame = useCallback(
    (ed: Editor, preset: FramePreset) => {
      const frameId = createShapeId();
      ed.createShape({
        id: frameId,
        type: 'frame',
        x: 100,
        y: 100,
        props: {
          w: preset.width,
          h: preset.height,
          name: preset.name,
        },
        meta: {
          presetId: preset.id,
          platform: preset.platform,
        },
      } as TLShapePartial);
      ed.select(frameId);
      ed.zoomToFit();
    },
    []
  );

  // Demo Workspace Creator
  const handleLoadDemoScenario = useCallback(async () => {
    await runAction(async (ed) => {
      ed.selectAll();
      ed.deleteShapes(ed.getSelectedShapeIds());

      const frameId = createShapeId();
      ed.createShape({
        id: frameId,
        type: 'frame',
        x: 100,
        y: 100,
        props: {
          w: 800,
          h: 800,
          name: '天猫爆款演示主图 (800x800)',
        },
        meta: {
          presetId: 'taobao-main',
          platform: '淘宝',
        },
      } as TLShapePartial);

      const assetId = AssetRecordType.createId() as TLAssetId;
      ed.createAssets([
        {
          id: assetId,
          type: 'image',
          typeName: 'asset',
          props: {
            name: 'product.png',
            src: '/test-fixtures/product.png',
            w: 600,
            h: 600,
            mimeType: 'image/png',
            isAnimated: false,
          },
          meta: {},
        },
      ]);
      await dbSaveAssetRecord({
        id: assetId,
        name: 'product.png',
        src: '/test-fixtures/product.png',
        width: 600,
        height: 600,
        mimeType: 'image/png',
        size: 12048,
        originalName: 'product.png',
        savedAt: Date.now(),
      });

      const imageId = createShapeId();
      ed.createShape({
        id: imageId,
        parentId: frameId,
        type: 'image',
        x: 100,
        y: 160,
        props: {
          assetId,
          w: 600,
          h: 480,
        },
        meta: {
          role: 'product',
        },
      } as TLShapePartial);

      const titleId = createShapeId();
      ed.createShape({
        id: titleId,
        parentId: frameId,
        type: 'text',
        x: 100,
        y: 50,
        props: {
          text: '夏日酷爽柠檬茶',
          w: 600,
          textAlign: 'middle',
          font: 'sans',
          color: 'blue',
        },
        meta: {
          role: 'title',
          textRole: 'title',
        },
      } as TLShapePartial);

      const priceId = createShapeId();
      ed.createShape({
        id: priceId,
        parentId: frameId,
        type: 'text',
        x: 150,
        y: 690,
        props: {
          text: '特价只要 ¥ 9.9',
          w: 500,
          textAlign: 'middle',
          font: 'sans',
          color: 'red',
        },
        meta: {
          role: 'sellingPoint',
          textRole: 'selling',
        },
      } as TLShapePartial);

      ed.select(frameId);
      ed.zoomToFit();
    }, '演示场景载入成功');
  }, [runAction]);

  // Tea Can Acceptance Scenario Loader
  const handleLoadTeaCanAcceptanceScenario = useCallback(async () => {
    await runAction(async (ed) => {
      ed.selectAll();
      ed.deleteShapes(ed.getSelectedShapeIds());

      const frameId = createShapeId();
      ed.createShape({
        id: frameId,
        type: 'frame',
        x: 100,
        y: 100,
        props: {
          w: 800,
          h: 800,
          name: '茶罐贴图验收大货帧 (淘宝)',
        },
        meta: {
          presetId: 'taobao-main',
          platform: '淘宝',
        },
      } as TLShapePartial);

      // 1. Load Tea Can Base image
      const productAssetId = AssetRecordType.createId() as TLAssetId;
      ed.createAssets([
        {
          id: productAssetId,
          type: 'image',
          typeName: 'asset',
          props: {
            name: 'tea-can-blue-frame.png',
            src: '/test-assets/tea-can-blue-frame.png',
            w: 800,
            h: 800,
            mimeType: 'image/png',
            isAnimated: false,
          },
          meta: {},
        },
      ]);
      await dbSaveAssetRecord({
        id: productAssetId,
        name: 'tea-can-blue-frame.png',
        src: '/test-assets/tea-can-blue-frame.png',
        width: 800,
        height: 800,
        mimeType: 'image/png',
        size: 96000,
        originalName: 'tea-can-blue-frame.png',
        savedAt: Date.now(),
      });

      const productImageId = createShapeId();
      ed.createShape({
        id: productImageId,
        parentId: frameId,
        x: 0,
        y: 0,
        type: 'image',
        props: {
          assetId: productAssetId,
          w: 800,
          h: 800,
        },
        meta: {
          role: 'product',
        },
      } as TLShapePartial);

      // 2. Load Stamp Overlay image
      const stampAssetId = AssetRecordType.createId() as TLAssetId;
      ed.createAssets([
        {
          id: stampAssetId,
          type: 'image',
          typeName: 'asset',
          props: {
            name: 'wenshan-baozhong-stamp.png',
            src: '/test-assets/wenshan-baozhong-stamp.png',
            w: 360,
            h: 360,
            mimeType: 'image/png',
            isAnimated: false,
          },
          meta: {},
        },
      ]);
      await dbSaveAssetRecord({
        id: stampAssetId,
        name: 'wenshan-baozhong-stamp.png',
        src: '/test-assets/wenshan-baozhong-stamp.png',
        width: 360,
        height: 360,
        mimeType: 'image/png',
        size: 54000,
        originalName: 'wenshan-baozhong-stamp.png',
        savedAt: Date.now(),
      });

      // 3. Create Mockup Shape
      const mockupId = createShapeId();
      const w = 360;
      const h = 360;
      ed.createShape({
        id: mockupId,
        parentId: frameId,
        type: 'mockup',
        x: 220,
        y: 220,
        props: {
          w,
          h,
          sourceAssetId: stampAssetId,
          productAssetId: productAssetId,
          maskAssetId: '',
          blendMode: 'multiply',
          overlayOpacity: 0.88,
          shadowStrength: 0.35,
          highlightStrength: 0.25,
          displacementStrength: 0.18,
          showProductBase: true,
          topLeftX: w * 0.16,
          topLeftY: h * 0.16,
          topRightX: w * 0.84,
          topRightY: h * 0.13,
          bottomRightX: w * 0.87,
          bottomRightY: h * 0.84,
          bottomLeftX: w * 0.13,
          bottomLeftY: h * 0.87,
          meshTopX: w * 0.5,
          meshTopY: h * 0.145,
          meshRightX: w * 0.855,
          meshRightY: h * 0.5,
          meshBottomX: w * 0.5,
          meshBottomY: h * 0.855,
          meshLeftX: w * 0.145,
          meshLeftY: h * 0.5,
          meshCenterX: w * 0.5,
          meshCenterY: h * 0.5,
        },
        meta: {
          role: 'product',
        },
      } as TLShapePartial);

      // 4. Create Serif text label
      const textId = createShapeId();
      ed.createShape({
        id: textId,
        parentId: frameId,
        x: 200,
        y: 80,
        type: 'text',
        props: {
          text: '菁选小罐茶',
          w: 400,
          font: 'serif',
          textAlign: 'middle',
          autoSize: false,
        },
        meta: {
          role: 'title',
          textRole: 'title',
          manualFontSize: 38,
          fontSize: 38,
          layoutLocked: false,
        },
      } as TLShapePartial);

      ed.select(frameId);
      ed.zoomToFit();
    }, '茶罐主图验收场景成功载入！请验证印章的置换融合贴合与宋体字排版');
  }, [runAction]);

  // Update selected mockup attributes in real-time
  const updateSelectedMockupProps = useCallback(
    (updates: Partial<MockupShapeProps>) => {
      if (!editor || !selectedMockupId) return;
      editor.updateShape({
        id: selectedMockupId as TLShapeId,
        type: 'mockup',
        props: updates,
      });
    },
    [editor, selectedMockupId]
  );

  // Reset Mockup layout coordinates back to standard
  const handleResetMockupGeometry = useCallback(() => {
    if (!editor || !selectedMockupId) return;
    const mockup = editor.getShape(selectedMockupId as TLShapeId);
    if (!mockup) return;
    const props = mockup.props as MockupShapeProps;
    const w = props.w;
    const h = props.h;
    editor.updateShape({
      id: selectedMockupId as TLShapeId,
      type: 'mockup',
      props: {
        topLeftX: w * 0.16,
        topLeftY: w * 0.16,
        topRightX: w * 0.84,
        topRightY: h * 0.13,
        bottomRightX: w * 0.87,
        bottomRightY: h * 0.84,
        bottomLeftX: w * 0.13,
        bottomLeftY: h * 0.87,
        meshTopX: w * 0.5,
        meshTopY: h * 0.145,
        meshRightX: w * 0.855,
        meshRightY: h * 0.5,
        meshBottomX: w * 0.5,
        meshBottomY: h * 0.855,
        meshLeftX: w * 0.145,
        meshLeftY: h * 0.5,
        meshCenterX: w * 0.5,
        meshCenterY: h * 0.5,
      },
    });
    showToast('控制点与网格已重置');
  }, [editor, selectedMockupId, showToast]);

  // Open export Modal, precheck & render preview
  const handleOpenExportModal = useCallback(async () => {
    if (!editor) return;
    try {
      const activeFrame = getActiveFrame(editor);
      if (!activeFrame) {
        showToast('请先选中要导出的 Frame', true);
        return;
      }

      // Check export feasibility
      const check = getExportReadiness(editor) as any;
      setExportReadiness(check);

      setShowExportModal(true);
      setExportPreviewUrl(null); // Clear previous

      // Compute immediate preview
      const preview = await generateSelectedFramePreview(editor, {
        format: exportFormat,
        quality: exportQuality / 100,
        background: exportBackground,
        pixelRatio: exportPixelRatio,
      });
      setExportPreviewUrl(preview.url);
    } catch (e: any) {
      showToast(e.message || '初始化预览失败', true);
    }
  }, [editor, exportFormat, exportQuality, exportBackground, exportPixelRatio, showToast]);

  // Trigger export preview regeneration when options change
  useEffect(() => {
    if (!showExportModal || !editor) return;

    let active = true;
    const generatePreview = async () => {
      try {
        const preview = await generateSelectedFramePreview(editor, {
          format: exportFormat,
          quality: exportQuality / 100,
          background: exportBackground,
          pixelRatio: exportPixelRatio,
        });
        if (active) setExportPreviewUrl(preview.url);
      } catch (err) {
        console.warn('生成导出预览失败:', err);
      }
    };

    const timer = setTimeout(generatePreview, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [showExportModal, editor, exportFormat, exportQuality, exportBackground, exportPixelRatio]);

  // Execute download export
  const handleDownloadExport = useCallback(async () => {
    if (!editor) return;
    try {
      await exportSelectedFrameAsImage(editor, {
        format: exportFormat,
        quality: exportQuality / 100,
        background: exportBackground,
        pixelRatio: exportPixelRatio,
      });
      showToast('图片已成功保存到本地！');
      setShowExportModal(false);
    } catch (e: any) {
      showToast(e.message || '导出下载失败', true);
    }
  }, [editor, exportFormat, exportQuality, exportBackground, exportPixelRatio, showToast]);

  return (
    <div className="app-shell">
      {/* 1. Left Sidebar Panels */}
      <div className="sidebar">
        <div className="brand">
          <div className="brand-mark">CS</div>
          <div className="brand-copy">
            <div className="brand-row">
              <h1>Canvas Studio Lite</h1>
              <ThemeToggle />
            </div>
            <p>电商商品图自动排版工作台</p>
            <div className="brand-tags">
              <span>Local-first</span>
              <span>Mockup AI</span>
              <span>Export-ready</span>
            </div>
          </div>
        </div>

        {/* Existing FrameControls sidebar wrapper */}
        <FrameControls
          selectedPresetId={selectedPresetId}
          setSelectedPresetId={setSelectedPresetId}
          customWidth={customWidth}
          setCustomWidth={setCustomWidth}
          customHeight={customHeight}
          setCustomHeight={setCustomHeight}
          selectedTemplateId={selectedTemplateId}
          setSelectedTemplateId={setSelectedTemplateId}
          selectedTextRole={selectedTextRole}
          setSelectedTextRole={setSelectedTextRole}
          selectedTextAlign={selectedTextAlign}
          setSelectedTextAlign={setSelectedTextAlign}
          selectedTextWidth={selectedTextWidth}
          setSelectedTextWidth={setSelectedTextWidth}
          selectedTextFontSize={selectedTextFontSize}
          setSelectedTextFontSize={setSelectedTextFontSize}
          selectedTextColor={selectedTextColor}
          setSelectedTextColor={setSelectedTextColor}
          selectedTextFont={selectedTextFont}
          setSelectedTextFont={setSelectedTextFont}
          selectedTextAutoHeight={selectedTextAutoHeight}
          setSelectedTextAutoHeight={setSelectedTextAutoHeight}
          hasSelectedFrame={hasSelectedFrame}
          hasSelectedText={hasSelectedText}
          hasSelectedImage={hasSelectedImage}
          storageStatus={storageStatus}
          projectStatus={projectStatus}
          runAction={runAction}
          getEditor={getEditor}
          FRAME_PRESETS={FRAME_PRESETS}
          duplicateActiveFrame={() => runAction(duplicateActiveFrame, '已复制当前帧')}
          deleteActiveFrame={() => runAction(deleteActiveFrame, '已删除当前帧')}
          renameActiveFrame={(ed, name) => runAction((e) => renameActiveFrame(e, name), `帧名称已重命名为 "${name}"`)}
          createFrame={(ed, preset) => runAction((e) => createFrame(e, preset), `已创建 ${preset.name}`)}
          duplicateAndAdaptActiveFrame={(ed, preset) => {
            let res = { previousPlatform: null as string | null, nextPlatform: preset.platform };
            runAction((e) => {
              res = duplicateAndAdaptActiveFrame(e, preset);
            }, `复制并适配到 ${preset.name}`);
            return res;
          }}
          setActiveFramePreset={(ed, preset) => {
            let res = { previousPlatform: null as string | null, nextPlatform: preset.platform };
            runAction((e) => {
              res = setActiveFramePreset(e, preset);
            }, `画布尺寸已设为 ${preset.name}`);
            return res;
          }}
          canAutoLayout={canAutoLayout}
          applyTemplateLayout={(ed, template) => runAction((e) => applyTemplateLayout(e, template), '已智能生成排版版式')}
          getSelectedTemplate={getSelectedTemplate}
          createText={createText}
          handleFiles={handleFiles}
          handleLoadDemoScenario={handleLoadDemoScenario}
          handleLoadTeaCanAcceptanceScenario={handleLoadTeaCanAcceptanceScenario}
          handleApplyTextRole={handleApplyTextRole}
          handleApplyTextFormatting={handleApplyTextFormatting}
          handleResetTextFormatting={handleResetTextFormatting}
          handleSetAsProductImage={handleSetAsProductImage}
          handleSaveProject={handleSaveProject}
          handleRestoreProject={handleRestoreProject}
          handleClearProjectSnapshot={handleClearProjectSnapshot}
          activeFrameName={activeFrameName}
          setActiveFrameName={setActiveFrameName}
          activeFrameSizeLabel={activeFrameSizeLabel}
          saveProjectSnapshot={handleSaveProject}
          clearLatestProjectSnapshot={handleClearProjectSnapshot}
          getLatestProjectSnapshot={dbGetLatestProjectSnapshot}
        />

        {/* 2. Custom Layout report diagnostics panel */}
        {layoutReport && (
          <section className="panel glass-card">
            <h2>智能排版诊断与优化</h2>
            <div className="status-stack" style={{ gap: '6px' }}>
              <div className="status-chip" style={{ fontSize: '11px', padding: '6px 8px' }}>
                帧参数：<strong>{layoutReport.frameLabel || '未选择'}</strong> |{' '}
                <strong>{layoutReport.platform || '未指定'}</strong>
              </div>
              <div
                className={`status-chip ${layoutReport.imageCoverage.includes('未设置') ? 'is-block' : 'is-good'}`}
                style={{ fontSize: '11px', padding: '6px 8px' }}
              >
                底图覆盖占比：{layoutReport.imageCoverage}
              </div>
            </div>

            {assistantSuggestions.length > 0 && (
              <div className="report-card" style={{ gap: '4px', background: '#fafbfc' }}>
                <strong style={{ fontSize: '12px', color: '#1f2937' }}>设计助手改进建议：</strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: '18px', fontSize: '11px', color: '#4b5563', lineHeight: '1.4' }}>
                  {assistantSuggestions.map((s, idx) => (
                    <li key={idx} style={{ marginBottom: '3px' }}>
                      {s.trim()}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* 3. 2.5D Mockup Warp calibration panel */}
        {selectedMockupId && (
          <section className="panel glass-card">
            <h2>2.5D Mockup 印章图层微调</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label>混合模式 (Blend Mode)</label>
                <select
                  value={mockupBlendMode}
                  onChange={(e) => {
                    const mode = e.target.value as any;
                    setMockupBlendMode(mode);
                    updateSelectedMockupProps({ blendMode: mode });
                  }}
                  style={{ minHeight: '32px', fontSize: '12px' }}
                >
                  <option value="multiply">正片叠底 (Multiply)</option>
                  <option value="overlay">叠加 (Overlay)</option>
                  <option value="soft-light">柔光 (Soft Light)</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <label>贴图透明度</label>
                  <span>{Math.round(mockupOverlayOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={mockupOverlayOpacity * 100}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    setMockupOverlayOpacity(val);
                    updateSelectedMockupProps({ overlayOpacity: val });
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <label>阴影增强强度</label>
                  <span>{Math.round(mockupShadowStrength * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={mockupShadowStrength * 100}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    setMockupShadowStrength(val);
                    updateSelectedMockupProps({ shadowStrength: val });
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <label>高光吸收强度</label>
                  <span>{Math.round(mockupHighlightStrength * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={mockupHighlightStrength * 100}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    setMockupHighlightStrength(val);
                    updateSelectedMockupProps({ highlightStrength: val });
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <label>轻曲面扭曲强度</label>
                  <span>{Math.round(mockupDisplacementStrength * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={mockupDisplacementStrength * 100}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    setMockupDisplacementStrength(val);
                    updateSelectedMockupProps({ displacementStrength: val });
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '4px 0' }}>
                <input
                  type="checkbox"
                  id="showProductBase"
                  checked={mockupShowProductBase}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setMockupShowProductBase(checked);
                    updateSelectedMockupProps({ showProductBase: checked });
                  }}
                />
                <label htmlFor="showProductBase" style={{ cursor: 'pointer' }}>
                  混合原商品材质底色
                </label>
              </div>

              <button className="secondary-button" onClick={handleResetMockupGeometry} style={{ minHeight: '32px' }}>
                <RefreshCw size={14} />
                复位印章控制点与网格
              </button>
            </div>
            <p className="hint">
              提示：您可以直接在画布上拖拽 Mockup 的控制句柄点，实时调整贴图的 3D 透视角度及网格曲度。
            </p>
          </section>
        )}
      </div>

      {/* 2. Right Canvas Work Area */}
      <div className="workspace">
        {/* Topbar Actions controller */}
        <div className="topbar">
          <div className="tool-hint">
            <Sparkles size={16} />
            <span style={{ fontWeight: 600 }}>智能画板</span>
            <span className={`status-pill ${activeFrameName ? 'is-good' : ''}`}>
              {activeFrameName ? (
                <>
                  选中帧: <strong>{activeFrameName}</strong> ({activeFrameSizeLabel})
                </>
              ) : (
                '请选择或创建一个 Frame'
              )}
            </span>
          </div>
          <div className="frame-actions">
            <button
              className="secondary-button"
              onClick={() => {
                if (editor) {
                  runAction(convertSelectedImageToSurface, '成功将原始图像转换为智能阴影图层');
                }
              }}
              disabled={!hasSelectedImage}
              title="将普通矩形图层升级为支持柔和阴影、裁切的圆角智能图层"
            >
              <span>智能图层</span>
            </button>

            <button
              className="secondary-button"
              onClick={() => {
                if (editor) {
                  runAction((ed) => {
                    createMockupFromSelection(ed, mockupBlendMode);
                  }, 'Mockup 变形印章图层创建成功！');
                }
              }}
              disabled={!hasSelectedImage}
              title="一键将选中的贴图与帧内的商品底图贴合，生成带透视网格的 Mockup 变形材质层"
            >
              <span>创建 Mockup</span>
            </button>

            <button
              className="secondary-button"
              onClick={() => {
                if (editor) {
                  runAction((ed) => {
                    enhanceProductImageCoverage(ed, 0.72);
                  }, '商品覆盖占比已提升至 72%');
                }
              }}
              disabled={!activeFrameName}
              title="自动检测并放大当前帧内的商品底图，调整其布局比例至标准 72% 以提升卖点"
            >
              <span>放大商品图</span>
            </button>

            <button
              className="secondary-button"
              onClick={() => {
                if (editor) {
                  runAction((ed) => {
                    const activeFrame = getActiveFrame(ed);
                    if (activeFrame) {
                      const textShapes = getShapesInsideFrame(ed, activeFrame).filter((s) => s.type === 'text');
                      textShapes.forEach((ts) => {
                        updateShapeMeta(ed, ts, { layoutLocked: true });
                      });
                    }
                  }, '已锁定排版落点');
                }
              }}
              disabled={!activeFrameName}
              title="冻结当前自适应排版并锁定文案，防止继续在自动布局中发生漂移"
            >
              <span>确认布局</span>
            </button>

            <button
              className="primary-button"
              onClick={() => {
                if (editor) {
                  applyTemplateLayout(editor, getSelectedTemplate());
                }
              }}
              disabled={!activeFrameName}
              style={{ width: 'auto', padding: '0 14px' }}
            >
              <Sparkles size={16} />
              <span>一键自动排版</span>
            </button>

            <button
              className="primary-button"
              onClick={handleOpenExportModal}
              disabled={!activeFrameName}
              style={{ width: 'auto', padding: '0 14px', background: '#10b981' }}
            >
              <Download size={16} />
              <span>导出交付件</span>
            </button>
          </div>
        </div>

        {/* Tldraw canvas container */}
        <div className="editor-wrap">
          <Tldraw
            shapeUtils={customShapes}
            onMount={(ed) => {
              setEditor(ed);

              // Clear default setup and search snapshot for restoring workspace
              dbGetLatestProjectSnapshot()
                .then((record) => {
                  if (record && record.snapshot) {
                    try {
                      ed.loadSnapshot(record.snapshot);
                      setStorageStatus('已成功恢复上次快照');
                      showToast('工作区已恢复至上一次编辑状态');
                    } catch (err) {
                      console.warn('载入本地快照失败，将初始化空白画布:', err);
                    }
                  }
                })
                .catch((err) => {
                  console.error('IndexedDB 读取错误:', err);
                });
            }}
          />
        </div>
      </div>

      {/* 3. Export verification modal */}
      {showExportModal && (
        <div className="export-dialog-backdrop" onClick={() => setShowExportModal(false)}>
          <div className="export-dialog" onClick={(e) => e.stopPropagation()} style={{ width: 'min(620px, 95vw)' }}>
            <h2>导出交付件与校验</h2>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 3fr', gap: '16px', margin: '14px 0' }}>
              {/* Left configurations */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label>导出格式</label>
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as any)}
                    style={{ minHeight: '32px' }}
                  >
                    <option value="png">PNG 格式 (无损/支持透明)</option>
                    <option value="jpeg">JPEG 格式 (压缩/小体积)</option>
                  </select>
                </div>

                {exportFormat === 'jpeg' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <label>JPEG 压缩质量</label>
                      <span>{exportQuality}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={exportQuality}
                      onChange={(e) => setExportQuality(Number(e.target.value))}
                    />
                  </div>
                )}

                {exportFormat === 'png' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="checkbox"
                      id="exportBackground"
                      checked={exportBackground}
                      onChange={(e) => setExportBackground(e.target.checked)}
                    />
                    <label htmlFor="exportBackground" style={{ cursor: 'pointer' }}>
                      填充背景色 (默认为白色)
                    </label>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label>导出分辨率倍数</label>
                  <select
                    value={exportPixelRatio}
                    onChange={(e) => setExportPixelRatio(Number(e.target.value))}
                    style={{ minHeight: '32px' }}
                  >
                    <option value={1}>1x (原始尺寸)</option>
                    <option value={2}>2x (视网膜清晰)</option>
                    <option value={3}>3x (高清印刷)</option>
                  </select>
                </div>

                <div className="report-card" style={{ gap: '4px', padding: '10px' }}>
                  <span style={{ fontWeight: 'bold', color: '#1f2937' }}>交付前就绪状态:</span>
                  <div style={{ marginTop: '4px', maxHeight: '120px', overflowY: 'auto' }}>
                    {exportReadiness.blockers.length > 0 ? (
                      exportReadiness.blockers.map((b, i) => (
                        <div key={i} style={{ color: '#dc2626', fontSize: '11px', display: 'flex', gap: '4px' }}>
                          <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{b}</span>
                        </div>
                      ))
                    ) : (
                      <div style={{ color: '#16a34a', fontSize: '11px', display: 'flex', gap: '4px' }}>
                        <Check size={12} style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>所有前置排版诊断已完成，可以导出！</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right preview box */}
              <div className="preview-card" style={{ padding: '0', display: 'flex', flexDirection: 'column' }}>
                <div
                  className="preview-card-header"
                  style={{
                    borderBottom: '1px solid #e5e7eb',
                    padding: '8px 12px',
                    background: '#f8fafc',
                    borderTopLeftRadius: '8px',
                    borderTopRightRadius: '8px',
                  }}
                >
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#374151' }}>交付件渲染预览</span>
                </div>
                <div
                  className="preview-image-wrap"
                  style={{ flexGrow: 1, display: 'grid', placeItems: 'center', background: '#f1f5f9', margin: '8px' }}
                >
                  {exportPreviewUrl ? (
                    <img src={exportPreviewUrl} alt="Export visual preview" className="preview-image" />
                  ) : (
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>正在渲染高清预览图...</span>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
              <button className="secondary-button" onClick={() => setShowExportModal(false)} style={{ width: 'auto' }}>
                关闭返回
              </button>
              <button
                className="primary-button"
                onClick={handleDownloadExport}
                disabled={!exportPreviewUrl}
                style={{ width: 'auto', padding: '0 20px', background: '#10b981' }}
              >
                <Download size={14} />
                确认无误下载
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Global bottom toast notification */}
      {toast && (
        <div className="toast" style={{ borderColor: toast.isError ? '#fca5a5' : '#cbd5e1' }}>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
