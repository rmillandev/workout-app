export default function SectionTabs({
  options,
  section,
  select,
}: {
  options: string[]
  section: string
  select: (s: string) => void
}) {
  return (
    <div className="switch">
      {options.map((k) => (
        <button
          key={k}
          aria-pressed={section === k}
          className={section === k ? 'on' : ''}
          onClick={() => select(k)}
        >
          {k}
        </button>
      ))}
    </div>
  )
}
