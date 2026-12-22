const ANIMALS = ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐧', '🐤', '🦉', '🐢', '🐬', '🐝', '🦋', '🐘']

/** Cùng một con vật trên tivi và máy của bạn đó: suy ra từ mã người chơi nên không phải lưu gì. */
export function roomAvatar(participantId: string) {
  let hash = 0
  for (const character of participantId) hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0
  return ANIMALS[hash % ANIMALS.length]
}

const COLORS = ['bg-rose-300', 'bg-amber-300', 'bg-lime-300', 'bg-emerald-300', 'bg-sky-300', 'bg-indigo-300', 'bg-fuchsia-300', 'bg-slate-300']

/** Màu nền của con vật: 20 con x 8 màu nên ít khi hai bạn trùng cả hai. */
export function roomColor(participantId: string) {
  let hash = 7
  for (const character of participantId) hash = (Math.imul(hash, 131) + character.codePointAt(0)!) >>> 0
  return COLORS[(hash >>> 3) % COLORS.length]
}
