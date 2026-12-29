"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  Copy,
  GitCompare,
  Sparkles,
  Wand2,
} from "lucide-react";
import { ABES_RATE_CARD, type IaasTierId } from "@/config/cloudwise.config";
import { estimateWorkload, validateWorkloadInput } from "@/lib/cloudwise-engine";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import type { EstimateResponse, WorkloadInput } from "@/lib/types";
import { ScenarioReportView } from "./ScenarioReportView";

interface AdvisorWorkbenchProps {
  initialEstimate: EstimateResponse;
}

export function AdvisorWorkbench({ initialEstimate }: AdvisorWorkbenchProps) {
  const [input, setInput] = useState<WorkloadInput>(initialEstimate.input);
  const [curveCsv, setCurveCsv] = useState<string>(
    initialEstimate.input.trafficCurve.join(", ")
  );
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [aiPrompt, setAiPrompt] = useState("");
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedScenarioId, setSavedScenarioId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const validation = useMemo(() => validateWorkloadInput(input), [input]);
  const liveEstimate = useMemo(() => {
    if (validation.valid && validation.normalized) {
      return estimateWorkload(validation.normalized);
    }
    return initialEstimate;
  }, [validation, initialEstimate]);

  const maxCurveVal = Math.max(...input.trafficCurve, 1);

  function setCurve(nextCurve: number[]) {
    setInput((prev) => ({ ...prev, presetId: undefined, trafficCurve: nextCurve }));
    setCurveCsv(nextCurve.join(", "));
  }

  function applyPreset(presetId: string) {
    const preset = WORKLOAD_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const cloned: WorkloadInput = {
      ...preset.input,
      trafficCurve: [...preset.input.trafficCurve],
    };
    setInput(cloned);
    setCurveCsv(cloned.trafficCurve.join(", "));
    setSavedScenarioId(null);
    setSaveError(null);
  }

  function scaleCurve(factor: number) {
    setCurve(input.trafficCurve.map((v) => Math.max(5, Math.round(v * factor))));
  }

  function spikeEvening() {
    setCurve(
      input.trafficCurve.map((v, idx) =>
        idx >= 18 && idx <= 21 ? Math.round(Math.max(v * 1.6, 350)) : v
      )
    );
  }

  function flattenCurve() {
    const avg = Math.max(
      10,
      Math.round(input.trafficCurve.reduce((s, v) => s + v, 0) / 24)
    );
    setCurve(new Array(24).fill(avg));
  }

  function updateHour(hourIdx: number, rawVal: string) {
    const val = Math.max(0, Number(rawVal) || 0);
    const nextCurve = input.trafficCurve.map((v, i) => (i === hourIdx ? val : v));
    setCurve(nextCurve);
  }

  function applyCsvCurve() {
    const parts = curveCsv
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);

    if (parts.length !== 24 || parts.some((n) => !Number.isFinite(n) || n < 0)) {
      setSaveError(
        "CSV traffic curve must contain exactly 24 non-negative numbers separated by commas."
      );
      return;
    }
    setSaveError(null);
    setCurve(parts);
  }

  async function handleAiFill() {
    if (aiPrompt.trim().length < 5) {
      setAiStatus("Please write at least a short sentence describing the workload.");
      return;
    }
    setAiLoading(true);
    setAiStatus(null);
    try {
      const res = await fetch("/api/ai-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiStatus(data.error || "Could not parse description.");
        return;
      }
      setInput(data.workload);
      setCurveCsv(data.workload.trafficCurve.join(", "));
      setSavedScenarioId(null);
      setAiStatus(`Form populated using ${data.mode}.`);
    } catch {
      setAiStatus("Network error while parsing description.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveScenario(e: React.FormEvent) {
    e.preventDefault();
    setSubmitAttempted(true);
    setSaveError(null);

    if (!validation.valid || !validation.normalized) {
      setSaveError(validation.errors[0] || "Please fix highlighted inputs.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.normalized),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Failed to save scenario.");
        return;
      }
      setSavedScenarioId(data.id);
      setCopied(false);
    } catch {
      setSaveError("Could not reach backend API to save scenario.");
    } finally {
      setSaving(false);
    }
  }

  async function copyShareUrl() {
    if (!savedScenarioId || typeof window === "undefined") return;
    const url = `${window.location.origin}/scenario/${savedScenarioId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const nameInvalid =
    (touched.name || submitAttempted) && input.name.trim().length === 0;
  const usersInvalid =
    (touched.users || submitAttempted) &&
    (!Number.isFinite(input.users) || input.users < 1);

  return (
    <div className="workbench-grid">
      {/* LEFT PANEL: Workload Form + Optional AI Assistant */}
      <div>
        <section className="card" aria-labelledby="ai-helper-heading">
          <h2 id="ai-helper-heading" className="card-title">
            <Sparkles size={18} aria-hidden="true" />
            AI Workload Assistant
            <span className="badge badge-purple" style={{ marginInlineStart: "auto" }}>
              Optional Bonus
            </span>
          </h2>
          <p className="card-subtitle">
            Describe your startup workload in plain English to populate every
            field automatically.
          </p>
          <div className="field-group">
            <label htmlFor="ai-prompt-input" className="field-label">
              Plain-English Description
            </label>
            <textarea
              id="ai-prompt-input"
              rows={2}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder='e.g. "Hostel food delivery app for 1200 users peaking at 500 req/s, 150 GB storage, 300 GB egress"'
            />
          </div>
          <div
            style={{
              marginBlockStart: "0.7rem",
              display: "flex",
              gap: "0.6rem",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleAiFill}
              disabled={aiLoading}
            >
              <Wand2 size={16} aria-hidden="true" />
              <span>{aiLoading ? "Parsing..." : "Auto-Fill Form"}</span>
            </button>
            {aiStatus && (
              <span role="status" aria-live="polite" className="field-hint">
                {aiStatus}
              </span>
            )}
          </div>
        </section>

        <section className="card" aria-labelledby="workload-form-heading">
          <h2 id="workload-form-heading" className="card-title">
            Workload Designer
          </h2>
          <p className="card-subtitle">
            Select a campus template or tune parameters — every chart and rate
            card updates live.
          </p>

          <div
            className="preset-grid"
            role="group"
            aria-label="Workload presets"
          >
            {WORKLOAD_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="preset-btn"
                aria-pressed={input.presetId === preset.id}
                onClick={() => applyPreset(preset.id)}
              >
                <div style={{ fontWeight: 750, fontSize: "0.88rem" }}>
                  {preset.label}
                </div>
                <div className="field-hint">{preset.badge}</div>
              </button>
            ))}
          </div>

          <form
            className="form-stack"
            aria-labelledby="workload-form-heading"
            onSubmit={handleSaveScenario}
            noValidate
          >
            <div className="field-group">
              <label htmlFor="scenario-name" className="field-label">
                Scenario Name <span aria-hidden="true">*</span>
              </label>
                <input
                id="scenario-name"
                name="name"
                type="text"
                required
                value={input.name}
                aria-invalid={nameInvalid}
                aria-describedby={nameInvalid ? "scenario-name-err" : undefined}
                onBlur={() => setTouched((p) => ({ ...p, name: true }))}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, name: e.target.value }))
                }
              />
              {nameInvalid && (
                <span id="scenario-name-err" className="field-error">
                  Please enter a scenario name.
                </span>
              )}
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label htmlFor="users-input" className="field-label">
                  Active Users <span aria-hidden="true">*</span>
                </label>
                <input
                  id="users-input"
                  name="users"
                  type="number"
                  min={1}
                  required
                  value={input.users}
                  aria-invalid={usersInvalid}
                  aria-describedby="users-help"
                  onBlur={() => setTouched((p) => ({ ...p, users: true }))}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      users: Math.max(1, Number(e.target.value) || 0),
                    }))
                  }
                />
                <span id="users-help" className="field-hint">
                  SaaS bills ₹150/user/mo.
                </span>
              </div>

              <div className="field-group">
                <label htmlFor="storage-input" className="field-label">
                  Storage (GB) <span aria-hidden="true">*</span>
                </label>
                <input
                  id="storage-input"
                  name="storageGb"
                  type="number"
                  min={0}
                  required
                  value={input.storageGb}
                  aria-describedby="storage-help"
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      storageGb: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
                <span id="storage-help" className="field-hint">
                  ₹2 per GB-month.
                </span>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="dataout-input" className="field-label">
                Monthly Data Transfer Out (GB) <span aria-hidden="true">*</span>
              </label>
              <input
                id="dataout-input"
                name="dataOutGb"
                type="number"
                min={0}
                required
                value={input.dataOutGb}
                aria-describedby="dataout-help"
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    dataOutGb: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
              />
              <span id="dataout-help" className="field-hint">
                Egress billed at ₹5 per GB across cloud options.
              </span>
            </div>

            <fieldset>
              <legend>IaaS VM Size Tier (ABES Rate Card)</legend>
              <div className="radio-grid">
                {(Object.keys(ABES_RATE_CARD.iaasTiers) as IaasTierId[]).map(
                  (tierKey) => {
                    const tier = ABES_RATE_CARD.iaasTiers[tierKey];
                    const id = `vm-tier-${tierKey}`;
                    return (
                      <label key={tierKey} htmlFor={id} className="radio-row">
                        <input
                          id={id}
                          name="iaasTier"
                          type="radio"
                          value={tierKey}
                          checked={input.iaasTier === tierKey}
                          onChange={() =>
                            setInput((prev) => ({ ...prev, iaasTier: tierKey }))
                          }
                        />
                        <span>
                          <strong>{tier.label}</strong> ({tier.specs}) · ₹
                          {tier.hourlyRateInr}/hr · {tier.capacityRps} req/s
                        </span>
                      </label>
                    );
                  }
                )}
              </div>
            </fieldset>

            <fieldset>
              <legend>Architecture &amp; Residency Constraints</legend>
              <div className="checkbox-row">
                <input
                  id="os-control-chk"
                  name="needsOsControl"
                  type="checkbox"
                  checked={input.needsOsControl}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      needsOsControl: e.target.checked,
                    }))
                  }
                />
                <label htmlFor="os-control-chk">
                  <strong>Needs OS-level control</strong> (root SSH / custom
                  kernel — selects IaaS)
                </label>
              </div>

              <div className="checkbox-row">
                <input
                  id="campus-data-chk"
                  name="dataMustStayOnCampus"
                  type="checkbox"
                  checked={input.dataMustStayOnCampus}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      dataMustStayOnCampus: e.target.checked,
                    }))
                  }
                />
                <label htmlFor="campus-data-chk">
                  <strong>Data must stay on campus</strong> (selects Private or
                  Hybrid deployment)
                </label>
              </div>

              <div className="checkbox-row">
                <input
                  id="consortium-chk"
                  name="isSharedCampusConsortium"
                  type="checkbox"
                  checked={Boolean(input.isSharedCampusConsortium)}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      isSharedCampusConsortium: e.target.checked,
                    }))
                  }
                />
                <label htmlFor="consortium-chk">
                  <strong>Shared multi-college consortium portal</strong>{" "}
                  (evaluates Community Cloud)
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend>24-Hour Traffic Curve (req/s · 00h–23h)</legend>

              {/* Live 24h Sparkline Preview */}
              <div className="curve-preview-strip" aria-hidden="true">
                {input.trafficCurve.map((val, idx) => (
                  <div
                    key={idx}
                    className="curve-bar"
                    style={{ height: `${Math.max(8, (val / maxCurveVal) * 100)}%` }}
                    title={`${String(idx).padStart(2, "0")}:00 — ${val} req/s`}
                  />
                ))}
              </div>

              <div className="curve-toolbar" role="group" aria-label="Quick curve modifiers">
                <button type="button" className="chip-btn" onClick={() => scaleCurve(1.25)}>
                  +25% Traffic
                </button>
                <button type="button" className="chip-btn" onClick={() => scaleCurve(0.75)}>
                  −25% Traffic
                </button>
                <button type="button" className="chip-btn" onClick={spikeEvening}>
                  Evening Spike
                </button>
                <button type="button" className="chip-btn" onClick={flattenCurve}>
                  Flatten Load
                </button>
              </div>

              <div className="field-group" style={{ marginBlockEnd: "0.75rem" }}>
                <label htmlFor="csv-curve-input" className="field-hint">
                  Paste 24 comma-separated req/s values:
                </label>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <input
                    id="csv-curve-input"
                    type="text"
                    value={curveCsv}
                    onChange={(e) => setCurveCsv(e.target.value)}
                    style={{ fontSize: "0.82rem" }}
                    className="mono"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={applyCsvCurve}
                    style={{ whiteSpace: "nowrap" }}
                  >
                    Apply
                  </button>
                </div>
              </div>

              <div className="curve-grid">
                {input.trafficCurve.map((val, hour) => {
                  const id = `hr-${hour}`;
                  return (
                    <div key={hour} className="hour-cell">
                      <label htmlFor={id}>{String(hour).padStart(2, "0")}h</label>
                      <input
                        id={id}
                        type="number"
                        min={0}
                        value={val}
                        onChange={(e) => updateHour(hour, e.target.value)}
                      />
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {saveError && (
              <div role="alert" className="status-box is-danger">
                {saveError}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <BookmarkPlus size={18} aria-hidden="true" />
              <span>
                {saving
                  ? "Saving Scenario to PostgreSQL..."
                  : "Save Scenario & Generate Share Link"}
              </span>
            </button>
          </form>

          {savedScenarioId && (
            <div
              role="status"
              aria-live="polite"
              className="status-box is-success"
              style={{ marginBlockStart: "0.9rem" }}
            >
              <div style={{ fontWeight: 750, marginBlockEnd: "0.45rem" }}>
                Saved to cloud database as #{savedScenarioId}
              </div>
              <div className="btn-row">
                <Link href={`/scenario/${savedScenarioId}`} className="btn btn-secondary">
                  Open /scenario/{savedScenarioId}
                </Link>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={copyShareUrl}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? "Copied!" : "Copy Share URL"}</span>
                </button>
                <Link
                  href={`/compare?a=${encodeURIComponent(savedScenarioId)}`}
                  className="btn btn-secondary"
                >
                  <GitCompare size={15} aria-hidden="true" />
                  <span>Compare</span>
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT PANEL: Live Advisor & Simulation Output */}
      <div>
        <ScenarioReportView
          estimate={liveEstimate}
          scenarioId={savedScenarioId ?? undefined}
        />
      </div>
    </div>
  );
}
