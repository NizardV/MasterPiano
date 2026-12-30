const PATHS = {
  path: 'M5 19c0-4 14-3 14-7s-9-2-9-6M10 6a2 2 0 1 1 0-.01M5 19a2 2 0 1 0 0 .01',
  target: 'M9 18V5l11-2v13M9 18a3 2.4 0 1 1-6 0a3 2.4 0 1 1 6 0M20 16a3 2.4 0 1 1-6 0a3 2.4 0 1 1 6 0',
  circle: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 3v5M12 16v5M3 12h5M16 12h5',
  plug: 'M3 5h18v14H3zM9 5v8M15 5v8M9 13v6M15 13v6',
  play: 'M8 5l11 7l-11 7z',
  stop: 'M7 7h10v10H7z',
  person: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8M4 21c0-9 16-9 16 0',
  arrow: 'M5 12h14M13 6l6 6l-6 6',
}
export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
)
