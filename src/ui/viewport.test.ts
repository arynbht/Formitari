import { describe, expect, it } from 'vitest'
import { keyboardHeight } from './viewport'

describe('keyboardHeight', () => {
  it('is 0 with the keyboard closed', () => {
    expect(keyboardHeight(664, 664, 0)).toBe(0)
  })
  it('is what the visual viewport lost when the keyboard is open', () => {
    expect(keyboardHeight(664, 364, 0)).toBe(300)
  })
  it('takes off the offset when the page is pushed up', () => {
    expect(keyboardHeight(664, 364, 120)).toBe(180)
  })
  it('is never below 0', () => {
    expect(keyboardHeight(664, 664, 40)).toBe(0)
  })
  it('ignores a pinch zoom', () => {
    expect(keyboardHeight(664, 332, 0, 2)).toBe(0)
  })
})
