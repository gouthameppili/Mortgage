/*
 * Haven Phase 7 — RegisterPage
 * Consistent two-column layout matching LoginPage visual identity.
 * Left: same deep navy panel with Haven brand + feature bullets.
 * Right: white registration form card.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Home, ListChecks, MessageCircle } from "lucide-react";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/Fields";
import { useAuth } from "../../context/AuthContext";
import { homeFor } from "../../components/layout/Guards";
import {
  maxLength,
  minLength,
  required,
  runValidators,
  validEmail,
  validPassword,
} from "../../utils/validation";
import { toErrorInfo } from "../../mock/simulatedApi";
import ThemeToggle from "../../components/ui/ThemeToggle";

const FEATURES = [
  {
    Icon: Check,
    label: "Track your mortgage application",
    sub: "Stay informed at every stage",
  },
  {
    Icon: ListChecks,
    label: "Submit and validate documents",
    sub: "AI-assisted document checks",
  },
  {
    Icon: MessageCircle,
    label: "Get instant answers",
    sub: "Your mortgage copilot, anytime",
  },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    dateOfBirth: "",
    address: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (e) => setValues((v) => ({ ...v, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = {
      name: runValidators([
        [values.name, required("Full name"), minLength("Full name", 1), maxLength("Full name", 200)],
      ]),
      email: runValidators([[values.email, required("Email"), validEmail]]),
      phone: runValidators([
        [values.phone, required("Phone number"), maxLength("Phone number", 20)],
      ]),
      password: runValidators([
        [values.password, required("Password"), validPassword],
      ]),
      confirmPassword: runValidators([
        [values.confirmPassword, required("Password confirmation")],
      ]),
    };
    if (!nextErrors.confirmPassword && values.confirmPassword !== values.password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setFormError(null);
    setSubmitting(true);
    try {
      const user = await register({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone.trim(),
        ...(values.dateOfBirth ? { dateOfBirth: values.dateOfBirth } : {}),
        ...(values.address.trim() ? { address: values.address.trim() } : {}),
      });
      navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      const info = toErrorInfo(err);
      if (info.details?.length > 0) {
        setFieldErrors(
          Object.fromEntries(info.details.map((d) => [d.field, d.message]))
        );
      } else {
        setFormError(info);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col lg:flex-row">
      {/* ── Left branding panel ── same visual identity as login ── */}
      <section
        className="relative flex flex-col px-8 py-10 lg:w-[42%] lg:px-14 lg:py-14"
        style={{ backgroundColor: "#0b1628" }}
      >
        {/* Brand mark */}
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-600 text-[15px] font-bold text-white">
            H
          </span>
          <div>
            <p className="text-[14px] font-bold tracking-widest text-white">HAVEN</p>
            <p className="text-[9px] font-medium uppercase tracking-widest text-slate-500">
              Mortgage Portal
            </p>
          </div>
        </div>

        <div className="flex-1 py-12 lg:py-0">
          <div className="lg:mt-32">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-400">
              Start Your Journey
            </p>
            <h2 className="mt-3 text-[32px] font-bold leading-tight tracking-tight text-white">
              Mortgage Application
              <br />
              Tracker &amp; Document Copilot
            </h2>
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-slate-400">
              One secure place for your application, documents, and every step
              of your mortgage journey.
            </p>

            <ul className="mt-10 space-y-5">
              {FEATURES.map(({ Icon, label, sub }) => (
                <li key={label} className="flex items-start gap-3.5">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: "rgba(255,255,255,0.06)" }}
                  >
                    <Icon className="size-4 text-brand-400" strokeWidth={1.5} />
                  </span>
                  <span>
                    <span className="block text-[13px] font-semibold text-slate-200">
                      {label}
                    </span>
                    <span className="block text-[12px] text-slate-500">{sub}</span>
                  </span>
                </li>
              ))}
            </ul>

            {/* Illustration hint */}
            <div
              aria-hidden="true"
              className="mt-10 hidden items-center gap-3 rounded-2xl p-6 lg:flex"
              style={{ backgroundColor: "rgba(255,255,255,0.04)" }}
            >
              <span
                className="flex size-14 items-center justify-center rounded-2xl"
                style={{ backgroundColor: "rgba(255,255,255,0.08)" }}
              >
                <Home className="size-7 text-white" strokeWidth={1.5} />
              </span>
              <span className="rotate-3 flex size-12 items-center justify-center rounded-xl bg-white shadow-lg">
                <ListChecks className="size-6 text-brand-600" />
              </span>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-600">© 2026 Haven Mortgage Portal</p>
      </section>

      {/* ── Right form ──────────────────────────────────────────── */}
      <section className="relative flex flex-1 items-start justify-center bg-slate-50 dark:bg-navy-950 px-4 py-10 sm:px-8 lg:items-center transition-colors">
        <div className="absolute right-6 top-6 z-20">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-2xl">
          <div className="rounded-2xl border border-slate-200 dark:border-navy-800 bg-white dark:bg-navy-900 p-8 shadow-sm sm:p-10 transition-colors">
            <div className="mb-7 text-center">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Create your Haven account
              </h1>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Register to start your mortgage application journey
              </p>
            </div>

            {formError ? (
              <Alert
                tone="error"
                title={
                  formError.code
                    ? `Registration failed (${formError.code})`
                    : "Registration failed"
                }
                className="mb-6"
              >
                {formError.message}
              </Alert>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <Field
                label="Full name"
                htmlFor="register-name"
                required
                error={fieldErrors.name}
              >
                <Input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  value={values.name}
                  invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
                  onChange={update("name")}
                  placeholder="Enter your full name"
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Email address"
                  htmlFor="register-email"
                  required
                  error={fieldErrors.email}
                >
                  <Input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    value={values.email}
                    invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                    onChange={update("email")}
                    placeholder="you@example.com"
                  />
                </Field>
                <Field
                  label="Phone number"
                  htmlFor="register-phone"
                  required
                  error={fieldErrors.phone}
                  hint="Required so the bank can contact you."
                >
                  <Input
                    id="register-phone"
                    type="tel"
                    autoComplete="tel"
                    value={values.phone}
                    invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? "register-phone-error" : undefined}
                    onChange={update("phone")}
                    placeholder="+91 98765 43210"
                  />
                </Field>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Password"
                  htmlFor="register-password"
                  required
                  error={fieldErrors.password}
                  hint="Minimum 8 characters."
                >
                  <Input
                    id="register-password"
                    type="password"
                    autoComplete="new-password"
                    value={values.password}
                    invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password ? "register-password-error" : undefined
                    }
                    onChange={update("password")}
                    placeholder="Create a password"
                  />
                </Field>
                <Field
                  label="Confirm password"
                  htmlFor="register-confirm-password"
                  required
                  error={fieldErrors.confirmPassword}
                >
                  <Input
                    id="register-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={values.confirmPassword}
                    invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={
                      fieldErrors.confirmPassword
                        ? "register-confirm-password-error"
                        : undefined
                    }
                    onChange={update("confirmPassword")}
                    placeholder="Confirm your password"
                  />
                </Field>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label={
                    <>
                      Date of birth{" "}
                      <span className="text-[12px] font-normal text-slate-400">
                        (Optional)
                      </span>
                    </>
                  }
                  htmlFor="register-dob"
                  error={fieldErrors.dateOfBirth}
                >
                  <Input
                    id="register-dob"
                    type="date"
                    value={values.dateOfBirth}
                    invalid={Boolean(fieldErrors.dateOfBirth)}
                    onChange={update("dateOfBirth")}
                  />
                </Field>
                <Field
                  label={
                    <>
                      Address{" "}
                      <span className="text-[12px] font-normal text-slate-400">
                        (Optional)
                      </span>
                    </>
                  }
                  htmlFor="register-address"
                  error={fieldErrors.address}
                >
                  <Input
                    id="register-address"
                    type="text"
                    autoComplete="street-address"
                    value={values.address}
                    invalid={Boolean(fieldErrors.address)}
                    onChange={update("address")}
                    placeholder="Your home address"
                  />
                </Field>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={submitting}
              >
                Create account
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-brand-700 dark:text-brand-400 hover:underline"
              >
                Sign in
              </Link>
            </p>

            <p className="mt-3 text-center text-[11px] text-slate-400 dark:text-slate-500">
              Public registration creates Applicant accounts only. Officer and
              processing-team accounts are provisioned by the bank.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
