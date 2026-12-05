import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import SavingsGoal from '../models/SavingsGoal.js';
import RecurringExpense from '../models/RecurringExpense.js';

export const DEMO_EMAIL = 'demo@spendwise.app';
export const DEMO_PASSWORD = 'DemoPass123';

function utcDate(year, monthIndex, day) {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, monthIndex, Math.min(day, lastDay), 12, 0, 0, 0));
}

async function seedDemoData() {
  const connected = await connectDB();
  if (!connected) {
    console.error('[Seed] Could not connect to MongoDB. Check MONGODB_URI in server/.env.');
    process.exit(1);
  }

  let demoUser = await User.findOne({ email: DEMO_EMAIL });
  if (!demoUser) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    demoUser = await User.create({
      name: 'Aarav Mehta (Demo)',
      email: DEMO_EMAIL,
      passwordHash,
      preferredCurrency: 'INR',
      timezone: 'Asia/Kolkata',
      customCategories: {
        expense: ['Fitness & Sports'],
        income: ['Dividends'],
      },
      budgetThresholds: {
        approaching: 70,
        nearLimit: 90,
      },
    });
    console.log(`[Seed] Created demo user: ${DEMO_EMAIL}`);
  } else {
    console.log(`[Seed] Resetting sample data for existing demo user: ${DEMO_EMAIL}`);
  }

  const userId = demoUser._id;

  // Clear ONLY records marked isSample: true for the demo user (preserves any manual additions)
  await Promise.all([
    Transaction.deleteMany({ userId, isSample: true }),
    Budget.deleteMany({ userId, isSample: true }),
    SavingsGoal.deleteMany({ userId, isSample: true }),
    RecurringExpense.deleteMany({ userId, isSample: true }),
  ]);

  const now = new Date();
  const baseYear = now.getUTCFullYear();
  const baseMonth = now.getUTCMonth();

  const transactions = [];
  const budgets = [];

  // Generate 6 months of realistic personal finance activity (oldest to current month)
  for (let offset = 5; offset >= 0; offset -= 1) {
    const target = new Date(Date.UTC(baseYear, baseMonth - offset, 1));
    const y = target.getUTCFullYear();
    const m = target.getUTCMonth();
    const monthNum = m + 1;
    const variance = (5 - offset) * 15000; // subtle realistic month-to-month variation

    // Income sources
    transactions.push({
      userId,
      title: 'Monthly Salary',
      amountMinor: 9500000, // ₹95,000
      currency: 'INR',
      type: 'income',
      category: 'Salary',
      description: 'TechCorp India Payroll NEFT',
      transactionDate: utcDate(y, m, 1),
      paymentMethod: 'Bank Transfer',
      source: 'seed',
      isSample: true,
    });

    if (offset % 2 === 0) {
      transactions.push({
        userId,
        title: 'UI Consulting Milestone',
        amountMinor: 1800000, // ₹18,000
        currency: 'INR',
        type: 'income',
        category: 'Freelance',
        description: 'Client design sprint payout',
        transactionDate: utcDate(y, m, 14),
        paymentMethod: 'Bank Transfer',
        source: 'seed',
        isSample: true,
      });
    }

    if (offset === 0 || offset === 3) {
      transactions.push({
        userId,
        title: 'Index Fund Dividend',
        amountMinor: 425000, // ₹4,250
        currency: 'INR',
        type: 'income',
        category: 'Investments',
        description: 'Quarterly dividend credit',
        transactionDate: utcDate(y, m, 18),
        paymentMethod: 'Bank Transfer',
        source: 'seed',
        isSample: true,
      });
    }

    // Core recurring & variable expenses
    const monthlyExpenses = [
      ['House Rent', 2200000, 'Rent & Housing', 'Apartment monthly rent', 3, 'Bank Transfer'],
      ['Swiggy Dinner Orders', 420000 + variance, 'Food & Dining', 'Weekday & weekend deliveries', 6, 'UPI'],
      ['Zomato & Cafe Visits', 260000 + Math.round(variance / 2), 'Food & Dining', 'Coffee & dining out', 16, 'UPI'],
      ['Blinkit & DMart Groceries', 580000 + Math.round(variance / 3), 'Groceries', 'Weekly household essentials', 8, 'UPI'],
      ['Uber & Metro Commute', 310000, 'Transportation', 'Office commute & airport cab', 11, 'UPI'],
      ['Amazon Shopping', 380000 + (offset === 0 ? 180000 : 0), 'Shopping', 'Home & electronics accessories', 15, 'Credit Card'],
      ['BESCOM Electricity & Airtel Fiber', 285000, 'Utilities', 'Power bill + broadband', 10, 'Net Banking'],
      ['Netflix Subscription', 64900, 'Subscriptions', 'Standard monthly plan', 5, 'Credit Card'],
      ['Spotify Premium', 11900, 'Subscriptions', 'Individual monthly plan', 7, 'UPI'],
      ['Apollo Pharmacy', 145000, 'Healthcare', 'Vitamins & checkup', 19, 'Debit Card'],
      ['BookMyShow Weekend Movie', 95000, 'Entertainment', 'IMAX tickets & snacks', 21, 'UPI'],
    ];

    for (const [title, amountMinor, category, description, day, paymentMethod] of monthlyExpenses) {
      transactions.push({
        userId,
        title,
        amountMinor,
        currency: 'INR',
        type: 'expense',
        category,
        description,
        transactionDate: utcDate(y, m, day),
        paymentMethod,
        source: 'seed',
        isSample: true,
      });
    }

    // Seed monthly budgets for current & previous month
    if (offset <= 1) {
      budgets.push(
        { userId, category: 'Food & Dining', monthlyLimitMinor: 800000, currency: 'INR', month: monthNum, year: y, isSample: true },
        { userId, category: 'Groceries', monthlyLimitMinor: 700000, currency: 'INR', month: monthNum, year: y, isSample: true },
        { userId, category: 'Transportation', monthlyLimitMinor: 400000, currency: 'INR', month: monthNum, year: y, isSample: true },
        { userId, category: 'Shopping', monthlyLimitMinor: 500000, currency: 'INR', month: monthNum, year: y, isSample: true },
        { userId, category: 'Utilities', monthlyLimitMinor: 350000, currency: 'INR', month: monthNum, year: y, isSample: true }
      );
    }
  }

  const nextMonthDate = utcDate(baseYear, baseMonth + 1, 5);

  const recurring = [
    { userId, title: 'House Rent', amountMinor: 2200000, currency: 'INR', category: 'Rent & Housing', frequency: 'monthly', nextExpectedDate: utcDate(baseYear, baseMonth + 1, 3), isActive: true, isSample: true },
    { userId, title: 'Netflix Subscription', amountMinor: 64900, currency: 'INR', category: 'Subscriptions', frequency: 'monthly', nextExpectedDate: nextMonthDate, isActive: true, isSample: true },
    { userId, title: 'Spotify Premium', amountMinor: 11900, currency: 'INR', category: 'Subscriptions', frequency: 'monthly', nextExpectedDate: utcDate(baseYear, baseMonth + 1, 7), isActive: true, isSample: true },
    { userId, title: 'Airtel Xstream Fiber', amountMinor: 117900, currency: 'INR', category: 'Utilities', frequency: 'monthly', nextExpectedDate: utcDate(baseYear, baseMonth + 1, 10), isActive: true, isSample: true },
    { userId, title: 'Amazon Prime Annual', amountMinor: 149900, currency: 'INR', category: 'Subscriptions', frequency: 'yearly', nextExpectedDate: utcDate(baseYear + 1, baseMonth, 15), isActive: true, isSample: true },
  ];

  const goals = [
    {
      userId,
      name: '6-Month Emergency Fund',
      targetAmountMinor: 30000000, // ₹3,00,000
      currentAmountMinor: 19500000, // ₹1,95,000
      currency: 'INR',
      targetDate: utcDate(baseYear + 1, 5, 30),
      description: 'Liquid reserve covering six months of essential living expenses.',
      isSample: true,
    },
    {
      userId,
      name: 'MacBook Pro Upgrade',
      targetAmountMinor: 18000000, // ₹1,80,000
      currentAmountMinor: 11000000, // ₹1,10,000
      currency: 'INR',
      targetDate: utcDate(baseYear + 1, 2, 15),
      description: 'Primary engineering workstation upgrade.',
      isSample: true,
    },
    {
      userId,
      name: 'Goa Winter Trip',
      targetAmountMinor: 4500000, // ₹45,000
      currentAmountMinor: 4500000, // Completed!
      currency: 'INR',
      targetDate: utcDate(baseYear, baseMonth + 1, 20),
      description: 'Flights, stay, and local travel budget.',
      isSample: true,
    },
  ];

  // Skip any sample budget whose (category, currency, month, year) was manually created by a user
  const existingUserBudgets = await Budget.find({ userId, isSample: { $ne: true } })
    .select('category currency month year')
    .lean();
  const existingBudgetKeys = new Set(
    existingUserBudgets.map((b) => `${b.category}|${b.currency}|${b.month}|${b.year}`)
  );
  const budgetsToInsert = budgets.filter(
    (b) => !existingBudgetKeys.has(`${b.category}|${b.currency}|${b.month}|${b.year}`)
  );

  await Promise.all([
    Transaction.insertMany(transactions),
    budgetsToInsert.length > 0 ? Budget.insertMany(budgetsToInsert) : Promise.resolve(),
    RecurringExpense.insertMany(recurring),
    SavingsGoal.insertMany(goals),
  ]);

  console.log(
    `[Seed] Sample demo dataset ready: ${transactions.length} transactions, ${budgets.length} budgets, ${goals.length} goals, ${recurring.length} recurring expenses.`
  );
  console.log(`[Seed] Demo Login -> Email: ${DEMO_EMAIL} | Password: ${DEMO_PASSWORD}`);

  await disconnectDB();
}

seedDemoData().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await disconnectDB();
  process.exit(1);
});
