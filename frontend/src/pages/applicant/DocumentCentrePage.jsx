/*
 * Haven Phase 7 — DocumentCentrePage
 * Document Centre: Metrics cards, application selector, required documents list,
 * expanding UploadPanel, and status feedback.
 */
import { useMemo, useState } from "react";
import { Plus, Upload, X } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardBody, CardHeader, KpiCard } from "../../components/ui/Card";
import Alert from "../../components/ui/Alert";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { SkeletonList } from "../../components/ui/Loading";
import UploadPanel from "../../components/domain/UploadPanel";
import { ChecklistStatusBadge, RowIcon } from "../../components/domain/StatusBadges";
import { applicationService } from "../../services/applicationService";
import { documentService } from "../../services/documentService";
import { useAsyncResource } from "../../utils/useAsyncResource";
import { formatDate } from "../../utils/format";
import { CHECKLIST_TYPE_LABELS } from "../../constants/documentTypes";

export default function DocumentCentrePage() {
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [expandedItemId, setExpandedItemId] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);

  const applications = useAsyncResource(() => applicationService.listMyApplications());

  const activeApplicationId = useMemo(() => {
    if (!applications.data) return null;
    const items = applications.data.items;
    if (items.length === 0) return null;
    if (selectedApplicationId && items.some((entry) => entry.id === selectedApplicationId)) {
      return selectedApplicationId;
    }
    const preferred =
      items.find((entry) => entry.status === "ACTIVE") ||
      items.find((entry) => entry.status === "DRAFT") ||
      items[0];
    return preferred.id;
  }, [applications.data, selectedApplicationId]);

  const detail = useAsyncResource(
    () =>
      activeApplicationId
        ? applicationService.getApplicationDetail(activeApplicationId)
        : Promise.resolve(null),
    [activeApplicationId]
  );
  const documents = useAsyncResource(
    () =>
      activeApplicationId
        ? documentService.listApplicationDocuments(activeApplicationId)
        : Promise.resolve(null),
    [activeApplicationId]
  );

  if (applications.loading) return <SkeletonList rows={4} rowHeight="h-24" />;
  if (applications.error)
    return <ErrorState error={applications.error} onRetry={applications.reload} />;

  const items = applications.data.items;
  if (items.length === 0) {
    return (
      <div className="animate-haven-fade">
        <PageHeader
          eyebrow="Documents"
          title="Document centre"
          subtitle="Upload the required documents and review validation feedback."
        />
        <EmptyState
          title="No application to upload against"
          description="Create and submit a mortgage application first — the mandatory document checklist is generated on submission."
        />
      </div>
    );
  }
  if (detail.loading || documents.loading || !detail.data) return <SkeletonList rows={4} rowHeight="h-24" />;
  if (detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} />;

  const application = detail.data;
  const documentsByItem = new Map();
  for (const document of documents.data?.items || []) {
    const list = documentsByItem.get(document.checklistItemId) || [];
    list.push(document);
    documentsByItem.set(document.checklistItemId, list);
  }
  function documentsFor(checklistItem) {
    return documentsByItem.get(checklistItem.id) || [];
  }

  const satisfiedCount = application.checklist.filter(
    (entry) => entry.status === "SATISFIED"
  ).length;
  const attentionCount = application.checklist.filter(
    (entry) => entry.status !== "SATISFIED"
  ).length;

  async function handleUpload(checklistItemId, fileMeta) {
    const response = await documentService.uploadDocument(activeApplicationId, checklistItemId, fileMeta);
    setUploadResult(response);
    await Promise.all([detail.reload(), documents.reload(), applications.reload()]);
    return response;
  }

  function openFirstActionable() {
    const target =
      application.checklist.find((entry) => entry.status === "PENDING") ||
      application.checklist.find((entry) => entry.status === "ACTION_REQUIRED") ||
      application.checklist.find((entry) => entry.status === "EXCEPTION");
    if (target) setExpandedItemId(target.id);
  }

  return (
    <div className="animate-haven-fade">
      <PageHeader
        eyebrow={`Application ${application.id}`}
        title="Document centre"
        subtitle="Upload the required documents and review validation feedback."
        actions={
          <div className="flex items-center gap-3">
            {items.length > 1 ? (
              <select
                aria-label="Select application"
                value={activeApplicationId}
                onChange={(event) => {
                  setSelectedApplicationId(event.target.value);
                  setExpandedItemId(null);
                  setUploadResult(null);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
              >
                {items.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.id} · {entry.status === "DRAFT" ? "Draft" : "Active"}
                  </option>
                ))}
              </select>
            ) : null}
            <Button
              icon={Plus}
              variant="accent"
              onClick={openFirstActionable}
              disabled={application.status === "DRAFT"}
            >
              Upload document
            </Button>
          </div>
        }
      />

      {uploadResult ? (
        <Alert
          tone={
            uploadResult.checklistItem.status === "SATISFIED"
              ? "success"
              : uploadResult.checklistItem.status === "EXCEPTION"
                ? "warning"
                : "error"
          }
          title={uploadResult.message}
          className="mb-6"
        >
          {uploadResult.document.reason
            ? uploadResult.document.reason
            : "The checklist has been updated with the latest validation result."}
        </Alert>
      ) : null}

      <div className="grid gap-5 md:grid-cols-3">
        <KpiCard
          label="Total required"
          value={application.checklist.length}
          footnote="Mandatory checklist items"
        />
        <KpiCard
          label="Satisfied"
          value={satisfiedCount}
          accent="emerald"
          footnote="Successfully validated"
        />
        <KpiCard
          label="Need attention"
          value={attentionCount}
          accent={attentionCount > 0 ? "amber" : "slate"}
          footnote="Pending or action required"
        />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Required documents"
          description="Latest upload determines checklist status"
        />
        <CardBody className="p-0">
          {application.status === "DRAFT" ? (
            <p className="px-6 py-6 text-sm text-slate-500">
              This application is still a draft. Submit it to generate the document checklist.
            </p>
          ) : application.checklist.length === 0 ? (
            <p className="px-6 py-6 text-sm text-slate-500">
              The checklist is generated when the application is submitted.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {application.checklist.map((checklistItem) => {
                const docs = documentsFor(checklistItem);
                const latest = docs[0] || null;
                const expanded = expandedItemId === checklistItem.id;
                const locked = checklistItem.status === "SATISFIED";
                return (
                  <li key={checklistItem.id} className="transition-colors hover:bg-slate-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <RowIcon
                          tone={
                            checklistItem.status === "SATISFIED"
                              ? "emerald"
                              : checklistItem.status === "EXCEPTION"
                                ? "rose"
                                : checklistItem.status === "ACTION_REQUIRED"
                                  ? "amber"
                                  : "slate"
                          }
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">
                            {CHECKLIST_TYPE_LABELS[checklistItem.type]}
                          </p>
                          <p className="truncate text-xs font-medium text-slate-400">
                            {latest
                              ? `PDF · Uploaded ${formatDate(latest.uploadedAt)}${latest.reason ? ` · ${latest.reason}` : ""}`
                              : `Not uploaded yet · ${checklistItem.description}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <ChecklistStatusBadge status={checklistItem.status} />
                        {locked ? null : expanded ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={X}
                            aria-label={`Close upload panel for ${CHECKLIST_TYPE_LABELS[checklistItem.type]}`}
                            onClick={() => setExpandedItemId(null)}
                          >
                            Close
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="accent"
                            icon={Upload}
                            onClick={() => setExpandedItemId(checklistItem.id)}
                          >
                            {latest ? "Re-upload" : "Upload"}
                          </Button>
                        )}
                      </div>
                    </div>
                    {expanded && !locked ? (
                      <div className="px-6 pb-6 pt-1 animate-haven-fade">
                        <UploadPanel
                          checklistItem={checklistItem}
                          onUploaded={async (fileMeta) => {
                            const response = await handleUpload(checklistItem.id, fileMeta);
                            setExpandedItemId(null);
                            return response;
                          }}
                        />
                      </div>
                    ) : null}
                    {locked ? (
                      <p className="px-6 pb-4 text-xs font-medium text-emerald-700/80">
                        Satisfied items are locked; re-upload is not available.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          {application.checklist.length > 0 && application.status !== "DRAFT" ? (
            <p className="border-t border-slate-100 px-6 py-4 text-xs text-slate-400">
              Only the latest validated upload determines the checklist status.
            </p>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}
