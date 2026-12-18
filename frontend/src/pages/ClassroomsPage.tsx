import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import Button from '../components/Button'
import RosterEditor from '../components/classrooms/RosterEditor'
import LoadingSpinner from '../components/LoadingSpinner'
import Card from '../components/ui/Card'
import Dialog from '../components/ui/Dialog'
import ErrorNotice from '../components/ui/ErrorNotice'
import FormField from '../components/ui/FormField'
import Icon from '../components/ui/Icon'
import { describedBy, inputClass, textareaClass } from '../components/ui/formStyles'
import { GRADE_LEVEL_VALUES, gradeLevelLabel } from '../constants/labels'
import { viText } from '../constants/viText'
import { useClassroomActions, useClassrooms } from '../hooks/useClassrooms'
import { usePageTitle } from '../hooks/usePageTitle'
import type { Classroom } from '../types/classroom.types'
import { parseApiError } from '../utils/apiError'

const text = viText.classrooms
const EMPTY_FORM = {
  className: '', schoolYear: '', schoolName: '', gradeLevel: '', studentCount: '',
  knowledgeScope: '', characteristics: '', favoriteTopics: '',
}
const optionalTextFields = [
  ['schoolYear', text.yearLabel, text.yearHint, 20],
  ['schoolName', text.schoolLabel, undefined, 100],
] as const
const learningFields = [
  ['knowledgeScope', 'Phạm vi kiến thức đã học'],
  ['characteristics', 'Đặc điểm chung của lớp'],
  ['favoriteTopics', 'Chủ đề yêu thích của lớp'],
] as const

const notebookColors: Record<string, string> = {
  KINDERGARTEN: 'bg-violet-100 text-violet-700',
  GRADE_1: 'bg-emerald-100 text-emerald-700',
  GRADE_2: 'bg-sky-100 text-sky-700',
  GRADE_3: 'bg-amber-100 text-amber-700',
  GRADE_4: 'bg-rose-100 text-rose-700',
  GRADE_5: 'bg-indigo-100 text-indigo-700',
}

export default function ClassroomsPage() {
  usePageTitle(text.title)

  return <ClassroomsSection />
}

export function ClassroomsSection({ embedded = false }: { embedded?: boolean }) {
  const Heading = embedded ? 'h2' : 'h1'
  const ClassHeading = embedded ? 'h3' : 'h2'
  const query = useClassrooms()
  const { create, update, remove } = useClassroomActions()
  const [form, setForm] = useState(EMPTY_FORM)
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [nameError, setNameError] = useState('')
  const [countError, setCountError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [rosterId, setRosterId] = useState<string | null>(null)
  const optionalDetails = useRef<HTMLDetailsElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const countInput = useRef<HTMLInputElement>(null)
  const savedStatus = useRef<HTMLParagraphElement>(null)
  const action = editId ? update : create
  const saveError = action.isError ? parseApiError(action.error, text.addError) : undefined

  useEffect(() => {
    if (savedMessage) savedStatus.current?.focus()
  }, [savedMessage])

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setEditId(null)
    setNameError('')
    setCountError('')
    if (optionalDetails.current) optionalDetails.current.open = false
    create.reset()
    update.reset()
  }

  const editClassroom = (classroom: Classroom) => {
    resetForm()
    setSavedMessage('')
    setEditId(classroom.classroomId)
    setFormOpen(true)
    const profile = classroom.learningProfile
    setForm({
      className: classroom.className,
      schoolYear: classroom.schoolYear ?? '',
      schoolName: classroom.schoolName ?? '',
      gradeLevel: profile?.gradeLevel ?? '',
      studentCount: profile?.studentCount?.toString() ?? '',
      knowledgeScope: profile?.knowledgeScope ?? '',
      characteristics: profile?.characteristics ?? '',
      favoriteTopics: profile?.favoriteTopics ?? '',
    })
  }

  const addClassroom = () => {
    resetForm()
    setSavedMessage('')
    setFormOpen(true)
  }

  const closeForm = () => {
    if (!action.isPending) {
      setFormOpen(false)
      resetForm()
    }
  }

  const setField = (key: keyof typeof EMPTY_FORM, value: string) => setForm((previous) => ({ ...previous, [key]: value }))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setSavedMessage('')
    const { className, schoolYear, schoolName, studentCount, ...fields } = form
    const count = studentCount === '' ? null : Number(studentCount)
    const countInvalid = count !== null && (!Number.isInteger(count) || count < 1 || count > 200)
    const missingName = !className.trim()
    setNameError(missingName ? text.nameRequired : '')
    setCountError(countInvalid ? 'Sĩ số phải từ 1 đến 200.' : '')
    if (countInvalid && optionalDetails.current) optionalDetails.current.open = true
    if (missingName || countInvalid) {
      if (missingName) nameInput.current?.focus()
      else countInput.current?.focus()
      return
    }

    const includeProfile = editId !== null || count !== null || Object.values(fields).some(Boolean)
    const input = {
      className, schoolYear, schoolName,
      ...(includeProfile ? { learningProfile: { ...fields, gradeLevel: fields.gradeLevel || null, studentCount: count } } : {}),
    }
    const onSuccess = () => {
      setFormOpen(false)
      resetForm()
      setSavedMessage('Đã lưu lớp học.')
    }
    const onError = (error: unknown) => {
      const { code, fieldErrors } = parseApiError(error, text.addError)
      const hasOptionalError = Object.keys(fieldErrors).some(
        (key) => key === 'schoolYear' || key === 'schoolName' || key.startsWith('learningProfile.'),
      )
      // Lỗi kiểm duyệt dùng thông báo chung nên cần hiện lại các ô chữ đã điền để cô tự kiểm tra.
      const unsafeOptionalText = code === 'UNSAFE_CONTENT' &&
        [...optionalTextFields, ...learningFields].some(([key]) => form[key].trim())
      if ((hasOptionalError || unsafeOptionalText) && optionalDetails.current) optionalDetails.current.open = true
    }
    if (editId) update.mutate({ classroomId: editId, input }, { onSuccess, onError })
    else create.mutate(input, { onSuccess, onError })
  }

  const fieldError = (key: string) => saveError?.fieldErrors[key]
  const classNameError = nameError || fieldError('className')
  const gradeError = fieldError('learningProfile.gradeLevel')
  const studentCountError = countError || fieldError('learningProfile.studentCount')

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Heading className="font-display text-3xl font-extrabold">{text.title}</Heading>
        {query.data?.length !== 0 ? (
          <Button type="button" className="gap-2" aria-haspopup="dialog" onClick={addClassroom}>
            <Icon name="plus" />{text.add}
          </Button>
        ) : null}
      </header>
      {savedMessage ? <p ref={savedStatus} role="status" tabIndex={-1} className="font-semibold text-brand-strong">{savedMessage}</p> : null}

      {formOpen ? (
        <Dialog title={editId ? 'Sửa lớp học' : text.formTitle} initialFocusId="classroom-className" onEscape={closeForm} wide>
          <form onSubmit={submit} noValidate className="mt-3 space-y-4">
            <fieldset disabled={action.isPending} className="space-y-4">
              <div className="sm:max-w-lg">
                <FormField id="classroom-className" label={text.nameLabel} hint={text.nameHint} error={classNameError} required>
                  <input id="classroom-className" ref={nameInput} required value={form.className} maxLength={100}
                    aria-invalid={Boolean(classNameError) || undefined}
                    aria-describedby={describedBy('classroom-className', { hint: true, error: Boolean(classNameError) })}
                    className={inputClass(Boolean(classNameError))} onChange={(event) => setField('className', event.target.value)} />
                </FormField>
              </div>
              <div className={editId ? 'grid grid-cols-2 gap-2 sm:max-w-xs' : 'flex flex-wrap gap-2'}>
                <Button type="submit">{action.isPending ? 'Đang lưu...' : editId ? 'Lưu lớp' : text.add}</Button>
                <Button type="button" variant="secondary" onClick={closeForm}>{editId ? 'Hủy sửa' : 'Hủy'}</Button>
              </div>
              {saveError ? <ErrorNotice message={saveError.code === 'UNSAFE_CONTENT' ? text.unsafe : saveError.message} /> : null}
              <details ref={optionalDetails} className="group rounded-2xl border border-line bg-paper/60 px-3 sm:px-4">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl font-bold [&::-webkit-details-marker]:hidden">
                  <span>{text.optionalTitle}</span>
                  <Icon name="chevronDown" className="h-5 w-5 shrink-0 text-brand-strong transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="space-y-4 border-t border-line py-4">
                  <div className="grid items-start gap-4 sm:grid-cols-2">
                    {optionalTextFields.map(([key, label, hint, maxLength]) => {
                      const id = 'classroom-' + key
                      const error = fieldError(key)

                      return (
                        <FormField key={key} id={id} label={label} hint={hint} hintAfterInput error={error}>
                          <input id={id} value={form[key]} maxLength={maxLength}
                            aria-invalid={Boolean(error) || undefined} aria-describedby={describedBy(id, { hint: Boolean(hint), error: Boolean(error) })}
                            className={inputClass(Boolean(error))} onChange={(event) => setField(key, event.target.value)} />
                        </FormField>
                      )
                    })}
                    <FormField id="classroom-grade" label="Khối lớp" error={gradeError}>
                      <select id="classroom-grade" className={inputClass(Boolean(gradeError))} value={form.gradeLevel}
                        aria-invalid={Boolean(gradeError) || undefined} aria-describedby={describedBy('classroom-grade', { error: Boolean(gradeError) })}
                        onChange={(event) => setField('gradeLevel', event.target.value)}>
                        <option value="">Chưa chọn</option>
                        {GRADE_LEVEL_VALUES.map((grade) => <option value={grade} key={grade}>{gradeLevelLabel(grade)}</option>)}
                      </select>
                    </FormField>
                    <FormField id="classroom-count" label="Sĩ số" error={studentCountError}>
                      <input id="classroom-count" ref={countInput} type="number" min={1} max={200} value={form.studentCount}
                        aria-invalid={Boolean(studentCountError) || undefined} aria-describedby={describedBy('classroom-count', { error: Boolean(studentCountError) })}
                        className={inputClass(Boolean(studentCountError))} onChange={(event) => setField('studentCount', event.target.value)} />
                    </FormField>
                  </div>
                  <div className="grid gap-4 lg:grid-cols-3">
                    {learningFields.map(([key, label]) => {
                      const id = 'classroom-' + key
                      const error = fieldError('learningProfile.' + key)

                      return (
                        <FormField key={key} id={id} label={label} error={error}>
                          <textarea id={id} rows={2} maxLength={250} value={form[key]}
                            aria-invalid={Boolean(error) || undefined} aria-describedby={describedBy(id, { error: Boolean(error) })}
                            className={textareaClass(Boolean(error))} onChange={(event) => setField(key, event.target.value)} />
                        </FormField>
                      )
                    })}
                  </div>
                </div>
              </details>
            </fieldset>
          </form>
        </Dialog>
      ) : null}

      {query.isPending ? <div role="status" className="py-6"><LoadingSpinner label={text.loadingLabel} /></div> : null}
      {query.isError ? (
        <ErrorNotice title={text.errorTitle} message={parseApiError(query.error, text.errorFallback).message}
          action={<Button variant="secondary" onClick={() => query.refetch()}>{text.retry}</Button>} />
      ) : null}
      {query.data?.length === 0 ? (
        <Card className="border-2 border-dashed border-line text-center shadow-none sm:py-10">
          <p className="font-display text-xl font-extrabold">{text.emptyTitle}</p>
          <Button type="button" className="mt-4 gap-2" aria-haspopup="dialog" onClick={addClassroom}>
            <Icon name="plus" />Thêm lớp đầu tiên
          </Button>
        </Card>
      ) : null}
      {query.data?.length ? (
        <ul aria-label={text.listLabel} className="grid items-start gap-4 md:grid-cols-2">
          {query.data.map((classroom) => {
            const { classroomId, className, schoolYear, schoolName, learningProfile } = classroom
            const grade = learningProfile?.gradeLevel
            const learningSummary = [
              grade && gradeLevelLabel(grade),
              learningProfile?.studentCount && learningProfile.studentCount + ' học sinh',
            ].filter(Boolean).join(' · ')
            const schoolSummary = [schoolYear, schoolName].filter(Boolean).join(' · ')
            return (
              <li key={classroomId} className="min-w-0">
                <Card padding="none" className="relative flex flex-col">
                  <div className={`relative flex min-h-12 items-center gap-3 rounded-t-card px-4 ${(grade && notebookColors[grade]) || 'bg-orange-50 text-orange-700'}`}>
                    <span aria-hidden="true" className="absolute inset-y-0 left-6 border-l-2 border-current opacity-25" />
                    <span aria-hidden="true" className="ml-5 flex gap-3 opacity-40">
                      {[0, 1, 2, 3, 4].map((dot) => <span key={dot} className="size-1.5 rounded-full bg-current" />)}
                    </span>
                    <details name="classroom-actions" className="relative ml-auto text-ink">
                      <summary
                        aria-label={`Thao tác khác cho ${className}`}
                        className="grid size-11 cursor-pointer list-none place-items-center rounded-xl text-2xl leading-none hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
                      >
                        <span aria-hidden="true">⋯</span>
                      </summary>
                      <div className="absolute right-0 top-full z-10 min-w-36 rounded-xl border border-line bg-surface p-1.5 shadow-card">
                        <Button type="button" variant="ghost" fullWidth aria-label={'Sửa lớp ' + className}
                          disabled={action.isPending || remove.isPending} onClick={() => editClassroom(classroom)}>Sửa lớp</Button>
                        <Button type="button" variant="ghost" fullWidth className="text-rose-800" aria-label={text.remove(className)}
                          disabled={action.isPending || remove.isPending} onClick={(event) => {
                            const menu = event.currentTarget.closest('details')
                            if (menu) menu.open = false
                            setConfirmingId(classroomId)
                          }}>Xóa lớp</Button>
                      </div>
                    </details>
                  </div>
                  <div className="flex flex-col gap-3 p-4 sm:p-5">
                    <ClassHeading className="break-words font-display text-2xl font-extrabold">{className}</ClassHeading>
                    {learningSummary ? <p className="text-base font-semibold text-ink-soft">{learningSummary}</p> : null}
                    {schoolSummary ? <p className="break-words text-sm text-ink-soft">{schoolSummary}</p> : null}
                    {confirmingId === classroomId ? (
                      <div className="space-y-2">
                        <p className="text-sm font-semibold text-ink-soft">{text.removeNote}</p>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="secondary" disabled={remove.isPending || action.isPending}
                            onClick={() => remove.mutate(classroomId, {
                              onSuccess: () => { if (rosterId === classroomId) setRosterId(null) },
                              onSettled: () => setConfirmingId(null),
                            })}>{text.confirmRemove}</Button>
                          <Button variant="secondary" onClick={() => setConfirmingId(null)}>{text.cancelRemove}</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" aria-label={'Danh sách học sinh lớp ' + className} aria-expanded={rosterId === classroomId}
                          onClick={() => setRosterId(rosterId === classroomId ? null : classroomId)}>Danh sách học sinh</Button>
                      </div>
                    )}
                    {rosterId === classroomId ? <RosterEditor classroomId={classroomId} className={className} /> : null}
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      ) : null}
      {remove.isError ? <ErrorNotice message={text.removeError} /> : null}
    </section>
  )
}
