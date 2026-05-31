import { Editor } from 'tldraw'
import { getLayoutStatus, getExportReadiness, getLayoutReport } from '../layout/editorLayout'

/**
 * Debug utility for capturing and logging the current state of the Canvas Studio Lite editor.
 * This helps in applying the agent-introspection-debugging workflow by providing
 * structured information about the current state.
 */
export class Debugger {
  constructor(private editor: Editor) {}

  /**
   * Capture the current state of the editor for debugging purposes.
   */
  captureState() {
    const layoutStatus = getLayoutStatus(this.editor)
    const exportReadiness = getExportReadiness(this.editor)
    const layoutReport = getLayoutReport(this.editor)

    return {
      timestamp: new Date().toISOString(),
      layoutStatus,
      exportReadiness,
      layoutReport,
      // Additional useful information
      editorState: {
        hasSelectedFrame: Boolean(this.getActiveFrame()),
        selectedShapesCount: this.editor.getSelectedShapes().length,
        totalShapesCount: this.editor.getCurrentPageShapes().length,
      }
    }
  }

  /**
   * Log the captured state to the console in a structured way.
   */
  logState() {
    const state = this.captureState()
    console.log('=== Canvas Studio Lite Debug State ===')
    console.log(`Timestamp: ${state.timestamp}`)
    console.log('\n--- Layout Status ---')
    console.log(JSON.stringify(state.layoutStatus, null, 2))
    console.log('\n--- Export Readiness ---')
    console.log(JSON.stringify(state.exportReadiness, null, 2))
    console.log('\n--- Layout Report ---')
    console.log(JSON.stringify(state.layoutReport, null, 2))
    console.log('\n--- Editor State ---')
    console.log(JSON.stringify(state.editorState, null, 2))
    console.log('=== End Debug State ===')
  }

  /**
   * Get the active frame, or null if none.
   */
  private getActiveFrame() {
    // Reuse the function from editorLayout, but we don't have direct access.
    // Instead, we'll use the editor's API to get the selected shape and check if it's a frame.
    const selected = this.editor.getSelectedShapes()
    if (selected.length === 1 && selected[0].type === 'frame') {
      return selected[0]
    }
    return null
  }

  /**
   * Export the current state as a JSON string for external analysis.
   */
  exportState(): string {
    return JSON.stringify(this.captureState(), null, 2)
  }
}

/**
 * Hook for using the debugger in React components.
 */
export function useDebugger(editor: Editor | null) {
  if (!editor) return null
  return new Debugger(editor)
}