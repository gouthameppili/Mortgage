/*
 * Haven Phase 7 — LoginPage
 * Premium two-column auth layout:
 * Left: deep navy (#0B1628) brand panel with Haven mark, headline, feature list.
 * Right: clean white sign-in card with consistent Haven type, teal focus, and integrated quick demo access.
 */
import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Shield, TrendingUp, FileCheck, ArrowRight } from "lucide-react";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/Fields";
import { useAuth } from "../../context/AuthContext";
import { homeFor } from "../../components/layout/Guards";
import { required, runValidators, validEmail } from "../../utils/validation";
import { toErrorInfo } from "../../mock/simulatedApi";
import ThemeToggle from "../../components/ui/ThemeToggle";

const DEMO_ACCOUNTS = [
  {
    label: "Arjun Mehta",
    role: "Applicant",
    detail: "Stage 3 of 5 · Clean checklist",
    email: "arjun.mehta@haven.example.invalid",
    accent: "teal",
  },
  {
    label: "Meera Shah",
    role: "Applicant",
    detail: "Exception item awaiting review",
    email: "meera.shah@haven.example.invalid",
    accent: "teal",
  },
  {
    label: "Neha Sharma",
    role: "Mortgage Officer",
    detail: "Assigned queue & exception review",
    email: "neha.sharma@haven.example.invalid",
    accent: "indigo",
  },
  {
    label: "Ananya Iyer",
    role: "Processing Team",
    detail: "Applications across all stages",
    email: "ananya.iyer@haven.example.invalid",
    accent: "purple",
  },
];

const ACCENT_CLASSES = {
  teal: "bg-brand-50/80 border-brand-200 text-brand-900 hover:bg-brand-100 hover:border-brand-300 dark:bg-brand-950/40 dark:border-brand-800 dark:text-brand-300 dark:hover:bg-brand-900/60",
  indigo: "bg-indigo-50/80 border-indigo-200 text-indigo-900 hover:bg-indigo-100 hover:border-indigo-300 dark:bg-indigo-950/40 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-900/60",
  purple: "bg-purple-50/80 border-purple-200 text-purple-900 hover:bg-purple-100 hover:border-purple-300 dark:bg-purple-950/40 dark:border-purple-800 dark:text-purple-300 dark:hover:bg-purple-900/60",
};

const FEATURES = [
  {
    Icon: TrendingUp,
    label: "Live application tracking",
    sub: "Monitor every stage of your mortgage journey",
  },
  {
    Icon: FileCheck,
    label: "Guided document checklist",
    sub: "AI-assisted validation with clear feedback",
  },
  {
    Icon: Shield,
    label: "Secure access",
    sub: "Role-based access for all portal users",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setEmail("");
    setPassword("");
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {
      email: runValidators([[email, required("Email"), validEmail]]),
      password: runValidators([[password, required("Password")]]),
    };
    setFieldErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      const from = location.state?.from;
      navigate(
        from && from !== "/login" && from !== "/register" ? from : homeFor(user.role),
        { replace: true }
      );
    } catch (err) {
      setFormError(toErrorInfo(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function signInAsDemo(account) {
    setEmail(account.email);
    setPassword("haven1234");
    setFieldErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const user = await login(account.email, "haven1234");
      navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      setFormError(toErrorInfo(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col lg:flex-row bg-slate-50 dark:bg-navy-950 transition-colors">
      {/* ── Left branding panel ────────────────────────────────── */}
      <section
        className="relative flex flex-col justify-between px-8 py-10 lg:w-[42%] lg:px-14 lg:py-12 shrink-0"
        style={{ backgroundColor: "#0b1628" }}
      >
        {/* Brand mark */}
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-600 text-[15px] font-bold text-white shadow-md shadow-brand-900/50">
            H
          </span>
          <div>
            <p className="text-[14px] font-bold tracking-widest text-white">HAVEN</p>
            <p className="text-[9px] font-medium uppercase tracking-widest text-slate-400">
              Mortgage Portal
            </p>
          </div>
        </div>

        {/* Hero copy */}
        <div className="my-auto py-10 lg:py-16">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-400">
            A Clearer Way Home
          </p>
          <h2 className="mt-3 text-[32px] sm:text-[36px] font-bold leading-tight tracking-tight text-white">
            Your mortgage
            <br />
            journey, simplified.
          </h2>
          <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-slate-300">
            Track your application, manage your documents, and understand every
            next step — all in one secure, structured place.
          </p>

          {/* Feature list */}
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ Icon, label, sub }) => (
              <li key={label} className="flex items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
                >
                  <Icon className="size-4 text-brand-400" strokeWidth={1.5} />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-slate-100">
                    {label}
                  </span>
                  <span className="block text-[12px] text-slate-400">{sub}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[11px] text-slate-500">© 2026 Haven Mortgage Portal</p>
      </section>

      {/* ── Right sign-in form ──────────────────────────────────── */}
      <section className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:px-12 transition-colors">
        <div className="absolute right-6 top-6 z-20">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-lg">
          {/* Sign-in card */}
          <div className="rounded-2xl border border-slate-200 dark:border-navy-800 bg-white dark:bg-navy-900 p-7 sm:p-9 shadow-sm transition-colors">
            <div className="mb-6">
              <span className="inline-block rounded-full bg-brand-50 dark:bg-brand-950/60 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
                Welcome back
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Sign in to Haven
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Enter your credentials or choose a quick demo account below.
              </p>
            </div>

            {formError ? (
              <Alert
                tone="error"
                title={formError.code ? `Sign-in failed (${formError.code})` : "Sign-in failed"}
                className="mb-5"
              >
                {formError.message}
              </Alert>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="space-y-4" autoComplete="off">
              <Field
                label="Email address"
                htmlFor="login-email"
                required
                error={fieldErrors.email}
              >
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </Field>

              <Field
                label="Password"
                htmlFor="login-password"
                required
                error={fieldErrors.password}
              >
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="size-4" />
                    ) : (
                      <Eye aria-hidden="true" className="size-4" />
                    )}
                  </button>
                </div>
              </Field>

              <div className="flex items-center pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="size-3.5 rounded accent-brand-600"
                  />
                  Remember me
                </label>
              </div>

              <Button type="submit" size="lg" className="w-full mt-2" loading={submitting}>
                Sign in
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
              New applicant?{" "}
              <Link
                to="/register"
                className="font-semibold text-brand-700 dark:text-brand-400 hover:underline"
              >
                Create an account
              </Link>
            </p>

            {/* ── Integrated Demo Accounts ────────────────────────── */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-navy-800" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white dark:bg-navy-900 px-3 font-semibold tracking-wider text-slate-400 dark:text-slate-500">
                  Quick Demo Sign-in
                </span>
              </div>
            </div>

            <section
              aria-labelledby="demo-heading"
              className="rounded-xl border border-dashed border-slate-200 dark:border-navy-800 bg-slate-50/60 dark:bg-navy-950/40 p-4 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <h2
                  id="demo-heading"
                  className="text-[12px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  Demo accounts
                </h2>
                <code className="rounded bg-white dark:bg-navy-800 border border-slate-200 dark:border-navy-700 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  haven1234
                </code>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                Click any role to sign in instantly with demo data:
              </p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <li key={account.email}>
                    <button
                      type="button"
                      onClick={() => signInAsDemo(account)}
                      disabled={submitting}
                      className={`w-full rounded-lg border px-3 py-2 text-left text-[12px] transition-colors disabled:opacity-50 flex items-center justify-between ${ACCENT_CLASSES[account.accent]}`}
                    >
                      <div className="min-w-0 pr-1">
                        <span className="block font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {account.label}
                        </span>
                        <span className="block text-[11px] font-medium opacity-80">{account.role}</span>
                      </div>
                      <ArrowRight className="size-3.5 opacity-60 shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
