// This project tests with Jest (see package.json), not Vitest — the old
// `from 'vitest'` import made the whole suite fail to run. Jest provides
// describe/it/expect as globals, typed via @types/jest.

describe('Example utilities', () => {
  it('basic math works', () => {
    expect(2 + 2).toBe(4)
  })

  it('string concatenation works', () => {
    expect('starz' + 'oracle').toBe('starzoracle')
  })
})
