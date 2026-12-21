| Component | Metric | Transform | Anchor (u = 0.5) | Scale | Weight |
|:----------------|:--------------------------|:------------|---------:|------:|------:|
| Innovation & Technology | R&D spend (% of revenue) | logistic | 20 | 8 | 0.25 |
| Innovation & Technology | Technical moat (0–10) | rating/10 | 5 | — | 0.30 |
| Innovation & Technology | AI leverage (0–10) | rating/10 | 5 | — | 0.25 |
| Innovation & Technology | Product velocity (0–10) | rating/10 | 5 | — | 0.20 |
| Market Dynamics | Revenue growth (YoY %) | growth | 40 | 0.35 | 0.30 |
| Market Dynamics | Net revenue retention (%) | logistic | 110 | 10 | 0.25 |
| Market Dynamics | Gross revenue churn (annual %) | logistic (↓ better) | 12 | 5 | 0.15 |
| Market Dynamics | Competitive position (0–10) | rating/10 | 5 | — | 0.15 |
| Market Dynamics | Resilience to AI substitution (0–10) | rating/10 | 5 | — | 0.15 |
| Operational Excellence | Gross margin (%) | logistic | 70 | 8 | 0.30 |
| Operational Excellence | Revenue per employee ($k) | loglogistic | 250 | 0.5 | 0.20 |
| Operational Excellence | Burn multiple (x) | loglogistic (↓ better) | 1.5 | 0.5 | 0.25 |
| Operational Excellence | Execution record (0–10) | rating/10 | 5 | — | 0.25 |
| Financial Health | Cash runway (months) | loglogistic | 18 | 0.5 | 0.25 |
| Financial Health | Free-cash-flow margin (%) | logistic | 0 | 15 | 0.30 |
| Financial Health | LTV / CAC (x) | loglogistic | 3 | 0.5 | 0.20 |
| Financial Health | Largest customer (% of revenue) | logistic (↓ better) | 15 | 6 | 0.10 |
| Financial Health | Debt / equity (x) | logistic (↓ better) | 1 | 0.4 | 0.15 |
| Leadership & Governance | Leadership track record (0–10) | rating/10 | 5 | — | 0.30 |
| Leadership & Governance | Team depth (0–10) | rating/10 | 5 | — | 0.25 |
| Leadership & Governance | Governance quality (0–10) | rating/10 | 5 | — | 0.30 |
| Leadership & Governance | Key-person resilience (0–10) | rating/10 | 5 | — | 0.15 |
