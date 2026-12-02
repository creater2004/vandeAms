import Client from '../models/Client.js'
import DailyUpdate from '../models/DailyUpdate.js'
import MonthlyPlan from '../models/MonthlyPlan.js'
import { SERVICES, customServiceKey } from '../constants.js'

const asObject = (value) => {
  if (value instanceof Map) return Object.fromEntries(value)
  return value ?? {}
}

const planServiceData = (plan) => asObject(plan.services)

const defaultPlanServices = (client) => ({
  ...asObject(client.defaultServices),
  ...Object.fromEntries(
    client.customServices.map((service) => [
      customServiceKey(service._id),
      {
        name: service.name,
        targetQuantity: service.targetQuantity,
        description: service.description,
      },
    ]),
  ),
})

export const getMonthlyRows = async (month, { activeOnly = true } = {}) => {
  const clientFilter = activeOnly ? { status: 'active' } : {}
  const clients = await Client.find(clientFilter).sort({ businessName: 1 })
  const activeClients = activeOnly ? clients : clients.filter((client) => client.status === 'active')
  if (activeClients.length) {
    await Promise.all(
      activeClients.map((client) =>
        MonthlyPlan.updateOne(
          { clientId: client._id, month },
          {
            $setOnInsert: {
              clientId: client._id,
              month,
              services: defaultPlanServices(client),
            },
          },
          { upsert: true, setDefaultsOnInsert: true },
        ),
      ),
    )
  }
  const clientIds = clients.map((client) => client._id)
  if (!clientIds.length) return []
  const [plans, completions] = await Promise.all([
    MonthlyPlan.find({ clientId: { $in: clientIds }, month }),
    DailyUpdate.aggregate([
      { $match: { clientId: { $in: clientIds }, month } },
      {
        $group: {
          _id: { clientId: '$clientId', service: '$service' },
          completed: { $sum: '$completedQuantity' },
        },
      },
    ]),
  ])
  const planByClient = new Map(plans.map((plan) => [plan.clientId.toString(), plan]))
  const completionByKey = new Map(
    completions.map((entry) => [
      `${entry._id.clientId.toString()}:${entry._id.service}`,
      entry.completed,
    ]),
  )

  return clients
    .map((client) => {
      const plan = planByClient.get(client._id.toString())
      if (!plan) return null
      const planServices = planServiceData(plan)
      const serviceKeys = new Set([
        ...Object.keys(SERVICES),
        ...Object.keys(planServices),
      ])
      const services = Object.fromEntries(
        [...serviceKeys].map((service) => [
          service,
          {
            name: planServices[service]?.name || SERVICES[service] || service,
            targetQuantity: planServices[service]?.targetQuantity ?? 0,
            description: planServices[service]?.description ?? '',
            completedQuantity:
              completionByKey.get(`${client._id.toString()}:${service}`) ?? 0,
          },
        ]),
      )
      return {
        _id: plan._id,
        clientId: client._id,
        month,
        client: {
          businessName: client.businessName,
          clientName: client.clientName,
          contactNumber: client.contactNumber,
          renewalDateDay: client.renewalDateDay,
          quotationPath: client.quotationPath,
          status: client.status,
        },
        services,
      }
    })
    .filter(Boolean)
}

export const getPlanTargets = (plan) => planServiceData(plan)
