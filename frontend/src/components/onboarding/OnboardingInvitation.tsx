import { useNavigate } from 'react-router-dom'
import Button from '../Button'
import { ROUTES } from '../../routes/paths'
import { useOnboarding } from './onboardingContext'

export default function OnboardingInvitation() {
  const guide = useOnboarding()
  const navigate = useNavigate()
  if (!guide) return null

  const progress = guide.progress
  const begin = async () => {
    const next = await guide.change(progress?.step === 'COMPLETE' ? 'RESTART' : 'START')
    if (!next || window.location.pathname !== ROUTES.dashboard) return
    if (next.step !== 'CREATE' && next.gameId) {
      navigate(`${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(next.gameId)}&guide=1`)
    } else {
      navigate(`${ROUTES.createGame}?guide=1`)
    }
  }
  const begun = progress?.step === 'PLAY' || progress?.step === 'SAVE'
  const action = progress?.step === 'COMPLETE' ? 'Xem lại hướng dẫn' : begun ? 'Tiếp tục hướng dẫn' : 'Bắt đầu hướng dẫn'

  if (!progress && !guide.error) return null
  if (progress?.showInvitation || begun && !progress.dismissed) {
    return (
      <section aria-labelledby="onboarding-invitation" className="mt-4 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
        <h2 id="onboarding-invitation" className="text-xl font-extrabold">Tạo trò chơi đầu tiên</h2>
        <p className="mt-1 text-ink-soft">Chọn một chủ đề, chơi thử rồi lưu để dùng cho bài dạy.</p>
        <ol aria-label="Các bước hướng dẫn" className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold">
          <li>Tạo trò chơi</li>
          <li>Chơi thử</li>
          <li>Lưu trò chơi</li>
        </ol>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button type="button" disabled={guide.pending} onClick={() => void begin()}>{action}</Button>
          <Button type="button" variant="secondary" disabled={guide.pending} onClick={() => void guide.change('DEFER')}>Để sau</Button>
        </div>
        {guide.error ? <p role="alert" className="mt-2 text-sm text-rose-800">Chưa cập nhật được hướng dẫn. Hãy thử lại.</p> : null}
      </section>
    )
  }

  return (
    <div className="mt-2 xl:mt-1">
      <button type="button" className="min-h-11 font-bold underline xl:min-h-7 xl:text-sm" disabled={guide.pending}
        onClick={() => progress ? void begin() : guide.reload()}>Hướng dẫn sử dụng</button>
      {guide.error ? <p role="alert" className="text-sm text-rose-800">Chưa tải được hướng dẫn. Hãy thử lại.</p> : null}
    </div>
  )
}
