import { ArrowUpRight, ArrowDown, Snowflake } from "lucide-react";
import { Snow } from "./FogScene";

export default function LandingPage({ storm, onCreate, onFind, demo }) {
  return (
    <header
      id="home"
      className="winter"
      style={{ "--fog": 0.24 + storm * 0.76 }}
    >
      <Snow count={65} />
      <div className="relative mx-auto max-w-[1240px] px-6 sm:px-10">
        <nav className="flex h-20 items-center justify-between border-b hair">
          <a
            href="#home"
            className="flex items-center gap-2 text-2xl font-bold tracking-tight"
          >
            <svg
              width="34"
              height="30"
              viewBox="0 0 34 30"
              fill="none"
              stroke="#b0e6ff"
              strokeWidth="3.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M2 23Q14 23 22 4M2 15Q10 15 13 4M13 26Q25 22 31 4M23 26H32" />
            </svg>
            FogLine
          </a>
          <div className="flex items-center gap-7 text-sm">
            <a className="hidden md:block" href="#board">
              Journey
            </a>
            <a className="hidden md:block" href="#recovery">
              Backup routes
            </a>
            <a className="hidden md:block" href="#family">
              Family alerts
            </a>
            <button onClick={onFind} className="btn btn-ghost">
              Find trip <ArrowUpRight size={16} />
            </button>
          </div>
        </nav>
        <article>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-sky-200">
            <Snowflake size={16} /> Winter Hacks 2026 / Bharat Builds
          </div>
          <h1>
            See through
            <br />
            the <em>fog.</em>
          </h1>
          <p className="max-w-md text-lg text-sky-100">
            Will you make your next train? Check your transfer time, find a
            backup and keep family updated.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={onCreate} className="btn btn-primary">
              Plan a trip <ArrowUpRight size={16} />
            </button>
            <a href="#board" className="btn btn-ghost">
              {demo ? "Explore demo" : "My journey"} <ArrowDown size={16} />
            </a>
          </div>
        </article>
      </div>
    </header>
  );
}
