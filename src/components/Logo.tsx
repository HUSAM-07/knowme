import { Link } from '../router'
import { Wordmark } from './Brand'

export function Logo({ to = '/', light }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className="logo" aria-label="knowme home">
      <Wordmark color={light ? '#FFFFFF' : '#111111'} markColor={light ? '#FFFFFF' : '#0A1FCA'} />
    </Link>
  )
}
