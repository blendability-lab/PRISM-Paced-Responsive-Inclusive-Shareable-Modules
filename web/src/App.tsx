import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { api } from './api'
import icon from './prism-icon.png'
import Dashboard from './views/Dashboard'
import Doctor from './views/Doctor'
import ModuleDetail from './views/ModuleDetail'
import Wizard from './views/Wizard'

export default function App(): JSX.Element {
  const [doctorBad, setDoctorBad] = useState(0)

  useEffect(() => {
    api
      .doctor()
      .then((checks) => setDoctorBad(checks.filter((c) => !c.ok && !c.optional).length))
      .catch(() => setDoctorBad(0))
  }, [])

  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <div className="brand">
          <img src={icon} alt="" />
          <span>
            PRISM
            <span className="faint" style={{ display: 'block', fontWeight: 400, lineHeight: 1.25 }}>
              Paced, Responsive, Inclusive, Shareable Modules
            </span>
          </span>
        </div>
        <NavLink to="/" end className={({ isActive }) => `nav${isActive ? ' active' : ''}`}>
          Lessons
        </NavLink>
        <NavLink to="/doctor" className={({ isActive }) => `nav${isActive ? ' active' : ''}`}>
          Setup{doctorBad > 0 ? ` (${doctorBad})` : ''}
        </NavLink>
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/modules/:slug" element={<ModuleDetail />} />
          <Route path="/modules/:slug/wizard" element={<Wizard />} />
          <Route path="/doctor" element={<Doctor />} />
        </Routes>
      </main>
    </div>
  )
}
