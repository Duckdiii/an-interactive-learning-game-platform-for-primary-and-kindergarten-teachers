import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { gradeStageOf } from '../../constants/createIdeas'
import { gradeLevelLabel } from '../../constants/labels'
import { subjectOptionsFor } from '../../constants/subjectOptions'
import { viText } from '../../constants/viText'
import Icon from '../ui/Icon'
import SubjectChip from '../ui/SubjectChip'

interface LessonContextPickerProps {
  gradeLevel: string
  subject: string
  gradeIsGuess: boolean
  subjectIsGuess: boolean
  onGradeLevelChange: (value: string) => void
  onSubjectChange: (value: string) => void
}

const PRIMARY_GRADES = ['GRADE_1', 'GRADE_2', 'GRADE_3', 'GRADE_4', 'GRADE_5'] as const

const optionClass = (selected: boolean) =>
  [
    'inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-bold transition',
    selected ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink/40',
  ].join(' ')

// Môn và khối là TÙY CHỌN: "Mầm non" chọn trực tiếp; "Tiểu học" là nút thả xuống mở ngay danh sách Lớp 1–5
// tại chỗ (bấm lại lớp đang chọn để bỏ chọn).
export default function LessonContextPicker({
  gradeLevel,
  subject,
  gradeIsGuess,
  subjectIsGuess,
  onGradeLevelChange,
  onSubjectChange,
}: LessonContextPickerProps) {
  const text = viText.generator
  const [menuOpen, setMenuOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const isKindergarten = gradeStageOf(gradeLevel) === 'KINDERGARTEN'
  const isPrimary = gradeStageOf(gradeLevel) === 'PRIMARY'
  const primaryLabel = isPrimary ? `${text.gradePrimaryGroup} · ${gradeLevelLabel(gradeLevel)}` : text.gradePrimaryGroup

  useEffect(() => {
    if (!menuOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const toggleKindergarten = () => {
    setMenuOpen(false)
    onGradeLevelChange(isKindergarten ? '' : 'KINDERGARTEN')
  }

  const pickPrimaryGrade = (value: string) => {
    onGradeLevelChange(gradeLevel === value ? '' : value)
    setMenuOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div className="space-y-5">
      <Row id="create-subject-title" label={text.subjectLabel} guess={subjectIsGuess}>
        {subjectOptionsFor(gradeLevel).map((value) => (
          <SubjectChip
            key={value}
            subject={value}
            selected={subject === value}
            onClick={() => onSubjectChange(subject === value ? '' : value)}
          />
        ))}
      </Row>

      <Row id="create-grade-title" label={text.gradeLabel} guess={gradeIsGuess}>
        <button
          id="create-grade"
          type="button"
          aria-pressed={isKindergarten}
          onClick={toggleKindergarten}
          className={optionClass(isKindergarten)}
        >
          {gradeLevelLabel('KINDERGARTEN')}
        </button>

        <div ref={dropdownRef} className="relative">
          <button
            ref={triggerRef}
            type="button"
            aria-pressed={isPrimary}
            aria-expanded={menuOpen}
            aria-controls="create-grade-primary-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className={optionClass(isPrimary || menuOpen)}
          >
            {primaryLabel}
            <Icon
              name="chevronDown"
              className={`h-4 w-4 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {menuOpen ? (
            <div
              id="create-grade-primary-menu"
              role="group"
              aria-label={text.gradePrimaryMenuLabel}
              className="absolute left-0 top-full z-30 mt-2 min-w-44 rounded-2xl border-2 border-line bg-surface p-1.5 shadow-card"
            >
              {PRIMARY_GRADES.map((value) => {
                const selected = gradeLevel === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => pickPrimaryGrade(value)}
                    className={[
                      'flex min-h-10 w-full items-center justify-between rounded-xl px-3.5 py-2 text-left text-sm font-bold transition',
                      selected
                        ? 'bg-brand-soft text-brand-strong'
                        : 'text-ink hover:bg-paper',
                    ].join(' ')}
                  >
                    <span>{gradeLevelLabel(value)}</span>
                    {selected ? <Icon name="check" className="h-4 w-4 shrink-0" /> : null}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
      </Row>
    </div>
  )
}

function Row({ id, label, guess, children }: { id: string; label: string; guess?: boolean; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="flex flex-wrap items-center gap-x-3 text-base font-bold text-ink">
        {label}
        {guess ? (
          <span className="flex items-center gap-1 text-sm font-medium text-brand-strong">
            <Icon name="sparkles" className="h-4 w-4" />
            {viText.generator.aiGuessTag}
          </span>
        ) : null}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
