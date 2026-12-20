interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
}

interface ConfirmState {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
}

const state = reactive<ConfirmState>({
  open: false,
  title: 'Confirmar acción',
  message: '',
  confirmLabel: 'Eliminar',
  cancelLabel: 'Cancelar',
})

let resolver: ((value: boolean) => void) | null = null
let lastFocused: HTMLElement | null = null

export function useConfirmDialog() {
  function confirmAction(options: ConfirmOptions): Promise<boolean> {
    if (resolver) {
      resolver(false)
      resolver = null
    }
    if (import.meta.client) {
      lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    }
    state.title = options.title
    state.message = options.message
    state.confirmLabel = options.confirmLabel ?? 'Eliminar'
    state.cancelLabel = options.cancelLabel ?? 'Cancelar'
    state.open = true

    return new Promise<boolean>((resolve) => {
      resolver = resolve
    })
  }

  function respond(confirmed: boolean) {
    state.open = false
    const resolve = resolver
    resolver = null
    if (import.meta.client && lastFocused) {
      const target = lastFocused
      lastFocused = null
      nextTick(() => target.focus())
    }
    if (resolve) resolve(confirmed)
  }

  return {
    state: readonly(state),
    confirmAction,
    respond,
  }
}
