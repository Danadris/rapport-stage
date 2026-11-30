import { Check, Plus, Trash2 } from 'lucide-react'
import { Fragment, useState } from 'react'
import type { Rapport, WizardStep } from '../types'
import { cx } from '../lib/cx'

/** Steps that are always fixed and cannot be deleted */
const FIXED_STEP_KINDS = new Set(['couverture', 'entreprise'])

/** The official canevas, split into five readable phases — order never changes. */
const PHASES = [
  { label: 'Le dossier', ids: ['couverture', 'entreprise'] },
  { label: 'Ouverture', ids: ['remerciements', 'introduction'] },
  { label: "L'entreprise", ids: ['presentation', 'organigramme', 'activites'] },
  { label: 'Le stage', ids: ['contexte', 'objectifs', 'deroulement', 'taches', 'fiche-technique'] },
  { label: 'Bilan', ids: ['bilan', 'conclusion'] },
]
const phaseOf = (id: string) => PHASES.find((p) => p.ids.includes(id))?.label

interface StepperProps {
  rapport: Rapport
  steps: WizardStep[]
  currentId: string
  onSelect: (id: string) => void
  /** If provided, shows a delete button on each deletable custom step */
  onDeleteStep?: (stepId: string) => void
  /** If provided, shows an "Add section" button at the bottom */
  onAddStep?: () => void
}

function stepComplete(rapport: Rapport, step: WizardStep): boolean {
  if (step.kind === 'couverture') {
    const c = rapport.couverture
    return [c.nomStagiaire, c.periodeNumero, c.periodeDebut, c.periodeFin, c.objectifStage].every(
      (v) => v.trim() !== '',
    )
  }
  if (step.kind === 'entreprise') return rapport.entreprise.nom.trim() !== ''
  if (step.kind === 'organigramme') return (rapport.organigramme?.nodes?.length ?? 0) > 0
  if (step.kind === 'fiche-technique') return (rapport.ficheTechniques?.filter((f) => f.nom.trim() !== '').length ?? 0) > 0
  if (step.kind === 'presentation' || step.kind === 'activites') {
    const e = rapport.entreprise
    return step.kind === 'presentation'
      ? e.historique.trim() !== '' && e.secteurActivite.trim() !== ''
      : e.activitesPrincipales.trim() !== ''
  }
  const notes = rapport.sections[step.id]
  const required = step.fields.filter((f) => f.hint !== 'Optionnel')
  if (!notes || required.length === 0) return false
  return required.every((f) => (notes[f.id] ?? '').trim() !== '')
}

function stepProgress(rapport: Rapport, step: WizardStep): number {
  if (stepComplete(rapport, step)) return 100
  if (step.kind === 'couverture') {
    const c = rapport.couverture
    const filled = [c.nomStagiaire, c.periodeNumero, c.periodeDebut, c.periodeFin, c.objectifStage].filter(v => v.trim() !== '').length
    return Math.round((filled / 5) * 100)
  }
  if (step.kind === 'entreprise') return rapport.entreprise.nom.trim() !== '' ? 100 : 0
  if (step.kind === 'organigramme') return (rapport.organigramme?.nodes?.length ?? 0) > 0 ? 100 : 0
  if (step.kind === 'fiche-technique') return (rapport.ficheTechniques?.filter((f) => f.nom.trim() !== '').length ?? 0) > 0 ? 100 : 0
  if (step.kind === 'presentation') {
    const e = rapport.entreprise
    const filled = [e.organismeAccueil, e.historique, e.secteurActivite, e.missionsValeurs].filter(v => v.trim() !== '').length
    return Math.round((filled / 4) * 100)
  }
  if (step.kind === 'activites') {
    const e = rapport.entreprise
    const filled = [e.activitesPrincipales, e.equipements, e.technologies].filter(v => v.trim() !== '').length
    return Math.round((filled / 3) * 100)
  }
  const notes = rapport.sections[step.id]
  if (!notes) return 0
  const required = step.fields.filter((f) => f.hint !== 'Optionnel')
  const effectiveRequired = required.length > 0 ? required : step.fields
  if (effectiveRequired.length === 0) return 0
  const filled = required.filter(f => (notes[f.id] ?? '').trim() !== '').length
  return Math.round((filled / required.length) * 100)
}

export function Stepper({ rapport, steps, currentId, onSelect, onDeleteStep, onAddStep }: StepperProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  return (
    <nav aria-label="Sections du rapport" className="py-4">
      <ol className="space-y-0.5">
        {steps.map((step, index) => {
          const done = stepComplete(rapport, step)
          const current = step.id === currentId
          const canDelete = onDeleteStep && !FIXED_STEP_KINDS.has(step.kind)
          const confirming = confirmingId === step.id
          // Custom plans have their own order, so phase labels would lie.
          const phase = rapport.customSteps ? null : phaseOf(step.id)
          const showPhase = phase && phase !== (index > 0 ? phaseOf(steps[index - 1].id) : null)

          return (
            <Fragment key={step.id}>
            {showPhase && (
              <li aria-hidden className="px-3 pb-1 pt-4 first:pt-1">
                <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">{phase}</span>
              </li>
            )}
            <li className="group relative">
              {/* Every step is clickable: reports are written out of order as
                  often as not — the cover last, the fiches first — and a locked
                  stepper only teaches people to fight the tool. Completion stays
                  visible, as information rather than as a gate. */}
              <button
                onClick={() => { setConfirmingId(null); onSelect(step.id) }}
                className={cx(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors duration-150',
                  current ? 'bg-gold-soft' : 'hover:bg-paper',
                  canDelete ? 'pr-9' : '',
                )}
              >
                <span
                  className={cx(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px]',
                    done
                      ? 'border-gold-deep bg-gold-deep text-paper'
                      : current
                        ? 'border-gold-deep text-gold-deep'
                        : 'border-line text-faint',
                  )}
                >
                  {done ? <Check size={11} strokeWidth={3} /> : step.numero}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cx(
                      'block truncate text-[13px]',
                      current ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-muted',
                    )}
                  >
                    {step.titre || <span className="italic text-faint">Sans titre</span>}
                  </span>
                  <span className="block truncate text-[11px] text-faint">{step.sousTitre}</span>
                  {(() => {
                    const pct = stepProgress(rapport, step)
                    return pct > 0 && pct < 100 ? (
                      <span className="mt-1 block h-0.5 w-full overflow-hidden rounded-full bg-line">
                        <span className="block h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
                      </span>
                    ) : null
                  })()}
                </span>
              </button>

              {/* Delete control — only for deletable custom steps */}
              {canDelete && (
                <div className="absolute right-1 top-1/2 -translate-y-1/2">
                  {confirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); onDeleteStep(step.id); setConfirmingId(null) }}
                        className="flex h-8 items-center rounded px-2.5 text-[12px] font-medium text-danger hover:bg-danger/10 active:bg-danger/10 transition-colors"
                      >
                        Oui
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setConfirmingId(null) }}
                        className="flex h-8 items-center rounded px-2.5 text-[12px] text-faint hover:text-ink active:text-ink transition-colors"
                      >
                        Non
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={(e) => { e.stopPropagation(); setConfirmingId(step.id) }}
                      aria-label={`Supprimer ${step.titre || 'cette section'}`}
                      className="flex h-9 w-9 items-center justify-center rounded text-faint opacity-0 group-hover:opacity-60 hover:opacity-100 hover:bg-danger/10 hover:text-danger active:bg-danger/10 active:text-danger transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              )}
            </li>
            </Fragment>
          )
        })}
      </ol>

      {/* Add section button — only for custom plans */}
      {onAddStep && (
        <div className="mt-2 px-2">
          <button
            onClick={onAddStep}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[12px] text-faint transition-colors hover:bg-paper hover:text-ink"
          >
            <Plus size={13} />
            Ajouter une section
          </button>
        </div>
      )}
    </nav>
  )
}
