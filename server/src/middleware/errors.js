export const notFound = (req, res) =>
  res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` })

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.name === 'ValidationError') {
    return res.status(400).json({ message: error.message })
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid identifier.' })
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: 'A record with these details already exists.' })
  }
  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: 'Quotation files must be 10 MB or smaller.' })
  }
  if (error.message === 'Only PDF and DOCX quotations are supported.') {
    return res.status(415).json({ message: error.message })
  }
  console.error(error)
  return res.status(500).json({ message: 'An unexpected server error occurred.' })
}
