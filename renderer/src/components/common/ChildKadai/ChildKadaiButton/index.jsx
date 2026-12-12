export default function ChildKadaiButton({
  selectedChildId = '',
  selectedChildName = '',
  disabled = false,
  onOpenKadai,
  className = '',
  label = '課',
}) {
  return (
    <button
      type="button"
      title="課題を開く"
      aria-label={`${selectedChildName || '児童'}の課題を開く`}
      disabled={disabled || !selectedChildId || !onOpenKadai}
      onClick={onOpenKadai}
      className={`bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {label}
    </button>
  )
}
