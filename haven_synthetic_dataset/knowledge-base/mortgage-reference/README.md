Corpus plan (updated 2026-11-03 for approved decision D-12: 10–20 short
synthetic public-domain mortgage-process explainers; no bank-policy
fabrication, no applicant data, no invented legal requirements or rates).

Contents (10 explainers, numbered for ordering):
  01-home-loan-process.md           stage overview (the five tracker stages)
  02-required-documents.md          common document categories
  03-mortgage-glossary.md           principal / interest / EMI / tenure / LTV
  04-valuation.md                   what valuation means
  05-bank-assessment.md             bank assessment overview
  06-document-quality-checklist.md  applicant document-quality guide
  07-credit-and-repayment.md        credit reports and repayment history
  08-process-faqs.md                process FAQs
  09-why-documents-are-needed.md    why each mandatory document is asked for
  10-generic-timelines.md           generic phase timings (not commitments)

The ingest script (ai-service/scripts/ingest_knowledge.py) ingests every
numbered markdown file with heading-based chunking and citation metadata
(title, document_name, section, reference). This README is corpus
documentation and is deliberately NOT ingested into the retrievable store.
