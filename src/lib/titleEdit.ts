import type { Rapport } from '../types'

/**
 * Applies a title edit made in the aperçu.
 *
 * Fixed sections use `titleOverrides`; custom fields keep their label in
 * `customSteps`. A `fieldLabel:` edit could previously fall through both — on
 * the official plan `customSteps` is absent, so nothing was written and the
 * rename silently did nothing. Resolve the right home for every edit here,
 * once, so the hook and the preview agree.
 */
export function applyTitleEdit(rapport: Rapport | null, field: string, value: string): Rapport | null {
  if (!rapport) return rapport

  if (field.startsWith('stepTitle:')) {
    const stepId = field.slice('stepTitle:'.length)
    return {
      ...rapport,
      customSteps: rapport.customSteps?.map((s) => (s.id === stepId ? { ...s, titre: value } : s)),
      titleOverrides: rapport.customSteps
        ? rapport.titleOverrides
        : { ...(rapport.titleOverrides ?? {}), [`step:${stepId}`]: value },
      updatedAt: Date.now(),
    }
  }

  if (field.startsWith('titleOverride:')) {
    const key = field.slice('titleOverride:'.length)
    return {
      ...rapport,
      titleOverrides: { ...(rapport.titleOverrides ?? {}), [key]: value },
      updatedAt: Date.now(),
    }
  }

  if (field.startsWith('fieldLabel:')) {
    const [stepId, fieldId] = field.slice('fieldLabel:'.length).split(':')
    const hasField = rapport.customSteps?.some(
      (s) => s.id === stepId && s.fields.some((f) => f.id === fieldId),
    )
    if (hasField) {
      return {
        ...rapport,
        customSteps: rapport.customSteps!.map((s) =>
          s.id === stepId
            ? { ...s, fields: s.fields.map((f) => (f.id === fieldId ? { ...f, label: value } : f)) }
            : s,
        ),
        updatedAt: Date.now(),
      }
    }
    // Official plan (or a fixed sub-section of a custom plan): the fixed
    // builders read their titles through titleO('section', field).
    return {
      ...rapport,
      titleOverrides: { ...(rapport.titleOverrides ?? {}), [`section:${stepId}:${fieldId}`]: value },
      updatedAt: Date.now(),
    }
  }

  return rapport
}
