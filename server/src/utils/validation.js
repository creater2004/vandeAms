import { SERVICES, isValidMonth } from '../constants.js'

export const parseMonth = (month) => {
  if (!isValidMonth(month)) {
    const error = new Error('Month must use the YYYY-MM format.')
    error.status = 400
    throw error
  }
  return month
}

export const parseServices = (input, fieldName = 'services') => {
  let value = input
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      const error = new Error(`${fieldName} must be valid JSON.`)
      error.status = 400
      throw error
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    const error = new Error(`${fieldName} must be an object.`)
    error.status = 400
    throw error
  }
  const parsed = {}
  for (const [service, config] of Object.entries(value)) {
    if (!Object.hasOwn(SERVICES, service)) {
      const error = new Error(`Unknown service: ${service}.`)
      error.status = 400
      throw error
    }
    const targetQuantity = Number(config?.targetQuantity ?? 0)
    if (!Number.isInteger(targetQuantity) || targetQuantity < 0) {
      const error = new Error('Target quantities must be non-negative integers.')
      error.status = 400
      throw error
    }
    parsed[service] = {
      targetQuantity,
      description: String(config?.description ?? '').trim(),
    }
  }
  return parsed
}

