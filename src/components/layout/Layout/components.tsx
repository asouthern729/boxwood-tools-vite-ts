import { NavLink } from "react-router"
import magpie from "@assets/magpie.png"
import boxwoodLogo from "@assets/boxwood-logo.png"
import { NAV_LINKS } from "../utils"
import { FOOTER_EXT_LINKS, MAIN_CONTENT_ID, PAGE_TOP_ID, skipToContent } from "./utils"
import { FOOTER_MESSAGE_SLOT_ID } from "@components/team/utils/FooterMessage/utils"

// Where Back To Top puts focus: ahead of everything else, so Tab goes to the skip link next
export const PageTop = () => <span id={PAGE_TOP_ID} tabIndex={-1} className="sr-only" />

// First stop for keyboard users; hidden until focused
export const SkipLink = () => (
  <a
    href={`#${ MAIN_CONTENT_ID }`}
    onClick={skipToContent}
    className="btn btn-primary btn-sm sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-3 focus:py-1">
      Skip to content
  </a>
)

export const Header = () => (
  <header className="mx-auto my-12 flex items-center gap-5">
    <img src={boxwoodLogo} alt="Boxwood Insurance Group" className="block h-26 w-auto shrink-0" />
    <div className="text-end">
      <h1 className="text-shadow-md">Boxwood Insurance Group</h1>
      <span className="text-secondary inline-block -translate-y-4 text-lg font-semibold">Employee Tools</span>
    </div>
  </header>
)

export const FooterMessageSlot = () => (
  <div id={FOOTER_MESSAGE_SLOT_ID} role="status" className="bottom-0 z-10 px-4 py-1.5 2xl:sticky" />
)

export const Footer = () => (
  <footer>
    <div className="mt-12 border-t border-base-300 pt-5 font-mono text-[0.72rem] tracking-[0.02em] text-base-content/60">
      <nav aria-label="Site pages" className="mb-[0.6rem] flex flex-wrap gap-x-[1.1rem] gap-y-[0.35rem]">
        <FooterNavLinks />
        {FOOTER_EXT_LINKS.map(({ href, label }) => (
          <FooterExtLink
            key={href}
            href={href}
            label={label} />
        ))}
      </nav>
      Boxwood Tools
    </div>

    <TynesideBanner />
  </footer>
)

const TynesideBanner = () => (
  <div className="relative h-40 shrink-0 overflow-hidden bg-[linear-gradient(to_left,var(--color-neutral),var(--color-base-300))] dark:bg-[linear-gradient(to_right,var(--color-neutral),var(--color-base-300))]">
    <a
      href="https://tyneside.io"
      target="_blank"
      rel="noopener noreferrer"
      className="absolute inset-0 z-2 flex flex-col items-center justify-center text-white no-underline"
      style={{
        fontFamily:
          "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      }}>
      <Magpie />
      <span className="text-[0.95rem] font-extrabold tracking-[6px] uppercase sm:text-lg sm:tracking-[10px]">
        Tyneside Innovations
      </span>
      <span className="mt-1 text-[0.8rem] tracking-[4px] uppercase sm:text-base sm:tracking-[8px]">
        Madison, Tennessee
      </span>
    </a>
  </div>
)

type FooterExtLinkProps = {
  href: string
  label: string
}

const FooterExtLink = ({ href, label }: FooterExtLinkProps) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="text-base-content/60 no-underline hover:underline">
      {label}
  </a>
)

const FooterNavLinks = () => (
  <>
    {NAV_LINKS.map(({ to, label }) => (
      <NavLink
        key={to}
        to={to}
        className={({ isActive }) =>
          isActive
            ? "font-semibold text-base-content no-underline"
            : "text-base-content/60 no-underline hover:underline"
        }>
        {label}
      </NavLink>
    ))}
  </>
)

const Magpie = () => (
  <img
    src={magpie}
    alt=""
    width={164}
    height={144}
    className="absolute right-0 bottom-0 z-10 hidden h-36 w-auto opacity-25 invert sm:block" />
)