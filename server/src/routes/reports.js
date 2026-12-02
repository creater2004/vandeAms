import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { SERVICES } from '../constants.js'
import { getMonthlyRows } from '../services/monthlyData.js'
import { parseMonth } from '../utils/validation.js'

const router = Router()
router.use(requireAuth)

const formatReportRows = (rows) =>
  rows.map((row) => {
    const services = Object.fromEntries(
      Object.entries(row.services).map(([key, value]) => [
        key,
        {
          name: value.name,
          target: value.targetQuantity,
          completed: value.completedQuantity,
          remaining: Math.max(0, value.targetQuantity - value.completedQuantity),
        },
      ]),
    )
    const target = Object.values(services).reduce((sum, item) => sum + item.target, 0)
    const completed = Object.values(services).reduce((sum, item) => sum + item.completed, 0)
    return {
      clientId: row.clientId,
      businessName: row.client.businessName,
      clientName: row.client.clientName,
      services,
      target,
      completed,
      remaining: Math.max(0, target - completed),
      percentage: target ? Math.min(100, Math.round((completed / target) * 100)) : 0,
    }
  })

router.get('/monthly', async (req, res, next) => {
  try {
    const month = parseMonth(String(req.query.month ?? ''))
    const data = formatReportRows(await getMonthlyRows(month, { activeOnly: false }))
    const totals = data.reduce(
      (sum, row) => ({
        target: sum.target + row.target,
        completed: sum.completed + row.completed,
        remaining: sum.remaining + row.remaining,
      }),
      { target: 0, completed: 0, remaining: 0 },
    )
    const serviceNames = new Map(Object.entries(SERVICES))
    for (const row of data) {
      for (const [service, value] of Object.entries(row.services)) {
        serviceNames.set(service, value.name || service)
      }
    }
    const serviceTotals = Object.fromEntries(
      [...serviceNames].map(([service, name]) => [
        service,
        {
          name,
          ...data.reduce(
          (sum, row) => ({
            target: sum.target + (row.services[service]?.target ?? 0),
            completed: sum.completed + (row.services[service]?.completed ?? 0),
            remaining: sum.remaining + (row.services[service]?.remaining ?? 0),
          }),
          { target: 0, completed: 0, remaining: 0 },
          ),
        },
      ]),
    )
    res.json({
      data: {
        month,
        rows: data,
        totals: {
          ...totals,
          percentage: totals.target
            ? Math.min(100, Math.round((totals.completed / totals.target) * 100))
            : 0,
        },
        services: serviceTotals,
        serviceDefinitions: [...serviceNames].map(([key, name]) => ({ key, name })),
      },
    })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

router.get('/client/:clientId', async (req, res, next) => {
  try {
    const month = parseMonth(String(req.query.month ?? ''))
    const rows = formatReportRows(
      await getMonthlyRows(month, { activeOnly: false }),
    ).filter((row) => row.clientId.toString() === req.params.clientId)
    if (!rows.length) return res.status(404).json({ message: 'No plan found for this client and month.' })
    res.json({ data: rows[0] })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

export default router
