import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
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
import { useAuth } from '../hooks/useAuth'
import { useSavedSuggestions, useTeacherProfile, useTeacherProfileActions } from '../hooks/useTeacherProfile'
import { parseApiError } from '../utils/apiError'
import { initialOf } from '../utils/initials'
import { AVATAR_FILE_TYPES, prepareTeacherAvatar } from '../utils/teacherAvatar'
import { ClassroomsSection } from './ClassroomsPage'

const saveFailure = 'Hệ thống chưa lưu được hồ sơ. Bạn hãy thử lại một lần nữa.'
const tabs = [
  ['personal', 'Thông tin cá nhân'],
  ['teaching', 'Thông tin giảng dạy'],
  ['classes', 'Lớp học'],
  ['topics', 'Chủ đề đã lưu'],
] as const
type ProfileTab = typeof tabs[number][0]

function ProfilePanel({ tab, activeTab, children }: { tab: ProfileTab; activeTab: ProfileTab; children: ReactNode }) {
  return (
    <div id={'profile-panel-' + tab} role="tabpanel" aria-labelledby={'profile-tab-' + tab}
      hidden={activeTab !== tab} tabIndex={0}>
      {children}
    </div>
  )
}

const genderChoices = [
  ['MALE', 'Nam'],
  ['FEMALE', 'Nữ'],
] as const

const choices = [
  { field: 'subject', label: 'Môn đang dạy', hint: 'Điền sẵn khi bạn tạo trò chơi mới.', options: SUBJECT_VALUES.map((value) => [value, subjectLabel(value)]) },
  { field: 'gradeLevel', label: 'Khối đang dạy', hint: 'Điền sẵn khi bạn tạo trò chơi mới.', options: GRADE_LEVEL_VALUES.map((value) => [value, gradeLevelLabel(value)]) },
  { field: 'voice', label: 'Giọng đọc mặc định', hint: 'Giọng đọc câu hỏi cho bé nghe. Được chọn sẵn khi bạn tạo hoặc tạo lại trò chơi, lúc đó vẫn đổi được.', options: viText.generator.voiceGenders },
] as const

function messageOf(error: unknown, fallback: string) {
  const parsed = parseApiError(error, fallback)
  return parsed.code === 'UNSAFE_CONTENT' ? viText.classrooms.unsafe : parsed.message
}

export default function TeacherProfilePage() {
  usePageTitle('Hồ sơ của tôi')
  const location = useLocation()
  const query = useTeacherProfile()
  const [message, setMessage] = useState('')
  const tabFromUrl = new URLSearchParams(location.search).get('tab') === 'teaching' ? 'teaching' : null
  const [selectedTab, setSelectedTab] = useState<{ search: string; tab: ProfileTab }>({
    search: location.search,
    tab: tabFromUrl ?? 'personal',
  })
  const activeTab: ProfileTab = selectedTab.search === location.search
    ? selectedTab.tab
    : (tabFromUrl ?? selectedTab.tab)
  const setActiveTab = (tab: ProfileTab) => setSelectedTab({ search: location.search, tab })
  const accountPanel = activeTab === 'personal' || activeTab === 'teaching'

  // Khi mở lối tắt "Giọng đọc mặc định" từ menu Cài đặt (?tab=teaching#teacher-profile-voice), đưa tiêu điểm thẳng tới ô chọn giọng.
  useEffect(() => {
    if (location.hash !== '#teacher-profile-voice' || !query.data) return
    const target = document.getElementById('teacher-profile-voice')
    target?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    target?.focus()
  }, [location.hash, query.data])

  const moveTab = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const positions: Record<string, number | undefined> = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }
    const next = positions[event.key]
    if (next === undefined) return
    event.preventDefault()
    const tab = tabs[next][0]
    setActiveTab(tab)
    document.getElementById('profile-tab-' + tab)?.focus()
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <h1 className="font-display text-3xl font-extrabold">Hồ sơ của tôi</h1>
      <div role="tablist" aria-label="Hồ sơ của tôi"
        className="grid grid-cols-2 gap-1 rounded-xl border border-line/60 bg-surface p-1 sm:grid-cols-4">
        {tabs.map(([tab, label], index) => (
          <button key={tab} id={'profile-tab-' + tab} type="button" role="tab"
            aria-selected={activeTab === tab} aria-controls={'profile-panel-' + tab}
            tabIndex={activeTab === tab ? 0 : -1}
            className={'min-h-11 rounded-lg px-2 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 '
              + (activeTab === tab ? 'bg-ink text-white' : 'text-ink-soft hover:bg-line/20')}
            onClick={() => setActiveTab(tab)} onKeyDown={(event) => moveTab(event, index)}>
            {label}
          </button>
        ))}
      </div>
      {accountPanel && query.isPending ? <LoadingSpinner label="Đang tải hồ sơ" /> : null}
      {accountPanel && query.isError ? (
        <ErrorNotice message="Chưa tải được hồ sơ."
          action={<Button variant="secondary" onClick={() => query.refetch()}>Thử lại</Button>} />
      ) : null}
      {query.data ? (
        <ProfileForm profile={query.data} activeTab={activeTab} onTabChange={setActiveTab} onMessage={setMessage} />
      ) : (
        <>
          <ProfilePanel tab="personal" activeTab={activeTab}>{null}</ProfilePanel>
          <ProfilePanel tab="teaching" activeTab={activeTab}>{null}</ProfilePanel>
          </>
        )}
        {accountPanel && message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}
      <ProfilePanel tab="classes" activeTab={activeTab}><ClassroomsSection embedded /></ProfilePanel>
      <ProfilePanel tab="topics" activeTab={activeTab}><SuggestionsSection /></ProfilePanel>
    </div>
  )
}

function ProfileForm({ profile, activeTab, onTabChange, onMessage }: {
  profile: TeacherProfile
  activeTab: ProfileTab
  onTabChange: (tab: ProfileTab) => void
  onMessage: (message: string) => void
}) {
  const { user } = useAuth()
  const [draft, setDraft] = useState<Partial<TeacherProfileUpdate>>({})
  const form = { ...profile, ...draft }
  const fullName = form.fullName ?? user?.fullName ?? ''
  const [confirmReset, setConfirmReset] = useState(false)
  const [processingAvatar, setProcessingAvatar] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [nameError, setNameError] = useState('')
  const [focusField, setFocusField] = useState<{ name: string } | null>(null)
  const avatarInput = useRef<HTMLInputElement>(null)
  const { save, reset } = useTeacherProfileActions()
  const error = save.isError ? parseApiError(save.error, saveFailure) : undefined
  const identityError = nameError || error?.fieldErrors.fullName
  const genderError = error?.fieldErrors.gender

  useEffect(() => {
    if (focusField && !save.isPending) document.getElementById('teacher-profile-' + focusField.name)?.focus()
  }, [focusField, save.isPending])

  const revealField = (field: string) => {
    onTabChange(['fullName', 'gender', 'avatar'].includes(field) ? 'personal' : 'teaching')
    setFocusField({ name: field })
  }

  const selectAvatar = async (file: File) => {
    setAvatarError('')
    setProcessingAvatar(true)
    try {
      const avatar = await prepareTeacherAvatar(file)
      setDraft((current) => ({ ...current, avatar }))
      onMessage('')
    } catch (reason) {
      setAvatarError(reason instanceof Error ? reason.message : 'Chưa đọc được ảnh đại diện.')
    } finally {
      setProcessingAvatar(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onMessage('')
    if (draft.fullName != null && !fullName.trim()) {
      setNameError('Nhập họ và tên.')
      revealField('fullName')
      return
    }
    const { school, voice, subject, gradeLevel } = form
    save.mutate({ school, voice, subject, gradeLevel, textbook: profile.textbook,
      fullName: draft.fullName?.trim(), avatar: draft.avatar, gender: draft.gender }, {
      onSuccess: () => {
        setDraft({})
        setFocusField(null)
        onMessage('Đã lưu hồ sơ.')
      },
      onError: (reason) => {
        const field = Object.keys(parseApiError(reason, saveFailure).fieldErrors)[0]
        if (field) revealField(field)
      },
    })
  }

  return (
    <form hidden={activeTab === 'classes' || activeTab === 'topics'} onSubmit={submit} noValidate>
      <fieldset disabled={save.isPending || reset.isPending || processingAvatar} className="space-y-4">
        <ProfilePanel tab="personal" activeTab={activeTab}>
        <Card as="section" aria-labelledby="teacher-personal-title" className="space-y-3">
          <h2 id="teacher-personal-title" className="font-display text-2xl font-extrabold">Thông tin cá nhân</h2>
          <div className="flex flex-wrap items-center gap-4 border-b border-line/60 pb-4">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-line/30 text-xl font-bold">
              {form.avatar ? <img src={form.avatar} alt="Ảnh đại diện" className="size-full object-cover" />
                : <span aria-hidden="true">{initialOf(fullName || user?.email)}</span>}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap gap-2">
                <Button id="teacher-profile-avatar" type="button" variant="secondary" onClick={() => avatarInput.current?.click()}>
                  {processingAvatar ? 'Đang xử lý ảnh…' : form.avatar ? 'Đổi ảnh' : 'Chọn ảnh'}
                </Button>
                {form.avatar ? (
                  <Button type="button" variant="secondary" onClick={() => {
                    setAvatarError('')
                    setDraft((current) => ({ ...current, avatar: '' }))
                  }}>Gỡ ảnh</Button>
                ) : null}
              </div>
              <p className="text-sm text-ink-soft">JPG, PNG hoặc WebP, tối đa 5 MB.</p>
              <input ref={avatarInput} type="file" hidden accept={AVATAR_FILE_TYPES}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void selectAvatar(file)
                }} />
              {avatarError || error?.fieldErrors.avatar ? <ErrorNotice message={avatarError || error?.fieldErrors.avatar || ''} /> : null}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="teacher-profile-fullName" label="Họ và tên" error={identityError}>
              <input id="teacher-profile-fullName" autoComplete="name" value={fullName} maxLength={255}
                className={inputClass(Boolean(identityError))}
                aria-invalid={Boolean(identityError) || undefined}
                aria-describedby={describedBy('teacher-profile-fullName', { error: Boolean(identityError) })}
                onChange={(event) => {
                  setNameError('')
                  setDraft({ ...draft, fullName: event.target.value })
                }} />
            </FormField>
            <FormField id="teacher-profile-email" label="Email đăng nhập">
              <input id="teacher-profile-email" type="email" value={user?.email ?? ''} readOnly className={inputClass(false)} />
            </FormField>
            <fieldset
              id="teacher-profile-gender"
              tabIndex={-1}
              aria-invalid={Boolean(genderError) || undefined}
              aria-describedby={describedBy('teacher-profile-gender', { hint: true, error: Boolean(genderError) })}
            >
              <legend className="text-base font-bold text-ink">Giới tính (không bắt buộc)</legend>
              <p id="teacher-profile-gender-hint" className="mt-1 text-sm text-ink-soft">Dùng để xưng hô trên Trang chủ và khi trò chuyện với trợ lý.</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {genderChoices.map(([value, label]) => (
                  <label
                    key={value}
                    className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border-2 border-line px-4 text-base font-bold has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
                  >
                    <input
                      type="radio"
                      name="teacher-profile-gender"
                      value={value}
                      checked={form.gender === value}
                      onChange={() => setDraft((current) => ({ ...current, gender: value }))}
                      className="accent-brand"
                    />
                    {label}
                  </label>
                ))}
              </div>
              {genderError ? <p id="teacher-profile-gender-error" className="mt-2 text-sm font-semibold text-rose-800">{genderError}</p> : null}
            </fieldset>
          </div>
        </Card>
        </ProfilePanel>
        <ProfilePanel tab="teaching" activeTab={activeTab}>
        <Card as="section" aria-labelledby="teacher-profile-title" className="space-y-3">
          <h2 id="teacher-profile-title" className="font-display text-2xl font-extrabold">Thông tin giảng dạy</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="teacher-profile-school" label="Trường" hint="Chỉ để ghi trong hồ sơ." error={error?.fieldErrors.school}>
              <input id="teacher-profile-school" maxLength={255} value={form.school ?? ''}
                className={inputClass(Boolean(error?.fieldErrors.school))}
                aria-invalid={Boolean(error?.fieldErrors.school) || undefined}
                aria-describedby={describedBy('teacher-profile-school', { hint: true, error: Boolean(error?.fieldErrors.school) })}
                onChange={(event) => setDraft({ ...draft, school: event.target.value })} />
            </FormField>
            {choices.map((choice) => {
              const { field, label, options } = choice
              const hint = choice.hint
              const id = 'teacher-profile-' + field
              const fieldError = error?.fieldErrors[field]
              return (
                <FormField key={field} id={id} label={label} hint={hint} error={fieldError}>
                  <select id={id} value={form[field] ?? ''} className={inputClass(Boolean(fieldError))}
                    aria-invalid={Boolean(fieldError) || undefined} aria-describedby={describedBy(id, { hint: Boolean(hint), error: Boolean(fieldError) })}
                    onChange={(event) => setDraft({ ...draft, [field]: event.target.value || null })}>
                    <option value="">Chưa chọn</option>
                    {options.map(([value, optionLabel]) => <option value={value} key={value}>{optionLabel}</option>)}
                  </select>
                </FormField>
              )
            })}
          </div>
        </Card>
        </ProfilePanel>
        {error ? <ErrorNotice message={error.code === 'UNSAFE_CONTENT' ? viText.classrooms.unsafe : error.message} /> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{save.isPending ? 'Đang lưu…' : 'Lưu hồ sơ'}</Button>
        </div>
        {activeTab === 'teaching' ? (
          <div className="border-t border-line/60 pt-4">
            <Button type="button" variant="secondary" onClick={() => {
              reset.reset()
              setConfirmReset(true)
            }}>Xóa thông tin hồ sơ</Button>
          </div>
        ) : null}
      </fieldset>
      {confirmReset ? (
        <Dialog title="Xóa thông tin hồ sơ?" describedById="teacher-reset-description"
          initialFocusId="keep-teacher-profile" onEscape={() => { if (!reset.isPending) setConfirmReset(false) }}>
          <div className="mt-3 space-y-4">
            <p id="teacher-reset-description" className="rounded-xl border border-amber-200 bg-amber-50 p-3 leading-relaxed">
              Thao tác này xóa ảnh đại diện, giới tính, thiết lập giảng dạy và chủ đề đã lưu.
              Tên trường trở về giá trị lúc đăng ký. Họ tên, tài khoản, các lớp và trò chơi vẫn được giữ lại.
            </p>
            {reset.isError ? <ErrorNotice message={messageOf(reset.error, 'Chưa xóa được hồ sơ.')} /> : null}
            <div className="flex flex-wrap gap-2">
              <Button id="keep-teacher-profile" type="button" variant="secondary" disabled={reset.isPending}
                onClick={() => setConfirmReset(false)}>Giữ hồ sơ</Button>
              <Button type="button" disabled={reset.isPending} className="bg-rose-700! text-white! hover:bg-rose-800!"
                onClick={() => {
                  onMessage('')
                  reset.mutate(undefined, { onSuccess: () => {
                    setDraft({})
                    setNameError('')
                    setAvatarError('')
                    setFocusField(null)
                    setConfirmReset(false)
                    onMessage('Đã xóa thông tin hồ sơ.')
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
  const saveError = remember.isError ? parseApiError(remember.error, 'Chưa lưu được chủ đề.') : undefined

  return (
    <Card as="section" aria-labelledby="teacher-suggestions-title" className="space-y-4">
      <h2 id="teacher-suggestions-title" className="font-display text-2xl font-extrabold">Chủ đề đã lưu</h2>
      <p className="text-sm text-ink-soft">Lưu chủ đề hay dạy để khỏi gõ lại: ở màn Tạo trò chơi, chọn “Dùng chủ đề đã lưu” là chủ đề được điền vào ô Ý tưởng bài học.</p>
      {query.isPending ? <LoadingSpinner label="Đang tải chủ đề" /> : null}
      {query.isError ? <ErrorNotice message="Chưa tải được chủ đề."
        action={<Button variant="secondary" onClick={() => query.refetch()}>Thử lại</Button>} /> : null}
      {query.data?.length === 0 ? <p>Chưa có chủ đề nào được lưu.</p> : null}
      {query.data?.length ? (
        <>
          <ul className="space-y-2">
            {query.data.map(({ id, topic: savedTopic }) => (
              <li key={id} className="flex items-center justify-between gap-3">
                <span className="min-w-0 break-words">{savedTopic}</span>
                <Button variant="secondary" disabled={pending} aria-label={'Xóa chủ đề ' + savedTopic}
                  onClick={() => forget.mutate(id)}>Xóa</Button>
              </li>
            ))}
          </ul>
          {confirmAll ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={pending}
                onClick={() => forget.mutate(null, { onSuccess: () => setConfirmAll(false) })}>Xác nhận xóa tất cả chủ đề</Button>
              <Button variant="secondary" onClick={() => setConfirmAll(false)}>Giữ lại</Button>
            </div>
          ) : <Button variant="secondary" disabled={pending} onClick={() => setConfirmAll(true)}>Xóa tất cả chủ đề</Button>}
        </>
      ) : null}
      {forget.isError ? <ErrorNotice message={messageOf(forget.error, 'Chưa xóa được chủ đề.')} /> : null}
      <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault()
        if (topic.trim()) remember.mutate(topic.trim(), { onSuccess: () => setTopic('') })
      }}>
        <FormField id="teacher-suggestion-topic" label="Chủ đề muốn lưu" hint="Chỉ nhập chủ đề bài học, không nhập thông tin học sinh."
          error={saveError?.fieldErrors.topic}>
          <input id="teacher-suggestion-topic" value={topic} maxLength={200} className={inputClass(Boolean(saveError?.fieldErrors.topic))}
            disabled={pending} aria-invalid={Boolean(saveError?.fieldErrors.topic) || undefined}
            aria-describedby={describedBy('teacher-suggestion-topic', { hint: true, error: Boolean(saveError?.fieldErrors.topic) })}
            onChange={(event) => setTopic(event.target.value)} />
        </FormField>
        <Button type="submit" disabled={pending || !topic.trim()}>Lưu chủ đề</Button>
        {saveError ? <ErrorNotice message={saveError.code === 'UNSAFE_CONTENT' ? viText.classrooms.unsafe : saveError.message} /> : null}
      </form>
    </Card>
  )
}
