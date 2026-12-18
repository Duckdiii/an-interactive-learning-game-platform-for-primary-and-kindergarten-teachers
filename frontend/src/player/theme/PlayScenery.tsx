import { useTheme } from './useTheme'

/** Scenery sits behind the board. The foreground stays at the edges of the viewport. */
export default function PlayScenery() {
  const theme = useTheme()

  if (theme.id === 'farm') {
    return (
      <div aria-hidden="true" className="orchard-scenery">
        <div className="orchard-distance" />
        <div className="orchard-ground" />
        <div className="orchard-foreground" />
      </div>
    )
  }

  return theme.bgUrl ? (
    <div aria-hidden="true" className="play-scenery pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div className="h-full w-full bg-cover bg-center opacity-35 animate-subtle-drift"
        style={{ backgroundImage: `url(${theme.bgUrl})` }} />
    </div>
  ) : null
}
