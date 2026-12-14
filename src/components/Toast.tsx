interface ToastProps {
  message: string
}

export function Toast({ message }: ToastProps) {
  return (
    <div className="toast" role="status">
      <span className="toast-dot" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
