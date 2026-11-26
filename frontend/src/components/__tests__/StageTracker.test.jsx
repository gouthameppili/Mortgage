import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import StageTracker from "../domain/StageTracker";
import { STAGE_LABELS } from "../../constants/stages";

describe("StageTracker", () => {
  afterEach(cleanup);

  it("renders all five approved stages and marks the current one", () => {
    render(<StageTracker currentStage="DOCUMENT_VERIFICATION" />);
    for (const label of Object.values(STAGE_LABELS)) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    const current = screen.getByText("Document Verification");
    expect(current).toHaveAttribute("aria-current", "step");
    const upcoming = screen.getByText("Valuation Booked");
    expect(upcoming).not.toHaveAttribute("aria-current");
  });

  it("shows every stage as upcoming for a draft application", () => {
    render(<StageTracker currentStage={null} />);
    for (const stage of Object.values(STAGE_LABELS)) {
      const element = screen.getAllByText(stage)[0];
      expect(element).not.toHaveAttribute("aria-current");
    }
  });
});
