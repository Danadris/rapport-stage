import { Capacitor, registerPlugin } from '@capacitor/core'
import type { jsPDF } from 'jspdf'

interface NativePrintPlugin {
  print(options: { title: string }): Promise<{ jobName: string }>
}

const NativePrint = registerPlugin<NativePrintPlugin>('NativePrint')

/** The A4 sheets are 794×1123 CSS px on screen — the exact A4 aspect ratio. */
const A4_CSS_W = 794
const A4_CSS_H = 1123
const A4_MM_W = 210
const A4_MM_H = 297
const PDF_FILE = 'rapport-stage.pdf'

/**
 * Every iOS browser — Safari included — renders with WebKit and goes through
 * Apple's print-to-PDF pipeline. It mishandles this app's A4 preview: extra
 * blank pages, scaled sheets, and cover images (logo/photo) dropped from the
 * PDF. None of that happens in Chromium's print path or on Android. So on iOS
 * we never call `window.print()`: we build the PDF from the on-screen A4 sheets
 * instead, one captured sheet per page, with the same layout the user sees.
 *
 * Desktop browsers keep `window.print()` (smaller, text-selectable PDF).
 */
export function needsClientSidePdf(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const iPadOS = navigator.platform === 'MacIntel' && (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints > 1
  return /iPad|iPhone|iPod/.test(ua) || iPadOS
}

/**
 * Keep the captured sheet identical to the printed one: drop the editing-only
 * chrome that is `print:hidden` in the app, and drop empty editors so their
 * faint placeholder hints do not leak into the PDF.
 */
function keepPrintContent(node: HTMLElement): boolean {
  // html-to-image calls the filter for every cloned node, including text
  // nodes, which have no `matches()`.
  if (!node || typeof node.matches !== 'function') return true
  if (node.matches('[data-print-hide], header, aside, nav')) return false
  if (node.classList.contains('print:hidden')) return false
  if (node.matches('[contenteditable="true"]:empty')) return false
  return true
}

/** Try the native share sheet. `false` means "could not deliver — try again later". */
async function tryShare(file: File): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.canShare !== 'function' ||
    !navigator.canShare({ files: [file] })
  ) {
    return false
  }
  try {
    await navigator.share({ files: [file], title: 'Rapport de stage' })
    return true
  } catch (error) {
    // Cancelling the share sheet is a normal outcome and must not trigger a
    // forced download. Other failures (lost user activation) need a retry.
    return error instanceof DOMException && error.name === 'AbortError'
  }
}

/**
 * Deliver from a real user tap. iOS Safari drops navigator.share after the
 * async capture, so the UI keeps the File and offers a "Save PDF" button that
 * calls this again while the tap is still active.
 */
export async function savePdfFile(file: File): Promise<void> {
  if (await tryShare(file)) return
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = PDF_FILE
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Keep the blob alive long enough for Safari to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

async function deliverPdf(pdf: jsPDF, onNeedTap?: (file: File) => void): Promise<void> {
  const blob = pdf.output('blob')
  const file = new File([blob], PDF_FILE, { type: 'application/pdf' })
  if (await tryShare(file)) return
  if (onNeedTap) {
    // Async work consumed the user activation: ask the UI to show a button.
    onNeedTap(file)
    return
  }
  pdf.save(PDF_FILE)
}

/** Capture every A4 sheet into its own PDF page, exactly as it appears on screen. */
async function buildClientPdf(onNeedTap?: (file: File) => void): Promise<void> {
  // Loaded only where it is needed — no cost for desktop or Android users.
  const [{ getFontEmbedCSS, toCanvas }, { jsPDF }] = await Promise.all([
    import('html-to-image'),
    import('jspdf'),
  ])

  const pages = Array.from(document.querySelectorAll<HTMLElement>('.a4-page'))
  if (pages.length === 0) throw new Error('Aperçu A4 absent — export impossible.')

  // WebKit can compute the cover's auto-fit zoom far too small under the
  // mobile preview's `zoom`, shrinking every font. The cover layout collapses
  // its gaps and shrinks the photo on its own when content is long, so capture
  // the cover at full size whenever that actually fits within one A4 sheet.
  const coverContent = document.querySelector<HTMLElement>('[data-part="couverture"] [style*="--cover-fit"]')
  let restoreCoverFit: (() => void) | undefined
  if (coverContent) {
    const originalFit = coverContent.style.getPropertyValue('--cover-fit')
    // iOS WebKit will not paint images inside a zoomed box when capturing or
    // printing it. Take the cover out of its zoom context for the capture —
    // same reason the print stylesheet forces `zoom: normal` on paper.
    coverContent.style.setProperty('zoom', 'normal', 'important')
    const restoreCover = () => {
      coverContent.style.removeProperty('zoom')
      if (originalFit) coverContent.style.setProperty('--cover-fit', originalFit)
      else coverContent.style.removeProperty('--cover-fit')
    }
    const naturalHeight = () => {
      const cs = getComputedStyle(coverContent)
      const gap = parseFloat(cs.rowGap || cs.gap || '0') || 0
      return Array.from(coverContent.children).reduce(
        (sum, child) => sum + (child as HTMLElement).offsetHeight,
        (parseFloat(cs.paddingTop || '0') || 0) + (parseFloat(cs.paddingBottom || '0') || 0),
      ) + gap * Math.max(0, coverContent.children.length - 1)
    }
    coverContent.style.setProperty('--cover-fit', '1')
    // Reading layout forces the new zoom to apply before we measure.
    void coverContent.offsetHeight
    if (naturalHeight() > A4_CSS_H) {
      // Genuinely too much content — keep the app's shrink so nothing is cut.
      restoreCover()
    } else {
      restoreCoverFit = restoreCover
    }
  }

  try {
    // Fonts are embedded once and reused for every sheet (embedding is the slow
    // part). If embedding fails, carry on: the browser then uses fallback fonts
    // rather than losing the whole export.
    let fontEmbedCSS: string | undefined
    try {
      fontEmbedCSS = await getFontEmbedCSS(pages[0])
    } catch {
      // continue without precomputed font CSS
    }

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
    pdf.setProperties({ title: 'Rapport de stage' })

    for (let i = 0; i < pages.length; i++) {
      const canvas = await toCanvas(pages[i], {
        width: A4_CSS_W,
        height: A4_CSS_H,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipAutoScale: true,
        fontEmbedCSS,
        filter: keepPrintContent,
      })
      if (i > 0) pdf.addPage()
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, A4_MM_W, A4_MM_H, undefined, 'FAST')
    }

    await deliverPdf(pdf, onNeedTap)
  } finally {
    restoreCoverFit?.()
  }
}

/**
 * Export the current page as a PDF / print.
 *
 * - Android: native Capacitor print plugin (legitimately async).
 * - Every iOS browser: client-side PDF built from the A4 sheets, bypassing
 *   Apple's print pipeline (which drops the cover images).
 * - Desktop/web: `window.print()` synchronously, so Safari's transient user
 *   activation on macOS stays alive.
 *
 * `onNeedTap` receives the finished file when async work consumed the user
 * activation; the UI then offers a button that calls `savePdfFile` on a tap.
 */
export function exportToPdf(onNeedTap?: (file: File) => void): void | Promise<void> {
  if (Capacitor.getPlatform() === 'android') {
    return NativePrint.print({ title: 'Rapport de stage' })
      .then(() => { /* native print succeeded */ })
      .catch((error) => {
        console.warn('Native print unavailable, falling back to browser print.', error)
        if (typeof window !== 'undefined' && typeof window.print === 'function') {
          window.print()
        }
      })
  }

  if (needsClientSidePdf()) {
    return buildClientPdf(onNeedTap).catch((error) => {
      // Last resort: still offer the browser print dialog if capture failed.
      console.warn('Client-side PDF generation failed, falling back to browser print.', error)
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print()
      }
    })
  }

  // Desktop/web: must be synchronous — no await before this line.
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print()
  }
}
