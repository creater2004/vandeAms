import mongoose from 'mongoose'
import { serviceDefaults } from '../constants.js'

const serviceSchema = new mongoose.Schema(
  {
    targetQuantity: { type: Number, min: 0, default: 0 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false },
)

const customServiceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  targetQuantity: { type: Number, min: 0, default: 0 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
})

const clientSchema = new mongoose.Schema(
  {
    businessName: { type: String, required: true, trim: true, maxlength: 160 },
    clientName: { type: String, required: true, trim: true, maxlength: 120 },
    contactNumber: { type: String, trim: true, maxlength: 40, default: '' },
    renewalDateDay: { type: Number, min: 1, max: 31, default: null },
    quotationPath: { type: String, default: '' },
    additionalNotes: { type: String, trim: true, maxlength: 3000, default: '' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    defaultServices: { type: Map, of: serviceSchema, default: serviceDefaults },
    customServices: { type: [customServiceSchema], default: [] },
  },
  { timestamps: true },
)

export default mongoose.model('Client', clientSchema)
