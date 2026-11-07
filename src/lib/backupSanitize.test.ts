import { describe, expect, it, vi } from 'vitest'
import {
  decodeImageDataUrl,
  isSafeImageDataUrl,
  sanitizeLegacyReport,
  sanitizeReportData,
  sanitizeReportMeta,
} from './backupSanitize'

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg=='
const REMOTE = 'http://attacker.example/track.png'

describe('isSafeImageDataUrl', () => {
  it('accepts embedded raster images', () => {
    expect(isSafeImageDataUrl(PNG)).toBe(true)
  })

  it('rejects remote URLs and non-image data URLs', () => {
    expect(isSafeImageDataUrl(REMOTE)).toBe(false)
    expect(isSafeImageDataUrl('//attacker.example/x')).toBe(false)
    expect(isSafeImageDataUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeImageDataUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe(false)
    expect(isSafeImageDataUrl('data:image/png,not-base64')).toBe(false)
    expect(isSafeImageDataUrl('data:image/png;base64,' + 'A'.repeat(30 * 1024 * 1024))).toBe(false)
  })
})

describe('decodeImageDataUrl', () => {
  it('decodes locally without ever calling fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      throw new Error('fetch must not be called for backup images')
    })
    try {
      const blob = await decodeImageDataUrl(PNG)
      expect(blob.type).toBe('image/png')
      expect(blob.size).toBeGreaterThan(0)
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      fetchSpy.mockRestore()
    }
  })

  it('refuses remote URLs', async () => {
    await expect(decodeImageDataUrl(REMOTE)).rejects.toThrow(/Image invalide/)
  })
})

describe('sanitizeReportData', () => {
  it('fills missing structure so a malformed backup cannot crash the workspace', () => {
    const data = sanitizeReportData({ id: 'broken' })!
    expect(data).not.toBeNull()
    expect(data.couverture.nomStagiaire).toBe('')
    expect(data.entreprise.nom).toBe('')
    expect(data.sections).toEqual({})
  })

  it('rejects entries without an id', () => {
    expect(sanitizeReportData({ couverture: {} })).toBeNull()
  })

  it('scrubs remote image URLs from every imported image field', () => {
    const data = sanitizeReportData({
      id: 'r',
      couverture: { nomStagiaire: 'Test', photoActivite: REMOTE },
      entreprise: { nom: 'Acme', logoDataUrl: REMOTE },
      style: { ifmbpLogo: REMOTE },
      materiels: [{ id: 'm', nom: 'Four', utilisation: '', imageDataUrl: REMOTE }],
      sections: { intro: { a: 'text' } },
    })!
    expect(data.couverture.photoActivite).toBeUndefined()
    expect(data.entreprise.logoDataUrl).toBeUndefined()
    expect(data.style?.ifmbpLogo).toBeUndefined()
    expect(data.materiels?.[0].imageDataUrl).toBeUndefined()
    expect(data.sections.intro.a).toBe('text')
  })

  it('keeps safe embedded images', () => {
    const data = sanitizeReportData({
      id: 'r',
      entreprise: { nom: 'Acme', logoDataUrl: PNG },
      style: { ifmbpLogo: PNG },
      couverture: { nomStagiaire: 'Test', photoActivite: PNG },
    })!
    expect(data.entreprise.logoDataUrl).toBe(PNG)
    expect(data.style?.ifmbpLogo).toBe(PNG)
    expect(data.couverture.photoActivite).toBe(PNG)
  })
})

describe('sanitizeLegacyReport', () => {
  it('drops remote section image data URLs', () => {
    const report = sanitizeLegacyReport({
      id: 'v1',
      images: { couverture: [{ id: 'i', dataUrl: REMOTE, side: 'left', size: 'M' }] },
    })!
    expect(report.images?.couverture[0].dataUrl).toBe('')
  })
})

describe('sanitizeReportMeta', () => {
  it('normalizes malformed metadata', () => {
    expect(sanitizeReportMeta({ id: 'm', studentName: 42, progressTotal: 'x' })).toEqual({
      id: 'm',
      createdAt: expect.any(Number),
      updatedAt: expect.any(Number),
      studentName: '',
      companyName: '',
      periodeNumero: '',
      sourceRecherche: null,
      progressDone: 0,
      progressTotal: 0,
    })
  })

  it('rejects entries without an id', () => {
    expect(sanitizeReportMeta({})).toBeNull()
  })
})
