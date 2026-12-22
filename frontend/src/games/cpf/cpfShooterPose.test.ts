import { describe, expect, it } from 'vitest'
import { shooterPose } from './cpfScene'

const idle = { assetId: 'object.bow', dir: null, pull: 0, sinceShotMs: Infinity, now: 0, reducedMotion: false }

describe('shooterPose', () => {
  it('cung xoay theo hướng ngắm và lùi theo tay kéo', () => {
    const pose = shooterPose({ ...idle, dir: { x: 0, y: -1 }, pull: 100 })

    expect(pose.rotation).toBeCloseTo(-45)
    expect(pose.dy).toBeCloseTo(25)
  })

  it('lúc chờ thì đung đưa, sau khi bắn thì giật lại; giảm chuyển động thì đứng yên', () => {
    expect(shooterPose({ ...idle, now: 900 }).rotation).not.toBeCloseTo(-45)
    expect(shooterPose({ ...idle, now: 900, reducedMotion: true }).rotation).toBeCloseTo(-45)
    const shot = { ...idle, dir: { x: 0, y: -1 }, sinceShotMs: 0 }
    expect(shooterPose(shot).dy).toBeGreaterThan(0)
    expect(shooterPose({ ...shot, reducedMotion: true }).dy).toBeCloseTo(0)
  })
})
