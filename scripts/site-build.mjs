import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync } from 'node:fs'

const url = process.env.VITE_RECOMECO_DIRECTORY_URL || 'https://recomecoextensaoesite.vercel.app/api/directory'
execFileSync(process.execPath, [process.env.npm_execpath, '--prefix', 'recomeco', 'run', 'build'], {
  env: { ...process.env, VITE_RECOMECO_DIRECTORY_URL: url },
  stdio: 'inherit',
})

mkdirSync('docs/assets/tunnel', { recursive: true })
for (const name of ['cleanTiming.js', 'cleanTunnel.js']) copyFileSync(`recomeco/src/${name}`, `docs/assets/tunnel/${name}`)
copyFileSync('recomeco/public/arte/tunel-tempo-limpo.png', 'docs/assets/tunnel/tunel-tempo-limpo.png')
