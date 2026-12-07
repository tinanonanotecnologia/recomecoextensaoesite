import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/nunito'
import App from './App'
import './styles.css'
import './extension.css'
import './studio.css'
import { animateIconClick } from './iconEffects'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
document.addEventListener('click', animateIconClick, true)

