import {
  SERVICES,
  isCustomServiceKey,
  isValidMonth,
} from '../constants.js'

export const parseMonth = (month) => {
  if (!isValidMonth(month)) {
    const error = new Error('Month must use the YYYY-MM format.')
    error.status = 400
    throw error
  }
  return month
}

export const parseServices = (
  input,
  fieldName = 'services',
  allowedCustomServices = {},
) => {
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
  const customServiceNames = Array.isArray(allowedCustomServices)
    ? Object.fromEntries(allowedCustomServices.map((key) => [key, '']))
    : allowedCustomServices
  for (const [service, config] of Object.entries(value)) {
    const isCustom = isCustomServiceKey(service)
    if (!Object.hasOwn(SERVICES, service) && (!isCustom || !Object.hasOwn(customServiceNames, service))) {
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
    const name = String(customServiceNames[service] ?? config?.name ?? '').trim()
    if (isCustom && (!name || name.length > 80)) {
      const error = new Error(`A valid name is required for custom service ${service}.`)
      error.status = 400
      throw error
    }
    parsed[service] = {
      targetQuantity,
      description: String(config?.description ?? '').trim(),
      ...(isCustom ? { name } : {}),
    }
  }
  return parsed
}

export const parseCustomServices = (input, existing = []) => {
  let value = input
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      const error = new Error('customServices must be valid JSON.')
      error.status = 400
      throw error
    }
  }
  if (!Array.isArray(value)) {
    const error = new Error('Custom services must be a list.')
    error.status = 400
    throw error
  }

  const existingById = new Map(
    existing.map((service) => [service._id.toString(), service]),
  )
  const seenIds = new Set()
  const seenNames = new Set()
  const builtInNames = new Set(Object.values(SERVICES).map((name) => name.toLowerCase()))

  return value.map((service) => {
    const name = String(service?.name ?? '').trim()
    const nameKey = name.toLocaleLowerCase()
    if (!name || name.length > 80) {
      const error = new Error('Custom service names must be between 1 and 80 characters.')
      error.status = 400
      throw error
    }
    if (builtInNames.has(nameKey) || seenNames.has(nameKey)) {
      const error = new Error('Custom service names must be unique and cannot match a standard service.')
      error.status = 400
      throw error
    }
    seenNames.add(nameKey)

    const targetQuantity = Number(service?.targetQuantity ?? 0)
    if (!Number.isInteger(targetQuantity) || targetQuantity < 0) {
      const error = new Error('Target quantities must be non-negative integers.')
      error.status = 400
      throw error
    }
    const description = String(service?.description ?? '').trim()
    if (description.length > 500) {
      const error = new Error('Custom service notes must be 500 characters or fewer.')
      error.status = 400
      throw error
    }

    const parsed = { name, targetQuantity, description }
    if (service?._id != null) {
      const id = String(service._id).toLowerCase()
      const existingService = existingById.get(id)
      if (!/^[a-f\d]{24}$/i.test(id) || !existingService || seenIds.has(id)) {
        const error = new Error('Custom service identity is invalid.')
        error.status = 400
        throw error
      }
      seenIds.add(id)
      parsed._id = existingService._id
    }
    return parsed
  })
}

