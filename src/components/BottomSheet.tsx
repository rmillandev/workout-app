import { useEffect, useRef, type ReactNode } from 'react'
export default function BottomSheet({
  busy,
  close,
  children,
  className,
  titleId,
}: {
  busy: boolean
  close: () => void
  children: ReactNode
  className?: string
  titleId?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      {children}
    </dialog>
  )
}
