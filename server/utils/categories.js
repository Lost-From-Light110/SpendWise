export const PREDEFINED_EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Healthcare',
  'Education',
  'Rent & Housing',
  'Utilities',
  'Subscriptions',
  'Travel',
  'Personal Care',
  'Other',
];

export const PREDEFINED_INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investments',
  'Gifts',
  'Other',
];

export function getUserCategories(user) {
  const customExpense = user?.customCategories?.expense || [];
  const customIncome = user?.customCategories?.income || [];

  return {
    expense: [...new Set([...PREDEFINED_EXPENSE_CATEGORIES, ...customExpense])],
    income: [...new Set([...PREDEFINED_INCOME_CATEGORIES, ...customIncome])],
    custom: {
      expense: customExpense,
      income: customIncome,
    },
    predefined: {
      expense: PREDEFINED_EXPENSE_CATEGORIES,
      income: PREDEFINED_INCOME_CATEGORIES,
    },
  };
}
