import { useState } from 'react'
import { useClassroomStudents, useReplaceClassroomStudents } from '../../hooks/useClassrooms'
import { parseApiError } from '../../utils/apiError'
import Button from '../Button'
import ErrorNotice from '../ui/ErrorNotice'

const MAX_STUDENTS = 200

/** Mỗi dòng một tên. Tên trùng với tên cũ giữ nguyên studentId để kết quả các lần chơi vẫn nối với em đó. */
export default function RosterEditor({ classroomId, className }: { classroomId: string; className: string }) {
  const query = useClassroomStudents(classroomId)
  const save = useReplaceClassroomStudents(classroomId)
  const [draft, setDraft] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const stored = query.data?.map((student) => student.displayName).join('\n') ?? ''
  const value = draft ?? stored
  const lines = value.split('\n').map((line) => line.trim()).filter(Boolean)
  const tooMany = lines.length > MAX_STUDENTS

  const submit = () => {
    const idByName = new Map(query.data?.map((student) => [student.displayName.toLowerCase(), student.studentId]))
    const students = lines.map((displayName) => ({ studentId: idByName.get(displayName.toLowerCase()), displayName }))
    setSaved(false)
    save.mutate(students, { onSuccess: () => { setDraft(null); setSaved(true) } })
  }
  const error = save.isError ? parseApiError(save.error, 'Chưa lưu được danh sách. Cô thử lại nhé.') : null

  return (
    <div className="space-y-2 border-t border-line pt-2">
      <label htmlFor={'roster-' + classroomId} className="text-sm font-bold">{'Danh sách học sinh lớp ' + className}</label>
      <p id={'roster-hint-' + classroomId} className="text-sm text-ink-soft">
        Mỗi dòng một em, ghi tên gọi ở lớp hoặc mã số (tối đa 30 ký tự), không ghi họ tên đầy đủ. Học sinh sẽ chọn tên mình khi vào phòng chơi của lớp này.
      </p>
      <textarea id={'roster-' + classroomId} rows={6} value={value} disabled={query.isPending || save.isPending}
        aria-describedby={'roster-hint-' + classroomId} className="w-full rounded-xl border border-line p-2"
        onChange={(event) => { setDraft(event.target.value); setSaved(false) }} />
      <p className="text-sm text-ink-soft">{lines.length} / {MAX_STUDENTS} học sinh</p>
      {query.isError ? <ErrorNotice message="Chưa tải được danh sách học sinh." /> : null}
      {error ? <ErrorNotice message={error.code === 'UNSAFE_CONTENT' ? 'Có tên chưa phù hợp, cô đổi lại giúp em nhé.' : error.message} /> : null}
      {saved ? <p role="status">Đã lưu danh sách học sinh.</p> : null}
      <Button variant="secondary" disabled={draft === null || tooMany || save.isPending || query.isPending} onClick={submit}>
        {save.isPending ? 'Đang lưu...' : 'Lưu danh sách'}
      </Button>
    </div>
  )
}
