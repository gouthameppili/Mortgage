/*
 * Haven Phase 7 — NewApplicationPage
 * Premium two-column application creation workflow.
 * Form on left, instructional / reassurance card on right.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarCheck, ListChecks, ShieldCheck, Sparkles } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardBody, CardHeader } from "../../components/ui/Card";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import { Field, Input, Select } from "../../components/ui/Fields";
import { PROPERTY_TYPES, PROPERTY_TYPE_LABELS } from "../../constants/documentTypes";
import { applicationService } from "../../services/applicationService";
import { toErrorInfo } from "../../mock/simulatedApi";
import { parseRupeesToPaise } from "../../utils/format";
import { minLength, positiveAmount, required, runValidators } from "../../utils/validation";

const HINTS = [
  {
    icon: ShieldCheck,
    bubble: "bg-emerald-50 text-emerald-600",
    title: "Secure by design",
    copy: "Your application is visible only to authorized users.",
  },
  {
    icon: ListChecks,
    bubble: "bg-slate-100 text-slate-500",
    title: "Document checklist",
    copy: "We'll create your required checklist after submission.",
  },
  {
    icon: Sparkles,
    bubble: "bg-brand-50 text-brand-700",
    title: "Guided assistance",
    copy: "Haven Assistant can explain your next steps.",
  },
];

export default function NewApplicationPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    propertyAddress: "",
    propertyType: "",
    estimatedPropertyValue: "",
    requestedLoanAmount: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  }

  function validate() {
    const nextErrors = {
      propertyAddress: runValidators([
        [values.propertyAddress, required("Property address"), minLength("Property address", 5)],
      ]),
      propertyType: runValidators([[values.propertyType, required("Property type")]]),
      estimatedPropertyValue: runValidators([
        [values.estimatedPropertyValue, required("Estimated property value"), positiveAmount("Estimated property value")],
      ]),
      requestedLoanAmount: runValidators([
        [values.requestedLoanAmount, required("Requested loan amount"), positiveAmount("Requested loan amount")],
      ]),
    };
    return nextErrors;
  }

  function buildPayload() {
    return {
      propertyAddress: values.propertyAddress.trim(),
      propertyType: values.propertyType,
      estimatedPropertyValuePaise: parseRupeesToPaise(values.estimatedPropertyValue),
      requestedLoanAmountPaise: parseRupeesToPaise(values.requestedLoanAmount),
    };
  }

  async function handleSubmit(submitAfterCreate) {
    const nextErrors = validate();
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    const payload = buildPayload();
    if (
      Number.isNaN(payload.estimatedPropertyValuePaise) ||
      Number.isNaN(payload.requestedLoanAmountPaise)
    ) {
      setFieldErrors({
        estimatedPropertyValuePaise: Number.isNaN(payload.estimatedPropertyValuePaise)
          ? "Enter a valid estimated property value in rupees."
          : undefined,
        requestedLoanAmountPaise: Number.isNaN(payload.requestedLoanAmountPaise)
          ? "Enter a valid requested loan amount in rupees."
          : undefined,
      });
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const created = await applicationService.createApplication(payload);
      if (submitAfterCreate) {
        await applicationService.submitApplication(created.id);
        navigate(`/app/applications/${created.id}/submitted`);
      } else {
        navigate(`/app/applications/${created.id}`);
      }
    } catch (err) {
      const info = toErrorInfo(err);
      if (info.details && info.details.length > 0) {
        setFieldErrors(
          Object.fromEntries(info.details.map((detail) => [detail.field, detail.message]))
        );
      } else {
        setFormError(info);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow="Applications / New"
        title="Start your mortgage application"
        subtitle="Tell us a little about the property and loan you're looking for."
        actions={<Badge tone="teal">Step 1 of 2</Badge>}
      />

      {formError ? (
        <Alert tone="error" title="The application could not be saved" className="mb-6">
          {formError.message}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit(true);
          }}
        >
          <Card>
            <CardHeader title="Property details" description="All fields marked * are required" />
            <CardBody className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Property type" htmlFor="property-type" required error={fieldErrors.propertyType}>
                  <Select
                    id="property-type"
                    value={values.propertyType}
                    invalid={Boolean(fieldErrors.propertyType)}
                    aria-describedby={fieldErrors.propertyType ? "property-type-error" : undefined}
                    onChange={update("propertyType")}
                  >
                    <option value="">Select property type</option>
                    {PROPERTY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {PROPERTY_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field
                label="Property address"
                htmlFor="property-address"
                required
                error={fieldErrors.propertyAddress}
                hint="5–500 characters."
              >
                <textarea
                  id="property-address"
                  rows={3}
                  value={values.propertyAddress}
                  aria-invalid={Boolean(fieldErrors.propertyAddress) || undefined}
                  aria-describedby={
                    fieldErrors.propertyAddress ? "property-address-error" : undefined
                  }
                  onChange={update("propertyAddress")}
                  placeholder="Enter complete property address"
                  className="block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Estimated property value (₹)"
                  htmlFor="property-value"
                  required
                  error={fieldErrors.estimatedPropertyValue}
                  hint="Entered in rupees; sent to the API as paise."
                >
                  <Input
                    id="property-value"
                    type="text"
                    inputMode="numeric"
                    value={values.estimatedPropertyValue}
                    invalid={Boolean(fieldErrors.estimatedPropertyValue)}
                    aria-describedby={
                      fieldErrors.estimatedPropertyValue ? "property-value-error" : undefined
                    }
                    onChange={update("estimatedPropertyValue")}
                    placeholder="e.g. 6000000"
                  />
                </Field>
                <Field
                  label="Requested loan amount (₹)"
                  htmlFor="loan-amount"
                  required
                  error={fieldErrors.requestedLoanAmount}
                  hint="Entered in rupees; sent to the API as paise."
                >
                  <Input
                    id="loan-amount"
                    type="text"
                    inputMode="numeric"
                    value={values.requestedLoanAmount}
                    invalid={Boolean(fieldErrors.requestedLoanAmount)}
                    aria-describedby={fieldErrors.requestedLoanAmount ? "loan-amount-error" : undefined}
                    onChange={update("requestedLoanAmount")}
                    placeholder="e.g. 4200000"
                  />
                </Field>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                <Button
                  variant="secondary"
                  onClick={() => handleSubmit(false)}
                  loading={submitting}
                  disabled={submitting}
                >
                  Save draft
                </Button>
                <Button type="submit" variant="accent" loading={submitting} disabled={submitting}>
                  Continue →
                </Button>
              </div>
            </CardBody>
          </Card>
        </form>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Before you begin" />
            <CardBody>
              <p className="text-[13px] leading-relaxed text-slate-500">
                Keep your property details and estimated loan amount handy. You can save your
                progress as a draft and return later.
              </p>
              <ul className="mt-5 space-y-4">
                {HINTS.map(({ icon: Icon, bubble, title, copy }) => (
                  <li key={title} className="flex items-start gap-3">
                    <span aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${bubble}`}>
                      <Icon className="size-4" strokeWidth={2} />
                    </span>
                    <div>
                      <span className="block text-[13px] font-semibold text-slate-900">{title}</span>
                      <span className="block text-xs text-slate-500">{copy}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                <CalendarCheck aria-hidden="true" className="size-4 text-brand-600 shrink-0" />
                <span>
                  Submitting generates the 5 mandatory checklist items and enters Document Collection.
                </span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
