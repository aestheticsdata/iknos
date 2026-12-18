import { AuthChassis } from "@components/auth/AuthChassis";
import { AUTH_PAGE } from "@components/auth/interfaces/authTypes";
import { LEGAL } from "@text/auth";

/** The legal notice — a key/value list on the same chassis as the three forms (§5.7). */
const AboutPage = () => (
  <AuthChassis page={AUTH_PAGE.about}>
    <dl className="flex flex-col">
      {LEGAL.map((entry) => (
        <div
          className="flex items-center gap-4.5 border-b border-ink-800 py-2.25 last:border-b-0"
          key={entry.k}
        >
          <dt className="w-[88px] flex-none text-dense text-slate-500">{entry.k}</dt>
          <dd className="flex-1 text-dense text-slate-100">{entry.v}</dd>
        </div>
      ))}
    </dl>
  </AuthChassis>
);

export default AboutPage;
