import { QRCodeSVG } from 'qrcode.react'

export interface WaitingRoomViewProps {
  shareCode: string
  joinUrl: string
  participantCount: number
}

/**
 * Trọng tâm của subtask: Màn hình phòng chờ (WaitingRoomView)
 * Hiển thị mã QR và mã PIN kích thước cực lớn để cả lớp đọc được từ xa trên máy chiếu/tivi.
 */
export function WaitingRoomView({ shareCode, joinUrl, participantCount }: WaitingRoomViewProps) {
  const requiresInvitation = joinUrl.includes('#roster=')
  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-5xl">
      <h1 className="text-3xl font-extrabold text-white text-center">
        {requiresInvitation ? 'Quét mã QR để tham gia' : 'Quét mã QR hoặc nhập mã để tham gia'}
      </h1>

      <div className="flex max-w-full flex-col items-center gap-6 rounded-3xl border border-slate-700 bg-slate-800/80 p-4 shadow-2xl md:flex-row md:gap-12 md:p-8">
        {/* Mã QR tạo từ qrcode.react với size=280, level="M" */}
        <div className="max-w-full rounded-2xl bg-white p-3 shadow-lg">
          <QRCodeSVG value={joinUrl} size={280} level="M" className="h-auto max-w-full" />
        </div>

        <div className="text-center space-y-2">
          <p className="text-xl font-medium text-slate-300">Mã tham gia</p>
          {/* Font size lớn, cách chữ rõ ràng để chiếu xa vẫn đọc được */}
          <p
            className="select-all font-mono text-5xl font-bold tracking-widest text-amber-400 md:text-8xl"
            data-testid="pin-display"
          >
            {shareCode || '------'}
          </p>
          <p className="break-all text-sm text-slate-400">
            {requiresInvitation
              ? 'Quét mã QR để chọn tên trong lớp.'
              : <>hoặc mở: {joinUrl.replace(/^https?:\/\//, '')}</>}
          </p>
        </div>
      </div>

      <div className="mt-8 text-center space-y-4 w-full">
        <p className="text-2xl font-bold text-slate-200">
          Đã tham gia: <span className="text-amber-400 text-3xl font-extrabold">{participantCount}</span> bạn
        </p>

        {participantCount === 0 ? (
          <p className="text-lg text-slate-400 italic">Đang chờ các bạn vào phòng...</p>
        ) : null}
      </div>
    </div>
  )
}

export default WaitingRoomView
