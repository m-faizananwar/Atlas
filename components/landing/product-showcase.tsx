"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import {
  Activity,
  Check,
  ChevronRight,
  GitFork,
  Radio,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";

type ShowcaseStage = "investigation" | "timeshift" | "proofpatch" | "recovery";

const stages: Array<{
  id: ShowcaseStage;
  index: string;
  label: string;
  caption: string;
  icon: typeof ScanSearch;
}> = [
  {
    id: "investigation",
    index: "01",
    label: "Investigation",
    caption: "Evidence-linked causality",
    icon: ScanSearch,
  },
  {
    id: "timeshift",
    index: "02",
    label: "TimeShift",
    caption: "The path not taken",
    icon: GitFork,
  },
  {
    id: "proofpatch",
    index: "03",
    label: "ProofPatch",
    caption: "Red-to-green repair",
    icon: ShieldCheck,
  },
  {
    id: "recovery",
    index: "04",
    label: "Recovery",
    caption: "Human-approved resolution",
    icon: Activity,
  },
];

export function ProductShowcase() {
  const [active, setActive] = useState<ShowcaseStage>("investigation");
  const shellRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--glass-x", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--glass-y", `${event.clientY - rect.top}px`);
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % stages.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + stages.length) % stages.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = stages.length - 1;
    const next = stages[nextIndex];
    setActive(next.id);
    document.getElementById(`showcase-tab-${next.id}`)?.focus();
  }

  return (
    <div
      ref={shellRef}
      className="showcase-shell glass-surface grain"
      onMouseMove={handlePointerMove}
      style={{ "--glass-x": "72%", "--glass-y": "18%" } as CSSProperties}
    >
      <div className="showcase-chrome" aria-hidden>
        <span />
        <span />
        <span />
        <p>atlas / checkout-service / incident-2481</p>
        <div className="showcase-live">
          <i /> seeded scenario
        </div>
      </div>

      <div className="showcase-layout">
        <div
          className="showcase-tabs"
          role="tablist"
          aria-label="Atlas incident workflow"
        >
          {stages.map((stage, index) => {
            const Icon = stage.icon;
            const selected = active === stage.id;
            return (
              <button
                key={stage.id}
                id={`showcase-tab-${stage.id}`}
                role="tab"
                aria-selected={selected}
                aria-controls={`showcase-panel-${stage.id}`}
                tabIndex={selected ? 0 : -1}
                className="showcase-tab"
                onClick={() => setActive(stage.id)}
                onKeyDown={(event) => handleTabKey(event, index)}
              >
                <span className="showcase-tab-icon">
                  <Icon size={17} strokeWidth={1.7} />
                </span>
                <span>
                  <strong>{stage.label}</strong>
                  <small>{stage.caption}</small>
                </span>
                <ChevronRight className="showcase-tab-arrow" size={15} />
              </button>
            );
          })}
        </div>

        <div className="showcase-stage">
          <div className="showcase-stage-head">
            <div>
              <p>INCIDENT / INC-2481</p>
              <h3>{stages.find((stage) => stage.id === active)?.label}</h3>
            </div>
            <span className={`status-orb status-${active}`}>
              <i /> {active === "recovery" ? "Recovered" : "Atlas active"}
            </span>
          </div>

          <div
            key={active}
            id={`showcase-panel-${active}`}
            role="tabpanel"
            aria-labelledby={`showcase-tab-${active}`}
            className="showcase-panel"
          >
            {active === "investigation" && <InvestigationPanel />}
            {active === "timeshift" && <TimeShiftPanel />}
            {active === "proofpatch" && <ProofPatchPanel />}
            {active === "recovery" && <RecoveryPanel />}
          </div>
        </div>
      </div>
    </div>
  );
}

function InvestigationPanel() {
  const nodes = [
    ["Deploy", "v2.8.0", "observed"],
    ["Flag", "cache_v2 on", "observed"],
    ["Cache", "cold stampede", "inferred"],
    ["Latency", "842ms p95", "observed"],
  ] as const;

  return (
    <div className="investigation-grid">
      <div className="causal-card glass-inset">
        <div className="panel-label">
          <Radio size={13} /> Causal timeline
        </div>
        <div className="causal-flow">
          {nodes.map(([title, value, confidence], index) => (
            <div className="causal-step" key={title}>
              <div className="causal-node">
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{title}</strong>
                <small>{value}</small>
                <em>{confidence}</em>
              </div>
              {index < nodes.length - 1 && <i className="causal-line" />}
            </div>
          ))}
        </div>
      </div>
      <div className="insight-card glass-inset">
        <div className="panel-label">Root cause / 92% confidence</div>
        <p>
          The <code>cache_v2</code> flag exposed a cold namespace on the checkout hot
          path, multiplying origin requests.
        </p>
        <div className="evidence-list">
          <span><Check size={12} /> commit 8c14e2</span>
          <span><Check size={12} /> flag event #447</span>
          <span><Check size={12} /> metric window +25s</span>
        </div>
      </div>
    </div>
  );
}

function TimeShiftPanel() {
  return (
    <div className="timeshift-grid">
      <div className="branch-card glass-inset">
        <div className="panel-label"><GitFork size={13} /> Counterfactual replay</div>
        <div className="branch-chart" aria-label="Actual latency rises while counterfactual latency remains stable">
          <div className="chart-grid" />
          <svg viewBox="0 0 560 220" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ff7a70" stopOpacity=".28" />
                <stop offset="1" stopColor="#ff7a70" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="safeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#86f5c2" stopOpacity=".24" />
                <stop offset="1" stopColor="#86f5c2" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="chart-actual-fill" d="M0 178 C100 175 140 164 205 160 C272 156 304 145 348 108 C412 54 472 46 560 30 L560 220 L0 220Z" />
            <path className="chart-safe-fill" d="M0 178 C110 174 150 162 205 160 C290 158 370 169 560 154 L560 220 L0 220Z" />
            <path className="chart-actual" d="M0 178 C100 175 140 164 205 160 C272 156 304 145 348 108 C412 54 472 46 560 30" />
            <path className="chart-safe" d="M0 178 C110 174 150 162 205 160 C290 158 370 169 560 154" />
            <line className="branch-marker" x1="205" x2="205" y1="24" y2="194" />
            <circle cx="205" cy="160" r="5" fill="#d6f7e0" />
          </svg>
          <span className="branch-label">flag held off</span>
          <div className="chart-legend"><span className="actual">Actual · 842ms</span><span className="safe">TimeShift · 251ms</span></div>
        </div>
      </div>
      <div className="verdict-card glass-inset">
        <span>TIME SHIFT / VERDICT</span>
        <strong>Incident prevented</strong>
        <p>Holding <code>cache_v2</code> off keeps checkout latency within its healthy envelope.</p>
        <em>87% confidence</em>
      </div>
    </div>
  );
}

function ProofPatchPanel() {
  return (
    <div className="proof-grid">
      <div className="code-card glass-inset">
        <div className="panel-label"><ShieldCheck size={13} /> Codex / scoped source repair</div>
        <pre aria-label="Generated patch"><code><span className="code-dim">@@ cache-client.ts:48</span>{"\n"}<span className="code-del">- return cacheV2.get(key)</span>{"\n"}<span className="code-add">+ const value = await cacheV2.get(key)</span>{"\n"}<span className="code-add">+ return value ?? legacyCache.get(key)</span></code></pre>
      </div>
      <div className="gate-card glass-inset">
        <span>IMMUTABLE PROOF GATE</span>
        <div className="test-state test-fail"><i>×</i><p><strong>Before patch</strong><small>1 test failed</small></p></div>
        <div className="gate-line"><i /></div>
        <div className="test-state test-pass"><i>✓</i><p><strong>After patch</strong><small>Same test passed</small></p></div>
        <em><ShieldCheck size={13} /> Ready for human review</em>
      </div>
    </div>
  );
}

function RecoveryPanel() {
  return (
    <div className="recovery-grid">
      <div className="recovery-card glass-inset">
        <div className="recovery-ring"><Check size={28} strokeWidth={2} /></div>
        <div><span>RECOVERY COMPLETE</span><strong>Checkout is healthy</strong><p>Patched release v2.8.1 deployed after operator approval.</p></div>
      </div>
      <div className="metric-row">
        <Metric label="p95 latency" value="248ms" delta="↓ 70.5%" />
        <Metric label="checkout errors" value="0.2%" delta="↓ 7.6pp" />
        <Metric label="postmortem" value="Ready" delta="12 evidence links" />
      </div>
      <div className="recovery-timeline glass-inset">
        {[
          "Patch approved by Sam",
          "v2.8.1 deployed to canary",
          "Health gates passed",
          "Postmortem assembled",
        ].map((item) => <span key={item}><Check size={12} /> {item}</span>)}
      </div>
    </div>
  );
}

function Metric({ label, value, delta }: { label: string; value: string; delta: string }) {
  return <div className="metric-card glass-inset"><span>{label}</span><strong>{value}</strong><small>{delta}</small></div>;
}
