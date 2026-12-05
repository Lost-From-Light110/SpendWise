import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import AppLayout from './layouts/AppLayout';
import OverviewPage from './pages/OverviewPage';
import {
  TransactionsPage,
  BudgetsPage,
  SavingsGoalsPage,
  RecurringExpensesPage,
  ReportsPage,
  AIInsightsPage,
  SettingsPage,
} from './pages/PlaceholderPages';

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/budgets" element={<BudgetsPage />} />
            <Route path="/goals" element={<SavingsGoalsPage />} />
            <Route path="/recurring" element={<RecurringExpensesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/insights" element={<AIInsightsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
