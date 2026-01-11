import { useMemo, useState } from "react";

const API_URL = "http://127.0.0.1:8000/predict";

function toNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function recommendations(input, churnProbability, risk) {
  const recs = [];

  if (input.core_action_7d <= 0) {
    recs.push({
      title: "Push user to experience core value",
      why: "No core action happened in the first 7 days — users often churn before seeing value.",
      do: [
        "Show a 3-step 'First Value' checklist on home",
        "Add a guided tooltip pointing to the core feature",
        "Send a day-1 & day-3 onboarding nudge focused on core action",
      ],
    });
  }

  if (input.app_opens_7d <= 2) {
    recs.push({
      title: "Increase early engagement",
      why: "Low early opens indicates weak habit formation.",
      do: [
        "Improve onboarding to reach 'aha' in <60 seconds",
        "Trigger a push/email after 24h inactivity with a single clear CTA",
        "Add a quick-start template/preset on first open",
      ],
    });
  }

  if (input.core_action_30d <= 1 && input.app_opens_30d >= 3) {
    recs.push({
      title: "Convert browsing into action",
      why: "User opens the app but doesn’t complete the value action.",
      do: [
        "Reduce friction to complete the core task (fewer taps)",
        "Add contextual education on the main screen",
        "Improve empty states with examples",
      ],
    });
  }

  if (input.renewal_count === 0 && input.subscription_tenure_days <= 7) {
    recs.push({
      title: "Prevent first-cycle churn",
      why: "User is still in the earliest subscription period with no renewals.",
      do: [
        "Show benefits recap + 'what you get' card inside the app",
        "Add proactive support entry point (FAQ / chat) near paywall-related areas",
        "Test a small retention offer on day 5–6",
      ],
    });
  }

  if ((input.user_segment || "unknown") === "unknown") {
    recs.push({
      title: "Fix onboarding segmentation",
      why: "Unknown segment reduces personalization and indicates onboarding drop-off or tracking gaps.",
      do: [
        "Make onboarding question simpler (single tap choices)",
        "Allow skipping but ask later after first success",
        "Ensure event/property tracking for segment is reliable",
      ],
    });
  }

  if (risk === "high" || churnProbability >= 0.8) {
    recs.push({
      title: "High-risk playbook (execute within 24 hours)",
      why: "High-risk users are likely to churn soon without intervention.",
      do: [
        "Send a single high-impact nudge focused on core value",
        "Surface a personalized in-app card to complete one action",
        "Route user to quick help or support",
      ],
    });
  }

  const seen = new Set();
  return recs.filter((r) =>
    seen.has(r.title) ? false : (seen.add(r.title), true)
  );
}

export default function App() {
  const [form, setForm] = useState({
    app_tenure_days: 30,
    subscription_tenure_days: 5,
    renewal_count: 0,
    days_to_cancel: 999,
    app_opens_7d: 2,
    core_action_7d: 1,
    app_opens_30d: 5,
    core_action_30d: 2,
    user_segment: "unknown",
    base_plan_id: "unknown_plan",
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const inputPayload = useMemo(
    () => ({
      app_tenure_days: toNumber(form.app_tenure_days),
      subscription_tenure_days: toNumber(form.subscription_tenure_days),
      renewal_count: toNumber(form.renewal_count),
      days_to_cancel: toNumber(form.days_to_cancel),
      app_opens_7d: toNumber(form.app_opens_7d),
      core_action_7d: toNumber(form.core_action_7d),
      app_opens_30d: toNumber(form.app_opens_30d),
      core_action_30d: toNumber(form.core_action_30d),
      user_segment: String(form.user_segment),
      base_plan_id: String(form.base_plan_id),
    }),
    [form]
  );

  async function onPredict(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inputPayload),
      });
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError("Prediction failed");
    } finally {
      setLoading(false);
    }
  }

  const recs = useMemo(() => {
    if (!result) return [];
    return recommendations(inputPayload, result.churn_probability, result.risk);
  }, [result, inputPayload]);

  return (
    <div
      style={{
        fontFamily: "Inter, system-ui",
        minHeight: "100vh",
        background: "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
        padding: 32,
        color: "#000000",
      }}
    >
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <h1 style={{ fontSize: 28, fontWeight: 800 }}>
          Subscription Churn Predictor
        </h1>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <form
            onSubmit={onPredict}
            style={{
              background: "white",
              borderRadius: 16,
              padding: 20,
              boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
            }}
          >
            <h2>Inputs</h2>

            {Object.entries(form).map(([key, value]) => (
              <Field
                key={key}
                label={key.replaceAll("_", " ")}
                value={value}
                onChange={(v) => setForm({ ...form, [key]: v })}
              />
            ))}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                padding: 12,
                borderRadius: 12,
                background: "linear-gradient(135deg, #6366f1, #4f46e5)",
                color: "#000000",
                fontWeight: 800,
                border: "none",
                cursor: "pointer",
              }}
            >
              Predict churn
            </button>
          </form>

          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 20,
              boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
            }}
          >
            <h2>Result</h2>

            {!result && <div>Run prediction to see result</div>}

            {result && (
              <>
                <div style={{ fontSize: 30, fontWeight: 900 }}>
                  {(result.churn_probability * 100).toFixed(1)}%
                </div>

                <RiskPill risk={result.risk} />

                <h3>Recommended actions</h3>

                {recs.map((r) => (
                  <div
                    key={r.title}
                    style={{
                      background: "#f8fafc",
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 8,
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <strong>{r.title}</strong>
                    <p>{r.why}</p>
                    <ul>
                      {r.do.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange }) {
  return (
    <label style={{ display: "block", marginBottom: 10 }}>
      <div style={{ fontWeight: 700 }}>{label}</div>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: "100%",
          padding: 10,
          borderRadius: 10,
          border: "1px solid #e2e8f0",
          color: "#000000",
        }}
      />
    </label>
  );
}

function RiskPill({ risk }) {
  const bg =
    risk === "high" ? "#fee2e2" : risk === "medium" ? "#fef3c7" : "#dcfce7";

  return (
    <div
      style={{
        background: bg,
        padding: "6px 12px",
        borderRadius: 999,
        fontWeight: 800,
        display: "inline-block",
        marginTop: 8,
        color: "#000000",
      }}
    >
      {risk.toUpperCase()} RISK
    </div>
  );
}
