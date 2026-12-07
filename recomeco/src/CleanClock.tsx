import { useEffect, useState } from 'react'
import { cleanDuration } from './cleanTiming.js'

const units = [
  ['anos', 'anos'], ['meses', 'meses'], ['dias', 'dias'],
  ['h', 'horas'], ['min', 'minutos'], ['s', 'segundos'],
]

export function CleanClock({ since }: { since?: number }) {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (since === undefined) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [since])

  const values = since === undefined ? [] : cleanDuration(since, now)
  return <div className="clean-clock" role="group" aria-label="Tempo limpo geral" title="Tempo desde o início do acompanhamento ou o último uso registrado">
    <span className="clean-clock-title">Tempo limpo</span>
    {since === undefined ? <span className="clean-clock-empty">Inicie um acompanhamento</span> :
      <div className="clean-clock-digits">{units.map(([label, name], index) => <span key={name} className="clean-clock-unit" aria-label={`${values[index]} ${name}`}>
        <strong>{String(values[index]).padStart(2, '0')}</strong><small aria-hidden="true">{label}</small>
      </span>)}</div>}
  </div>
}
