import { spawn } from 'node:child_process'
import { startServer } from './server.js'

function openBrowser(address) {
  const [command, ...args] = process.platform === 'win32'
    ? ['rundll32.exe', 'url.dll,FileProtocolHandler', address]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', address]
  const child = spawn(command, args, { stdio: 'ignore', detached: true, windowsHide: true })
  const fallback = () => console.warn('Open ' + address + ' in your browser.')
  child.on('error', fallback)
  child.on('exit', code => { if (code) fallback() })
  child.unref()
}

try {
  const { address } = await startServer()
  console.log('One Corner  ' + address)
  if (!process.argv.includes('--no-open')) openBrowser(address)
} catch (error) {
  console.error('Could not start One Corner (' + (error.code || error.message) + ')')
  process.exitCode = 1
}
