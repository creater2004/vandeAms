import mongoose from 'mongoose'
import { isServiceKey } from '../constants.js'

const dailyUpdateSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    service: {
      type: String,
      required: true,
      validate: { validator: isServiceKey, message: 'Unsupported service.' },
    },
    date: { type: Date, required: true },
    completedQuantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    remark: { type: String, trim: true, maxlength: 1000, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
)

dailyUpdateSchema.index({ clientId: 1, month: 1, service: 1, date: 1 })

export default mongoose.model('DailyUpdate', dailyUpdateSchema)
