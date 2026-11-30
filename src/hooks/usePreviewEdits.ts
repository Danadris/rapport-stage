import type { Couverture, Entreprise, SectionImage, TextBlock, WizardStep } from '../types'
import { moveBlock } from '../lib/blockModel'
import { applyTitleEdit } from '../lib/titleEdit'
import type { SetRapportWithHistory } from './useCouvertureEntreprise'

export function usePreviewEdits({
  step,
  setRapportWithHistory,
  patchCouverture,
  patchEntreprise,
}: {
  step: WizardStep
  setRapportWithHistory: SetRapportWithHistory
  patchCouverture: (patch: Partial<Couverture>) => void
  patchEntreprise: (patch: Partial<Entreprise>) => void
}) {
  const setNote = (fieldId: string, value: string) =>
    setRapportWithHistory(
      (r) =>
        r
          ? {
              ...r,
              sections: { ...r.sections, [step.id]: { ...(r.sections[step.id] ?? {}), [fieldId]: value } },
              updatedAt: Date.now(),
            }
          : r,
      { isTextKeystroke: true },
    )

  const setGeneratedNote = (fieldId: string, value: string) =>
    setRapportWithHistory((r) =>
      r
        ? {
            ...r,
            sectionsGenerated: {
              ...(r.sectionsGenerated ?? {}),
              [step.id]: { ...(r.sectionsGenerated?.[step.id] ?? {}), [fieldId]: value },
            },
            updatedAt: Date.now(),
          }
        : r,
    )

  const setImages = (sectionId: string, imgs: SectionImage[]) =>
    setRapportWithHistory((r) =>
      r ? { ...r, images: { ...(r.images ?? {}), [sectionId]: imgs }, updatedAt: Date.now() } : r,
    )

  const setFicheImages = (ficheId: string, imgs: SectionImage[]) => setImages(`fiche-technique-${ficheId}`, imgs)

  const setTextBlocks = (sectionId: string, blocks: TextBlock[]) =>
    setRapportWithHistory((r) =>
      r ? { ...r, textBlocks: { ...(r.textBlocks ?? {}), [sectionId]: blocks }, updatedAt: Date.now() } : r,
    )

  const setBlockOrder = (sectionId: string, order: string[]) =>
    setRapportWithHistory((r) =>
      r ? { ...r, blockOrder: { ...(r.blockOrder ?? {}), [sectionId]: order }, updatedAt: Date.now() } : r,
    )

  const moveBlockToSection = (
    fromSection: string,
    blockKey: string,
    toSection: string,
    index: number,
    sourceKeys: string[],
    targetKeys: string[],
  ) => {
    setRapportWithHistory((r) => (r ? (moveBlock(r, fromSection, blockKey, toSection, index, sourceKeys, targetKeys) ?? r) : r))
  }

  const handlePreviewEdit = (source: 'entreprise' | 'section' | 'couverture', field: string, value: string) => {
    if (source === 'couverture') {
      if (field === 'membresJury') {
        const list = value.split(',').map((s) => s.trim()).filter(Boolean)
        patchCouverture({ membresJury: list })
      } else {
        patchCouverture({ [field]: value } as Partial<Couverture>)
      }
    } else if (source === 'entreprise') {
      patchEntreprise({ [field]: value } as Partial<Entreprise>)
    } else {
      const [stepId, fieldId] = field.split(':')
      setRapportWithHistory((r) => {
        if (!r) return r
        const notes = { ...(r.sections[stepId] ?? {}) }
        // Clearing a paragraph in the aperçu must clear the notes too. With the
        // generated copy gone, the document would otherwise fall back to them
        // and the text the student just deleted would come straight back.
        if (value.trim() === '') delete notes[fieldId]
        return {
          ...r,
          sections: value.trim() === '' ? { ...r.sections, [stepId]: notes } : r.sections,
          sectionsGenerated: {
            ...(r.sectionsGenerated ?? {}),
            [stepId]: { ...(r.sectionsGenerated?.[stepId] ?? {}), [fieldId]: value },
          },
          updatedAt: Date.now(),
        }
      })
    }
  }

  const handlePreviewTitleEdit = (field: string, value: string) =>
    setRapportWithHistory((r) => applyTitleEdit(r, field, value))

  return {
    setNote,
    setGeneratedNote,
    setImages,
    setFicheImages,
    setTextBlocks,
    setBlockOrder,
    moveBlockToSection,
    handlePreviewEdit,
    handlePreviewTitleEdit,
  }
}
