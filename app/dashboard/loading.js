import Loader from '../loader.jsx'

// Shown while any /dashboard/** page (or the dashboard layout's own session/user lookup) is
// loading — covers navigation between Employees, KPIs, Skills, Assignments, etc.
export default function Loading() {
  return <Loader />
}
