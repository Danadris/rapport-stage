import { emptyCouverture, emptyEntreprise } from '../types'
import type { Couverture, Entreprise, Rapport, ReportData, ReportMeta, Sections } from '../types'

// Imported backups are untrusted input. Only embedded raster images are accepted:
// a `data:` URL is decoded locally, so no network request is ever issued from a
// backup, and no attacker-controlled URL can end up in an <img src> or CSS url().
const SAFE_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
])
const MAX_IMAGE_BYTES = 20 * 1024 * 1024

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** True only for a reasonably sized, base64-encoded raster image data URL. */
export function isSafeImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]*)$/i.exec(value)
  if (!match || !SAFE_IMAGE_MIME.has(match[1].toLowerCase())) return false
  const base64 = match[2].replace(/\s/g, '')
  if (!base64 || base64.length % 4 !== 0) return false
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  const bytes = (base64.length / 4) * 3 - padding
  return bytes > 0 && bytes <= MAX_IMAGE_BYTES
}

/** Decode a trusted data URL without fetch(), so no URL can reach the network. */
export async function decodeImageDataUrl(dataUrl: string): Promise<Blob> {
  if (!isSafeImageDataUrl(dataUrl)) {
    throw new Error('Image invalide : seules les images intégrées au fichier sont acceptées.')
  }
  const comma = dataUrl.indexOf(',')
  const mime = dataUrl.slice(5, comma).split(';')[0]
  const base64 = dataUrl.slice(comma + 1).replace(/\s/g, '')
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

const safeImageField = (value: unknown): string | undefined =>
  isSafeImageDataUrl(value) ? value : undefined

const asNumber = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback

function normalizeCouverture(value: unknown): Couverture {
  const out: Couverture = emptyCouverture()
  if (!isRecord(value)) return out
  for (const key of Object.keys(out) as Array<keyof Couverture>) {
    if (key === 'membresJury' || key === 'photoActivite' || key === 'photoActiviteFit') continue
    if (typeof value[key] === 'string') (out as unknown as Record<string, unknown>)[key] = value[key]
  }
  if (Array.isArray(value.membresJury)) {
    out.membresJury = value.membresJury.filter((name): name is string => typeof name === 'string')
  }
  if (value.photoActiviteFit === 'contain' || value.photoActiviteFit === 'cover') {
    out.photoActiviteFit = value.photoActiviteFit
  }
  out.photoActivite = safeImageField(value.photoActivite)
  return out
}

function normalizeEntreprise(value: unknown): Entreprise {
  const out: Entreprise = emptyEntreprise()
  if (!isRecord(value)) return out
  for (const key of Object.keys(out) as Array<keyof Entreprise>) {
    if (key === 'logoDataUrl' || key === 'sourceRecherche') continue
    if (typeof value[key] === 'string') (out as unknown as Record<string, unknown>)[key] = value[key]
  }
  if (value.sourceRecherche === 'ia' || value.sourceRecherche === 'manuel' || value.sourceRecherche === null) {
    out.sourceRecherche = value.sourceRecherche
  }
  out.logoDataUrl = safeImageField(value.logoDataUrl)
  return out
}

function normalizeSections(value: unknown): Sections {
  const out: Sections = {}
  if (!isRecord(value)) return out
  for (const [stepId, notes] of Object.entries(value)) {
    if (!isRecord(notes)) continue
    const clean: Record<string, string> = {}
    for (const [fieldId, note] of Object.entries(notes)) {
      if (typeof note === 'string') clean[fieldId] = note
    }
    out[stepId] = clean
  }
  return out
}

function normalizeImageRefs(value: unknown): Record<string, unknown[]> {
  const out: Record<string, unknown[]> = {}
  if (!isRecord(value)) return out
  for (const [sectionId, list] of Object.entries(value)) {
    out[sectionId] = Array.isArray(list) ? list.filter(isRecord) : []
  }
  return out
}

/** Validate and normalize an imported ReportData so a broken file cannot crash the UI. */
export function sanitizeReportData(value: unknown): ReportData | null {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id) return null

  const out: Record<string, unknown> = { ...value }
  out.id = value.id
  out.createdAt = asNumber(value.createdAt, Date.now())
  out.updatedAt = asNumber(value.updatedAt, Date.now())
  out.couverture = normalizeCouverture(value.couverture)
  out.entreprise = normalizeEntreprise(value.entreprise)
  out.sections = normalizeSections(value.sections)
  out.sectionsGenerated = normalizeSections(value.sectionsGenerated)
  out.images = normalizeImageRefs(value.images)

  if (isRecord(value.style)) {
    const style: Record<string, unknown> = { ...value.style }
    style.ifmbpLogo = safeImageField(style.ifmbpLogo)
    out.style = style
  } else {
    delete out.style
  }

  if (Array.isArray(value.materiels)) {
    out.materiels = value.materiels.filter(isRecord).map((item) => ({
      ...item,
      imageDataUrl: safeImageField(item.imageDataUrl),
    }))
  } else {
    delete out.materiels
  }

  // Keep optional complex fields only when they have a usable shape.
  for (const key of ['textBlocks', 'blockOrder', 'titleOverrides', 'pageBreaks', 'organigramme', 'organigrammes'] as const) {
    if (value[key] !== undefined && !isRecord(value[key])) delete out[key]
  }
  for (const key of ['ficheTechniques', 'customSteps'] as const) {
    if (value[key] !== undefined && !Array.isArray(value[key])) delete out[key]
  }

  return out as unknown as ReportData
}

/** Same treatment for legacy V1 backups, where section images still carry data URLs. */
export function sanitizeLegacyReport(value: unknown): Rapport | null {
  const data = sanitizeReportData(value)
  if (!data || !isRecord(value)) return null
  const out: Record<string, unknown> = { ...data }
  const images: Record<string, unknown[]> = {}
  if (isRecord(value.images)) {
    for (const [sectionId, list] of Object.entries(value.images)) {
      images[sectionId] = Array.isArray(list)
        ? list.filter(isRecord).map((img) => ({ ...img, dataUrl: safeImageField(img.dataUrl) ?? '' }))
        : []
    }
  }
  out.images = images
  return out as unknown as Rapport
}

export function sanitizeReportMeta(value: unknown): ReportMeta | null {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id) return null
  return {
    id: value.id,
    createdAt: asNumber(value.createdAt, Date.now()),
    updatedAt: asNumber(value.updatedAt, Date.now()),
    studentName: typeof value.studentName === 'string' ? value.studentName : '',
    companyName: typeof value.companyName === 'string' ? value.companyName : '',
    periodeNumero: typeof value.periodeNumero === 'string' ? value.periodeNumero : '',
    sourceRecherche: value.sourceRecherche === 'ia' || value.sourceRecherche === 'manuel' ? value.sourceRecherche : null,
    progressDone: asNumber(value.progressDone, 0),
    progressTotal: asNumber(value.progressTotal, 0),
  }
}
