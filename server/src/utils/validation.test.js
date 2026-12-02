import test from 'node:test'
import assert from 'node:assert/strict'
import Client from '../models/Client.js'
import DailyUpdate from '../models/DailyUpdate.js'
import MonthlyPlan from '../models/MonthlyPlan.js'
import { isValidMonth } from '../constants.js'
import { parseCustomServices, parseServices } from './validation.js'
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

test('monthly plans accept only named custom services allowed for the client', () => {
  const serviceKey = 'custom_0123456789abcdef01234567'
  assert.deepEqual(
    parseServices(
      { [serviceKey]: { targetQuantity: '4', description: 'Video edits' } },
      'services',
      { [serviceKey]: 'Video edits' },
    ),
    {
      [serviceKey]: {
        targetQuantity: 4,
        description: 'Video edits',
        name: 'Video edits',
      },
    },
  )
  assert.throws(
    () => parseServices({ [serviceKey]: { targetQuantity: 4 } }),
    /Unknown service/,
  )
})

test('client custom services validate names, quantities, and existing identities', () => {
  const serviceId = '0123456789abcdef01234567'
  assert.deepEqual(
    parseCustomServices(
      [{ _id: serviceId, name: 'Podcast clips', targetQuantity: '6' }],
      [{ _id: serviceId }],
    ),
    [{ _id: serviceId, name: 'Podcast clips', targetQuantity: 6, description: '' }],
  )
  assert.throws(
    () =>
      parseCustomServices([
        { name: 'Podcast clips' },
        { name: 'podcast clips' },
      ]),
    /unique/,
  )
  assert.throws(
    () => parseCustomServices([{ name: 'Reels' }]),
    /cannot match a standard service/,
  )
  assert.throws(
    () =>
      parseCustomServices(
        [{ _id: 'ffffffffffffffffffffffff', name: 'Podcast clips' }],
        [{ _id: serviceId }],
      ),
    /identity is invalid/,
  )
})

test('custom service IDs can be stored in monthly plans and daily updates', () => {
  const client = new Client({
    businessName: 'Example business',
    clientName: 'Example contact',
    customServices: [{ name: 'Podcast clips', targetQuantity: 6 }],
  })
  const service = client.customServices[0]
  const serviceKey = `custom_${service._id}`
  const plan = new MonthlyPlan({
    clientId: client._id,
    month: '2026-12',
    services: {
      [serviceKey]: {
        name: service.name,
        targetQuantity: service.targetQuantity,
      },
    },
  })
  const update = new DailyUpdate({
    clientId: client._id,
    month: '2026-12',
    service: serviceKey,
    date: new Date('2026-12-02T00:00:00.000Z'),
    completedQuantity: 2,
  })

  assert.equal(plan.validateSync(), undefined)
  assert.equal(update.validateSync(), undefined)
  assert.match(
    new DailyUpdate({
      clientId: client._id,
      month: '2026-12',
      service: 'custom_not-an-object-id',
      date: new Date('2026-12-02T00:00:00.000Z'),
      completedQuantity: 2,
    }).validateSync().errors.service.message,
    /Unsupported service/,
  )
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
