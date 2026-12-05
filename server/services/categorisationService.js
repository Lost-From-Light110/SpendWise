/**
 * Layer 1: Extensible rule-based transaction categorisation.
 * Matches merchant names and description keywords before any optional AI call.
 */

export const EXPENSE_RULES = [
  {
    category: 'Food & Dining',
    confidence: 0.94,
    pattern:
      /\b(swiggy|zomato|starbucks|dominos?|mcdonald|kfc|burger\s*king|pizza\s*hut|subway|cafe|coffee|restaurant|dining|biryani|chai|bakery|eatery|barbeque)\b/i,
  },
  {
    category: 'Groceries',
    confidence: 0.93,
    pattern:
      /\b(blinkit|zepto|bigbasket|instamart|dmart|d-mart|reliance\s*fresh|more\s*supermarket|spar|grocer|supermarket|kirana|dairy|milk|vegetables|fruits)\b/i,
  },
  {
    category: 'Transportation',
    confidence: 0.93,
    pattern:
      /\b(uber|ola|rapido|metro|irctc|indian\s*oil|iocl|hpcl|bpcl|petrol|diesel|fuel|fastag|toll|parking|cab|auto|bus|train|railway)\b/i,
  },
  {
    category: 'Shopping',
    confidence: 0.9,
    pattern:
      /\b(amazon|flipkart|myntra|ajio|nykaa|meesho|zara|h&m|decathlon|croma|reliance\s*digital|westside|pantaloons|ikea|apple\s*store|mall)\b/i,
  },
  {
    category: 'Subscriptions',
    confidence: 0.94,
    pattern:
      /\b(netflix|spotify|prime\s*video|amazon\s*prime|hotstar|disney|youtube\s*premium|apple\s*one|icloud|chatgpt|openai|notion|adobe|canva|github|gym\s*membership|cult\.?fit)\b/i,
  },
  {
    category: 'Utilities',
    confidence: 0.92,
    pattern:
      /\b(electricity|bescom|tata\s*power|adani\s*electricity|mseb|bses|torrent\s*power|gas\s*bill|indane|hp\s*gas|bharat\s*gas|airtel|jio|vodafone|vi\s*postpaid|broadband|act\s*fibernet|water\s*bill|recharge|dth)\b/i,
  },
  {
    category: 'Rent & Housing',
    confidence: 0.93,
    pattern: /\b(rent|landlord|house\s*rent|maintenance|society\s*charges|nobroker|housing|pg\s*rent|hostel)\b/i,
  },
  {
    category: 'Healthcare',
    confidence: 0.92,
    pattern:
      /\b(apollo|1mg|pharmeasy|netmeds|practo|hospital|clinic|pharmacy|medical|medicine|diagnostic|pathology|lab\s*test|dental|doctor|health\s*insurance)\b/i,
  },
  {
    category: 'Education',
    confidence: 0.9,
    pattern:
      /\b(udemy|coursera|edx|tuition|college|university|school|books|stationery|exam\s*fee|coaching|unacademy|skillshare)\b/i,
  },
  {
    category: 'Entertainment',
    confidence: 0.9,
    pattern:
      /\b(bookmyshow|pvr|inox|cinema|movie|theatre|concert|gaming|steam|playstation|xbox|bowling)\b/i,
  },
  {
    category: 'Travel',
    confidence: 0.9,
    pattern:
      /\b(makemytrip|goibibo|cleartrip|easemytrip|indigo|air\s*india|vistara|akasa|airbnb|oyo|hotel|resort|flight|airline|booking\.com)\b/i,
  },
  {
    category: 'Personal Care',
    confidence: 0.88,
    pattern: /\b(salon|spa|barber|urban\s*company|grooming|haircut|cosmetics|skincare)\b/i,
  },
];

export const INCOME_RULES = [
  {
    category: 'Salary',
    confidence: 0.95,
    pattern: /\b(salary|payroll|stipend|wages|bonus|employer|neft\s*sal|monthly\s*pay)\b/i,
  },
  {
    category: 'Freelance',
    confidence: 0.92,
    pattern: /\b(freelance|upwork|fiverr|toptal|consulting|contract\s*pay|client\s*payment)\b/i,
  },
  {
    category: 'Investments',
    confidence: 0.92,
    pattern: /\b(dividend|interest\s*credit|mutual\s*fund|zerodha|groww|upstox|fd\s*interest|stock|redemption)\b/i,
  },
  {
    category: 'Business',
    confidence: 0.88,
    pattern: /\b(invoice|business|sales\s*revenue|settlement|razorpay|stripe\s*payout)\b/i,
  },
  {
    category: 'Gifts',
    confidence: 0.85,
    pattern: /\b(gift|cashback|reward|reimbursement|refund)\b/i,
  },
];

/**
 * Categorises a single transaction using deterministic keyword/merchant rules.
 * If an explicit valid CSV category is provided, respects it with confidence 1.0.
 */
export function categoriseByRules({
  description = '',
  title = '',
  type = 'expense',
  csvCategory = '',
  allowedCategories = [],
}) {
  if (csvCategory && csvCategory.trim()) {
    const trimmed = csvCategory.trim();
    const matchedAllowed = allowedCategories.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (matchedAllowed) {
      return {
        category: matchedAllowed,
        confidence: 1.0,
        method: 'csv',
      };
    }
  }

  const text = `${title} ${description}`.trim();
  const rules = type === 'income' ? INCOME_RULES : EXPENSE_RULES;

  for (const rule of rules) {
    if (rule.pattern.test(text)) {
      return {
        category: rule.category,
        confidence: rule.confidence,
        method: 'rule',
      };
    }
  }

  return {
    category: 'Other',
    confidence: 0,
    method: 'default',
  };
}
