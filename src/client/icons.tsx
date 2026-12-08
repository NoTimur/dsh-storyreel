/** Small inline icon set; no dependency on a DSH icon package. */
import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Svg({ size = 16, children, ...props }: IconProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>{children}</svg>
}

export function FilmIcon(props: IconProps) {
  return <Svg {...props}><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></Svg>
}

export function PlayIcon(props: IconProps) {
  return <Svg {...props}><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/></Svg>
}

export function CloseIcon(props: IconProps) {
  return <Svg {...props}><path d="M6 6l12 12M18 6L6 18"/></Svg>
}

export function RefreshIcon(props: IconProps) {
  return <Svg {...props}><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></Svg>
}

export function SparkIcon(props: IconProps) {
  return <Svg {...props}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></Svg>
}

export function ChevronIcon(props: IconProps) {
  return <Svg {...props}><path d="M9 6l6 6-6 6"/></Svg>
}

export function FolderIcon(props: IconProps) {
  return <Svg {...props}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></Svg>
}

export function DownloadIcon(props: IconProps) {
  return <Svg {...props}><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/></Svg>
}
