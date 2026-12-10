import { toNodeHandler } from 'better-auth/node'
import { auth } from '../_auth.js'

export default toNodeHandler(auth)
