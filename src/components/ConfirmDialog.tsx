import type { ReactNode } from 'react'
import { AlertDialog } from '@base-ui/react/alert-dialog'
import { buttonClass } from './ui'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => void
  busy?: boolean
}

export function ConfirmDialog({ open, onOpenChange, title, children, confirmLabel, onConfirm, busy = false }: Props) {
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => onOpenChange(o)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 bg-black/40 transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <AlertDialog.Popup className="fixed left-1/2 top-1/2 w-[calc(100vw-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border bg-surface p-5 text-text shadow-[0_8px_24px_rgba(0,0,0,0.12)] transition-[opacity,transform] duration-150 ease-out data-[ending-style]:opacity-0 data-[starting-style]:translate-y-[calc(-50%+4px)] data-[starting-style]:opacity-0">
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <div className="mt-3 text-base">{children}</div>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Close className={buttonClass.secondary}>Batal</AlertDialog.Close>
            <button type="button" className={buttonClass.primary} onClick={onConfirm} disabled={busy}>
              {busy ? 'Menyimpan…' : confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
