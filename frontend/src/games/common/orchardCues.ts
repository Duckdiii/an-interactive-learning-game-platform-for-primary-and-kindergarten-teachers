import { playSound } from './sound'
import { feedbackSound } from '../../services/pipeline/soundCatalog'

export function playOrchardCue(cue: 'paper' | 'basket' | 'wood' | 'retry' | 'finish') {
  playSound(feedbackSound(`orchard-${cue}`))
}
