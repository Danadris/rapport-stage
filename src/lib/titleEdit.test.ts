import { describe, expect, it } from 'vitest'
import { applyTitleEdit } from './titleEdit'
import { buildReportParts } from './reportDocument'
import { materializeSteps } from './blockModel'
import { createRapport } from './demo'
import type { Rapport } from '../types'

function report(): Rapport {
  return createRapport()
}

describe('applyTitleEdit', () => {
  it('renames a fixed sub-section on the official plan', () => {
    const next = applyTitleEdit(report(), 'fieldLabel:conclusion:annexes', 'Mes annexes')!
    expect(next.titleOverrides).toEqual({ 'section:conclusion:annexes': 'Mes annexes' })

    const conclusion = buildReportParts(next).find((p) => p.key === 'conclusion')!
    expect(conclusion.sousSections?.[0].titre).toBe('Mes annexes')
  })

  it('renames an official step title', () => {
    const next = applyTitleEdit(report(), 'stepTitle:introduction', 'Intro perso')!
    expect(next.titleOverrides).toEqual({ 'step:introduction': 'Intro perso' })
    expect(buildReportParts(next).find((p) => p.key === 'introduction')?.titre).toBe('Intro perso')
  })

  it('renames a custom field label in customSteps', () => {
    const r = report()
    r.customSteps = materializeSteps()
    const next = applyTitleEdit(r, 'fieldLabel:deroulement:departements', 'Mes services')!
    const field = next.customSteps?.find((s) => s.id === 'deroulement')?.fields.find((f) => f.id === 'departements')
    expect(field?.label).toBe('Mes services')
    expect(buildReportParts(next).find((p) => p.key === 'deroulement')?.sousSections?.[0].titre).toBe('Mes services')
  })

  it('keeps an explicit titleOverride edit', () => {
    const next = applyTitleEdit(report(), 'titleOverride:step:remerciements', 'Merci !')!
    expect(next.titleOverrides).toEqual({ 'step:remerciements': 'Merci !' })
  })

  it('can remove a title', () => {
    const next = applyTitleEdit(report(), 'fieldLabel:conclusion:annexes', '')!
    expect(buildReportParts(next).find((p) => p.key === 'conclusion')?.sousSections?.[0].titre).toBe('')
  })

  it('ignores unknown fields and a missing report', () => {
    expect(applyTitleEdit(null, 'fieldLabel:a:b', 'x')).toBeNull()
    const r = report()
    expect(applyTitleEdit(r, 'something:else', 'x')).toBe(r)
  })
})
