interface OrchardProgressProps {
  kind: 'flowers' | 'basket'
  earned: number | null
  total: number
  label: string
}

/** Hình trang trí đi cùng số bằng chữ để trẻ vẫn đọc được tiến độ khi không chạy hoạt ảnh. */
export default function OrchardProgress({ kind, earned, total, label }: OrchardProgressProps) {
  return (
    <div className="orchard-progress" role="status" data-orchard-progress={kind}>
      <span className="orchard-progress-label">{label}</span>
      {earned !== null && <div className={`orchard-progress-illustration orchard-progress-${kind}`} aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className="orchard-progress-piece" data-earned={index < earned ? 'true' : undefined} />
        ))}
      </div>}
    </div>
  )
}
