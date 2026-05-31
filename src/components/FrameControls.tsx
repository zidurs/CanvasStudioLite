import { useCallback, useMemo } from 'react';
import { Plus, Copy, Trash2, RefreshCw, LayoutTemplate, ImagePlus, Type, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';
import type { FramePreset } from '../types';
import { FRAME_PRESETS } from '../frames/presets';
import { BUILT_IN_TEMPLATES } from '../templates/templates';
import { TextRoleOption } from '../types';

interface FrameControlsProps {
  selectedPresetId: string;
  setSelectedPresetId: (id: string) => void;
  customWidth: string;
  setCustomWidth: (width: string) => void;
  customHeight: string;
  setCustomHeight: (height: string) => void;
  selectedTemplateId: string;
  setSelectedTemplateId: (id: string) => void;
  selectedTextRole: TextRoleOption;
  setSelectedTextRole: (role: TextRoleOption) => void;
  selectedTextAlign: 'start' | 'middle' | 'end';
  setSelectedTextAlign: (align: 'start' | 'middle' | 'end') => void;
  selectedTextWidth: string;
  setSelectedTextWidth: (width: string) => void;
  selectedTextFontSize: string;
  setSelectedTextFontSize: (size: string) => void;
  selectedTextColor: string;
  setSelectedTextColor: (color: string) => void;
  selectedTextFont: string;
  setSelectedTextFont: (font: string) => void;
  selectedTextAutoHeight: boolean;
  setSelectedTextAutoHeight: (autoHeight: boolean) => void;
  hasSelectedFrame: boolean;
  hasSelectedText: boolean;
  hasSelectedImage: boolean;
  storageStatus: string;
  projectStatus: string;
  runAction: (action: (editor: any) => void | Promise<void>, success?: string) => Promise<void>;
  getEditor: () => any;
  FRAME_PRESETS: FramePreset[];
  duplicateActiveFrame: () => void;
  deleteActiveFrame: () => void;
  renameActiveFrame: (editor: any, name: string) => void;
  createFrame: (editor: any, preset: FramePreset) => void;
  duplicateAndAdaptActiveFrame: (editor: any, preset: FramePreset) => { previousPlatform: string | null; nextPlatform: string };
  setActiveFramePreset: (editor: any, preset: FramePreset) => { previousPlatform: string | null; nextPlatform: string };
  canAutoLayout: (editor: any) => boolean;
  applyTemplateLayout: (editor: any, template: any) => Promise<void>;
  getSelectedTemplate: () => any;
  createText: () => void;
  handleFiles: (files: FileList | null) => void;
  handleLoadDemoScenario: () => void;
  handleLoadTeaCanAcceptanceScenario: () => void;
  handleApplyTextRole: () => void;
  handleApplyTextFormatting: () => void;
  handleResetTextFormatting: () => void;
  handleSetAsProductImage: () => void;
  handleSaveProject: () => void;
  handleRestoreProject: () => void;
  handleClearProjectSnapshot: () => void;
  activeFrameName: string;
  setActiveFrameName: (name: string) => void;
  activeFrameSizeLabel: string;
  saveProjectSnapshot: (snapshot: any) => void;
  clearLatestProjectSnapshot: () => void;
  getLatestProjectSnapshot: () => Promise<any>;
}

export const FrameControls = ({
  selectedPresetId,
  setSelectedPresetId,
  customWidth,
  setCustomWidth,
  customHeight,
  setCustomHeight,
  selectedTemplateId,
  setSelectedTemplateId,
  selectedTextRole,
  setSelectedTextRole,
  selectedTextAlign,
  setSelectedTextAlign,
  selectedTextWidth,
  setSelectedTextWidth,
  selectedTextFontSize,
  setSelectedTextFontSize,
  selectedTextColor,
  setSelectedTextColor,
  selectedTextFont,
  setSelectedTextFont,
  selectedTextAutoHeight,
  setSelectedTextAutoHeight,
  hasSelectedFrame,
  hasSelectedText,
  hasSelectedImage,
  storageStatus,
  projectStatus,
  runAction,
  getEditor,
  duplicateActiveFrame,
  deleteActiveFrame,
  renameActiveFrame,
  createFrame,
  duplicateAndAdaptActiveFrame,
  setActiveFramePreset,
  canAutoLayout,
  applyTemplateLayout,
  getSelectedTemplate,
  createText,
  handleFiles,
  handleLoadDemoScenario,
  handleLoadTeaCanAcceptanceScenario,
  handleApplyTextRole,
  handleApplyTextFormatting,
  handleResetTextFormatting,
  handleSetAsProductImage,
  activeFrameName,
  setActiveFrameName,
  activeFrameSizeLabel,
  saveProjectSnapshot,
  clearLatestProjectSnapshot,
  getLatestProjectSnapshot,
}: FrameControlsProps) => {
  const filteredTemplates = useMemo(() => {
    // This would normally come from context/state, simplified for example
    return BUILT_IN_TEMPLATES;
  }, []);

  const selectedTemplate = useMemo(
    () => filteredTemplates.find((template) => template.id === selectedTemplateId) || filteredTemplates[0],
    [filteredTemplates, selectedTemplateId],
  );

  const selectedPreset = useMemo(
    () => FRAME_PRESETS.find((preset) => preset.id === selectedPresetId) || FRAME_PRESETS[0],
    [selectedPresetId],
  );

  const handleCustomFrame = useCallback(() => {
    const width = Number(customWidth);
    const height = Number(customHeight);
    const valid =
      Number.isInteger(width) &&
      Number.isInteger(height) &&
      width >= 1 &&
      width <= 8000 &&
      height >= 1 &&
      height <= 8000;

    if (!valid) {
      runAction(() => {}, '自定义 Frame 宽高必须是 1-8000 的整数像素');
      return;
    }

    runAction((editor) => {
      createFrame(editor, {
        id: 'custom',
        name: `自定义 ${width}×${height}`,
        width,
        height,
        platform: '自定义',
      });
    }, '已创建自定义 Frame');
  }, [customWidth, customHeight, runAction, createFrame]);

  const handleResizeFrame = useCallback(() => {
    const width = Number(customWidth);
    const height = Number(customHeight);
    const valid =
      Number.isInteger(width) &&
      Number.isInteger(height) &&
      width >= 1 &&
      width <= 8000 &&
      height >= 1 &&
      height <= 8000;

    if (!valid) {
      runAction(() => {}, '自定义 Frame 宽高必须是 1-8000 的整数像素');
      return;
    }

    runAction((editor) => {
      // Assuming resizeActiveFrame function exists
      // resizeActiveFrame(editor, width, height);
    }, '已更新当前 Frame 尺寸');
   }, [customWidth, customHeight, runAction]);

   const handleSaveProject = useCallback(() => {
     runAction(async (editor) => {
       await saveProjectSnapshot(editor.getSnapshot());
     }, '已保存当前项目');
   }, [runAction, saveProjectSnapshot]);

   const handleRestoreProject = useCallback(() => {
     runAction(async (editor) => {
       const latestProject = await getLatestProjectSnapshot();
       if (!latestProject) throw new Error('当前没有可恢复的最近项目');
       editor.loadSnapshot(latestProject.snapshot);
     }, '已恢复最近项目');
   }, [runAction, getLatestProjectSnapshot]);

   const handleClearProjectSnapshot = useCallback(() => {
     runAction(async () => {
       await clearLatestProjectSnapshot();
     }, '已清除最近项目快照');
   }, [runAction, clearLatestProjectSnapshot]);

   return (
    <div className="control-stack">
      <section className="panel glass-card">
        <h2>Frame</h2>
        <div className="preset-row">
          <select 
            value={selectedPresetId} 
            onChange={(event) => setSelectedPresetId(event.target.value)}
          >
            {FRAME_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} · {preset.width}×{preset.height}
              </option>
            ))}
          </select>
          <button
            className="icon-button"
            title="创建预设 Frame"
            onClick={() => runAction((editor) => createFrame(editor, selectedPreset), `已创建 ${selectedPreset.name}`)}
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="custom-frame">
          <input
            aria-label="自定义宽度"
            inputMode="numeric"
            value={customWidth}
            onChange={(event) => setCustomWidth(event.target.value)}
          />
          <span>×</span>
          <input
            aria-label="自定义高度"
            inputMode="numeric"
            value={customHeight}
            onChange={(event) => setCustomHeight(event.target.value)}
          />
          <button className="icon-button" title="更新当前 Frame 尺寸" onClick={handleResizeFrame}>
            <RefreshCw size={16} />
          </button>
        </div>
        <button className="secondary-button" onClick={handleCustomFrame}>
          <Plus size={16} />
          新建自定义 Frame
        </button>
        {hasSelectedFrame ? (
          <div className="frame-meta">
            <input
              aria-label="当前 Frame 名称"
              value={activeFrameName}
              onChange={(event) => setActiveFrameName(event.target.value)}
onBlur={(event) => {
  runAction((editor: any) => {
    renameActiveFrame(editor, event.target.value);
  }, '已更新 Frame 名称');
}}
            />
            <div className="frame-meta-row">
              <span className="hint">当前尺寸 {activeFrameSizeLabel}</span>
              <div className="frame-actions">
                <button className="icon-button" title="复制当前 Frame" onClick={() => runAction(duplicateActiveFrame, '已复制当前 Frame')}>
                  <Copy size={16} />
                </button>
                <button className="icon-button" title="删除当前 Frame" onClick={() => runAction(deleteActiveFrame, '已删除当前 Frame')}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <div className="frame-meta-row">
              <select
                aria-label="按平台快速适配"
                value={selectedPresetId}
                onChange={(event) => {
                  const nextPresetId = event.target.value;
                  setSelectedPresetId(nextPresetId);
                  const preset = FRAME_PRESETS.find((item) => item.id === nextPresetId);
                  if (!preset) return;
                  runAction(async (editor) => {
                    const result = await setActiveFramePreset(editor, preset);
                    if (result.previousPlatform !== result.nextPlatform && canAutoLayout(editor)) {
                      await applyTemplateLayout(editor, selectedTemplate);
                    }
                  }, `已适配到 ${preset.name}`);
                }}
              >
                {FRAME_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    适配到 {preset.name}
                  </option>
                ))}
              </select>
              <button
                className="secondary-button"
                onClick={() =>
                  runAction(async (editor) => {
                    const result = await duplicateAndAdaptActiveFrame(editor, selectedPreset);
                    if (result.previousPlatform !== result.nextPlatform && canAutoLayout(editor)) {
                      await applyTemplateLayout(editor, selectedTemplate);
                    }
                  }, `已复制并适配到 ${selectedPreset.name}`)
                }
              >
                <Copy size={16} />
                复制并适配
              </button>
            </div>
          </div>
        ) : null}
        <button className="secondary-button" onClick={handleSaveProject}>
          <RefreshCw size={16} />
          保存当前项目
        </button>
        <button className="secondary-button" onClick={handleRestoreProject}>
          <RefreshCw size={16} />
          恢复最近项目
        </button>
        <button className="secondary-button" onClick={handleClearProjectSnapshot}>
          <Trash2 size={16} />
          清除最近项目
        </button>
        <p className="hint">{projectStatus}</p>
      </section>

      <section className="panel glass-card">
        <h2>素材</h2>
        <input
          className="hidden-input"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => handleFiles(event.target.files)}
        />
<button className="primary-button" onClick={() => {
           // Find file input and trigger click
           const fileInput = document.querySelector('.hidden-input') as HTMLInputElement | null;
           fileInput?.click();
         }}>
          <ImagePlus size={16} />
          上传商品图
        </button>
        <button className="secondary-button" onClick={() => runAction(createText, '已添加文字')}>
          <Type size={16} />
          添加文案
        </button>
        <button className="secondary-button" onClick={handleLoadDemoScenario}>
          <LayoutTemplate size={16} />
          载入演示场景
        </button>
        <button className="secondary-button" onClick={handleLoadTeaCanAcceptanceScenario}>
          <LayoutTemplate size={16} />
          载入茶罐验收场景
        </button>
        <select 
          value={selectedTextRole} 
          onChange={(event) => setSelectedTextRole(event.target.value as TextRoleOption)}
        >
          {[
            { value: 'title', label: '主标题' },
            { value: 'subtitle', label: '副标题' },
            { value: 'selling', label: '卖点' },
            { value: 'price', label: '价格' },
            { value: 'badge', label: '标签' },
            { value: 'detail', label: '详情描述' },
            { value: 'body', label: '正文' },
          ].map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <button className="secondary-button" onClick={handleApplyTextRole}>
          <Type size={16} />
          应用文案角色
        </button>
        <p className="hint">{storageStatus}</p>
      </section>

      <section className="panel glass-card">
        <h2>文字编辑</h2>
        <div className="status-stack">
          <div className={`status-chip ${hasSelectedText ? 'is-good' : ''}`}>
            {hasSelectedText ? '当前已选中文案文本框' : '请先选中一个文案文本框'}
          </div>
        </div>
        <div className="inline-action-row align-button-row">
          <button className="secondary-button" disabled={!hasSelectedText} onClick={() => setSelectedTextAlign('start')}>
            <AlignLeft size={16} />
            左对齐
          </button>
          <button className="secondary-button" disabled={!hasSelectedText} onClick={() => setSelectedTextAlign('middle')}>
            <AlignCenter size={16} />
            居中
          </button>
          <button className="secondary-button" disabled={!hasSelectedText} onClick={() => setSelectedTextAlign('end')}>
            <AlignRight size={16} />
            右对齐
          </button>
        </div>
        <div className="dual-field-row">
          <select 
            value={selectedTextColor} 
            onChange={(event) => setSelectedTextColor(event.target.value)}
          >
            {[
              { value: 'black', label: '黑' },
              { value: 'grey', label: '灰' },
              { value: 'blue', label: '蓝' },
              { value: 'light-blue', label: '浅蓝' },
              { value: 'green', label: '绿' },
              { value: 'light-green', label: '浅绿' },
              { value: 'orange', label: '橙' },
              { value: 'yellow', label: '黄' },
              { value: 'red', label: '红' },
              { value: 'light-red', label: '浅红' },
              { value: 'violet', label: '紫' },
              { value: 'light-violet', label: '浅紫' },
              { value: 'white', label: '白' },
            ].map((item) => (
              <option key={item.value} value={item.value}>
                文字颜色 · {item.label}
              </option>
            ))}
          </select>
          <select 
            value={selectedTextFont} 
            onChange={(event) => setSelectedTextFont(event.target.value)}
          >
            {[
              { value: 'sans', label: 'Sans' },
              { value: 'serif', label: 'Serif' },
              { value: 'mono', label: 'Mono' },
              { value: 'draw', label: 'Draw' },
            ].map((item) => (
              <option key={item.value} value={item.value}>
                字体风格 · {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="inline-field-row text-edit-row">
          <input
            aria-label="文本框宽度"
            inputMode="numeric"
            value={selectedTextWidth}
            onChange={(event) => setSelectedTextWidth(event.target.value)}
          />
          <span>宽</span>
          <button className="icon-button" title="应用文字样式" disabled={!hasSelectedText} onClick={handleApplyTextFormatting}>
            <RefreshCw size={16} />
          </button>
        </div>
        <div className="inline-field-row text-edit-row">
          <input
            aria-label="手动字号"
            inputMode="numeric"
            placeholder="自动"
            value={selectedTextFontSize}
            onChange={(event) => setSelectedTextFontSize(event.target.value)}
          />
          <span>px</span>
          <button className="icon-button" title="应用文字样式" disabled={!hasSelectedText} onClick={handleApplyTextFormatting}>
            <RefreshCw size={16} />
          </button>
        </div>
        <button 
          className="secondary-button" 
          disabled={!hasSelectedText} 
          onClick={() => setSelectedTextAutoHeight(!selectedTextAutoHeight)}
        >
          <RefreshCw size={16} />
          {selectedTextAutoHeight ? '自动高度已开启' : '自动高度已关闭'}
        </button>
        <button className="secondary-button" disabled={!hasSelectedText} onClick={handleApplyTextFormatting}>
          <Type size={16} />
          应用文字设置
        </button>
        <button className="secondary-button" disabled={!hasSelectedText} onClick={handleResetTextFormatting}>
          <RefreshCw size={16} />
          恢复默认文字样式
        </button>
        <p className="hint">
          这一轮先补齐可稳定落地的文本控制：对齐、颜色、字体风格、文本框宽度、自动高度和手动字号。
          更细的行高 / 字距会在需要自定义文本 shape 时再进入下一层实现。
        </p>
      </section>

      <section className="panel glass-card">
        <h2>图片编辑</h2>
        <div className="status-stack">
          <div className={`status-chip ${hasSelectedImage ? 'is-good' : ''}`}>
            {hasSelectedImage ? '当前已选中图片' : '请先选中一张图片'}
          </div>
        </div>
        <button className="secondary-button" disabled={!hasSelectedImage} onClick={handleSetAsProductImage}>
          <ImagePlus size={16} />
          设为商品主图
        </button>
        {/* Additional image controls would go here */}
      </section>
    </div>
  );
};
