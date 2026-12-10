import { playSound } from './sound'

export function playOrchardCue(cue: 'paper' | 'basket' | 'wood' | 'retry' | 'finish') {
  playSound(`/sounds/orchard/${cue}.wav`)
}
