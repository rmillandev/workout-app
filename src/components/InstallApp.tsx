import { useState } from 'react'
import { Download, Monitor, Share, Smartphone } from 'lucide-react'
import { requestInstall, usePwa } from '../services/pwa'
import { Modal } from './UI'

const instructions = [
  {
    icon: Smartphone,
    title: 'Android · Chrome',
    text: 'Abre el menú ⋮ y elige Agregar a la pantalla principal. Luego toca Instalar.',
  },
  {
    icon: Share,
    title: 'iPhone o iPad · Safari',
    text: 'Toca Compartir y elige Agregar a la pantalla de inicio. Activa Abrir como app web si aparece y pulsa Agregar.',
  },
  {
    icon: Monitor,
    title: 'Computador · Chrome o Edge',
    text: 'Busca el icono de instalación en la barra de direcciones o la opción de instalar en el menú del navegador.',
  },
]

export function InstallApp() {
  const installed = usePwa((s) => s.installed)
  const worker = usePwa((s) => s.worker)
  const [help, setHelp] = useState(false)
  const [busy, setBusy] = useState(false)

  async function install() {
    setBusy(true)
    const prompted = await requestInstall()
    setBusy(false)
    setHelp(!prompted)
  }

  if (installed && worker === 'idle') return null
  return (
    <div className="install-app">
      {!installed && (
        <button type="button" className="install-button" disabled={busy} onClick={install}>
          <Download size={17} aria-hidden="true" />
          Instalar Workout
        </button>
      )}
      {worker === 'update' && (
        <small role="status">
          Hay una nueva versión. Cuando termines, cierra todas las ventanas de Workout y vuelve a
          abrir la app para actualizarla.
        </small>
      )}
      {worker === 'unavailable' && (
        <small role="status">La interfaz sin conexión no está disponible en este navegador.</small>
      )}
      {help && !installed && (
        <Modal title="Instalar Workout" close={() => setHelp(false)}>
          {!window.isSecureContext && (
            <p className="mb-4">Abre Workout desde una dirección HTTPS para poder instalarlo.</p>
          )}
          <ul className="install-steps">
            {instructions.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="tile">
                  <Icon size={21} aria-hidden="true" />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </div>
  )
}
