import type {
  DifficultyLevel,
  InterviewCategory,
  InterviewQuestion,
  QuestionCategory,
  SessionConfig,
  TargetRole,
} from '../src/types/interview.ts';

export interface PreparedQuestionItem {
  id: string;
  prompt: string;
  assumptions: string;
  hints: string[];
  referenceAnswer: string;
}

export const PRACTICE_QUESTION_BANK: Record<
  TargetRole,
  Record<QuestionCategory, Record<DifficultyLevel, PreparedQuestionItem[]>>
> = {
  'Investment banking': {
    Technical: {
      Beginner: [
        {
          id: 'ib-tech-beg-1',
          prompt:
            'How do the income statement, balance sheet and cash flow statement connect?',
          assumptions: '',
          hints: [
            'Start with the bottom line of the income statement (Net Income) and trace where it flows on both the balance sheet and the cash flow statement.',
            'Follow how operating, investing, and financing cash flows change the cash balance, which ties back to Assets = Liabilities + Shareholders’ Equity.',
          ],
          referenceAnswer:
            'Net Income from the income statement flows into Retained Earnings (Shareholders’ Equity) on the balance sheet and serves as the starting line of Cash Flow from Operations (CFO). On the cash flow statement, non-cash charges such as Depreciation & Amortization and changes in Net Working Capital adjust Net Income to arrive at CFO, capital expenditures and M&A appear in Cash Flow from Investing, and debt/equity issuances, repayments, and dividends appear in Cash Flow from Financing. Total net change in cash updates the Ending Cash balance on the balance sheet, keeping Assets equal to Liabilities plus Shareholders’ Equity.',
        },
        {
          id: 'ib-tech-beg-2',
          prompt:
            'Why can a profitable company still run short of cash?',
          assumptions: '',
          hints: [
            'Contrast accrual-basis Net Income with actual cash inflows and outflows.',
            'Think about changes in working capital (like rising accounts receivable or inventory), large capital expenditures, and debt principal repayments.',
          ],
          referenceAnswer:
            'Net income reflects accrual accounting rather than actual cash timing. A profitable company can run short of cash if customers are slow to pay (increasing Accounts Receivable), if it ties up cash building Inventory, if it makes large upfront Capital Expenditures that are capitalized rather than expensed immediately, or if it faces heavy mandatory debt principal repayments that reduce cash without appearing on the income statement.',
        },
        {
          id: 'ib-tech-beg-3',
          prompt:
            'What is the difference between Enterprise Value and Equity Value, and when should you use each in valuation multiples?',
          assumptions: '',
          hints: [
            'Consider which capital providers have a claim on the metric in the denominator (e.g., Revenue/EBITDA vs. Net Income).',
            'Enterprise Value represents the value of core business operations to all capital providers (debt and equity), whereas Equity Value represents residual value to common shareholders.',
          ],
          referenceAnswer:
            'Equity Value equals share price times diluted shares and represents the value attributable solely to common equity holders. Enterprise Value equals Equity Value plus Total Debt, Preferred Stock, and Minority Interest minus Cash and cash equivalents, representing the value of the core operating business to all capital providers. Match the numerator to the denominator: use Enterprise Value with unlevered metrics available to all investors (EV/Revenue, EV/EBITDA, EV/EBIT) and Equity Value with levered metrics attributable only to equity holders (P/E).',
        },
        {
          id: 'ib-tech-beg-4',
          prompt:
            'Walk through the two primary methods used to calculate Free Cash Flow in a DCF and explain which one pairs with WACC.',
          assumptions: '',
          hints: [
            'Think about cash flows available to all capital providers versus cash flows available only to equity holders.',
            'Start with EBIT (1 - Tax Rate) for Unlevered Free Cash Flow versus Net Income for Levered Free Cash Flow.',
          ],
          referenceAnswer:
            'Unlevered Free Cash Flow (UFCF) measures cash available to all debt and equity investors before interest payments: EBIT × (1 − Tax Rate) + Depreciation & Amortization − Capital Expenditures − Increase in Net Working Capital. Levered Free Cash Flow (LFCF) measures cash remaining for equity holders after interest and net borrowing: Net Income + D&A − CapEx − Increase in NWC − Mandatory Debt Repayments (plus new debt). Unlevered FCF pairs with WACC (which reflects both debt and equity costs) to yield Enterprise Value.',
        },
      ],
      Intermediate: [
        {
          id: 'ib-tech-int-1',
          prompt:
            'A company buys equipment for $100 using cash. How do the three statements change at purchase, before any depreciation?',
          assumptions:
            'Purchase occurs at the start of the period for $100 cash; ignore taxes and depreciation at purchase.',
          hints: [
            'Consider whether purchasing a long-lived asset immediately creates an expense on the income statement.',
            'Trace the -$100 cash outflow under Cash Flow from Investing and the offsetting asset swap between Cash and PP&E on the balance sheet.',
          ],
          referenceAnswer:
            'At the moment of purchase before any depreciation, the Income Statement is unchanged because capital expenditures are capitalized rather than expensed immediately. On the Cash Flow Statement, Cash Flow from Investing decreases by $100, reducing ending cash by $100. On the Balance Sheet, Cash decreases by $100 and Net PP&E increases by $100, leaving Total Assets, Liabilities, and Equity unchanged and balanced.',
        },
        {
          id: 'ib-tech-int-2',
          prompt:
            'Two similar businesses trade at different EV/EBITDA multiples. What would you investigate first?',
          assumptions: '',
          hints: [
            'Think about the fundamental drivers of value: growth, margins/return on invested capital, reinvestment needs, and risk.',
            'Also check accounting differences, non-recurring items, lease classification, or capital intensity (CapEx differences masked by EBITDA).',
          ],
          referenceAnswer:
            'First, compare core operating fundamentals: expected revenue and EBITDA growth, return on invested capital (ROIC), margin durability, and risk profile (customer concentration, cyclicality, or leverage). Second, examine capital intensity—two firms with identical EBITDA can have very different Unlevered Free Cash Flow if one requires much higher maintenance CapEx or working capital. Third, check accounting and comparability adjustments such as stock-based compensation, non-recurring items, or IFRS vs. US GAAP lease accounting.',
        },
        {
          id: 'ib-tech-int-3',
          prompt:
            'Walk through how a $10 increase in Depreciation flows through the three financial statements, assuming a 25% tax rate.',
          assumptions: 'Tax rate = 25%; non-cash depreciation expense increases by $10.',
          hints: [
            'Start on the Income Statement: how does pre-tax income change, and what is the tax shield?',
            'Then add back the non-cash $10 on the Cash Flow Statement to find the net cash impact of +$2.50.',
          ],
          referenceAnswer:
            'On the Income Statement, Operating Income (EBIT) and Pre-Tax Income fall by $10. At a 25% tax rate, taxes drop by $2.50, so Net Income falls by $7.50. On the Cash Flow Statement, CFO starts with Net Income (−$7.50) and adds back the $10 non-cash Depreciation expense, resulting in a +$2.50 net increase in Cash. On the Balance Sheet, Cash rises by $2.50 and Net PP&E falls by $10 (Total Assets −$7.50), while Retained Earnings falls by $7.50, keeping the Balance Sheet balanced.',
        },
        {
          id: 'ib-tech-int-4',
          prompt:
            'When calculating WACC, how does adding moderate debt typically affect the cost of capital, and why does that benefit eventually reverse?',
          assumptions: '',
          hints: [
            'Compare the after-tax cost of debt against the cost of equity and consider the interest tax shield.',
            'At higher leverage, think about financial distress risk and rising required returns for both lenders and equity holders.',
          ],
          referenceAnswer:
            'Adding moderate debt initially lowers WACC because debt has a lower pre-tax cost than equity (senior claim on assets and cash flows) and interest payments are tax-deductible, creating an interest tax shield: Cost of Debt × (1 − Tax Rate). However, as leverage rises further, bankruptcy and financial distress risk increases, causing both lenders to demand higher interest spreads and equity investors to demand a higher levered beta and cost of equity, which eventually pushes WACC back up.',
        },
      ],
      Advanced: [
        {
          id: 'ib-tech-adv-1',
          prompt:
            'How would you reconcile a DCF valuation above the range implied by trading comparables before presenting it to a client?',
          assumptions: '',
          hints: [
            'Check whether the DCF embeds aggressive long-term margin, revenue, CapEx, or terminal value assumptions relative to peers.',
            'Evaluate whether the peer set truly matches the target’s growth, scale, and risk, or whether market multiples are temporarily depressed or pricing a control discount.',
          ],
          referenceAnswer:
            'Start by auditing the DCF’s key drivers against historical performance and peer benchmarks: check whether forecast revenue growth, EBITDA margin expansion, working capital efficiency, or low reinvestment rates imply unrealistic terminal ROIC, and verify whether the Perpetuity Growth Rate or Terminal Multiple exceeds peer norms or GDP growth. Next, test WACC inputs (levered beta, capital structure weights, and size/risk adjustments). Finally, review the trading comps to see whether peers are imperfect (different growth, mix, or cyclical trough) or lack a control premium, and present sensitivity tables showing what assumptions bridge the two ranges.',
        },
        {
          id: 'ib-tech-adv-2',
          prompt:
            'How would you evaluate whether EPS accretion in a debt-funded acquisition translates into value creation?',
          assumptions: '',
          hints: [
            'Compare the target’s unlevered after-tax return on invested capital (or earnings yield) against the acquirer’s WACC rather than just the after-tax cost of debt.',
            'Consider how extra acquisition leverage increases risk and the acquirer’s cost of equity (P/E multiple compression risk).',
          ],
          referenceAnswer:
            'Debt-funded deals are frequently EPS-accretive whenever the target’s earnings yield exceeds the buyer’s after-tax cost of debt, even if the deal destroys economic value. To assess true value creation, compare the acquisition’s expected after-tax ROIC (including realistic revenue/cost synergies minus integration costs) against the deal’s risk-adjusted WACC, not just cheap debt financing. You must also account for higher financial leverage potentially compressing the acquirer’s P/E multiple, opportunity cost of debt capacity, and DCF net present value of the combined cash flows.',
        },
        {
          id: 'ib-tech-adv-3',
          prompt:
            'A buyer acquires a target for $1,000 in cash when the target has $400 of book equity, $200 of existing PP&E written up by $100, and a 25% tax rate. How much Goodwill is created?',
          assumptions:
            'Purchase price = $1,000; target book equity = $400; PP&E write-up = $100; tax rate = 25%; ignore other intangible write-ups and transaction fees.',
          hints: [
            'Goodwill equals Purchase Price minus Fair Value of Net Identifiable Assets (Book Equity + Asset Write-ups − New Deferred Tax Liability).',
            'Remember that a $100 asset write-up creates a Deferred Tax Liability equal to write-up × tax rate.',
          ],
          referenceAnswer:
            'Start with Target Book Equity of $400. Add the $100 PP&E fair value write-up to get $500, then subtract the Deferred Tax Liability created on that write-up ($100 × 25% = $25), leaving Fair Value of Net Identifiable Assets equal to $475. Subtracting $475 from the $1,000 purchase price yields $525 of newly created Goodwill.',
        },
        {
          id: 'ib-tech-adv-4',
          prompt:
            'Why do cash-free, debt-free M&A transactions still require a Net Working Capital peg at closing?',
          assumptions: '',
          hints: [
            'Think about how working capital fluctuates seasonally or could be manipulated between signing and closing.',
            'Without a target peg, a seller could delay paying suppliers or accelerate receivables to drain operating liquidity before handover.',
          ],
          referenceAnswer:
            'Even in a cash-free, debt-free deal, the buyer expects the business to arrive with a normalized level of operating working capital needed to run day-to-day operations. Without a Net Working Capital (NWC) peg—typically set at a trailing 12-month average—the seller could collect receivables early or stretch payables right before closing to convert operating working capital into extra cash kept at closing. At closing, any NWC shortfall below the peg reduces the purchase price dollar-for-dollar, while excess NWC above the peg increases it.',
        },
      ],
    },
    Behavioural: {
      Beginner: [
        {
          id: 'ib-beh-beg-1',
          prompt:
            'Tell me about a time you caught an error before a piece of work was delivered.',
          assumptions: '',
          hints: [
            'Use the STAR structure (Situation, Task, Action, Result): focus on how you verified the numbers and what concrete step caught the issue.',
            'Highlight why the error mattered and what quality-check habit you adopted afterward.',
          ],
          referenceAnswer:
            'In a strong STAR answer, briefly set the Situation and Task (for example, an academic financial model or club presentation), describe the exact Action you took to cross-check formulas or source filings that uncovered a specific mistake, explain how you corrected and communicated it before the deadline, and quantify or state the clear Result (accurate delivery and any permanent verification check you added).',
        },
        {
          id: 'ib-beh-beg-2',
          prompt:
            'Describe a time you had to deliver accurate work under a tight deadline.',
          assumptions: '',
          hints: [
            'Focus on how you prioritized critical tasks, managed time, and maintained accuracy without cutting corners.',
            'Include a clear outcome showing both on-time delivery and quality.',
          ],
          referenceAnswer:
            'A strong answer outlines the tight timeline and stakes (Situation/Task), details how you broke the deliverable into prioritized milestones, communicated progress early, and ran a focused accuracy check despite time pressure (Action), and states the measurable Result (submitted on time, accurate work, positive feedback or grade).',
        },
        {
          id: 'ib-beh-beg-3',
          prompt:
            'Why are you interested in Investment Banking specifically, rather than another area of finance?',
          assumptions: '',
          hints: [
            'Connect concrete aspects of investment banking—transaction execution, analytical modeling, and client advisory—to experiences you have already had.',
            'Keep the focus specific to IB skills and work pace rather than generic prestige statements.',
          ],
          referenceAnswer:
            'A strong response connects specific elements of investment banking—such as advising corporate boards on M&A and capital raises, building rigorous valuation models under live deal timelines, and steep early analytical responsibility—to concrete examples from coursework, finance clubs, case competitions, or prior internships that proved you enjoy intense quantitative and client-focused teamwork.',
        },
        {
          id: 'ib-beh-beg-4',
          prompt:
            'Tell me about a time a teammate was falling behind on a shared deliverable. What did you do?',
          assumptions: '',
          hints: [
            'Show empathy, clear communication, and ownership of the team outcome rather than blaming the teammate.',
            'Explain the specific coordination step you took and the final team result.',
          ],
          referenceAnswer:
            'Strong responses show constructive leadership under STAR: describe the shared deadline (Situation/Task), explain how you checked in privately to understand the blocker, redistributed or paired on tasks to keep quality high while keeping everyone accountable (Action), and share the final team delivery outcome (Result).',
        },
      ],
      Intermediate: [
        {
          id: 'ib-beh-int-1',
          prompt:
            'Describe a time you reconciled conflicting feedback from two reviewers on a deadline.',
          assumptions: '',
          hints: [
            'Explain how you identified the root reason behind each reviewer’s preference instead of blindly picking one.',
            'Detail how you aligned both stakeholders quickly with a clear recommendation.',
          ],
          referenceAnswer:
            'Using STAR, set the context and competing feedback (Situation/Task), explain how you evaluated both viewpoints against the underlying objective or data, organized a concise comparison or brief alignment check to resolve the trade-off transparently (Action), and state how the finalized deliverable met both reviewers’ core requirements on schedule (Result).',
        },
        {
          id: 'ib-beh-int-2',
          prompt:
            'Tell me about a time you explained a complex analysis to someone who needed a decision quickly.',
          assumptions: '',
          hints: [
            'Emphasize leading with the bottom-line recommendation first, then supporting it with 2–3 key drivers.',
            'Show how you avoided unnecessary jargon while keeping the logic rigorous.',
          ],
          referenceAnswer:
            'A strong STAR answer highlights executive communication: introduce the time-sensitive decision (Situation/Task), describe how you distilled detailed quantitative work into a headline conclusion supported by clear sensitivity drivers or visuals (Action), and describe the decision the stakeholder was able to make promptly (Result).',
        },
        {
          id: 'ib-beh-int-3',
          prompt:
            'Describe a time you received critical feedback on your work. How did you respond?',
          assumptions: '',
          hints: [
            'Choose genuine, substantive feedback rather than a disguised strength, and show zero defensiveness.',
            'Highlight the specific process change you made and how it improved subsequent work.',
          ],
          referenceAnswer:
            'State the context and the specific constructive criticism you received (Situation/Task), explain how you listened without defensiveness, diagnosed why the gap happened, and implemented a repeatable fix such as a checklist or earlier check-in (Action), and demonstrate measurable improvement on a subsequent project (Result).',
        },
        {
          id: 'ib-beh-int-4',
          prompt:
            'Tell me about a time you had to learn an unfamiliar technical skill or tool rapidly to complete a project.',
          assumptions: '',
          hints: [
            'Highlight resourcefulness—how you broke down what you needed to learn, verified your work, and avoided guesswork.',
            'Quantify the timeframe and outcome.',
          ],
          referenceAnswer:
            'A strong answer details the unfamiliar requirement and tight deadline (Situation/Task), explains the structured approach you used to learn and test your work against known benchmarks (Action), and shows how you delivered an accurate result on time (Result).',
        },
      ],
      Advanced: [
        {
          id: 'ib-beh-adv-1',
          prompt:
            'Tell me about a time you challenged an important assumption late in a project. How did you handle the deadline and the outcome?',
          assumptions: '',
          hints: [
            'Demonstrate judgment: verify the flaw with hard numbers and bring a concrete fix rather than just flagging a problem.',
            'Show how you navigated late-stage time pressure calmly.',
          ],
          referenceAnswer:
            'A strong STAR response sets up the high-stakes late-stage discovery (Situation/Task), details how you validated the assumption quantitatively, brought a ready-to-use alternative to the decision-maker rather than merely raising concern, and updated downstream outputs efficiently to hit the deadline (Action), concluding with the impact on decision accuracy (Result).',
        },
        {
          id: 'ib-beh-adv-2',
          prompt:
            'Describe a time you had to escalate a material error despite pressure to proceed. What did you do?',
          assumptions: '',
          hints: [
            'Highlight integrity, preparation, and calm factual framing.',
            'Show that you brought clear evidence and a remediation plan.',
          ],
          referenceAnswer:
            'Detail the pressure to ship and the material issue you spotted (Situation/Task), explain how you double-checked the discrepancy, communicated the exact risk objectively with supporting evidence and a fast fix path (Action), and share how protecting accuracy prevented a costly mistake (Result).',
        },
        {
          id: 'ib-beh-adv-3',
          prompt:
            'Tell me about a time you managed multiple competing high-priority commitments simultaneously without dropping quality.',
          assumptions: '',
          hints: [
            'Focus on explicit triage criteria, proactive expectation-setting, and execution discipline.',
            'Avoid vague claims like "I just worked harder"—show your system.',
          ],
          referenceAnswer:
            'Outline the overlapping high-stakes deadlines (Situation/Task), describe how you sequenced tasks by urgency and dependencies, communicated realistic timelines early, and maintained verification checklists under fatigue (Action), and report the concrete outcomes across both commitments (Result).',
        },
        {
          id: 'ib-beh-adv-4',
          prompt:
            'Describe a setback or failure in a leadership role and what you changed permanently afterward.',
          assumptions: '',
          hints: [
            'Take clear personal ownership without blaming teammates or external luck.',
            'Show concrete behavioural change proven in a later situation.',
          ],
          referenceAnswer:
            'A strong STAR response owns the mistake candidly (Situation/Task), explains what you missed in planning, delegation, or communication, describes how you addressed the immediate shortfall and instituted a lasting process fix (Action), and proves the change worked in a subsequent leadership situation (Result).',
        },
      ],
    },
  },
  'Private equity': {
    Technical: {
      Beginner: [
        {
          id: 'pe-tech-beg-1',
          prompt:
            'How can leverage increase both the upside and downside for equity investors in a buyout?',
          assumptions: '',
          hints: [
            'Think about using a smaller initial equity check to control the same total enterprise value, and remember debt holders receive a fixed claim.',
            'Compare what happens to equity percentage return when Enterprise Value rises versus when Enterprise Value falls.',
          ],
          referenceAnswer:
            'Debt magnifies equity returns in both directions because lenders have a fixed principal claim while equity holders capture the residual value. If a $100 business is bought with $60 debt and $40 equity and grows to $120 at exit (with debt unchanged), equity rises from $40 to $60 (+50% vs. +20% asset growth). Conversely, if enterprise value drops to $80, equity falls from $40 to $20 (−50% vs. −20% asset decline), and heavy mandatory interest can trigger distress.',
        },
        {
          id: 'pe-tech-beg-2',
          prompt:
            'What characteristics would make a company a good candidate for a leveraged buyout?',
          assumptions: '',
          hints: [
            'Focus on cash flow predictability, low capital intensity, defensive market position, and margin stability.',
            'Think about what allows a company to reliably pay down acquisition debt over a 4–6 year hold.',
          ],
          referenceAnswer:
            'An ideal LBO candidate has stable, recurring, and predictable cash flows (high switching costs or non-cyclical demand) to service debt safely, strong profit margins, low ongoing maintenance CapEx and working capital requirements (high cash conversion), defensible competitive positioning, experienced management, and clear levers for operational improvement or add-on M&A.',
        },
        {
          id: 'pe-tech-beg-3',
          prompt:
            'What are the three primary drivers of sponsor equity value creation in a leveraged buyout?',
          assumptions: '',
          hints: [
            'Consider how Exit Equity Value = (Exit EBITDA × Exit Multiple) − Exit Net Debt.',
            'Break down EBITDA growth, deleveraging (debt paydown), and multiple expansion.',
          ],
          referenceAnswer:
            'Sponsor returns come from three levers: (1) EBITDA growth through organic revenue expansion, pricing, or margin improvement; (2) Deleveraging—using the target’s free cash flow to pay down debt or build cash, shifting Enterprise Value from lenders to equity holders; and (3) Multiple expansion—exiting at a higher EV/EBITDA multiple than entry, though disciplined investors underwrite conservatively without relying on it.',
        },
        {
          id: 'pe-tech-beg-4',
          prompt:
            'What is the difference between IRR and Multiple on Invested Capital (MOIC), and why do private equity firms track both?',
          assumptions: '',
          hints: [
            'One metric accounts for the time value of money, while the other measures total dollar return regardless of hold period.',
            'Compare a quick 1-year 1.5x flip against a 5-year 3.0x compounder.',
          ],
          referenceAnswer:
            'MOIC (Cash-on-Cash / Multiple of Invested Capital) measures total exit equity proceeds divided by initial sponsor equity, showing how many dollars were returned per dollar invested without accounting for time. IRR is the annualized compounded rate of return that captures time to exit. PE firms track both because a quick 1.4x exit in 9 months yields a high IRR but generates modest total profit dollars, whereas a longer hold can deliver a high MOIC with a lower IRR.',
        },
      ],
      Intermediate: [
        {
          id: 'pe-tech-int-1',
          prompt:
            'Holding exit enterprise value constant, how does paying down debt affect the sponsor’s exit equity value and return?',
          assumptions:
            'Assume exit enterprise value is fixed and all free cash flow generated during the hold is used to repay debt.',
          hints: [
            'Look at the bridge: Exit Equity Value = Exit Enterprise Value − Exit Net Debt.',
            'Every dollar of debt paid down increases Exit Equity Value dollar-for-dollar, raising both MOIC and IRR.',
          ],
          referenceAnswer:
            'Since Exit Equity Value equals Exit Enterprise Value minus Exit Net Debt, every dollar of free cash flow used to repay debt (or accumulate on the balance sheet as cash) reduces Net Debt and increases the sponsor’s Exit Equity Value dollar-for-dollar, even if Enterprise Value does not grow at all. That higher ending equity value directly increases both MOIC and IRR.',
        },
        {
          id: 'pe-tech-int-2',
          prompt:
            'What would you examine to decide whether a target can support its proposed acquisition debt?',
          assumptions: '',
          hints: [
            'Check leverage ratios (Total Debt / EBITDA, Net Debt / EBITDA) and coverage ratios (EBITDA / Interest, (EBITDA − CapEx) / Total Debt Service).',
            'Stress-test free cash flow against revenue downturns, margin compression, and rising floating interest rates.',
          ],
          referenceAnswer:
            'Evaluate credit metrics such as Total Debt / EBITDA and Senior Debt / EBITDA against comparable LBO transactions, alongside Interest Coverage (EBITDA / Interest and (EBITDA − CapEx) / Cash Interest) and Fixed Charge Coverage. Crucially, model downside scenarios—such as a 15–20% EBITDA contraction or higher floating SOFR rates—to verify the company can still meet cash interest, mandatory amortization, and financial maintenance covenants with comfortable liquidity.',
        },
        {
          id: 'pe-tech-int-3',
          prompt:
            'Compare Senior Secured Term Loans (Bank Debt) versus High-Yield Bonds / Mezzanine Debt in an LBO capital structure.',
          assumptions: '',
          hints: [
            'Compare seniority, interest rate structure (floating vs. fixed), prepayment flexibility, amortization, and covenant tightness.',
            'Think about why sponsors sweep excess cash flow into bank debt first.',
          ],
          referenceAnswer:
            'Senior secured bank debt (Revolver, Term Loan A/B) sits highest in the capital structure with asset collateral, carries lower floating interest rates (SOFR + spread), typically requires scheduled amortization, permits penalty-free prepayment, and carries stricter maintenance covenants. High-yield bonds or junior/mezzanine debt are subordinated, carry higher fixed (or PIK) coupons, have no annual amortization, include call protection (penalties for early repayment), and rely on looser incurrence covenants.',
        },
        {
          id: 'pe-tech-int-4',
          prompt:
            'If you buy a company for 10.0x EBITDA using 5.0x debt and exit 5 years later at 10.0x EBITDA, what happens to IRR if EBITDA grows versus stays flat?',
          assumptions:
            'Assume entry EBITDA = $100 ($1,000 EV, $500 debt, $500 equity) and any cumulative cash flow pays down debt.',
          hints: [
            'First compute the baseline if EBITDA stays flat and debt falls to zero (or partially).',
            'Then trace how higher exit EBITDA increases BOTH Exit EV at 10.0x AND cumulative free cash flow available to pay down debt.',
          ],
          referenceAnswer:
            'If EBITDA stays flat at $100 and cumulative FCF pays down $250 of debt over 5 years, Exit EV stays $1,000, Exit Debt is $250, and Exit Equity grows from $500 to $750 (1.5x MOIC, ~8.4% IRR). If EBITDA grows to $150, Exit EV rises to $1,500 AND higher cumulative cash flows pay down even more debt (say to $150), lifting Exit Equity to $1,350 (2.7x MOIC, ~22% IRR)—showing EBITDA growth drives value through both multiple expansion on larger earnings and faster deleveraging.',
        },
      ],
      Advanced: [
        {
          id: 'pe-tech-adv-1',
          prompt:
            'How would you separate operating improvements, deleveraging and multiple expansion when evaluating the quality of a buyout return?',
          assumptions: '',
          hints: [
            'Build an equity value bridge from Entry Equity to Exit Equity attributing dollar gains to each of the three drivers.',
            'Recognize why sponsors value EBITDA growth and cash conversion more highly than passive market multiple expansion.',
          ],
          referenceAnswer:
            'Construct a return attribution bridge: (1) EBITDA Growth Contribution = (Exit EBITDA − Entry EBITDA) × Entry Multiple; (2) Multiple Expansion Contribution = (Exit Multiple − Entry Multiple) × Exit EBITDA (or split cross-term symmetrically); and (3) Deleveraging Contribution = Entry Net Debt − Exit Net Debt. High-quality buyouts derive most of their gain from sustainable EBITDA expansion and cash-flow-driven debt paydown rather than market-driven multiple expansion or financial engineering alone.',
        },
        {
          id: 'pe-tech-adv-2',
          prompt:
            'How would you stress-test a buyout if margins fell just as the target needed to refinance?',
          assumptions: '',
          hints: [
            'Consider debt maturity walls, higher refinancing spreads, tighter lender leverage caps (lower Debt/EBITDA capacity on lower EBITDA), and potential equity cure / bridge shortfalls.',
            'Model whether Exit Equity or covenant headroom turns negative if debt markets close or reprice.',
          ],
          referenceAnswer:
            'Model the combined shock of lower EBITDA and tighter refinancing capacity at the maturity year: because lenders cap new debt at a multiple of current EBITDA, compressed margins shrink available refinancing proceeds just when debt spreads widen. Calculate any resulting funding gap (existing debt minus maximum new debt capacity), test whether cash on hand or an equity cure can bridge it, evaluate interest coverage at higher refinancing coupons, and check whether covenant breaches or distressed debt restructuring wipe out sponsor equity.',
        },
        {
          id: 'pe-tech-adv-3',
          prompt:
            'How does Management Rollover Equity affect the sponsor’s Sources & Uses table and entry equity check in an LBO?',
          assumptions: '',
          hints: [
            'Rollover equity appears on the Sources side (reducing cash equity required from the sponsor) while Purchase Equity Value remains on the Uses side.',
            'Think about both capital structure math and incentive alignment.',
          ],
          referenceAnswer:
            'In Sources & Uses, Purchase Equity Value (or Enterprise Value) sits in Uses, while Management Rollover Equity sits in Sources alongside new debt and Sponsor Equity. Rolling over equity reduces the cash check the PE sponsor must write (or keeps total purchase price funded with less debt) while giving management meaningful equity upside alongside the sponsor, aligning incentives during the hold period (though diluting the sponsor’s ownership share of exit equity).',
        },
        {
          id: 'pe-tech-adv-4',
          prompt:
            'Why might a sponsor still pursue a dividend recapitalization mid-hold, and what trade-offs does it create?',
          assumptions: '',
          hints: [
            'Think about returning cash early to LPs (boosting IRR and DPI) versus adding interest burden and leverage risk.',
            'Consider covenant limits and future exit debt capacity.',
          ],
          referenceAnswer:
            'In a dividend recapitalization, the portfolio company raises incremental debt (or uses excess cash) to pay a cash dividend to the PE sponsor. This accelerates cash returned to LPs (improving DPI and IRR by shortening the weighted time of invested capital) without giving up equity ownership before exit. The trade-off is higher leverage, increased interest expense, reduced financial flexibility for growth CapEx or downturns, and potential pushback from existing creditors if covenants are tight.',
        },
      ],
    },
    Behavioural: {
      Beginner: [
        {
          id: 'pe-beh-beg-1',
          prompt:
            'Tell me about a time you investigated a claim before accepting it.',
          assumptions: '',
          hints: [
            'Pick a concrete academic, club, or work example where primary data contradicted an initial assumption.',
            'Detail the specific verification step you took and how it changed the outcome.',
          ],
          referenceAnswer:
            'Using STAR, describe the claim or assumption you encountered (Situation/Task), walk through the primary sources or calculations you pulled to test it rather than accepting it at face value (Action), and explain what your verification uncovered and how it improved the final decision or analysis (Result).',
        },
        {
          id: 'pe-beh-beg-2',
          prompt:
            'Describe a time you changed your recommendation after learning something new.',
          assumptions: '',
          hints: [
            'Show intellectual honesty and commitment to the right answer over protecting your ego.',
            'Highlight the specific piece of evidence that shifted your view.',
          ],
          referenceAnswer:
            'Set up your initial thesis and recommendation (Situation/Task), identify the specific new fact or diligence finding you uncovered, explain how you re-ran the analysis objectively and communicated the updated recommendation clearly (Action), and note the stronger outcome that resulted (Result).',
        },
        {
          id: 'pe-beh-beg-3',
          prompt: 'Why Private Equity rather than Investment Banking or Asset Management?',
          assumptions: '',
          hints: [
            'Contrast long-term business ownership, deep diligence, and operational value creation with advisory or public-market trading.',
            'Anchor your interest in specific investing, modeling, or case experiences.',
          ],
          referenceAnswer:
            'A strong response highlights what draws you to private equity—conducting deep fundamental diligence on business quality, structuring capital, and partnering with management over a multi-year hold to create operational value—and grounds that interest in concrete analytical projects, pitch competitions, or internships.',
        },
        {
          id: 'pe-beh-beg-4',
          prompt:
            'Tell me about a time you had to make a judgment call with limited time and data.',
          assumptions: '',
          hints: [
            'Explain how you identified the one or two variables that actually drove the decision.',
            'Note how you flagged key risks or unknowns transparently.',
          ],
          referenceAnswer:
            'In STAR format, describe the decision and information constraint (Situation/Task), explain how you focused on the highest-impact drivers rather than peripheral noise and explicitly stated assumptions and risks (Action), and describe the outcome and what later validated or refined your view (Result).',
        },
      ],
      Intermediate: [
        {
          id: 'pe-beh-int-1',
          prompt:
            'Tell me about a time you found evidence that weakened a team recommendation. How did you raise it?',
          assumptions: '',
          hints: [
            'Emphasize bringing hard evidence and constructive alternatives rather than criticizing teammates.',
            'Show how the team incorporated your finding before presenting.',
          ],
          referenceAnswer:
            'Describe the team’s original thesis (Situation/Task), detail the specific flaw or downside risk you found in the data, explain how you presented it objectively with potential mitigants or adjusted numbers (Action), and state how the team strengthened or pivoted its recommendation as a result (Result).',
        },
        {
          id: 'pe-beh-int-2',
          prompt:
            'Describe a time you prioritized several open questions when you had limited time for research.',
          assumptions: '',
          hints: [
            'Show investment-style triage: focus first on deal-breaker assumptions (the biggest drivers of risk or return).',
            'Explain what you explicitly deprioritized and why.',
          ],
          referenceAnswer:
            'Set the time-constrained research task (Situation/Task), explain how you ranked questions by materiality—solving thesis-critical questions like unit economics or customer churn first while deferring minor details (Action), and share how that prioritization produced a thorough decision before the deadline (Result).',
        },
        {
          id: 'pe-beh-int-3',
          prompt:
            'Tell me about a company or business model you analyzed recently. What made it attractive or risky?',
          assumptions: '',
          hints: [
            'Highlight unit economics, competitive moat, cash conversion, and 1–2 concrete downside risks.',
            'Avoid generic summaries—speak like a potential owner of the business.',
          ],
          referenceAnswer:
            'Pick a real company you analyzed in class, a club, or independently: summarize what it sells and its customer value proposition, identify the key drivers of recurring cash flow and competitive moat (such as switching costs or scale), call out the primary operational or balance-sheet risks, and state your reasoned conclusion.',
        },
        {
          id: 'pe-beh-int-4',
          prompt:
            'Describe a time you had to persuade a skeptical group using data rather than authority.',
          assumptions: '',
          hints: [
            'Focus on framing your data around what the skeptical audience cared about most.',
            'Describe any pushback you addressed directly.',
          ],
          referenceAnswer:
            'Explain the disagreement and stakes (Situation/Task), describe the empirical evidence or sensitivity analysis you assembled, explain how you addressed their strongest counterargument directly (Action), and share the aligned decision the group reached (Result).',
        },
      ],
      Advanced: [
        {
          id: 'pe-beh-adv-1',
          prompt:
            'Tell me about a time you challenged a strongly held investment or project thesis. How did you decide what evidence mattered?',
          assumptions: '',
          hints: [
            'Focus on falsifiable criteria—what single metric or customer behaviour would prove or disprove the thesis.',
            'Highlight calm conviction backed by primary evidence.',
          ],
          referenceAnswer:
            'Using STAR, describe the consensus thesis and why stakes were high (Situation/Task), explain how you identified the few falsifiable drivers that determined whether the thesis held, gathered decisive primary evidence, and walked the team through the downside case (Action), concluding with how the team adjusted course (Result).',
        },
        {
          id: 'pe-beh-adv-2',
          prompt:
            'Describe a time you made a recommendation with incomplete evidence and explained what would change your mind.',
          assumptions: '',
          hints: [
            'Highlight Bayesian / thesis-monitoring discipline: state your base case, key uncertainties, and exact signposts to monitor.',
            'Show accountability for how the thesis evolved.',
          ],
          referenceAnswer:
            'Outline the decision under uncertainty (Situation/Task), detail how you formed a probability-weighted view from available facts while explicitly defining the leading indicators or thresholds that would invalidate your thesis (Action), and describe the outcome and how those signposts guided follow-up action (Result).',
        },
        {
          id: 'pe-beh-adv-3',
          prompt:
            'Tell me about a project where an initial operational plan failed in execution. How did you diagnose the root cause and fix it?',
          assumptions: '',
          hints: [
            'Distinguish symptoms from root causes and describe concrete corrective levers.',
            'Show ownership over execution rather than just strategy.',
          ],
          referenceAnswer:
            'Describe the plan and early underperformance (Situation/Task), explain how you isolated the operational bottleneck using metrics or stakeholder feedback, redesigned the workflow or incentives, and tracked recovery (Action), concluding with the measurable turnaround achieved (Result).',
        },
        {
          id: 'pe-beh-adv-4',
          prompt:
            'Describe a time you balanced speed of execution with thorough diligence under pressure.',
          assumptions: '',
          hints: [
            'Show how you drew a clear line between reversible assumptions and irreversible downside risks.',
            'Detail the concrete verification checks you kept non-negotiable.',
          ],
          referenceAnswer:
            'Set up the time-pressured decision (Situation/Task), explain which core risks you insisted on verifying rigorously first while streamlining secondary details (Action), and state the final outcome that delivered both speed and soundness (Result).',
        },
      ],
    },
  },
  'Asset management': {
    Technical: {
      Beginner: [
        {
          id: 'am-tech-beg-1',
          prompt:
            'What happens to the price of an existing fixed-rate bond when market yields rise, and why?',
          assumptions: '',
          hints: [
            'Think about present value discounting: a bond’s coupons are fixed, while the discount rate (market yield) increases.',
            'Ask why a new investor would buy an old lower-coupon bond unless its price drops enough to match the new market yield.',
          ],
          referenceAnswer:
            'When market yields rise, the price of an existing fixed-rate bond falls. Because the bond’s coupon payments and face value are fixed, discounting those same cash flows at a higher market yield lowers their present value. Equivalently, buyers can now get higher yields on newly issued bonds, so the existing bond must trade at a lower price (discount) so its yield-to-maturity matches current market rates.',
        },
        {
          id: 'am-tech-beg-2',
          prompt:
            'What risk can diversification reduce, and what risk remains in a diversified equity portfolio?',
          assumptions: '',
          hints: [
            'Separate company-specific (idiosyncratic) risk from market-wide (systematic) risk.',
            'Explain why combining uncorrelated or imperfectly correlated stocks lowers portfolio volatility.',
          ],
          referenceAnswer:
            'Diversification across uncorrelated or imperfectly correlated assets reduces idiosyncratic (unsystematic, company-specific) risk—such as a product recall, management turnover, or localized operational shock at one firm. However, systematic (market-wide) risk—such as recessions, interest-rate shifts, or broad geopolitical shocks—affects almost all equities simultaneously and cannot be eliminated through stock diversification alone.',
        },
        {
          id: 'am-tech-beg-3',
          prompt:
            'Explain the difference between passive index investing and active portfolio management, including how each seeks to deliver value.',
          assumptions: '',
          hints: [
            'Compare tracking a benchmark at minimal fee drag against seeking risk-adjusted alpha through security selection or weighting.',
            'Mention fees, turnover, and market efficiency.',
          ],
          referenceAnswer:
            'Passive management replicates a benchmark index (such as the S&P 500) to capture market beta at very low fees and low tax/trading turnover. Active management uses fundamental, macro, or quantitative research to overweight undervalued securities or underweight overvalued ones in order to generate alpha—excess risk-adjusted return above the benchmark net of fees.',
        },
        {
          id: 'am-tech-beg-4',
          prompt:
            'What does a stock’s Sharpe Ratio measure, and why is it often more informative than raw return alone?',
          assumptions: '',
          hints: [
            'Recall the formula: (Portfolio Return − Risk-Free Rate) / Portfolio Standard Deviation.',
            'Think about how much return an investor earns per unit of total volatility taken.',
          ],
          referenceAnswer:
            'The Sharpe Ratio measures excess return above the risk-free rate per unit of total volatility (standard deviation): (Rp − Rf) / σp. It is more informative than raw return alone because two funds with the same 12% return may carry vastly different risk; a higher Sharpe Ratio indicates superior return efficiency per unit of volatility.',
        },
      ],
      Intermediate: [
        {
          id: 'am-tech-int-1',
          prompt:
            'What would you investigate before attributing a fund’s outperformance to security selection?',
          assumptions: '',
          hints: [
            'Look at benchmark selection, factor/style tilts (size, value, momentum, quality), sector weights, and leverage.',
            'Consider whether outperformance came from a few lucky concentrated bets or repeatable breadth across holdings.',
          ],
          referenceAnswer:
            'First, check whether the stated benchmark accurately matches the fund’s actual universe, market-cap bias, and currency/geographic mix. Second, run Brinson-style attribution and factor regression to separate sector allocation, leverage, and passive factor tilts (growth, momentum, small-cap, or duration) from genuine idiosyncratic stock picking. Third, inspect time consistency, drawdown behaviour, and hit rate to distinguish skill from a single lucky bet or survival bias.',
        },
        {
          id: 'am-tech-int-2',
          prompt:
            'How would you compare the interest-rate sensitivity of two bonds with different durations?',
          assumptions: '',
          hints: [
            'Use Modified Duration to approximate percentage price change for a small parallel yield shift, and consider convexity for larger moves.',
            'Explain how maturity, coupon rate, and yield level drive duration differences.',
          ],
          referenceAnswer:
            'Compare their Modified Duration, which approximates the percentage change in bond price for a 1% (100 bps) parallel shift in yields: ΔP/P ≈ −Modified Duration × Δy. A bond with a Modified Duration of 7 years is roughly twice as sensitive to rate moves as one with a duration of 3.5 years (all else equal, longer maturity and lower coupon increase duration). For larger yield moves, also compare Convexity, which captures curvature and improves price upside when yields drop.',
        },
        {
          id: 'am-tech-int-3',
          prompt:
            'When pitching a long equity idea, what makes a thesis "variant perception" rather than just describing a good company?',
          assumptions: '',
          hints: [
            'Public markets already price in consensus expectations for well-known good companies.',
            'Explain what the market is missing, why consensus is wrong, and what catalyst will close the gap.',
          ],
          referenceAnswer:
            'A good company can still be an overpriced stock if consensus already reflects its quality. Variant perception identifies a specific, testable gap between your forecast and market expectations—for instance, why margin recovery, capital allocation, or new-product adoption will exceed consensus—backed by concrete evidence and identifiable catalysts over a defined investment horizon.',
        },
        {
          id: 'am-tech-int-4',
          prompt:
            'Why can correlation between equities and long-term government bonds flip from negative to positive, and what does that mean for a 60/40 portfolio?',
          assumptions: '',
          hints: [
            'Contrast growth/demand shocks (flights to safety, negative stock-bond correlation) with inflation/rate shocks (both assets sell off together).',
            'Consider portfolio drawdown and diversification assumptions.',
          ],
          referenceAnswer:
            'When recessions or growth scares dominate, equities fall while central banks cut rates, pushing bond prices up (negative correlation—bonds cushion equity losses). When inflation surprises and aggressive rate hikes dominate, discount rates jump while real growth slows, causing both stocks and bonds to fall together (positive correlation). That regime shift reduces the hedging benefit of a 60/40 portfolio and increases total portfolio volatility.',
        },
      ],
      Advanced: [
        {
          id: 'am-tech-adv-1',
          prompt:
            'How would you distinguish a manager’s stock-selection skill from unintended factor exposure across market regimes?',
          assumptions: '',
          hints: [
            'Use multi-factor regressions (market, size, value, profitability/quality, momentum, low-volatility) across different regimes.',
            'Inspect whether residual alpha stays positive when the dominant style factor reverses.',
          ],
          referenceAnswer:
            'Run rolling multi-factor regressions (e.g., Fama-French plus momentum and quality factors) against the manager’s historical excess returns to isolate residual alpha (intercept) from factor betas. Next, split attribution across contrasting market regimes (such as growth-led vs. value-led or rising-rate vs. falling-rate periods) and test factor-neutral peer groups: true stock-selection skill produces consistent positive idiosyncratic alpha across regimes rather than riding one factor wave.',
        },
        {
          id: 'am-tech-adv-2',
          prompt:
            'How would you test whether a portfolio hedge would still protect the portfolio if correlations changed sharply?',
          assumptions: '',
          hints: [
            'Static historical correlation matrices break down in liquidity/crisis events when correlations move toward 1.',
            'Use historical crisis replay, conditional correlation stress tests, and explicit payoff-convexity instruments (like out-of-the-money puts).',
          ],
          referenceAnswer:
            'Do not rely solely on normal-regime historical correlation or VaR. Test the hedge using stressed correlation matrices (e.g., driving equity/credit correlations toward +0.8–1.0 and reversing bond correlations), replay specific historical crisis regimes (like 2008 or 2022 inflation), model basis risk and liquidity slippage between the hedge and portfolio holdings, and verify whether explicit convex payoffs (such as index puts or tail hedges) are needed where linear cross-asset hedges fail.',
        },
        {
          id: 'am-tech-adv-3',
          prompt:
            'In fixed-income credit analysis, why might you prefer a company’s senior secured loan over its equity—or vice versa—even when you have the same view on business fundamentals?',
          assumptions: '',
          hints: [
            'Think about asymmetric payoffs (capped upside vs. downside protection) and valuation across the capital structure.',
            'Consider spread vs. equity multiple and whether volatility helps equity (call option) while hurting credit.',
          ],
          referenceAnswer:
            'Credit has capped upside (par plus coupon) and focuses on downside protection and asset coverage, while equity has uncapped upside and behaves like a call option on firm assets. If a stable business offers wide credit spreads due to technical selling while equity multiples are stretched, senior debt offers better risk-adjusted return. Conversely, if a deleveraging story has high asset volatility or huge upside from strategic optionality, equity captures upside that debt holders never participate in.',
        },
        {
          id: 'am-tech-adv-4',
          prompt:
            'Explain Information Ratio vs. Sharpe Ratio when evaluating an active benchmarked equity portfolio manager.',
          assumptions: '',
          hints: [
            'Sharpe compares total excess return over risk-free to total volatility; Information Ratio compares active return over benchmark to tracking error.',
            'Recall Grinold’s Fundamental Law of Active Management (IC × √Breadth).',
          ],
          referenceAnswer:
            'The Sharpe Ratio evaluates total portfolio return above the risk-free rate relative to total volatility, measuring overall absolute risk-adjusted performance. The Information Ratio measures active return above the benchmark divided by tracking error (standard deviation of active return), isolating skill relative to the mandate’s benchmark. For a benchmarked mandate, Information Ratio directly gauges whether the manager’s active bets justify the tracking error taken.',
        },
      ],
    },
    Behavioural: {
      Beginner: [
        {
          id: 'am-beh-beg-1',
          prompt:
            'Tell me about a time you explained a recommendation to someone with a different perspective.',
          assumptions: '',
          hints: [
            'Show active listening: acknowledge the other person’s assumption before presenting your supporting evidence.',
            'Highlight how you focused on shared goals rather than winning an argument.',
          ],
          referenceAnswer:
            'Using STAR, describe the differing viewpoints (Situation/Task), explain how you first asked clarifying questions to understand their concern, shared concise evidence addressing the crux of their disagreement (Action), and describe the aligned or respectful outcome reached (Result).',
        },
        {
          id: 'am-beh-beg-2',
          prompt:
            'Describe a time you used evidence to choose between two options.',
          assumptions: '',
          hints: [
            'Define the criteria you chose up front so the comparison was objective rather than biased.',
            'Explain what quantitative or qualitative data tipped the decision.',
          ],
          referenceAnswer:
            'Set up the two competing alternatives (Situation/Task), describe the decision criteria and data you gathered to compare upside, cost, and risk objectively (Action), and state the choice you made and its measurable result (Result).',
        },
        {
          id: 'am-beh-beg-3',
          prompt:
            'Why Asset Management, and what type of investing style interests you most?',
          assumptions: '',
          hints: [
            'Connect independent research, long-term compounding, and probabilistic thinking to concrete experiences.',
            'Mention whether you gravitate toward fundamental equity, credit, multi-asset, or quantitative research—and why.',
          ],
          referenceAnswer:
            'A strong answer explains what appeals to you about asset management—generating independent investment insights, thinking probabilistically about risk and valuation, and continuous market learning—supported by concrete examples such as managing a student investment fund, writing stock pitches, or building macro/portfolio models.',
        },
        {
          id: 'am-beh-beg-4',
          prompt:
            'Tell me about a stock or market trend you have followed recently and what surprised you most about it.',
          assumptions: '',
          hints: [
            'Demonstrate genuine market curiosity beyond headlines—focus on expectations vs. fundamentals.',
            'Explain what the surprise taught you about market pricing.',
          ],
          referenceAnswer:
            'Name a specific security or market theme, summarize what consensus expected, explain the unexpected fundamental or macro driver that moved prices differently, and share the key investing takeaway you drew from watching how expectations repriced.',
        },
      ],
      Intermediate: [
        {
          id: 'am-beh-int-1',
          prompt:
            'Tell me about a time new information challenged your original analysis. How did you respond?',
          assumptions: '',
          hints: [
            'Avoid sunk-cost bias: show how quickly and objectively you updated your view when facts changed.',
            'Explain how you separated noise from signal.',
          ],
          referenceAnswer:
            'Describe your original thesis (Situation/Task), detail the disconfirming data that emerged, explain how you re-evaluated your core assumptions objectively without anchoring to prior work and communicated the update transparently (Action), and note the decision outcome (Result).',
        },
        {
          id: 'am-beh-int-2',
          prompt:
            'Describe a time you communicated uncertainty while defending a recommendation.',
          assumptions: '',
          hints: [
            'Great investors hold strong convictions loosely: frame base/bull/bear scenarios and state what risks could derail the thesis.',
            'Show confidence in your process alongside humility about unknowns.',
          ],
          referenceAnswer:
            'Outline the recommendation and key unknowns (Situation/Task), explain how you presented a clear central recommendation backed by scenario ranges, explicitly flagging the top risks and signposts to watch (Action), and share how that transparency built stakeholder trust and led to a disciplined decision (Result).',
        },
        {
          id: 'am-beh-int-3',
          prompt:
            'Tell me about a time an investment thesis or analytical forecast you made turned out wrong. What did you learn?',
          assumptions: '',
          hints: [
            'Take full responsibility and diagnose whether the flaw was faulty reasoning, missing a risk factor, or poor position sizing.',
            'Show how your analytical checklist improved afterward.',
          ],
          referenceAnswer:
            'Candidly state the thesis that went wrong (Situation/Task), pinpoint the exact analytical error or overlooked risk rather than blaming market randomness alone, explain what rule or stress-test you added to your research process (Action), and show how that habit improved later work (Result).',
        },
        {
          id: 'am-beh-int-4',
          prompt:
            'Describe a time you had to synthesize conflicting research views from multiple team members into one portfolio decision.',
          assumptions: '',
          hints: [
            'Show how you weighed conviction, risk contribution, and empirical support rather than compromising blindly.',
            'Highlight clear documentation of dissenting risks.',
          ],
          referenceAnswer:
            'Set up the divergent team views (Situation/Task), explain how you tested each argument’s core assumptions on equal footing, structured a decision or sized the position to reflect remaining uncertainty (Action), and state the resulting portfolio decision and outcome (Result).',
        },
      ],
      Advanced: [
        {
          id: 'am-beh-adv-1',
          prompt:
            'Describe a time you revisited a decision after a poor outcome. How did you separate the quality of the process from the outcome?',
          assumptions: '',
          hints: [
            'In investing, good processes can yield bad short-term outcomes and vice versa ("resulting").',
            'Show a disciplined post-mortem comparing what you knew at the time against unforeseen variance versus genuine process flaws.',
          ],
          referenceAnswer:
            'Outline the decision and poor result (Situation/Task), walk through your post-mortem framework—reviewing your original memo to distinguish genuine analytical blind spots from low-probability bad luck, updating only the process steps that were flawed while keeping sound rules intact (Action), and share how that improved subsequent judgment (Result).',
        },
        {
          id: 'am-beh-adv-2',
          prompt:
            'Tell me about a time you had to defend a well-researched view against a strong consensus. What evidence would have changed your view?',
          assumptions: '',
          hints: [
            'Pair contrarian conviction with pre-committed falsification criteria ("kill switch" metrics).',
            'Show respectful, data-first communication under skepticism.',
          ],
          referenceAnswer:
            'Describe the consensus position and why you disagreed (Situation/Task), explain the differentiated primary research behind your view, how you presented it calmly while explicitly stating the measurable thresholds that would prove you wrong (Action), and summarize the outcome and lesson (Result).',
        },
        {
          id: 'am-beh-adv-3',
          prompt:
            'Describe a time you managed emotional pressure or market-style volatility during a competitive or high-stakes evaluation.',
          assumptions: '',
          hints: [
            'Emphasize returning to pre-defined rules, checklists, and probabilities rather than reacting impulsively.',
            'Show measurable composure and sound execution.',
          ],
          referenceAnswer:
            'Set the high-pressure situation (Situation/Task), explain how you stepped back to follow a structured checklist, reassessed facts objectively rather than anchoring on short-term swings, and communicated clearly (Action), ending with the composed result achieved (Result).',
        },
        {
          id: 'am-beh-adv-4',
          prompt:
            'Tell me about a time you recognized a hidden bias—either in your own work or a team’s—and corrected for it.',
          assumptions: '',
          hints: [
            'Name a concrete cognitive bias (confirmation bias, anchoring, recency, or survivorship bias).',
            'Explain the structural step you used to debias the analysis.',
          ],
          referenceAnswer:
            'Describe the context and the specific bias you noticed (Situation/Task), detail the concrete debiasing technique you introduced—such as assigning a red-team / bear case, testing base rates, or hiding labels during review (Action), and report how it improved the rigor of the final conclusion (Result).',
        },
      ],
    },
  },
};

export function getExpectedCategoryForQuestion(
  preference: InterviewCategory,
  questionNumber: number,
): QuestionCategory {
  if (preference === 'Technical') return 'Technical';
  if (preference === 'Behavioural') return 'Behavioural';
  return questionNumber % 2 === 1 ? 'Technical' : 'Behavioural';
}

export function getPreparedPool(
  role: TargetRole,
  category: QuestionCategory,
  difficulty: DifficultyLevel,
): PreparedQuestionItem[] {
  return PRACTICE_QUESTION_BANK[role][category][difficulty];
}

export function selectPreparedQuestion(params: {
  config: SessionConfig;
  questionNumber: number;
  difficulty: DifficultyLevel;
  usedPrompts?: string[];
}): { question: InterviewQuestion; preparedItem: PreparedQuestionItem } {
  const { config, questionNumber, difficulty, usedPrompts = [] } = params;
  const category = getExpectedCategoryForQuestion(config.category, questionNumber);
  const usedSet = new Set(usedPrompts.map((p) => p.trim().toLowerCase()));

  const primaryPool = getPreparedPool(config.role, category, difficulty);
  const unusedPrimary = primaryPool.filter(
    (item) => !usedSet.has(item.prompt.trim().toLowerCase()),
  );

  let chosen: PreparedQuestionItem | undefined;
  let effectiveDifficulty: DifficultyLevel = difficulty;

  if (unusedPrimary.length > 0) {
    chosen = unusedPrimary[Math.floor(Math.random() * unusedPrimary.length)];
  } else {
    // Only fall back to another tier if >10 questions were somehow exhausted in the same tier
    const fallbackOrder: DifficultyLevel[] = ['Beginner', 'Intermediate', 'Advanced'].filter(
      (d) => d !== difficulty,
    ) as DifficultyLevel[];
    for (const altDiff of fallbackOrder) {
      const altPool = getPreparedPool(config.role, category, altDiff).filter(
        (item) => !usedSet.has(item.prompt.trim().toLowerCase()),
      );
      if (altPool.length > 0) {
        chosen = altPool[0];
        effectiveDifficulty = altDiff;
        break;
      }
    }
  }

  if (!chosen) {
    chosen = primaryPool[questionNumber % primaryPool.length];
  }

  return {
    question: {
      number: questionNumber,
      category,
      difficulty: effectiveDifficulty,
      prompt: chosen.prompt,
      assumptions: chosen.assumptions,
    },
    preparedItem: chosen,
  };
}

export function findPreparedQuestionByPrompt(
  role: TargetRole,
  category: QuestionCategory,
  prompt: string,
): PreparedQuestionItem | null {
  const normalized = prompt.trim().toLowerCase();
  for (const diff of ['Beginner', 'Intermediate', 'Advanced'] as DifficultyLevel[]) {
    const match = getPreparedPool(role, category, diff).find(
      (item) => item.prompt.trim().toLowerCase() === normalized,
    );
    if (match) return match;
  }
  return null;
}

const NON_ATTEMPT_EXACT = new Set([
  "i don't know",
  'i do not know',
  "i don't actually know",
  'i do not actually know',
  "i'm not sure",
  'i am not sure',
  'not sure',
  'no idea',
  'i have no idea',
  "i didn't",
  'i did not',
  "i don't have an example",
  'i do not have an example',
  "i don't have one",
  'no example',
  'unsure',
  'idk',
  'dunno',
  'pass',
  '?',
]);

const HINT_REQUEST_EXACT = new Set([
  'hint',
  'give me a hint',
  'a hint please',
  'can i get a hint',
  'can i have a hint',
  'clarify',
  'clarification',
  'can you clarify',
  'what do you mean',
]);

const SKIP_REQUEST_EXACT = new Set([
  'skip',
  'skip this',
  'skip question',
  'next question',
  'skip this question',
]);

function normalizeCandidatePhrase(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[.!?,;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

export type DeterministicSubmissionMatch =
  | {
      kind: 'NON_ATTEMPT' | 'HINT_OR_CLARIFY' | 'EXPLICIT_SKIP_PHRASE';
      clarificationMessage: string;
    }
  | null;

export function detectDeterministicNonAttempt(
  answerText: string,
  question: InterviewQuestion,
): DeterministicSubmissionMatch {
  const normalized = normalizeCandidatePhrase(answerText);

  if (!normalized) {
    return null;
  }

  if (SKIP_REQUEST_EXACT.has(normalized)) {
    return {
      kind: 'EXPLICIT_SKIP_PHRASE',
      clarificationMessage:
        'To skip this question and mark it as Not Assessed without changing difficulty, click the "Skip" button below—or type your best attempt in the composer to be assessed.',
    };
  }

  if (HINT_REQUEST_EXACT.has(normalized)) {
    return {
      kind: 'HINT_OR_CLARIFY',
      clarificationMessage:
        question.category === 'Technical'
          ? 'Use the "Hint" button below for a targeted conceptual nudge, or write out your initial reasoning step-by-step and submit it when ready.'
          : 'Use the "Hint" button below for STAR framing guidance, or share a specific example from coursework, campus activities, volunteering, or prior work.',
    };
  }

  const isShortUncertainty =
    NON_ATTEMPT_EXACT.has(normalized) ||
    (normalized.length <= 65 &&
      /^(?:sorry[,\s]+)?(?:i\s+(?:really\s+)?(?:don'?t|do not)\s+(?:actually\s+)?know|i'?m\s+not\s+sure|i\s+am\s+not\s+sure|i\s+(?:didn'?t|did not)(?:\s+do\s+that|\s+have\s+one)?|i\s+(?:don'?t|do not)\s+have\s+an?\s+example|no\s+idea)\b/.test(
        normalized,
      ));

  if (!isShortUncertainty) {
    return null;
  }

  if (question.category === 'Technical') {
    return {
      kind: 'NON_ATTEMPT',
      clarificationMessage:
        "That's okay—take a moment to attempt the underlying concept in your own words, click \"Hint\" below for a conceptual nudge without losing progress, or click \"Skip\" to mark this question Not Assessed and view an illustrative strong answer.",
    };
  }

  return {
    kind: 'NON_ATTEMPT',
    clarificationMessage:
      'No problem—you do not need a prior finance internship to answer this. Consider a relevant experience from academic coursework, group projects, extracurricular clubs, volunteering, or part-time employment (or click "Hint" for STAR tips, or "Skip" to move on).',
  };
}
