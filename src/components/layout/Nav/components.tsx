import { NavLink } from "react-router"
import { NAV_LINKS } from "../utils"

export const NavButtons = () => (
  <div className="join shadow-md">
    {NAV_LINKS.map(({ to, label }) => (
      <NavBtn
        key={to}
        to={to}
        label={label} />
    ))}
  </div>
)

const NavBtn = ({ to, label }: { to: string, label: string }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      isActive ? "btn bg-neutral-content text-neutral join-item w-28 sm:w-40" : "btn btn-ghost join-item bg-base-100/50 backdrop-blur-sm hover:bg-neutral hover:text-neutral-content w-28 sm:w-40"}>
        {label}
  </NavLink>
)