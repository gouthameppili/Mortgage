/*
 * Haven Phase 7 — ApplicationDetailsCard
 * Property & Loan details grid.
 */
import Card, { CardBody, CardHeader } from "../ui/Card";
import { formatDateTime, formatPaise } from "../../utils/format";
import { PROPERTY_TYPE_LABELS } from "../../constants/documentTypes";

export default function ApplicationDetailsCard({ application }) {
  const rows = [
    ["Property address", application.propertyAddress],
    ["Property type", PROPERTY_TYPE_LABELS[application.propertyType] || application.propertyType],
    ["Estimated property value", formatPaise(application.estimatedPropertyValuePaise)],
    ["Requested loan amount", formatPaise(application.requestedLoanAmountPaise)],
    ["Valuation date", application.valuationDate ? formatDateTime(application.valuationDate) : "—"],
    ["Created", formatDateTime(application.createdAt)],
    ["Last updated", formatDateTime(application.updatedAt)],
  ];
  return (
    <Card>
      <CardHeader title="Application details" />
      <CardBody>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {label}
              </dt>
              <dd className="mt-1 break-words text-sm font-semibold text-slate-800">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}
