import { usePlanner } from "../store.tsx";
import { addMonths, inMonth, sum } from "../lib/finance.ts";
import { CashFlowChart } from "../components/CashFlowChart.tsx";
import { ExpensesChart } from "../components/ExpensesChart.tsx";
import { MetricCard } from "../components/MetricCard.tsx";
import { Section, DataTable } from "../components/ui.tsx";
import { money } from "../lib/format.ts";

export default function Dashboard() {
  const { engine: e, d } = usePlanner();
  const { s, month, period, end } = e;
  const nextMonth = addMonths(month, 1);

  const monthlyIncome = s.salary - s.paye;
  const totalExpenses = e.amt(e.exp);
  const expensesPercent = monthlyIncome > 0 ? (totalExpenses / monthlyIncome) * 100 : 0;
  const totalDebt = e.now.closing;
  const activeLoans = (d.accounts ?? []).filter((a: any) => a.loan > 0).length;
  const totalSavings = e.now.savingsClosing + e.goals;
  const availableCash = e.cash;

  // Income breakdown for metric card
  const incomeBreakdown = [
    { label: "15th installment", value: (s.salary * s.share15) / 100 },
    { label: "28th installment", value: s.salary * (1 - s.share15 / 100) - s.paye },
  ];

  // Cash flow data for the chart (last 4 months)
  const cashFlowData = Array.from({ length: 4 }, (_, i) => {
    const m = addMonths(month, i - 3);
    return {
      month: new Date(m + "-01").toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
      income: e.amt(inMonth(d.income, m)),
      expenses: e.amt(inMonth(d.expenses, m)) + e.amt(inMonth(d.payments, m)),
    };
  });

  // Expenses by category
  const expenseCategories = e.byCat.slice(0, 5).map(([name, value], i) => ({
    name,
    value,
    color: ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#6b7280"][i],
  }));

  // Upcoming obligations
  const upcomingObligations = [
    { date: nextMonth + "-15", label: "Salary (15th)", amount: (s.salary * s.share15) / 100 },
    { date: nextMonth + "-28", label: "Salary (28th)", amount: s.salary * (1 - s.share15 / 100) - s.paye },
    { date: nextMonth + "-15", label: "Cooperative Contribution", amount: (d.accounts?.[0]?.save || 0) },
    { date: nextMonth + "-28", label: "Loan Repayment", amount: e.due(e.neu, nextMonth) },
  ];

  // Cooperative summary
  const coopSavings = e.now.savingsClosing;
  const coopLoan = e.now.closing;

  // Wedding fund
  const weddingFund = e.fund;
  const weddingObligations = sum(d.personal, "target") - sum(d.personal, "paid");

  // Savings goals
  const savingsGoals = d.goals.map((g: any) => ({
    name: g.goal,
    target: g.target,
    current: e.goalBal(g),
    progress: g.target > 0 ? (e.goalBal(g) / g.target) * 100 : 0,
  }));

  // Active loans
  const activeLoansData = (d.accounts ?? [])
    .filter((a: any) => a.loan > 0)
    .map((a: any, i: number) => ({
      name: "Cooperative Loan",
      principal: a.loan,
      balance: e.book[i]?.closing || a.loan,
      rate: a.rate,
      term: a.months,
      progress: a.months > 0 ? ((a.loan - (e.book[i]?.closing || a.loan)) / a.loan) * 100 : 0,
    }));

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Top metric cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Monthly Income"
          value={monthlyIncome}
          subtext="Take-home salary"
          breakdown={incomeBreakdown}
        />
        <MetricCard
          label="Total Expenses"
          value={totalExpenses}
          subtext={`${expensesPercent.toFixed(1)}% of income`}
          trend="down"
          change={expensesPercent}
        />
        <MetricCard
          label="Total Debt"
          value={totalDebt}
          subtext={`${activeLoans} active loan${activeLoans !== 1 ? "s" : ""}`}
          trend="down"
          change={totalDebt}
        />
        <MetricCard
          label="Total Savings"
          value={totalSavings}
          subtext="Cooperative & other goals"
          trend="up"
          change={totalSavings}
        />
        <MetricCard
          label="Available Cash"
          value={availableCash}
          subtext="After committed allocations"
          trend="up"
          change={availableCash}
        />
      </div>

      {/* Middle section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Section title="Monthly Cash Flow">
          <CashFlowChart data={cashFlowData} />
        </Section>
        <Section title="Expenses by Category">
          <ExpensesChart data={expenseCategories} />
        </Section>
        <Section title="Upcoming Obligations">
          <div className="space-y-3">
            {upcomingObligations.map((oblig, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <div className="text-sm font-medium text-slate-900">{oblig.label}</div>
                  <div className="text-xs text-slate-500">{oblig.date}</div>
                </div>
                <div className="text-sm font-semibold text-slate-900">{money(oblig.amount)}</div>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* Bottom section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Section title="Cooperative Summary">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">Savings Balance</span>
              <span className="text-lg font-semibold text-emerald-700">{money(coopSavings)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">Loan Balance</span>
              <span className="text-lg font-semibold text-red-600">{money(coopLoan)}</span>
            </div>
            <button className="text-sm text-emerald-700 font-medium hover:underline">
              View Details
            </button>
          </div>
        </Section>
        <Section title="Wedding Fund">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">Joint Fund</span>
              <span className="text-lg font-semibold text-slate-900">{money(weddingFund)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">My Obligations</span>
              <span className="text-lg font-semibold text-slate-900">{money(weddingObligations)}</span>
            </div>
          </div>
        </Section>
        <Section title="Savings Goals">
          <div className="space-y-3">
            {savingsGoals.map((goal, i) => (
              <div key={i} className="bg-slate-50 rounded-lg p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="text-sm font-medium text-slate-900">{goal.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">Target: {money(goal.target)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-slate-900">{money(goal.current)}</div>
                    <div className="text-xs text-slate-500">{goal.progress.toFixed(0)}%</div>
                  </div>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${Math.min(100, goal.progress)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* Bottom-most section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Active Loans">
          {activeLoansData.length === 0 ? (
            <p className="text-sm text-slate-500">No active loans</p>
          ) : (
            <div className="space-y-4">
              {activeLoansData.map((loan, i) => (
                <div key={i} className="bg-slate-50 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{loan.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Principal: {money(loan.principal)} • Rate: {loan.rate}%
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold text-slate-900">{money(loan.balance)}</div>
                      <div className="text-xs text-slate-500">Balance</div>
                    </div>
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden mb-2">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${Math.min(100, loan.progress)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Progress</span>
                    <span>{loan.progress.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
        <Section title="Accommodation Scenario">
          <div className="p-6 bg-emerald-50 rounded-lg border border-emerald-200">
            <h3 className="text-sm font-semibold text-emerald-900 mb-2">Run a housing loan simulation</h3>
            <p className="text-sm text-emerald-700 mb-4">
              See how different loan amounts, interest rates, and terms affect your monthly payments and total savings.
            </p>
            <button className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 transition">
              Open Simulator
            </button>
          </div>
        </Section>
      </div>
    </div>
  );
}
