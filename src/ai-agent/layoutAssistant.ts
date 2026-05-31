import type { Editor, TLShape } from 'tldraw'
import type { LayoutReportSummary, LayoutReportItem } from '../types'
import { getLayoutReport, getExportReadiness } from '../layout/editorLayout'

/**
 * AI Assistant for providing layout suggestions and improvements
 * This acts as a sidecar to the layout engine, providing intelligent
 * recommendations based on design principles and best practices
 */
export class LayoutAssistant {
  constructor(private editor: Editor) {}

  /**
   * Analyze the current layout and provide intelligent suggestions
   */
  async analyzeAndSuggest(): Promise<{
    suggestions: string[]
    priority: 'high' | 'medium' | 'low'
    confidence: number
  }> {
    const report = getLayoutReport(this.editor)
    const readiness = getExportReadiness(this.editor)
    
    const suggestions: string[] = []
    let priority: 'high' | 'medium' | 'low' = 'low'
    let confidence = 0.8

    // Check for blocking issues
    if (readiness.level === 'block') {
      suggestions.push('🚨 存在阻塞项，请先解决以下问题：')
      readiness.blockers.forEach(blocker => suggestions.push(`  • ${blocker}`))
      priority = 'high'
      confidence = 0.9
    }
    
    // Check for warnings
    if (readiness.level === 'warn' && readiness.warnings.length > 0) {
      suggestions.push('⚠️ 存在改进建议：')
      readiness.warnings.forEach(warning => suggestions.push(`  • ${warning}`))
      if (priority === 'low') priority = 'medium'
    }

    // Analyze layout report for specific issues
    if (report.items.length > 0) {
      const lowConfidenceItems = report.items.filter(item => 
        item.notes.some(note => note.includes('置信度偏低'))
      )
      
      if (lowConfidenceItems.length > 0) {
        suggestions.push('📍 发现低置信度文案位置，建议手动调整：')
        lowConfidenceItems.forEach(item => {
          suggestions.push(`  • ${item.label}：${item.notes.find(n => n.includes('置信度'))}`)
        })
        if (priority === 'low') priority = 'medium'
      }

      const unconfirmedItems = report.items.filter(item => 
        item.notes.some(note => note.includes('尚未确认'))
      )
      
      if (unconfirmedItems.length > 0) {
        suggestions.push('🔒 存在未确认布局，建议点击“确认布局”锁定位置：')
        unconfirmedItems.forEach(item => {
          suggestions.push(`  • ${item.label}`)
        })
        if (priority === 'low') priority = 'medium'
      }
    }

    // Platform-specific suggestions
    if (report.platformNotes.length > 0) {
      suggestions.push('📱 平台适配建议：')
      report.platformNotes.forEach(note => suggestions.push(`  • ${note}`))
      if (priority === 'low') priority = 'medium'
    }

    // General layout improvements
    if (suggestions.length === 0) {
      suggestions.push('✅ 当前布局质量良好，无需特别调整')
      priority = 'low'
      confidence = 0.9
    }

    return { suggestions, priority, confidence }
  }

  /**
   * Get specific suggestions for improving text layout
   */
  async getTextLayoutSuggestions(): Promise<string[]> {
    const report = getLayoutReport(this.editor)
    const suggestions: string[] = []

    // Analyze text items for common issues
    for (const item of report.items) {
      // Check character count issues
      const lengthNote = item.notes.find(note => 
        note.includes('字') && (note.includes('建议') || note.includes('当前'))
      )
      
      if (lengthNote) {
        suggestions.push(`${item.label}：${lengthNote}`)
      }

      // Check positioning issues
      const positionNote = item.notes.find(note => 
        note.includes('位置尚未确认') || 
        note.includes('置信度偏低') ||
        note.includes('回退到图内安全区')
      )
      
      if (positionNote) {
        suggestions.push(`${item.label}：${positionNote}`)
      }
    }

    // Add platform-specific text suggestions
    if (report.platformNotes.length > 0) {
      suggestions.push('...')
      suggestions.push('平台文案建议：')
      report.platformNotes.forEach(note => suggestions.push(`  • ${note}`))
    }

    return suggestions
  }

  /**
   * Suggest improvements for image placement and scaling
   */
  async getImageLayoutSuggestions(): Promise<string[]> {
    const report = getLayoutReport(this.editor)
    const suggestions: string[] = []

    // Check image coverage
    if (report.imageCoverage !== '未设置商品图') {
      const [widthPercent, heightPercent] = report.imageCoverage.split(' × ').map(p => p.replace('%', ''))
      const widthNum = parseInt(widthPercent)
      const heightNum = parseInt(heightPercent)
      
      if (widthNum < 50 || heightNum < 50) {
        suggestions.push('📸 商品图占比偏小，建议增大至画布的50%以上以提升视觉冲击力')
      } else if (widthNum > 90 || heightNum > 90) {
        suggestions.push('📸 商品图占比过大，可能压缩文案可读区域，建议适当留白')
      }
    }

    // Check platform-specific image advice
    const imageRelatedNotes = report.platformNotes.filter(note => 
      note.includes('商品图占比') || 
      note.includes('横向占比') ||
      note.includes('留白')
    )
    
    if (imageRelatedNotes.length > 0) {
      suggestions.push('...')
      suggestions.push('图片布局建议：')
      imageRelatedNotes.forEach(note => suggestions.push(`  • ${note}`))
    }

    return suggestions
  }

  /**
   * Generate a comprehensive layout improvement plan
   */
  async generateImprovementPlan(): Promise<{
    immediateActions: string[]
    shortTermGoals: string[]
    longTermRecommendations: string[]
  }> {
    const { suggestions, priority } = await this.analyzeAndSuggest()
    const textSuggestions = await this.getTextLayoutSuggestions()
    const imageSuggestions = await this.getImageLayoutSuggestions()

    const immediateActions: string[] = []
    const shortTermGoals: string[] = []
    const longTermRecommendations: string[] = []

    // Categorize suggestions by urgency and type
    suggestions.forEach(suggestion => {
      if (suggestion.startsWith('🚨') || suggestion.includes('阻塞项')) {
        immediateActions.push(suggestion.replace('🚨 ', ''))
      } else if (suggestion.startsWith('⚠️') || suggestion.includes('改进建议')) {
        shortTermGoals.push(suggestion.replace('⚠️ ', ''))
      } else if (suggestion.startsWith('📍') || suggestion.startsWith('🔒')) {
        immediateActions.push(suggestion)
      } else if (suggestion.startsWith('✅')) {
        // No action needed
      } else {
        shortTermGoals.push(suggestion)
      }
    })

    // Process text suggestions
    textSuggestions.forEach(suggestion => {
      if (suggestion.includes('：') && !suggestion.startsWith('...')) {
        shortTermGoals.push(suggestion)
      }
    })

    // Process image suggestions
    imageSuggestions.forEach(suggestion => {
      if (suggestion.includes('：') && !suggestion.startsWith('...')) {
        longTermRecommendations.push(suggestion)
      }
    })

    // Add platform-specific long-term advice
    const report = getLayoutReport(this.editor)
    if (report.platform.length && report.platform !== '未标记平台') {
      longTermRecommendations.push(`📱 为${report.platform}平台优化：考虑使用该平台的最佳实践模板`)
    }

    return {
      immediateActions: immediateActions.length > 0 ? immediateActions : ['暂无需立即处理的问题'],
      shortTermGoals: shortTermGoals.length > 0 ? shortTermGoals : ['布局质量良好，保持当前设计'],
      longTermRecommendations: longTermRecommendations.length > 0 ? longTermRecommendations : ['继续遵循当前的设计原则']
    }
  }
}

/**
 * Hook for using the layout assistant in React components
 */
export function useLayoutAssistant(editor: Editor | null) {
  // In a real implementation, this would return a memoized assistant instance
  // For now, we'll create a new instance each time since it's lightweight
  if (!editor) return null
  return new LayoutAssistant(editor)
}