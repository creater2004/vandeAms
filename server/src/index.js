import 'dotenv/config'
import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import helmet from 'helmet'
import authRoutes from './routes/auth.js'
import clientRoutes from './routes/clients.js'
import monthlyPlanRoutes from './routes/monthlyPlans.js'
import dailyUpdateRoutes from './routes/dailyUpdates.js'
import reportRoutes from './routes/reports.js'
import dashboardRoutes from './routes/dashboard.js'
import { bootstrapFirstUser } from './services/bootstrapUser.js'
import { requireAuth } from './middleware/auth.js'
import { errorHandler, notFound } from './middleware/errors.js'

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required. Copy server/.env.example to server/.env and set it.')
}

const app = express()
app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))
app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
app.use('/api/auth', authRoutes)
app.use('/api/clients', clientRoutes)
app.use('/api/monthly-plans', monthlyPlanRoutes)
app.use('/api/daily-updates', dailyUpdateRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.get('/api/private-health', requireAuth, (req, res) => res.json({ user: req.user.name }))
app.use(notFound)
app.use(errorHandler)

const port = Number(process.env.PORT ?? 5001)
await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/vande_work_management')
await bootstrapFirstUser()
app.listen(port, () => console.log(`Vande Digital API listening on port ${port}`))
