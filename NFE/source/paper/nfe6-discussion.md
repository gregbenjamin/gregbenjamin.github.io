---
title: "Net Future Expectations"
subtitle: "Discussion Document"
author:
  - "Greg Benjamin, B.A. Economics, San José State University"
date: "First version June 2024. This edition December 2026."
---

*This document explains, without equations, the ideas in the research paper* Net Future Expectations (NFE) 6.0 *(Benjamin, 2026), which updates the framework first written in June 2024. Every number here comes from the same software that produced the paper. It is written for discussion. It is not investment, credit or financial advice, and NFE is for test and research purposes only.*

# 1. The question

How good is this company, really?

That question sounds simple, and it is hard to answer well. Accounting profits arrive late for young companies, which often lose money on purpose while they grow. Much of what makes a modern company valuable, such as its software, its data and its people, never appears on the balance sheet (Lev and Gu, 2016). Share prices swing far more than the businesses behind them. And in 2026 artificial intelligence began changing which businesses are safe and which are not: shares of several large software companies fell 25–30% in the first weeks of the year on fears that AI would replace their products (Sparks, 2026), while other analysts argued the fall was overdone (S&P Global Market Intelligence, 2026).

Investors and lenders usually answer the question with judgement: a mix of numbers, experience and instinct. Judgement is valuable, but it is hard to check, hard to compare across companies, and easy to bend. Net Future Expectations (NFE) is an attempt to give that judgement a structure.

# 2. The idea in one page

NFE turns what we know about a company into one score from 0 to 100.

**Fifty means typical.** A company scores 50 when every measure we have sits at the level of a typical peer and it carries no unusual risk. Above 50 is better than typical; below 50 is worse.

**Five areas of the business count.** Innovation and technology; market position (growth, customer loyalty, competition); operations (margins, productivity, cash discipline); financial health (cash, debt, dependence on big customers); and leadership and governance.

**What matters depends on age.** For a start-up, more than half the weight sits on innovation, because there is little else to judge. For a mature company, operations and finances carry about half the weight between them. The weights shift smoothly as the company grows.

**Risks take bites out of the score.** Ordinary risks take small bites. Serious risks compound. A risk that would end the business — for example, proof that the company's key claims are false — takes the whole score, no matter how good the rest looks.

**Every score comes with a range.** Some inputs come from audited accounts; others are estimates. NFE re-runs the calculation a thousand times with realistic errors in the inputs and reports the range where the answer most likely lies.

**Every score explains itself.** NFE shows exactly how many points each part of the business, and each risk, added or removed on the way from 50 to the final score.

**For listed companies, quality and price are kept apart.** NFE says how strong the business is, how much open controversies should temper that view, and — separately — how much growth the share price already assumes. A great company can still be an expensive purchase.

# 3. How the score is built

## Step 1: How mature is the company?

Five facts place the company on a scale from 0 (just founded) to 100 (fully established): revenue, age, money raised, number of employees, and how mature the product is. Each fact stops counting once it reaches a "grown-up" level — $100 million of revenue, ten years of age, $50 million raised, 500 staff. Revenue counts most, because it is the clearest sign that customers want what the company sells.

## Step 2: How good is each part of the business?

Each measure is compared with a typical peer. A gross margin exactly at the peer level scores 0.5; much better scores close to 1; much worse scores close to 0. The comparison follows an S-shaped curve, so a measure can always help or hurt a little, but one extreme number cannot dominate.

Some things cannot be read from accounts — how hard the technology is to copy, how strong the board is, whether AI makes the product more valuable or replaces it. These are rated from 0 to 10 against written descriptions of what a 2, a 5 and an 8 look like, so two analysts mean the same thing by the same number.

When information is missing, NFE does not guess and does not punish. A part of the business with half its information missing is pulled halfway back toward "typical".

## Step 3: How heavily does each part count?

The five areas are weighted by the company's maturity from Step 1. Here is how the weights move:

| Stage | Innovation | Market | Operations | Finance | Leadership |
|:--|--:|--:|--:|--:|--:|
| Just founded (0) | 55% | 18% | 9% | 5% | 14% |
| Middle (50) | 29% | 28% | 17% | 12% | 14% |
| Fully established (100) | 15% | 24% | 26% | 26% | 8% |

## Step 4: What could go wrong?

Six kinds of risk are scored: market, execution, financial, technical, regulatory, and governance and integrity. The important rule is that we score only risk *beyond what a typical peer carries*. Every software company faces competition; we only score competition that is unusually fierce for this company. This avoids counting ordinary risk twice.

Governance and integrity count most. If the reported numbers cannot be trusted, nothing else in the score can be either. Research supports this: firms caught misrepresenting their accounts lose far more in reputation than they pay in fines (Karpoff, Lee and Martin, 2008).

## Step 5: What is the market doing?

Market conditions can nudge the score up or down, but only modestly, and never past 0 or 100. In the examples below we keep the market neutral, so that the results do not depend on hindsight about booms and busts.

# 4. Reading a score

| Score | Band | What it says |
|:--|:--|:--|
| 75 and above | Exceptional | Far stronger than a typical peer, with little unusual risk |
| 60 to 75 | Strong | Clearly better than typical |
| 50 to 60 | Sound | About typical, or a little better |
| 40 to 50 | Watch | Weaker than typical in places, or carrying real extra risk |
| 25 to 40 | Weak | Material weaknesses |
| Below 25 | High risk | Severe weaknesses or a risk that could end the business |

These bands describe quality. They are not probabilities of success or failure. Turning a score into a probability requires testing it against real outcomes, which is the work described in Section 8.

# 5. Five companies through the NFE lens

These examples show how the framework behaves. **They do not prove that NFE predicts anything**: we know how each story ended, and however careful we are, that knowledge can leak into the judgements. Financial figures come from the companies' public filings; the 0–10 ratings and risk scores are the author's judgements, published in full with the software.

![Scores for each example, with the likely range shown as a bar.](figures/fig2_cases.png){width=95%}

## Snowflake, 2019 to 2021: a business growing into its promise

Snowflake's own filings show a company growing very fast but losing a lot of money (Snowflake, 2020a, 2021). In the year to January 2019 it had a 46.5% gross margin and burned about $1.49 of operating cash for every dollar of revenue. NFE scores that year **{{snowflake-fy2019.nfe}}** ("{{snowflake-fy2019.rating}}"). By the year to January 2021, the gross margin on its product had risen to 65% and the cash burn had fallen to about 14% of revenue; the score rises to **{{snowflake-fy2021.nfe}}** ("{{snowflake-fy2021.rating}}").

This is an important lesson about what NFE is and is not. The market valued Snowflake's *future* — its shares were priced at $120 in its 2020 listing (Snowflake, 2020b) — while NFE measures the strength of the business *today*. Both views are useful, and Section 7 shows how to put them side by side.

## Figma, 2024: strong operations, an open question about AI

Figma's 2025 listing documents (Figma, 2025) show 2024 revenue of $749 million, up 48%, with about an 88% gross margin and existing customers spending 34% more each year. Its operations score is high, at **{{figma-fy2024.operational}}**. The overall score is **{{figma-fy2024.nfe}}** ("{{figma-fy2024.rating}}"), held back by a cash-flow figure depressed by costs from its abandoned merger with Adobe, and by the author's judgement that AI design tools are a real competitive threat.

## Theranos, 2014: the value of asking for proof

Theranos raised more than $700 million from investors. It told them it would earn more than $100 million in 2014; it actually earned a little more than $100,000 (SEC, 2018). We score it three ways:

- **Taking management at its word:** **{{theranos-face-value.nfe}}** ("{{theranos-face-value.rating}}"). NFE, like any method, cannot see through a lie that an analyst types in as fact.
- **Scoring the warning signs visible at the time** — no independent scientific validation, refusal of outside checks, a board without laboratory expertise, and a founder with voting control: **{{theranos-red-flags.nfe}}** ("{{theranos-red-flags.rating}}").
- **With the facts the SEC later established:** **{{theranos-ex-post.nfe}}**. A proven falsehood takes the whole score.

The gap between the first two numbers is the value of asking for independent evidence.

## A hypothetical AI-native company

Consider an invented company, not a real one: $40 million of revenue growing 250% a year, only 45 staff, but a lower margin because every customer request costs money in AI computing, many customers leaving each year, and heavy dependence on another company's AI models. It scores **{{ai-native-hypothetical.nfe}}** ("{{ai-native-hypothetical.rating}}"). Its efficiency is impressive, but the risks — that customers replace it with general AI tools, or that its model supplier changes terms — weigh heavily, and its range is wide because most of its figures are self-reported.

## NVIDIA, December 2026: a fantastic business, a measured investment

NVIDIA's results for the quarter to October 2026 showed revenue of $115.8 billion, up 103% from a year earlier, with a 74.8% gross margin (NVIDIA, 2026a). On fundamentals alone — its financials, ratings and structural risks such as dependence on a few very large customers and on one chip manufacturer — NFE scores it **{{nv.ex}}** ("{{nv.bandEx}}").

In the same weeks the company disclosed a series of serious open matters: an independent board investigation concerning its chief executive, who resigned and was reinstated eleven days later; weaknesses in its internal financial controls; a late quarterly filing; a review of possible export-control violations; and securities lawsuits (NVIDIA, 2026b, 2026c, 2026d; AP, 2026). NFE adds each as a dated controversy, scaled by how solid the evidence is (most were confirmed in the company's own filings), how likely an adverse outcome is, and how much of the business is affected. With these included, the score falls to **{{nv.q}}** ("{{nv.band}}"), with a likely range of {{nv.p05}} to {{nv.p95}}. Two items explain most of the drop: the investigation of the chief executive and the internal-control weaknesses. Research finds that disclosed control weaknesses raise a company's risk and cost of capital until they are fixed (Ashbaugh-Skaife et al., 2009).

Separately, at the December 18 share price, the market was assuming NVIDIA's free cash flow would grow by about **{{nv.ig}}% a year for ten years**. That is plausible for a company growing as NVIDIA is, but not undemanding.

Put together: excellent business, open questions that deserve a real discount, and a price that already expects a lot. That is what "a fantastic company, but a more measured investment" looks like in numbers. It is not a recommendation.

# 6. Why a range, and why the explanations matter

Every input carries a label: *audited* (from filed accounts), *reported* (from the company or a credible source) or *estimated* (the analyst's own judgement). NFE re-runs each score a thousand times with errors sized to those labels. A company scored mostly from audited figures, like Snowflake in 2020, gets a narrow range ({{snowflake-fy2020.p05}} to {{snowflake-fy2020.p95}}). One scored mostly from claims and estimates, like Theranos taken at face value, gets a wide one ({{theranos-face-value.p05}} to {{theranos-face-value.p95}}). The width of the range is itself information.

Every score also shows its working. Starting from 50, NFE reports how many points each of the five areas added or removed, how much the risks removed, and which single improvement would raise the score most. An analyst who disagrees with a score can see exactly which input to argue about.

# 7. Listed companies: controversies and price

**Controversies.** Each dated event — an investigation, a restatement, a lawsuit, a regulatory action — gets four plain judgements: how believable the facts are (a court ruling counts fully; a rumour counts little), how likely it is to end badly, how much value would be lost if it did, and how much of the business it touches. These multiply into the event's bite. Open events keep their full weight; resolved ones fade over about a year. Controversies only ever lower the score, because markets react much more strongly to bad corporate news than to good (Krüger, 2015); good news should show up in the numbers.

**Price.** For a listed company NFE also works backwards from the share price to the growth it implies, an approach set out by Rappaport and Mauboussin (2001). It then lets the analyst set out a few scenarios — for example, strong, middling and weak growth — and reports two things: the expected return across them, and the chance of the weak scenario at which today's price would be exactly fair. If you think the weak case is more likely than that, the price looks demanding.

**Why keep them apart.** Research on "quality" stocks finds that better companies do command higher prices, but price explains only part of quality (Asness, Frazzini and Pedersen, 2019). Blending quality and price into a single number would hide exactly the disagreement an investor most needs to see.

# 8. Why we think the approach is sound, and how it could be proved wrong

**Structured scores have a good record.** Simple, transparent scoring models tend to match or beat expert intuition (Dawes, 1979), and a large review found formal prediction methods about 10% more accurate than unaided judgement on average (Grove et al., 2000). Combining several accounting signals into one score has separated stronger from weaker companies in well-known studies of both mature firms (Piotroski, 2000) and growth firms (Mohanram, 2005). Research also confirms that a company's stage of life is measurable and matters (Dickinson, 2011), and that venture investors weigh the management team heavily when they decide (Gompers et al., 2020).

**But NFE has not yet been tested on outcomes.** An earlier version of this work reported impressive accuracy figures that could not be reproduced. Those claims have been withdrawn. Finance has a long history of findings that disappear on fresh data (Harvey, Liu and Zhu, 2016), so the paper sets out its test in advance:

- score companies using only what was known at the time, with analysts who do not know how each story ended;
- fit any adjustments on earlier years and judge them only on later years;
- measure how well the scores separate companies that later failed or were written down from those that did not, and whether the implied risks are accurate in size;
- compare NFE with simpler alternatives, such as revenue multiples and classic bankruptcy scores;
- publish the results, including any that are disappointing.

Until that is done, NFE should be treated as a disciplined way of organising judgement, not as a proven predictor.

# 9. What NFE is not

- **Not a valuation.** It measures the strength of a business, not what it is worth.
- **Not a forecast of share prices.**
- **Not advice.** It is for test and research purposes only, and it is not designed for decisions about individual consumers' credit.
- **Not immune to bad inputs.** It inherits every unverified claim it is given, as the Theranos example shows.
- **Not finished.** Its default "typical peer" levels are starting assumptions for software, AI-native, fintech, semiconductor and general companies, and should be recalibrated for each sector, country and period.

# 10. Words used in this document

| Term | Meaning |
|:--|:--|
| Gross margin | Revenue minus the direct cost of delivering the product, as a share of revenue |
| Free cash flow | Cash generated by the business after the investment needed to run it |
| Net revenue retention | This year's revenue from last year's customers, as a share of what they paid last year; above 100% means existing customers spend more |
| Burn | Cash a company spends beyond what it brings in |
| Internal controls | The checks a company uses to make sure its financial reports are accurate |
| Enterprise value | The value of the whole business: share value plus debt, minus cash and investments |
| Discount rate | The yearly return investors require, used to convert future cash into today's money |

# Sources

All sources were checked against the pages listed in Appendix G of the full paper.

Ashbaugh-Skaife, H., Collins, D. W., Kinney, W. R., Jr., & LaFond, R. (2009). The effect of SOX internal control deficiencies on firm risk and cost of equity. *Journal of Accounting Research*, 47(1), 1–43. https://doi.org/10.1111/j.1475-679X.2008.00315.x

Asness, C. S., Frazzini, A., & Pedersen, L. H. (2019). Quality minus junk. *Review of Accounting Studies*, 24(1), 34–112. https://doi.org/10.1007/s11142-018-9470-2

AP (Associated Press). (2026, November 30). How the Nvidia scandal heightens scrutiny of Chinese access to American chip technology. *PBS NewsHour*. https://www.pbs.org/newshour/world/how-the-nvidia-scandal-heightens-scrutiny-of-chinese-access-to-american-chip-technology

Benjamin, G. (2026). *Net Future Expectations (NFE) 6.0: A stage-adaptive, uncertainty-aware framework for assessing private and public companies in the AI era.* https://gregbenjamin.github.io/NFE/paper/NFE_6.0_Greg_Benjamin.pdf

Dawes, R. M. (1979). The robust beauty of improper linear models in decision making. *American Psychologist*, 34(7), 571–582.

Dickinson, V. (2011). Cash flow patterns as a proxy for firm life cycle. *The Accounting Review*, 86(6), 1969–1994.

Figma. (2025). *Amendment No. 1 to Form S-1 registration statement*. https://www.sec.gov/Archives/edgar/data/1579878/000162828025035381/figma-sx1a.htm

Gompers, P. A., Gornall, W., Kaplan, S. N., & Strebulaev, I. A. (2020). How do venture capitalists make decisions? *Journal of Financial Economics*, 135(1), 169–190. https://doi.org/10.1016/j.jfineco.2019.06.011

Grove, W. M., Zald, D. H., Lebow, B. S., Snitz, B. E., & Nelson, C. (2000). Clinical versus mechanical prediction: A meta-analysis. *Psychological Assessment*, 12(1), 19–30.

Harvey, C. R., Liu, Y., & Zhu, H. (2016). …and the cross-section of expected returns. *Review of Financial Studies*, 29(1), 5–68. https://doi.org/10.1093/rfs/hhv059

Karpoff, J. M., Lee, D. S., & Martin, G. S. (2008). The cost to firms of cooking the books. *Journal of Financial and Quantitative Analysis*, 43(3), 581–611. https://doi.org/10.1017/S0022109000004221

Krüger, P. (2015). Corporate goodness and shareholder wealth. *Journal of Financial Economics*, 115(2), 304–329. https://doi.org/10.1016/j.jfineco.2014.09.008

Lev, B., & Gu, F. (2016). *The end of accounting and the path forward for investors and managers*. Wiley.

Mohanram, P. S. (2005). Separating winners from losers among low book-to-market stocks using financial statement analysis. *Review of Accounting Studies*, 10(2), 133–170. https://doi.org/10.1007/s11142-005-1526-4

NVIDIA. (2026a, November 17). NVIDIA announces financial results for third quarter fiscal 2027. https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Announces-Financial-Results-for-Third-Quarter-Fiscal-2027/

NVIDIA. (2026b). *Form 10-Q for the quarter ended October 25, 2026*. https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000101/nvda-20261025.htm

NVIDIA. (2026c, December 4). *Form 12b-25 (NT 10-Q)*. https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000095/q3fy27nt10-q.htm

NVIDIA. (2026d, November 23). *Form 8-K, Exhibit 99.1*. https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000090/nov23pressrelease.htm

Piotroski, J. D. (2000). Value investing: The use of historical financial statement information to separate winners from losers. *Journal of Accounting Research*, 38, 1–41. https://doi.org/10.2307/2672906

Rappaport, A., & Mauboussin, M. J. (2001). *Expectations investing: Reading stock prices for better returns*. Harvard Business School Press.

S&P Global Market Intelligence (Struta, I.). (2026, February 9). Software sell-off may be overdone yet exposes deeper concerns. https://www.spglobal.com/market-intelligence/en/news-insights/articles/2026/2/software-sell-off-may-be-overdone-yet-exposes-deeper-concerns-97965687

SEC. (2018, March 14). Theranos, CEO Holmes, and former president Balwani charged with massive fraud (Press release 2018-41). https://www.sec.gov/news/press-release/2018-41

Snowflake. (2020a). *Form S-1 registration statement*. https://www.sec.gov/Archives/edgar/data/1640147/000162828020013010/snowflakes-1.htm

Snowflake. (2020b). *Prospectus (Form 424B4)*. https://www.sec.gov/Archives/edgar/data/1640147/000162828020013667/snowflake424b4.htm

Snowflake. (2021, March). Snowflake reports financial results for the fourth quarter and full year of fiscal 2021 (Form 8-K, Exhibit 99.1). https://www.sec.gov/Archives/edgar/data/1640147/000164014721000021/fy2021q4earnings.htm

Sparks, D. (2026, February 18). The 2026 software stock sell-off: AI disruption fear, broken logic, or something else entirely? *The Motley Fool* (republished by Nasdaq). https://www.nasdaq.com/articles/2026-software-stock-sell-ai-disruption-fear-broken-logic-or-something-else-entirely
