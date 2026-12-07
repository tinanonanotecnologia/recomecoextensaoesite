import { execFileSync } from 'node:child_process'

const url = process.env.VITE_RECOMECO_DIRECTORY_URL || 'https://recomecoextensaoesite.vercel.app/api/directory'
execFileSync(process.execPath, [process.env.npm_execpath, '--prefix', 'recomeco', 'run', 'build'], {
  env: { ...process.env, VITE_RECOMECO_DIRECTORY_URL: url },
  stdio: 'inherit',
})
