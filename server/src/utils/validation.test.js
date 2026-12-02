import test from 'node:test'
import assert from 'node:assert/strict'
import { isValidMonth } from '../constants.js'
import { parseServices } from './validation.js'
import { readInitialUserConfig } from '../services/bootstrapUser.js'

test('month values must be valid YYYY-MM calendar months', () => {
  assert.equal(isValidMonth('2026-12'), true)
  assert.equal(isValidMonth('2027-01'), true)
  assert.equal(isValidMonth('2026-13'), false)
  assert.equal(isValidMonth('26-12'), false)
})

test('service plans accept non-negative integer targets and optional notes', () => {
  assert.deepEqual(parseServices({
    reels: { targetQuantity: '8', description: 'Short-form videos' },
    gmbPost: { targetQuantity: 0 },
  }), {
    reels: { targetQuantity: 8, description: 'Short-form videos' },
    gmbPost: { targetQuantity: 0, description: '' },
  })
})

test('service plans reject unknown services and invalid target quantities', () => {
  assert.throws(() => parseServices({ email: { targetQuantity: 1 } }), /Unknown service/)
  assert.throws(() => parseServices({ reels: { targetQuantity: -1 } }), /non-negative integers/)
  assert.throws(() => parseServices({ reels: { targetQuantity: 1.5 } }), /non-negative integers/)
})

test('initial user credentials are normalized and require a strong password', () => {
  assert.deepEqual(readInitialUserConfig({
    INITIAL_USER_NAME: '  Workspace Admin ',
    INITIAL_USER_EMAIL: ' ADMIN@example.com ',
    INITIAL_USER_PASSWORD: 'long-enough-password',
  }), {
    name: 'Workspace Admin',
    email: 'admin@example.com',
    password: 'long-enough-password',
  })
  assert.throws(() => readInitialUserConfig({}), /INITIAL_USER_NAME/)
  assert.throws(() => readInitialUserConfig({
    INITIAL_USER_NAME: 'Admin',
    INITIAL_USER_EMAIL: 'not-an-email',
    INITIAL_USER_PASSWORD: 'long-enough-password',
  }), /valid email/)
  assert.throws(() => readInitialUserConfig({
    INITIAL_USER_NAME: 'Admin',
    INITIAL_USER_EMAIL: 'admin@example.com',
    INITIAL_USER_PASSWORD: 'short',
  }), /at least 8 characters/)
})
