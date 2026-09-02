import StarRating from './star-rating.jsx'

function SkilledGroup({ title, rating, employees, skillsKey }) {
  if (employees.length === 0) return null
  return (
    <div className="skilled-group">
      <h4 className="kpi-comments-heading skilled-group-heading">
        {title}
        <StarRating value={rating} size="sm" />
        <span className="kpi-meta">
          ({employees.length} employee{employees.length === 1 ? '' : 's'})
        </span>
      </h4>
      <div className="skilled-employee-list">
        {employees.map((employee) => (
          <div className="skilled-employee-row" key={employee.id}>
            <span className="kpi-title">{employee.name || employee.email}</span>
            <div className="skill-chip-list">
              {employee[skillsKey].map((name) => (
                <span className="skill-chip" key={name}>
                  {name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// Two groupings, not mutually exclusive -- an employee with both a 4-star and a 5-star skill
// shows up in both lists, once per tier, alongside just the skills that earned that tier.
export default function SkilledEmployees({ fourStar = [], fiveStar = [] }) {
  if (fourStar.length === 0 && fiveStar.length === 0) return null

  return (
    <div className="card fade-in-up skilled-employees-card">
      <h3 className="section-heading" style={{ marginTop: 0 }}>
        Top skilled employees
      </h3>
      <SkilledGroup title="5-star" rating={5} employees={fiveStar} skillsKey="fiveStarSkills" />
      <SkilledGroup title="4-star" rating={4} employees={fourStar} skillsKey="fourStarSkills" />
    </div>
  )
}
