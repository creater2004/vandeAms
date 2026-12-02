import bcrypt from 'bcryptjs'
import User from '../models/User.js'

export const readInitialUserConfig = (env = process.env) => {
  const name = env.INITIAL_USER_NAME?.trim()
  const email = env.INITIAL_USER_EMAIL?.trim().toLowerCase()
  const password = env.INITIAL_USER_PASSWORD

  if (!name || !email || !password) {
    throw new Error(
      'Set INITIAL_USER_NAME, INITIAL_USER_EMAIL, and INITIAL_USER_PASSWORD in server/.env to bootstrap the first account.',
    )
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('INITIAL_USER_EMAIL must be a valid email address.')
  }
  if (password.length < 8) {
    throw new Error('INITIAL_USER_PASSWORD must contain at least 8 characters.')
  }

  return { name, email, password }
}

export const bootstrapFirstUser = async (env = process.env) => {
  const hasInitialUserConfig = Boolean(
    env.INITIAL_USER_NAME || env.INITIAL_USER_EMAIL || env.INITIAL_USER_PASSWORD,
  )
  let initialUser = hasInitialUserConfig ? readInitialUserConfig(env) : null

  if (initialUser) {
    const existingUser = await User.findOne({ email: initialUser.email }).select('+password')
    if (existingUser) {
      const passwordMatches = await bcrypt.compare(initialUser.password, existingUser.password)
      if (existingUser.name !== initialUser.name || !passwordMatches) {
        existingUser.name = initialUser.name
        existingUser.password = await bcrypt.hash(initialUser.password, 12)
        await existingUser.save()
        console.info('Synchronized the initial workspace user from environment variables.')
      }
      return false
    }
  }

  if (await User.exists({})) return false

  initialUser ??= readInitialUserConfig(env)
  const { name, email, password } = initialUser
  await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 12),
  })
  console.info('Created the initial workspace user from environment variables.')
  return true
}
