import { readFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const pkgPath = path.join(root, 'package.json')
const depsDocPath = path.resolve(root, '../../docs/ui-redesign/DEPENDENCIES.md')

function collectBadPins(obj, section, failures) {
  if (!obj) return
  for (const [name, version] of Object.entries(obj)) {
    if (typeof version !== 'string') {
      failures.push(`${section}:${name} is not a string`)
      continue
    }
    if (/^[~^*]/.test(version) || version.includes('x') || version.includes('X') || version === 'latest' || version.includes('workspace:') || version.includes('file:') || version.includes('git')) {
      failures.push(`${section}:${name} has non-exact/disallowed version ${version}`)
    }
  }
}

async function main() {
  const pkg = JSON.parse(await readFile(pkgPath, 'utf8'))
  const failures = []
  collectBadPins(pkg.dependencies, 'dependencies', failures)
  collectBadPins(pkg.devDependencies, 'devDependencies', failures)
  collectBadPins(pkg.optionalDependencies, 'optionalDependencies', failures)
  collectBadPins(pkg.peerDependencies, 'peerDependencies', failures)

  let depsDoc = ''
  try {
    depsDoc = await readFile(depsDocPath, 'utf8')
  } catch {
    failures.push(`Missing dependency documentation: ${depsDocPath}`)
  }
  if (depsDoc && !/apps\/web\/package\.json|package-lock\.json|exact/i.test(depsDoc)) {
    failures.push(`Dependency doc does not clearly reference exact pins: ${depsDocPath}`)
  }

  if (failures.length > 0) {
    console.error('Dependency pin check failed:')
    for (const failure of failures) console.error(`- ${failure}`)
    process.exit(1)
  }

  console.log('Dependency pin check passed (exact pins, docs reference present).')
}

await main()