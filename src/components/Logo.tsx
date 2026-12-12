import { Link } from '../router'
import { Wordmark } from './Brand'

export function Logo({ to = '/', light }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className="logo" aria-label="knowme home">
      {light ? <Wordmark color="#FFFFFF" markColor="#FFFFFF" /> : <Wordmark className="themed" />}
    </Link>
  )
}
