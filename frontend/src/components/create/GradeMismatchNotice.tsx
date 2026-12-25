import { useAddressed } from '../../hooks/useAddressed'
import { gradeLevelLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import Button from '../Button'

const sectionText = viText.chat.gradeMismatch

interface GradeMismatchNoticeProps {
  /** Lớp cô nhắc trong ý tưởng (rỗng nếu không nhắc). */
  ideaGrade: string
  /** Lớp đang dùng để đối chiếu chương trình. */
  currentGrade: string
  onUseIdeaGrade: () => void
}

/** Nhắc khi ý tưởng ghi một lớp mà bài đang đặt cho lớp khác: chương trình tra theo lớp đang đặt nên dễ báo "không có căn cứ". */
export default function GradeMismatchNotice({ ideaGrade, currentGrade, onUseIdeaGrade }: GradeMismatchNoticeProps) {
  const text = useAddressed(sectionText)
  if (!ideaGrade || !currentGrade || ideaGrade === currentGrade) return null
  const idea = gradeLevelLabel(ideaGrade)
  const current = gradeLevelLabel(currentGrade)

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-journey-review/30 bg-warn-soft/80 px-4 py-3 text-warn-ink">
      <p className="min-w-0 flex-1 text-sm font-bold text-ink">
        {text.message.replace('{idea}', idea).replace(/\{current\}/g, current)}
      </p>
      <Button type="button" variant="secondary" onClick={onUseIdeaGrade}>
        {text.useIdeaGrade.replace('{idea}', idea)}
      </Button>
    </div>
  )
}
