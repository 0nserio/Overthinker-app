import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

export function dismissModal(event) {
  const dialog = event.currentTarget.closest('dialog')
  if (dialog?.requestClose) dialog.requestClose()
  else dialog?.dispatchEvent(new Event('cancel', { cancelable: true }))
}

export default function Modal({ title, onClose, canClose = true, children, className = '' }) {
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function close() {
    const element = dialog.current
    if (!canClose || !element.open || element.hasAttribute('data-closing')) return
    element.setAttribute('data-closing', '')
    // Keep the dialog in the top layer until its exit finishes so focus stays trapped.
    const animations = element.getAnimations?.() ?? []
    await Promise.allSettled(animations.map(animation => animation.finished))
    if (!element.isConnected) return
    element.close()
    onClose()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={`modal ${className}`}
      onCancel={event => { event.preventDefault(); close() }}
      onClick={event => { if (event.target === event.currentTarget) close() }}
    >
      <div className="modal-inner">
        <div className="modal-heading">
          <h2 id={titleId}>{title}</h2>
          <button className="icon-button" type="button" aria-label="Close" onClick={close} disabled={!canClose}><X size={19} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
