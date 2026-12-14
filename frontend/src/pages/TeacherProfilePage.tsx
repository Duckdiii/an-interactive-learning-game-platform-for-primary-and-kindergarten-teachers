import { useState } from 'react'
import type { FormEvent } from 'react'
import type { TeacherProfile, TeacherProfileUpdate } from '../api/teacherProfileApi'
import Button from '../components/Button'
import LoadingSpinner from '../components/LoadingSpinner'
import Card from '../components/ui/Card'
import Dialog from '../components/ui/Dialog'
import ErrorNotice from '../components/ui/ErrorNotice'
import FormField from '../components/ui/FormField'
import { describedBy, inputClass } from '../components/ui/formStyles'
import { GRADE_LEVEL_VALUES, SUBJECT_VALUES, gradeLevelLabel, subjectLabel } from '../constants/labels'
import { viText } from '../constants/viText'
import { usePageTitle } from '../hooks/usePageTitle'
import { useSavedSuggestions, useTeacherProfile, useTeacherProfileActions } from '../hooks/useTeacherProfile'
import { parseApiError } from '../utils/apiError'
import { ClassroomsSection } from './ClassroomsPage'

const saveFailure = 'Hệ thống chưa lưu được hồ sơ. Bạn hãy thử lại một lần nữa.'
const genderChoices = [
  ['UNSPECIFIED', 'Chưa chọn'],
  ['MALE', 'Nam'],
  ['FEMALE', 'Nữ'],
  ['OTHER', 'Khác'],
  ['PREFER_NOT_TO_SAY', 'Không muốn trả lời'],
] as const

const choices = [
  { field: 'subject', label: 'Môn đang dạy', options: SUBJECT_VALUES.map((value) => [value, subjectLabel(value)]) },
  { field: 'gradeLevel', label: 'Khối đang dạy', options: GRADE_LEVEL_VALUES.map((value) => [value, gradeLevelLabel(value)]) },
  { field: 'voice', label: 'Giọng đọc mặc định', hint: 'Dùng cho lời đọc trong trò chơi mới. Có thể đổi khi tạo từng trò chơi.', options: viText.generator.voiceGenders },
] as const

function messageOf(error: unknown, fallback: string) {
  const parsed = parseApiError(error, fallback)
  return parsed.code === 'UNSAFE_CONTENT' ? viText.classrooms.unsafe : parsed.message
}

export default function TeacherProfilePage() {
  usePageTitle('Hồ sơ của tôi')
  const query = useTeacherProfile()
  const [message, setMessage] = useState('')

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-extrabold">Hồ sơ của tôi</h1>
      {query.isPending ? <LoadingSpinner label="Đang tải hồ sơ" /> : null}
      {query.isError ? (
        <ErrorNotice message="Chưa tải được hồ sơ."
          action={<Button variant="secondary" onClick={() => query.refetch()}>Thử lại</Button>} />
      ) : null}
      {query.data ? <ProfileForm profile={query.data} onMessage={setMessage} /> : null}
      {message ? <p role="status">{message}</p> : null}
      <ClassroomsSection embedded />
      <SuggestionsSection />
    </div>
  )
}

function ProfileForm({ profile, onMessage }: { profile: TeacherProfile; onMessage: (message: string) => void }) {
  const [draft, setDraft] = useState<Omit<TeacherProfile, 'gender'> | null>(null)
  const { gender: savedGender, ...savedTeachingProfile } = profile
  const form = draft ?? savedTeachingProfile
  const [gender, setGender] = useState<TeacherProfileUpdate['gender']>()
  const [confirmReset, setConfirmReset] = useState(false)
  const { save, reset } = useTeacherProfileActions()
  const error = save.isError ? parseApiError(save.error, saveFailure) : undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onMessage('')
    const savedFields = { ...form, textbook: profile.textbook }
    save.mutate(gender === undefined ? savedFields : { ...savedFields, gender }, { onSuccess: () => {
      setDraft(null)
      setGender(undefined)
      onMessage('Đã lưu hồ sơ.')
    } })
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={save.isPending || reset.isPending} className="space-y-4">
        <Card as="section" aria-labelledby="teacher-personal-title" className="space-y-3">
          <h2 id="teacher-personal-title" className="font-display text-2xl font-extrabold">Thông tin cá nhân</h2>
          <FormField id="teacher-profile-gender" label="Giới tính (không bắt buộc)"
            hint="Dùng để xưng hô trên Trang chủ. Chọn “Chưa chọn” để bỏ giới tính đã lưu."
            error={error?.fieldErrors.gender}>
            <select id="teacher-profile-gender" className={inputClass(Boolean(error?.fieldErrors.gender))}
              value={gender ?? savedGender ?? 'UNSPECIFIED'}
              aria-invalid={Boolean(error?.fieldErrors.gender) || undefined}
              aria-describedby={describedBy('teacher-profile-gender', { hint: true, error: Boolean(error?.fieldErrors.gender) })}
              onChange={(event) => {
                const selected = genderChoices.find(([value]) => value === event.target.value)
                if (selected) setGender(selected[0])
              }}>
              {genderChoices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </FormField>
        </Card>
        <Card as="section" aria-labelledby="teacher-profile-title" className="space-y-3">
          <h2 id="teacher-profile-title" className="font-display text-2xl font-extrabold">Thông tin giảng dạy</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="teacher-profile-school" label="Trường" error={error?.fieldErrors.school}>
              <input id="teacher-profile-school" maxLength={255} value={form.school ?? ''}
                className={inputClass(Boolean(error?.fieldErrors.school))}
                aria-invalid={Boolean(error?.fieldErrors.school) || undefined}
                aria-describedby={describedBy('teacher-profile-school', { error: Boolean(error?.fieldErrors.school) })}
                onChange={(event) => setDraft({ ...form, school: event.target.value })} />
            </FormField>
            {choices.map((choice) => {
              const { field, label, options } = choice
              const hint = 'hint' in choice ? choice.hint : undefined
              const id = 'teacher-profile-' + field
              const fieldError = error?.fieldErrors[field]
              return (
                <FormField key={field} id={id} label={label} hint={hint} error={fieldError}>
                  <select id={id} value={form[field] ?? ''} className={inputClass(Boolean(fieldError))}
                    aria-invalid={Boolean(fieldError) || undefined} aria-describedby={describedBy(id, { hint: Boolean(hint), error: Boolean(fieldError) })}
                    onChange={(event) => setDraft({ ...form, [field]: event.target.value || null })}>
                    <option value="">Chưa chọn</option>
                    {options.map(([value, optionLabel]) => <option value={value} key={value}>{optionLabel}</option>)}
                  </select>
                </FormField>
              )
            })}
          </div>
        </Card>
        {error ? <ErrorNotice message={error.code === 'UNSAFE_CONTENT' ? viText.classrooms.unsafe : error.message} /> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Lưu hồ sơ</Button>
          <Button type="button" variant="secondary" onClick={() => {
            reset.reset()
            setConfirmReset(true)
          }}>Xóa hồ sơ</Button>
        </div>
      </fieldset>
      {confirmReset ? (
        <Dialog title="Xóa thông tin hồ sơ?" describedById="teacher-reset-description"
          initialFocusId="keep-teacher-profile" onEscape={() => { if (!reset.isPending) setConfirmReset(false) }}>
          <div className="mt-3 space-y-4">
            <p id="teacher-reset-description" className="rounded-xl border border-amber-200 bg-amber-50 p-3 leading-relaxed">
              Thao tác này xóa giới tính, thiết lập giảng dạy và chủ đề đã lưu. Tên trường trở về giá trị lúc đăng ký.
              Tài khoản, các lớp và trò chơi vẫn được giữ lại.
            </p>
            {reset.isError ? <ErrorNotice message={messageOf(reset.error, 'Chưa xóa được hồ sơ.')} /> : null}
            <div className="flex flex-wrap gap-2">
              <Button id="keep-teacher-profile" type="button" variant="secondary" disabled={reset.isPending}
                onClick={() => setConfirmReset(false)}>Giữ hồ sơ</Button>
              <Button type="button" disabled={reset.isPending} className="bg-rose-700! text-white! hover:bg-rose-800!"
                onClick={() => {
                  onMessage('')
                  reset.mutate(undefined, { onSuccess: () => {
                    setDraft(null)
                    setGender(undefined)
                    setConfirmReset(false)
                    onMessage('Đã xóa hồ sơ giảng dạy.')
                  } })
                }}>{reset.isPending ? 'Đang xóa…' : 'Xác nhận xóa hồ sơ'}</Button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </form>
  )
}

function SuggestionsSection() {
  const query = useSavedSuggestions()
  const { remember, forget } = useTeacherProfileActions()
  const [topic, setTopic] = useState('')
  const [confirmAll, setConfirmAll] = useState(false)
  const pending = remember.isPending || forget.isPending
  const saveError = remember.isError ? parseApiError(remember.error, 'Chưa ghi nhớ được gợi ý.') : undefined

  return (
    <Card as="section" aria-labelledby="teacher-suggestions-title" className="space-y-4">
      <h2 id="teacher-suggestions-title" className="font-display text-2xl font-extrabold">Chủ đề đã lưu</h2>
      <p className="text-sm text-ink-soft">Chọn “Dùng chủ đề đã lưu” ở màn Tạo trò chơi để chèn chủ đề vào ô Ý tưởng bài học.</p>
      {query.isPending ? <LoadingSpinner label="Đang tải gợi ý" /> : null}
      {query.isError ? <ErrorNotice message="Chưa tải được gợi ý."
        action={<Button variant="secondary" onClick={() => query.refetch()}>Thử lại</Button>} /> : null}
      {query.data?.length === 0 ? <p>Chưa có chủ đề nào được ghi nhớ.</p> : null}
      {query.data?.length ? (
        <>
          <ul className="space-y-2">
            {query.data.map(({ id, topic: savedTopic }) => (
              <li key={id} className="flex items-center justify-between gap-3">
                <span className="min-w-0 break-words">{savedTopic}</span>
                <Button variant="secondary" disabled={pending} aria-label={'Xóa gợi ý ' + savedTopic}
                  onClick={() => forget.mutate(id)}>Xóa</Button>
              </li>
            ))}
          </ul>
          {confirmAll ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={pending}
                onClick={() => forget.mutate(null, { onSuccess: () => setConfirmAll(false) })}>Xác nhận xóa tất cả gợi ý</Button>
              <Button variant="secondary" onClick={() => setConfirmAll(false)}>Giữ gợi ý</Button>
            </div>
          ) : <Button variant="secondary" disabled={pending} onClick={() => setConfirmAll(true)}>Xóa tất cả gợi ý</Button>}
        </>
      ) : null}
      {forget.isError ? <ErrorNotice message={messageOf(forget.error, 'Chưa xóa được gợi ý.')} /> : null}
      <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault()
        if (topic.trim()) remember.mutate(topic.trim(), { onSuccess: () => setTopic('') })
      }}>
        <FormField id="teacher-suggestion-topic" label="Chủ đề muốn ghi nhớ" hint="Chỉ nhập chủ đề bài học, không nhập thông tin học sinh."
          error={saveError?.fieldErrors.topic}>
          <input id="teacher-suggestion-topic" value={topic} maxLength={200} className={inputClass(Boolean(saveError?.fieldErrors.topic))}
            disabled={pending} aria-invalid={Boolean(saveError?.fieldErrors.topic) || undefined}
            aria-describedby={describedBy('teacher-suggestion-topic', { hint: true, error: Boolean(saveError?.fieldErrors.topic) })}
            onChange={(event) => setTopic(event.target.value)} />
        </FormField>
        <Button type="submit" disabled={pending || !topic.trim()}>Ghi nhớ chủ đề</Button>
        {saveError ? <ErrorNotice message={saveError.code === 'UNSAFE_CONTENT' ? viText.classrooms.unsafe : saveError.message} /> : null}
      </form>
    </Card>
  )
}
