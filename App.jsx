import React, { useState, useEffect } from 'react';
import { Plus, Calendar, TrendingUp, TrendingDown, AlertCircle, List } from 'lucide-react';

// Fixed categories - simple and human-friendly
const CATEGORIES = [
  'Rent',
  'Groceries',
  'Food / Delivery',
  'Transport',
  'Utilities',
  'Random'
];

export default function FinanceTracker() {
  // State management
  const [expenses, setExpenses] = useState([]);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Random');
  const [note, setNote] = useState('');
  const [view, setView] = useState('daily'); // 'daily', 'monthly', 'insights', 'allExpenses'
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [monthlyTotal, setMonthlyTotal] = useState('');
  const [showMoneyInput, setShowMoneyInput] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState('default');
  const [reminderTime, setReminderTime] = useState('21:00'); // 9 PM default
  const [showReminderSettings, setShowReminderSettings] = useState(false);

  // Load data from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('expenses');
    if (stored) {
      setExpenses(JSON.parse(stored));
    }
    const reminder = localStorage.getItem('reminderEnabled');
    if (reminder) {
      setReminderEnabled(JSON.parse(reminder));
    }
    const savedMonthlyTotal = localStorage.getItem('monthlyTotal');
    if (savedMonthlyTotal) {
      setMonthlyTotal(savedMonthlyTotal);
    }
    const savedReminderTime = localStorage.getItem('reminderTime');
    if (savedReminderTime) {
      setReminderTime(savedReminderTime);
    }
    
    // Check notification permission
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // Notification system
  useEffect(() => {
    if (!reminderEnabled) return;

    // Request notification permission if not granted
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        setNotificationPermission(permission);
      });
    }

    // Check every minute for scheduled time
    const checkInterval = setInterval(() => {
      const now = new Date();
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      
      // Check if it's the reminder time
      if (currentTime === reminderTime) {
        sendDailyReminder();
      }
      
      // Check for low cash warning (check at noon)
      if (currentTime === '12:00') {
        checkLowCashWarning();
      }
    }, 60000); // Check every minute

    return () => clearInterval(checkInterval);
  }, [reminderEnabled, reminderTime, expenses, monthlyTotal]);

  // Send daily reminder notification
  const sendDailyReminder = () => {
    if ('Notification' in window && Notification.permission === 'granted') {
      const todayExpenses = getTodayExpenses();
      
      if (todayExpenses.length === 0) {
        new Notification('Money Tracker Reminder', {
          body: 'Did you spend anything today? 💰',
          icon: '💰',
          tag: 'daily-reminder'
        });
      } else {
        const todayTotal = calculateTotal(todayExpenses);
        new Notification('Money Tracker', {
          body: `You spent Rs. ${todayTotal.toLocaleString('en-IN')} today. Everything tracked? ✅`,
          icon: '💰',
          tag: 'daily-reminder'
        });
      }
    }
  };

  // Check and warn about low cash
  const checkLowCashWarning = () => {
    if ('Notification' in window && Notification.permission === 'granted' && monthlyTotal) {
      const remaining = getRemainingMoney();
      if (remaining !== null && remaining > 0) {
        const total = parseFloat(monthlyTotal);
        const percentRemaining = (remaining / total) * 100;
        
        const today = new Date();
        const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
        const daysLeft = daysInMonth - today.getDate();
        
        // Warn if less than 20% money left with more than 5 days remaining
        if (percentRemaining < 20 && daysLeft > 5) {
          new Notification('⚠️ Low Cash Warning', {
            body: `Only Rs. ${remaining.toLocaleString('en-IN')} left with ${daysLeft} days to go!`,
            icon: '⚠️',
            tag: 'low-cash-warning'
          });
        }
      }
    }
  };

  // Manual test notification
  const testNotification = () => {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification('Test Notification', {
          body: 'Notifications are working! 🎉',
          icon: '✅'
        });
      } else if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          setNotificationPermission(permission);
          if (permission === 'granted') {
            new Notification('Test Notification', {
              body: 'Notifications are working! 🎉',
              icon: '✅'
            });
          }
        });
      } else {
        alert('Notifications are blocked. Please enable them in your browser settings.');
      }
    } else {
      alert('Your browser does not support notifications.');
    }
  };

  // Save expenses to localStorage
  const saveExpenses = (newExpenses) => {
    setExpenses(newExpenses);
    localStorage.setItem('expenses', JSON.stringify(newExpenses));
  };

  // Add expense - ultra fast
  const addExpense = () => {
    if (!amount || parseFloat(amount) <= 0) return;

    const expense = {
      id: Date.now(),
      amount: parseFloat(amount),
      category,
      note: note.trim(),
      date: new Date().toISOString()
    };

    saveExpenses([expense, ...expenses]);
    
    // Reset form
    setAmount('');
    setNote('');
    setCategory('Random');
  };

  // Handle Enter key in amount input
  const handleAmountKeyPress = (e) => {
    if (e.key === 'Enter') {
      addExpense();
    }
  };

  // Get expenses for different time periods
  const getTodayExpenses = () => {
    const today = new Date().toDateString();
    return expenses.filter(e => new Date(e.date).toDateString() === today);
  };

  const getWeekExpenses = () => {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return expenses.filter(e => new Date(e.date) >= weekAgo);
  };

  const getLastWeekExpenses = () => {
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return expenses.filter(e => {
      const date = new Date(e.date);
      return date >= twoWeeksAgo && date < weekAgo;
    });
  };

  const getMonthExpenses = () => {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    return expenses.filter(e => {
      const d = new Date(e.date);
      return d.getMonth() === month && d.getFullYear() === year;
    });
  };

  const getLastMonthExpenses = () => {
    const now = new Date();
    const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    return expenses.filter(e => {
      const d = new Date(e.date);
      return d.getMonth() === lastMonth && d.getFullYear() === year;
    });
  };

  // Calculate totals
  const calculateTotal = (expenseList) => {
    return expenseList.reduce((sum, e) => sum + e.amount, 0);
  };

  const calculateCategoryTotal = (expenseList, category) => {
    return expenseList
      .filter(e => e.category === category)
      .reduce((sum, e) => sum + e.amount, 0);
  };

  // Get top categories
  const getTopCategories = (expenseList) => {
    const categoryTotals = {};
    expenseList.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });
    return Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
  };

  // Smart Insights
  const getInsights = () => {
    const insights = [];
    const thisWeek = getWeekExpenses();
    const lastWeek = getLastWeekExpenses();
    const thisMonth = getMonthExpenses();
    const lastMonth = getLastMonthExpenses();

    // Compare Food/Delivery spending week over week
    const thisWeekFood = calculateCategoryTotal(thisWeek, 'Food / Delivery');
    const lastWeekFood = calculateCategoryTotal(lastWeek, 'Food / Delivery');
    if (lastWeekFood > 0) {
      const change = ((thisWeekFood - lastWeekFood) / lastWeekFood) * 100;
      if (Math.abs(change) > 20) {
        insights.push({
          type: change > 0 ? 'warning' : 'positive',
          text: `Food delivery ${change > 0 ? 'increased' : 'decreased'} ${Math.abs(change).toFixed(0)}% this week`
        });
      }
    }

    // Compare Groceries month over month
    const thisMonthGroceries = calculateCategoryTotal(thisMonth, 'Groceries');
    const lastMonthGroceries = calculateCategoryTotal(lastMonth, 'Groceries');
    if (lastMonthGroceries > 0 && thisMonthGroceries > lastMonthGroceries * 1.15) {
      insights.push({
        type: 'info',
        text: "You're spending more on groceries than last month"
      });
    }

    // Budget warning
    if (monthlyTotal && parseFloat(monthlyTotal) > 0) {
      const total = parseFloat(monthlyTotal);
      const spent = calculateTotal(thisMonth);
      const percentUsed = (spent / total) * 100;
      const today = new Date();
      const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      const daysLeft = daysInMonth - today.getDate();
      
      if (percentUsed > 80 && daysLeft > 3) {
        insights.push({
          type: 'warning',
          text: `${daysLeft} days left, you've used ${percentUsed.toFixed(0)}% of your money`
        });
      }
    }

    return insights;
  };

  // Calculations
  const todayTotal = calculateTotal(getTodayExpenses());
  const weekTotal = calculateTotal(getWeekExpenses());
  const monthTotal = calculateTotal(getMonthExpenses());
  const topCategories = getTopCategories(getMonthExpenses());
  const insights = getInsights();

  // Save monthly total
  const saveMonthlyTotal = () => {
    if (monthlyTotal && parseFloat(monthlyTotal) > 0) {
      localStorage.setItem('monthlyTotal', monthlyTotal);
      setShowMoneyInput(false);
    }
  };

  // Calculate remaining money
  const getRemainingMoney = () => {
    if (!monthlyTotal || parseFloat(monthlyTotal) === 0) return null;
    const total = parseFloat(monthlyTotal);
    const spent = monthTotal;
    return total - spent;
  };

  const remainingMoney = getRemainingMoney();

  // Toggle reminder
  const toggleReminder = () => {
    const newValue = !reminderEnabled;
    setReminderEnabled(newValue);
    localStorage.setItem('reminderEnabled', JSON.stringify(newValue));
    
    // Request permission when enabling
    if (newValue && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        setNotificationPermission(permission);
      });
    }
  };

  // Save reminder time
  const saveReminderTime = () => {
    localStorage.setItem('reminderTime', reminderTime);
    setShowReminderSettings(false);
  };

  // Delete expense
  const deleteExpense = (id) => {
    saveExpenses(expenses.filter(e => e.id !== id));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-md mx-auto p-4 pb-20">
        {/* Header with view toggle */}
        <div className="mb-6 pt-4">
          <h1 className="text-2xl font-bold text-gray-800 mb-3">Money Tracker</h1>
          <div className="flex gap-2 overflow-x-auto pb-2">
            <button
              onClick={() => setView('daily')}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                view === 'daily' 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setView('monthly')}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                view === 'monthly' 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              Month
            </button>
            <button
              onClick={() => setView('insights')}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                view === 'insights' 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              Insights
            </button>
            <button
              onClick={() => setView('allExpenses')}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                view === 'allExpenses' 
                  ? 'bg-blue-500 text-white' 
                  : 'bg-white text-gray-600 border border-gray-200'
              }`}
            >
              All Expenses
            </button>
          </div>
        </div>

        {/* Monthly Money Overview - Always Visible */}
        <div className="mb-6 bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-6 shadow-lg text-white">
          {remainingMoney !== null ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm opacity-90">Money Left This Month</div>
                <button
                  onClick={() => setShowMoneyInput(true)}
                  className="text-xs bg-white bg-opacity-20 hover:bg-opacity-30 px-3 py-1 rounded-full transition-colors"
                >
                  Update
                </button>
              </div>
              <div className="text-4xl font-bold mb-2">
                Rs. {remainingMoney.toLocaleString('en-IN')}
              </div>
              <div className="flex items-center justify-between text-sm opacity-90">
                <span>Started with: Rs. {parseFloat(monthlyTotal).toLocaleString('en-IN')}</span>
                <span>Spent: Rs. {monthTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-sm opacity-90 mb-2">Set your monthly money</div>
              {!showMoneyInput ? (
                <button
                  onClick={() => setShowMoneyInput(true)}
                  className="bg-white text-blue-600 px-6 py-2 rounded-lg font-semibold hover:bg-opacity-90 transition-colors"
                >
                  Set Amount
                </button>
              ) : null}
            </div>
          )}
          
          {showMoneyInput && (
            <div className="mt-4 flex gap-2">
              <input
                type="number"
                value={monthlyTotal}
                onChange={(e) => setMonthlyTotal(e.target.value)}
                placeholder="Enter amount"
                className="flex-1 px-4 py-2 rounded-lg text-gray-800 font-semibold outline-none"
                autoFocus
              />
              <button
                onClick={saveMonthlyTotal}
                className="bg-white text-blue-600 px-6 py-2 rounded-lg font-semibold hover:bg-opacity-90 transition-colors"
              >
                Save
              </button>
            </div>
          )}
        </div>

        {/* Daily View */}
        {view === 'daily' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="text-sm text-gray-500 mb-1">Today's spending</div>
              <div className="text-3xl font-bold text-gray-800 mb-4">
                Rs. {todayTotal.toLocaleString('en-IN')}
              </div>
              
              {/* Weekly Summary */}
              <div className="pt-4 border-t border-gray-100">
                <div className="text-sm font-medium text-gray-600 mb-2">This Week</div>
                <div className="text-xl font-semibold text-gray-800">
                  Rs. {weekTotal.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* Category Breakdown with Visual Bars */}
            {getTodayExpenses().length > 0 && (
              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                <h3 className="text-sm font-medium text-gray-600 mb-3">Today by Category</h3>
                <div className="space-y-3">
                  {CATEGORIES.map(cat => {
                    const catTotal = calculateCategoryTotal(getTodayExpenses(), cat);
                    if (catTotal === 0) return null;
                    const percentage = todayTotal > 0 ? (catTotal / todayTotal) * 100 : 0;
                    return (
                      <div key={cat}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-700">{cat}</span>
                          <span className="font-semibold text-gray-800">
                            Rs. {catTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2">
                          <div
                            className="bg-blue-500 h-2 rounded-full transition-all"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent Expenses */}
            {getTodayExpenses().length > 0 && (
              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                <h3 className="text-sm font-medium text-gray-600 mb-3">Today's expenses</h3>
                <div className="space-y-3">
                  {getTodayExpenses().slice(0, 5).map(expense => (
                    <div key={expense.id} className="flex items-center justify-between text-sm">
                      <div className="flex-1">
                        <div className="font-medium text-gray-800">{expense.category}</div>
                        {expense.note && (
                          <div className="text-gray-500 text-xs">{expense.note}</div>
                        )}
                      </div>
                      <div className="font-semibold text-gray-800">
                        Rs. {expense.amount.toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Monthly View */}
        {view === 'monthly' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                <Calendar size={16} />
                This month
              </div>
              <div className="text-3xl font-bold text-gray-800 mb-4">
                Rs. {monthTotal.toLocaleString('en-IN')}
              </div>
              
              {topCategories.length > 0 && (
                <div>
                  <div className="text-sm font-medium text-gray-600 mb-3">
                    Where did it go?
                  </div>
                  <div className="space-y-2">
                    {topCategories.map(([cat, amount], idx) => (
                      <div key={cat} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">
                            {idx + 1}
                          </div>
                          <span className="text-gray-700">{cat}</span>
                        </div>
                        <span className="font-medium text-gray-800">
                          Rs. {amount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Monthly Category Breakdown with Bars */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-sm font-medium text-gray-600 mb-3">Monthly Breakdown</h3>
              <div className="space-y-3">
                {CATEGORIES.map(cat => {
                  const catTotal = calculateCategoryTotal(getMonthExpenses(), cat);
                  if (catTotal === 0) return null;
                  const percentage = monthTotal > 0 ? (catTotal / monthTotal) * 100 : 0;
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-gray-700">{cat}</span>
                        <span className="font-semibold text-gray-800">
                          Rs. {catTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Insights View */}
        {view === 'insights' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 text-lg font-semibold text-gray-800 mb-4">
                <TrendingUp size={20} />
                Smart Insights
              </div>
              
              {insights.length > 0 ? (
                <div className="space-y-3">
                  {insights.map((insight, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-3 p-4 rounded-lg ${
                        insight.type === 'warning'
                          ? 'bg-orange-50 border border-orange-200'
                          : insight.type === 'positive'
                          ? 'bg-green-50 border border-green-200'
                          : 'bg-blue-50 border border-blue-200'
                      }`}
                    >
                      {insight.type === 'warning' ? (
                        <AlertCircle size={20} className="text-orange-600 mt-0.5" />
                      ) : insight.type === 'positive' ? (
                        <TrendingDown size={20} className="text-green-600 mt-0.5" />
                      ) : (
                        <TrendingUp size={20} className="text-blue-600 mt-0.5" />
                      )}
                      <p className="text-sm text-gray-700 flex-1">{insight.text}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">
                  Keep tracking! Insights will appear as you build spending patterns.
                </p>
              )}
            </div>

            {/* Spending Trends */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-sm font-medium text-gray-600 mb-4">Spending Trends</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-gray-600">This Week</span>
                    <span className="font-semibold text-gray-800">
                      Rs. {weekTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3">
                    <div
                      className="bg-blue-500 h-3 rounded-full transition-all"
                      style={{ 
                        width: `${monthTotal > 0 ? Math.min((weekTotal / monthTotal) * 100, 100) : 0}%` 
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-gray-600">This Month</span>
                    <span className="font-semibold text-gray-800">
                      Rs. {monthTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3">
                    <div
                      className="bg-blue-500 h-3 rounded-full transition-all"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* All Expenses View */}
        {view === 'allExpenses' && (
          <div className="space-y-4">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
                <div className="text-xs text-gray-500 mb-1">Total Expenses</div>
                <div className="text-2xl font-bold text-gray-800">{expenses.length}</div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
                <div className="text-xs text-gray-500 mb-1">All Time</div>
                <div className="text-2xl font-bold text-gray-800">
                  Rs. {calculateTotal(expenses).toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* All Expenses List */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 text-lg font-semibold text-gray-800 mb-4">
                <List size={20} />
                Complete History
              </div>
              
              {expenses.length > 0 ? (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {expenses.map(expense => {
                    const date = new Date(expense.date);
                    const dateStr = date.toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    });
                    return (
                      <div
                        key={expense.id}
                        className="flex items-start justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-800">
                              {expense.category}
                            </span>
                            <span className="text-xs text-gray-400">{dateStr}</span>
                          </div>
                          {expense.note && (
                            <div className="text-sm text-gray-600 mt-1">{expense.note}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-gray-800 whitespace-nowrap">
                            Rs. {expense.amount.toLocaleString('en-IN')}
                          </span>
                          <button
                            onClick={() => deleteExpense(expense.id)}
                            className="text-red-500 hover:text-red-700 text-xs"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-500 text-sm text-center py-8">
                  No expenses yet. Start tracking!
                </p>
              )}
            </div>
          </div>
        )}

        {/* Quick Add Form - Hidden in All Expenses View */}
        {view !== 'allExpenses' && (
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Add Expense</h2>
            
            <div className="space-y-4">
              {/* Amount Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Amount (Rs.)
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  onKeyPress={handleAmountKeyPress}
                  placeholder="0"
                  className="w-full px-4 py-3 text-2xl font-bold border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  autoFocus
                />
              </div>

              {/* Category Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        category === cat
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Note */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What was it for?"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                />
              </div>

              {/* Submit Button */}
              <button
                onClick={addExpense}
                className="w-full bg-blue-500 text-white py-3 rounded-lg font-semibold hover:bg-blue-600 transition-colors flex items-center justify-center gap-2"
              >
                <Plus size={20} />
                Add Expense
              </button>
            </div>
          </div>
        )}

        {/* Reminder Toggle */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-700">Daily Reminders</span>
            <button
              type="button"
              onClick={toggleReminder}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                reminderEnabled ? 'bg-blue-500' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          
          {reminderEnabled && (
            <div className="space-y-3">
              <div className="text-xs text-gray-600 bg-blue-50 p-3 rounded-lg border border-blue-100">
                <div className="font-medium mb-1">📬 Active Notifications:</div>
                <div>• Daily reminder at {reminderTime}</div>
                <div>• Low cash warnings (when &lt; 20% left)</div>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowReminderSettings(!showReminderSettings)}
                  className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                >
                  {showReminderSettings ? 'Hide Settings' : 'Change Time'}
                </button>
                <span className="text-gray-300">•</span>
                <button
                  onClick={testNotification}
                  className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                >
                  Test Notification
                </button>
              </div>
              
              {showReminderSettings && (
                <div className="border-t border-gray-100 pt-3 mt-3">
                  <label className="block text-xs font-medium text-gray-700 mb-2">
                    Reminder Time
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                    <button
                      onClick={saveReminderTime}
                      className="px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
              
              {notificationPermission === 'denied' && (
                <div className="text-xs text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
                  ⚠️ Notifications are blocked. Please enable them in your browser settings.
                </div>
              )}
              
              {notificationPermission === 'default' && (
                <div className="text-xs text-orange-600 bg-orange-50 p-3 rounded-lg border border-orange-200">
                  💡 Click "Test Notification" to grant permission
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}