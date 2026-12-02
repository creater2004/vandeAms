import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { SERVICES } from '../constants.js'
import { getMonthlyRows } from '../services/monthlyData.js'
import { parseMonth } from '../utils/validation.js'

const router = Router()
router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const month = parseMonth(String(req.query.month ?? ''))
    const rows = await getMonthlyRows(month)
    const serviceNames = new Map(Object.entries(SERVICES))
    for (const row of rows) {
      for (const [service, value] of Object.entries(row.services)) {
        serviceNames.set(service, value.name || service)
      }
    }
    const serviceTotals = Object.fromEntries(
      [...serviceNames].map(([service, name]) => [
        service,
        {
          name,
          ...rows.reduce(
          (sum, row) => ({
            target: sum.target + (row.services[service]?.targetQuantity ?? 0),
            completed: sum.completed + (row.services[service]?.completedQuantity ?? 0),
          }),
          { target: 0, completed: 0 },
          ),
        },
      ]),
    )
    const totalTarget = rows.reduce(
      (sum, row) =>
        sum +
        Object.values(row.services).reduce(
          (serviceSum, item) => serviceSum + item.targetQuantity,
          0,
        ),
      0,
    )
    const totalCompleted = rows.reduce(
      (sum, row) =>
        sum +
        Object.values(row.services).reduce(
          (serviceSum, item) => serviceSum + item.completedQuantity,
          0,
        ),
      0,
    )
    res.json({
      data: {
        month,
        activeClients: rows.length,
        totalTarget,
        totalCompleted,
        totalRemaining: Math.max(0, totalTarget - totalCompleted),
        percentage: totalTarget ? Math.min(100, Math.round((totalCompleted / totalTarget) * 100)) : 0,
        clients: rows.map((row) => {
          const target = Object.values(row.services).reduce((sum, item) => sum + item.targetQuantity, 0)
          const completed = Object.values(row.services).reduce(
            (sum, item) => sum + item.completedQuantity,
            0,
          )
          return {
            clientId: row.clientId,
            businessName: row.client.businessName,
            clientName: row.client.clientName,
            target,
            completed,
            remaining: Math.max(0, target - completed),
            percentage: target ? Math.min(100, Math.round((completed / target) * 100)) : 0,
          }
        }),
        services: Object.entries(serviceTotals).map(([service, totals]) => ({
          service,
          ...totals,
          remaining: Math.max(0, totals.target - totals.completed),
        })),
      },
    })
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message })
    next(error)
  }
})

export default router
