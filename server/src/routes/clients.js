import { Router } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import Client from '../models/Client.js'
import { requireAuth } from '../middleware/auth.js'
import { parseCustomServices, parseServices } from '../utils/validation.js'

const router = Router()
const uploadDirectory = fileURLToPath(new URL('../../uploads', import.meta.url))
fs.mkdirSync(uploadDirectory, { recursive: true })

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase()
      callback(null, `${randomUUID()}${extension}`)
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase()
    if (!['.pdf', '.docx'].includes(extension)) {
      return callback(new Error('Only PDF and DOCX quotations are supported.'))
    }
    callback(null, true)
  },
})

const clientFields = (body, existing = {}) => {
  const businessName = body.businessName ?? existing.businessName
  const clientName = body.clientName ?? existing.clientName
  const renewalDateDay =
    body.renewalDateDay === '' || body.renewalDateDay == null
      ? null
      : Number(body.renewalDateDay)
  if (typeof businessName !== 'string' || !businessName.trim()) {
    const error = new Error('Business name is required.')
    error.status = 400
    throw error
  }
  if (typeof clientName !== 'string' || !clientName.trim()) {
    const error = new Error('Client name is required.')
    error.status = 400
    throw error
  }
  if (
    renewalDateDay != null &&
    (!Number.isInteger(renewalDateDay) || renewalDateDay < 1 || renewalDateDay > 31)
  ) {
    const error = new Error('Renewal day must be between 1 and 31.')
    error.status = 400
    throw error
  }
  const status = body.status ?? existing.status ?? 'active'
  if (!['active', 'inactive'].includes(status)) {
    const error = new Error('Status must be active or inactive.')
    error.status = 400
    throw error
  }
  return {
    businessName: businessName.trim(),
    clientName: clientName.trim(),
    contactNumber: String(body.contactNumber ?? existing.contactNumber ?? '').trim(),
    renewalDateDay,
    additionalNotes: String(body.additionalNotes ?? existing.additionalNotes ?? '').trim(),
    status,
    defaultServices: body.defaultServices
      ? parseServices(body.defaultServices, 'defaultServices')
      : existing.defaultServices,
    customServices:
      body.customServices !== undefined
        ? parseCustomServices(body.customServices, existing.customServices ?? [])
        : existing.customServices ?? [],
  }
}

router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const filter = {}
    if (['active', 'inactive'].includes(req.query.status)) filter.status = req.query.status
    if (req.query.search) {
      const search = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { businessName: { $regex: search, $options: 'i' } },
        { clientName: { $regex: search, $options: 'i' } },
        { contactNumber: { $regex: search, $options: 'i' } },
      ]
    }
    const clients = await Client.find(filter).sort({ businessName: 1 }).lean()
    res.json({ data: clients })
  } catch (error) {
    next(error)
  }
})

router.post('/', upload.single('quotation'), async (req, res, next) => {
  try {
    const fields = clientFields(req.body)
    const client = await Client.create({
      ...fields,
      quotationPath: req.file?.filename ?? '',
    })
    res.status(201).json({ data: client })
  } catch (error) {
    next(error)
  }
})

router.get('/:id/quotation', async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id).select('quotationPath businessName')
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    if (!client.quotationPath) {
      return res.status(404).json({ message: 'No quotation has been uploaded for this client.' })
    }
    const filename = path.basename(client.quotationPath)
    const filePath = path.join(uploadDirectory, filename)
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'The quotation file is unavailable.' })
    }
    res.download(filePath, `${client.businessName}-quotation${path.extname(filename)}`)
  } catch (error) {
    next(error)
  }
})

router.get('/:id', async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id)
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    res.json({ data: client })
  } catch (error) {
    next(error)
  }
})

router.put('/:id', upload.single('quotation'), async (req, res, next) => {
  try {
    const client = await Client.findById(req.params.id)
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    Object.assign(client, clientFields(req.body, client))
    if (req.file) client.quotationPath = req.file.filename
    await client.save()
    res.json({ data: client })
  } catch (error) {
    next(error)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    const client = await Client.findByIdAndUpdate(
      req.params.id,
      { status: 'inactive' },
      { new: true, runValidators: true },
    )
    if (!client) return res.status(404).json({ message: 'Client not found.' })
    res.json({ data: client, message: 'Client moved to inactive status.' })
  } catch (error) {
    next(error)
  }
})

export default router
