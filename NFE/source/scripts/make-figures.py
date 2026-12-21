"""Draws the paper's figures from paper/generated/*.json (run after gen-paper-tables.mjs)."""
import json, pathlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

root = pathlib.Path(__file__).resolve().parent.parent
gen, fig = root / "paper" / "generated", root / "paper" / "figures"
fig.mkdir(parents=True, exist_ok=True)
plt.rcParams.update({"font.family": "DejaVu Serif", "font.size": 9, "axes.spines.top": False, "axes.spines.right": False})
INK, MUTED = "#1f2933", "#7b8794"
COL = {"innovation": "#3b6ea5", "market": "#d08c2f", "operational": "#4f9a6e", "financial": "#a04a6b", "leadership": "#6b5ca5"}
LAB = {"innovation": "Innovation & Technology", "market": "Market Dynamics", "operational": "Operational Excellence", "financial": "Financial Health", "leadership": "Leadership & Governance"}

curve = json.loads((gen / "weights_curve.json").read_text())
S = [c["S"] for c in curve]
f, ax = plt.subplots(figsize=(6.2, 3.3))
for k in COL:
    ax.plot(S, [c[k] for c in curve], color=COL[k], lw=1.8, label=LAB[k])
ax.set_xlabel("Stage score $S$"); ax.set_ylabel(r"Normalised weight $\lambda^*_i(S)$")
ax.set_xlim(0, 100); ax.set_ylim(0, 0.6); ax.grid(axis="y", color="#e4e7eb", lw=0.6)
ax.legend(frameon=False, fontsize=7.5, ncol=2, loc="upper right")
f.tight_layout(); f.savefig(fig / "fig1_weights.png", dpi=300); plt.close(f)

V = json.loads((gen / "values.json").read_text())
rows = [("Snowflake FY2019", "snowflake-fy2019"), ("Snowflake FY2020", "snowflake-fy2020"), ("Snowflake FY2021", "snowflake-fy2021"),
        ("Figma FY2024", "figma-fy2024"), ("Theranos A (face value)", "theranos-face-value"), ("Theranos B (red flags)", "theranos-red-flags"),
        ("Theranos C (ex post)", "theranos-ex-post"), ("AI-native (hypothetical)", "ai-native-hypothetical")]
pts = [(n, float(V[f"{k}.nfe"]), float(V[f"{k}.p05"]), float(V[f"{k}.p95"])) for n, k in rows]
pts += [("NVIDIA Dec 2026, with overlay", float(V["nv.q"]), float(V["nv.p05"]), float(V["nv.p95"]))]
f, ax = plt.subplots(figsize=(6.2, 3.6))
for b, lab in [(25, "Weak"), (40, "Watch"), (50, "Sound"), (60, "Strong"), (75, "Exceptional")]:
    ax.axvline(b, color="#e4e7eb", lw=0.8, zorder=0); ax.text(b + 0.6, len(pts) - 0.35, lab, color=MUTED, fontsize=6.5)
for i, (n, x, lo, hi) in enumerate(reversed(pts)):
    ax.plot([lo, hi], [i, i], color=MUTED, lw=2.2, solid_capstyle="round")
    ax.plot(x, i, "o", color=INK, ms=4.5)
ax.plot(float(V["nv.ex"]), 0, "o", mfc="white", mec=INK, ms=4.5)
ax.annotate("without overlay", (float(V["nv.ex"]), 0), xytext=(6, -9), textcoords="offset points", fontsize=6.5, color=MUTED)
ax.set_yticks(range(len(pts))); ax.set_yticklabels([p[0] for p in reversed(pts)])
ax.set_xlim(0, 100); ax.set_xlabel("NFE (point estimate and 90% Monte Carlo interval)")
f.tight_layout(); f.savefig(fig / "fig2_cases.png", dpi=300); plt.close(f)
print("figures written:", sorted(p.name for p in fig.glob("*.png")))
