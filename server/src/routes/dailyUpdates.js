import { Router } from 'express'
import Client from '../models/Client.js'
import DailyUpdate from '../models/DailyUpdate.js'
import MonthlyPlan from '../models/MonthlyPlan.js'
import { getMonthlyRows } from '../services/monthlyData.js'
import { customServiceKey, isServiceKey, isValidMonth } from '../constants.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const parseUpdate = (body) => {
  const date = new Date(`${body.date}T00:00:00.000Z`)
  const completedQuantity = Number(body.completedQuantity)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== body.date) {
    const error = new Error('Provide a valid update date.')
    error.status = 400
    throw error
  }
  if (!Number.isInteger(completedQuantity) || completedQuantity < 1) {
    const error = new Error('Completed quantity must be a positive whole number.')
    error.status = 400
    throw error
  }
  if (!isServiceKey(body.service)) {
    const error = new Error('Select a supported service.')
    error.status = 400
    throw error
  }
  return {
    date,
    month: body.date.slice(0, 7),
    service: body.service,
    completedQuantity,
    remark: String(body.remark ?? '').trim(),
  }
}

router.post('/', async (req, res, next) => {
  try {
    const values = parseUpdate(req.body)
    const client = await Client.findById(req.body.clientId)
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    if (values.service.startsWith('custom_')) {
      const service = client.customServices.find(
        (item) => customServiceKey(item._id) === values.service,
      )
      if (!service) {
        return res.status(400).json({ message: 'This custom service is not assigned to the client.' })
      }
      let plan = await MonthlyPlan.findOne({ clientId: client._id, month: values.month })
      if (!plan && client.status === 'active') {
        await getMonthlyRows(values.month)
        plan = await MonthlyPlan.findOne({ clientId: client._id, month: values.month })
      }
      if (!plan?.services.has(values.service)) {
        return res.status(400).json({ message: 'This custom service is not included in the selected month’s plan.' })
      }
    }
    const update = await DailyUpdate.create({
      ...values,
      clientId: client._id,
      updatedBy: req.user._id,
    })
    res.status(201).json({ data: update })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

router.get('/', async (req, res, next) => {
  try {
    const { clientId, month, service } = req.query
    const filter = {}
    if (clientId) filter.clientId = clientId
    if (month) {
      if (!isValidMonth(String(month))) {
        return res.status(400).json({ message: 'Month must use the YYYY-MM format.' })
      }
      filter.month = month
    }
    if (service) {
      if (!isServiceKey(service)) {
        return res.status(400).json({ message: 'Unsupported service.' })
      }
      filter.service = service
    }
    const updates = await DailyUpdate.find(filter)
      .populate('updatedBy', 'name')
      .sort({ date: 1, createdAt: 1 })
    res.json({ data: updates })
  } catch (error) {
    next(error)
  }
})

router.put('/:id', async (req, res, next) => {
  try {
    const update = await DailyUpdate.findById(req.params.id)
    if (!update) return res.status(404).json({ message: 'Daily update not found.' })
    const values = parseUpdate({
      date: req.body.date ?? update.date.toISOString().slice(0, 10),
      completedQuantity: req.body.completedQuantity ?? update.completedQuantity,
      service: update.service,
      remark: req.body.remark ?? update.remark,
    })
    if (values.month !== update.month) {
      return res.status(400).json({ message: 'An update cannot be moved to another month.' })
    }
    Object.assign(update, values)
    update.updatedBy = req.user._id
    await update.save()
    res.json({ data: update })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    const update = await DailyUpdate.findByIdAndDelete(req.params.id)
    if (!update) return res.status(404).json({ message: 'Daily update not found.' })
    res.json({ message: 'Daily update deleted.' })
  } catch (error) {
    next(error)
  }
})

export default router
