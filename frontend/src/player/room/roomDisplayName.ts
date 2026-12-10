/** Cùng một mã trên TV và điện thoại, không đưa tên lớp hoặc ID người chơi lên màn chiếu. */
export function roomDisplayName(participantId: string) {
  let hash = 2_166_136_261
  for (const character of participantId) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 16_777_619)
  }
  return `Bạn ${(hash >>> 0).toString(36).toUpperCase().padStart(7, '0')}`
}
