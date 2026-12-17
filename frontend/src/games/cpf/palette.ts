// Màu bảng và viền theo cảnh, cùng bộ với lớp da của 10 game kia (player/kenney-scene.css).
export const WORLD_FRAMES: Record<string, { board: string; rim: string }> = {
  'bg.ocean': { board: '#e3f6fb', rim: '#1f6f9e' },
  'bg.river': { board: '#e3f6fb', rim: '#1f6f9e' },
  'bg.space': { board: '#eef0ff', rim: '#4f5fa8' },
  'bg.jungle': { board: '#edf7d6', rim: '#4e7d2a' },
}
export const DEFAULT_FRAME = { board: '#fff3d6', rim: '#8a5a2b' }
