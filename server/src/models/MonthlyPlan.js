import mongoose from 'mongoose'
import { serviceDefaults } from '../constants.js'

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 80, default: '' },
    targetQuantity: { type: Number, min: 0, default: 0 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false },
)

const monthlyPlanSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    services: { type: Map, of: serviceSchema, default: serviceDefaults },
  },
  { timestamps: true },
)

monthlyPlanSchema.index({ clientId: 1, month: 1 }, { unique: true })

export default mongoose.model('MonthlyPlan', monthlyPlanSchema)
