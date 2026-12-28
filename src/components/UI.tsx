import { useId, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, X, type LucideIcon } from 'lucide-react'
import BottomSheet from './BottomSheet'

export function IconButton({
  icon: Icon,
  label,
  onClick,
  disabled = false,
  className = '',
}: {
  icon: LucideIcon
  label: string
  onClick: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      className={'icon-btn ' + className}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      type="button"
    >
      <Icon size={20} />
    </button>
  )
}
export function Modal({
  title,
  close,
  children,
  busy = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  busy?: boolean
}) {
  const id = useId()
  return (
    <BottomSheet close={close} titleId={id} busy={busy}>
      <div className="modal-head flex items-center justify-between">
        <h2 id={id}>{title}</h2>
        <IconButton icon={X} label="Cerrar" onClick={close} disabled={busy} />
      </div>
      <div className="modal-body">{children}</div>
    </BottomSheet>
  )
}
export function Confirm({
  title,
  text,
  yes,
  close,
  action = 'Eliminar',
  danger = true,
}: {
  title: string
  text: string
  yes: () => void
  close: () => void
  action?: string
  danger?: boolean
}) {
  return (
    <Modal title={title} close={close}>
      <p>{text}</p>
      <div className="actions">
        <button className="btn secondary" onClick={close}>
          Cancelar
        </button>
        <button className={'btn ' + (danger ? 'danger' : '')} onClick={yes}>
          {action}
        </button>
      </div>
    </Modal>
  )
}
export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="heading flex items-center justify-between gap-3">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="empty panel">
      <Icon size={32} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}
export function SwitchDate({ label, step }: { label: string; step: (amount: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      <IconButton label="Anterior" onClick={() => step(-1)} icon={ChevronLeft} />
      <strong>{label}</strong>
      <IconButton label="Siguiente" onClick={() => step(1)} icon={ChevronRight} />
    </div>
  )
}
