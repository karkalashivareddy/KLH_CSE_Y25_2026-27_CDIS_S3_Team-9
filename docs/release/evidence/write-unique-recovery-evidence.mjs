import { open } from 'node:fs/promises'
import path from 'node:path'

export async function writeUniqueRecoveryEvidence(directory, prefix, value, now = new Date()) {
  if (!/^[a-z][a-z0-9-]*$/.test(prefix)) throw new TypeError('Recovery evidence prefix is invalid.')
  const timestamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const content = `${JSON.stringify(value, null, 2)}\n`

  for (let suffix = 0; suffix < 1000; suffix += 1) {
    const filename = `${prefix}-recovery-${timestamp}${suffix ? `-${suffix}` : ''}.json`
    const evidencePath = path.join(directory, filename)
    try {
      const handle = await open(evidencePath, 'wx')
      try {
        await handle.writeFile(content, 'utf8')
      } finally {
        await handle.close()
      }
      return evidencePath
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
    }
  }

  throw new Error('Could not allocate a unique recovery evidence filename.')
}
