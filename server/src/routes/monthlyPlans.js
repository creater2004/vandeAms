import { Router } from 'express'
import Client from '../models/Client.js'
import MonthlyPlan from '../models/MonthlyPlan.js'
import { requireAuth } from '../middleware/auth.js'
import { customServiceKey } from '../constants.js'
import { getMonthlyRows, getPlanTargets } from '../services/monthlyData.js'
import { parseMonth, parseServices } from '../utils/validation.js'

const router = Router()
router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const month = parseMonth(String(req.query.month ?? ''))
    res.json({ data: await getMonthlyRows(month) })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

router.post('/', async (req, res, next) => {
  try {
    const month = parseMonth(String(req.body.month ?? ''))
    const client = await Client.findById(req.body.clientId)
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    const customNames = Object.fromEntries(
      client.customServices.map((service) => [
        customServiceKey(service._id),
        service.name,
      ]),
    )
    const services = parseServices(req.body.services ?? {}, 'services', customNames)
    const plan = await MonthlyPlan.findOneAndUpdate(
      { clientId: client._id, month },
      { $set: { services }, $setOnInsert: { clientId: client._id, month } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    )
    res.status(201).json({ data: plan })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

router.get('/:id', async (req, res, next) => {
  try {
    const plan = await MonthlyPlan.findById(req.params.id).populate('clientId')
    if (!plan) return res.status(404).json({ message: 'Monthly plan not found.' })
    res.json({ data: plan })
  } catch (error) {
    next(error)
  }
})

router.put('/:id', async (req, res, next) => {
  try {
    const plan = await MonthlyPlan.findById(req.params.id)
    if (!plan) return res.status(404).json({ message: 'Monthly plan not found.' })
    if (req.body.month && parseMonth(String(req.body.month)) !== plan.month) {
      return res.status(400).json({ message: 'A monthly plan cannot be moved to another month.' })
    }
    const existingServices = getPlanTargets(plan)
    const customNames = Object.fromEntries(
      Object.entries(existingServices)
        .filter(([service]) => service.startsWith('custom_'))
        .map(([service, config]) => [service, config.name]),
    )
    plan.services = parseServices(req.body.services, 'services', customNames)
    await plan.save()
    res.json({
      data: { ...plan.toObject(), services: getPlanTargets(plan) },
    })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

export default router
