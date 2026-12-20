package com.pocketwise.tracker;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import java.text.DecimalFormat;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/** A native, original spending tracker built only with platform Android APIs. */
public class MainActivity extends Activity {
    private DataStore data;
    private LinearLayout content;
    private LinearLayout transactionListContainer;
    private String currentView = "dashboard";
    private YearMonth selectedMonth = YearMonth.now();
    private String searchQuery = "";
    private String typeFilter = "all";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        data = new DataStore(this);
        content = findViewById(R.id.content);
        processRecurring();
        render();
    }

    private void render() {
        content.removeAllViews();
        transactionListContainer = null;
        addHeader();
        addNavigation();
        if ("transactions".equals(currentView)) renderTransactions();
        else if ("budgets".equals(currentView)) renderBudgets();
        else if ("reports".equals(currentView)) renderReports();
        else if ("settings".equals(currentView)) renderSettings();
        else renderDashboard();
    }

    private void addHeader() {
        LinearLayout header = row();
        LinearLayout copy = vertical();
        copy.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        copy.addView(text("Pocketwise", 26, R.color.text, true));
        copy.addView(text("PERSONAL FINANCE", 10, R.color.muted, true));
        header.addView(copy);
        Button add = button("+ Add");
        add.setOnClickListener(view -> showTransactionDialog(null, false));
        header.addView(add);
        addToContent(header);
    }

    private void addNavigation() {
        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.setHorizontalScrollBarEnabled(false);
        LinearLayout tabs = row();
        tabs.setPadding(0, dp(4), 0, dp(4));
        String[] labels = {"Dashboard", "Activity", "Budgets", "Reports", "Settings"};
        String[] values = {"dashboard", "transactions", "budgets", "reports", "settings"};
        for (int index = 0; index < labels.length; index++) {
            final String viewName = values[index];
            boolean selected = currentView.equals(viewName);
            Button tab = button(labels[index]);
            tab.setTextSize(11);
            tab.setPadding(dp(12), dp(8), dp(12), dp(8));
            tab.setBackgroundColor(getColor(selected ? R.color.primary : R.color.surface));
            tab.setTextColor(getColor(selected ? R.color.white : R.color.text));
            tab.setOnClickListener(view -> {
                currentView = viewName;
                render();
            });
            tabs.addView(tab);
        }
        scroll.addView(tabs);
        addToContent(scroll);
    }

    private void renderDashboard() {
        YearMonth month = YearMonth.now();
        double income = income(month);
        double expenses = expenses(month);
        double balance = allIncome() - allExpenses();
        addSectionTitle(greeting(), "Here’s your money at a glance.");
        addCard(content, summaryCard("TOTAL BALANCE", formatMoney(balance), "Across all transactions", true));
        addSummaryPair(
                summaryCard("INCOME THIS MONTH", formatMoney(income), "Money coming in", false),
                summaryCard("EXPENSES THIS MONTH", formatMoney(expenses), "Money going out", false)
        );

        addSectionTitle("Cash flow", "Income and expenses over the last six months");
        LinearLayout chart = card();
        for (int index = 5; index >= 0; index--) {
            YearMonth itemMonth = month.minusMonths(index);
            double itemIncome = income(itemMonth);
            double itemExpenses = expenses(itemMonth);
            LinearLayout labels = row();
            labels.addView(text(monthShort(itemMonth), 12, R.color.text, true));
            TextView amounts = text(formatMoney(itemIncome) + "  /  " + formatMoney(itemExpenses), 10, R.color.muted, false);
            amounts.setGravity(Gravity.END);
            labels.addView(amounts);
            chart.addView(labels);
            chart.addView(progress(itemExpenses == 0 ? 0 : (int) Math.min(100, (itemExpenses / Math.max(1, itemIncome + itemExpenses)) * 100)));
        }
        addCard(content, chart);

        addSectionTitle("Recent activity", "Your latest transactions");
        LinearLayout recent = vertical();
        List<DataStore.Transaction> sorted = sortedTransactions();
        int count = 0;
        for (DataStore.Transaction item : sorted) {
            if (count >= 5) break;
            addTransactionRow(recent, item, false);
            count++;
        }
        if (count == 0) recent.addView(emptyText("No transactions yet. Tap + Add to get started."));
        addToContent(recent);

        addSectionTitle("Budget snapshot", monthTitle(month));
        int budgetCount = 0;
        for (DataStore.Budget budget : data.budgets) {
            if (!month.toString().equals(budget.month) || budgetCount >= 3) continue;
            LinearLayout snapshot = card();
            double spent = spentForCategory(month, budget.category);
            snapshot.addView(text(budget.category, 14, R.color.text, true));
            snapshot.addView(text(formatMoney(spent) + " of " + formatMoney(budget.amount), 11, R.color.muted, false));
            snapshot.addView(progress(percent(spent, budget.amount)));
            addCard(content, snapshot);
            budgetCount++;
        }
        if (budgetCount == 0) addToContent(emptyText("No budgets for this month."));
    }

    private void renderTransactions() {
        addSectionTitle("Transactions", "Search and manage your money");
        final EditText search = input("Search description, category, or notes", true);
        search.setText(searchQuery);
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence text, int start, int count, int after) { }
            @Override public void onTextChanged(CharSequence text, int start, int before, int count) { }
            @Override public void afterTextChanged(Editable text) {
                searchQuery = text.toString();
                renderTransactionList();
            }
        });
        addToContent(search);

        final Spinner type = spinner(new String[]{"All types", "Expenses", "Income"});
        type.setSelection("income".equals(typeFilter) ? 2 : "expense".equals(typeFilter) ? 1 : 0);
        type.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                typeFilter = position == 1 ? "expense" : position == 2 ? "income" : "all";
                renderTransactionList();
            }
            @Override public void onNothingSelected(AdapterView<?> parent) { }
        });
        addToContent(type);

        transactionListContainer = vertical();
        addToContent(transactionListContainer);
        renderTransactionList();

        addSectionTitle("Recurring transactions", "Due occurrences are added automatically");
        Button newRecurring = button("+ New recurring");
        newRecurring.setOnClickListener(view -> showTransactionDialog(null, true));
        addToContent(newRecurring);
        LinearLayout recurringList = vertical();
        if (data.recurring.isEmpty()) recurringList.addView(emptyText("No recurring transactions yet."));
        for (DataStore.Recurring item : data.recurring) addRecurringRow(recurringList, item);
        addToContent(recurringList);
    }

    private void renderTransactionList() {
        if (transactionListContainer == null) return;
        transactionListContainer.removeAllViews();
        List<DataStore.Transaction> filtered = filteredTransactions();
        if (filtered.isEmpty()) {
            transactionListContainer.addView(emptyText("No matching transactions."));
            return;
        }
        for (DataStore.Transaction item : filtered) addTransactionRow(transactionListContainer, item, true);
    }

    private void renderBudgets() {
        addSectionTitle("Budgets", "Give every category a purpose");
        addMonthNavigator();
        Button addBudget = button("+ Add budget");
        addBudget.setOnClickListener(view -> showBudgetDialog(null));
        addToContent(addBudget);

        double totalLimit = 0;
        double totalSpent = 0;
        for (DataStore.Budget budget : data.budgets) {
            if (!selectedMonth.toString().equals(budget.month)) continue;
            totalLimit += budget.amount;
            totalSpent += spentForCategory(selectedMonth, budget.category);
        }
        addSummaryPair(
                summaryCard("TOTAL BUDGET", formatMoney(totalLimit), monthTitle(selectedMonth), false),
                summaryCard("TOTAL SPENT", formatMoney(totalSpent), formatMoney(Math.abs(totalLimit - totalSpent)) + (totalLimit >= totalSpent ? " left" : " over"), false)
        );

        int count = 0;
        for (DataStore.Budget budget : data.budgets) {
            if (!selectedMonth.toString().equals(budget.month)) continue;
            addBudgetCard(budget);
            count++;
        }
        if (count == 0) addToContent(emptyText("No budgets for this month. Tap + Add budget to create one."));
    }

    private void renderReports() {
        addSectionTitle("Reports", "Understand your spending patterns");
        addMonthNavigator();
        double income = income(selectedMonth);
        double expenses = expenses(selectedMonth);
        double net = income - expenses;
        addSummaryPair(
                summaryCard("INCOME", formatMoney(income), monthTitle(selectedMonth), false),
                summaryCard("EXPENSES", formatMoney(expenses), monthTitle(selectedMonth), false)
        );
        addCard(content, summaryCard("NET SAVINGS", formatMoney(net), income == 0 ? "Add income to calculate a rate" : String.format(Locale.US, "%.1f%% savings rate", (net / income) * 100), false));

        addSectionTitle("Spending by category", monthTitle(selectedMonth));
        LinearLayout breakdown = card();
        List<String> categories = new ArrayList<>();
        for (DataStore.Transaction item : data.transactions) {
            if (item.type.equals("expense") && item.date.startsWith(selectedMonth.toString()) && !categories.contains(item.category)) categories.add(item.category);
        }
        Collections.sort(categories, (first, second) -> Double.compare(spentForCategory(selectedMonth, second), spentForCategory(selectedMonth, first)));
        if (categories.isEmpty()) breakdown.addView(emptyText("No expenses this month."));
        for (String category : categories) {
            double spent = spentForCategory(selectedMonth, category);
            breakdown.addView(text(category, 14, R.color.text, true));
            breakdown.addView(text(formatMoney(spent), 12, R.color.muted, false));
            breakdown.addView(progress(percent(spent, maxCategorySpending(categories))));
        }
        addCard(content, breakdown);
        Button share = button("Share report");
        share.setOnClickListener(view -> shareReport());
        addToContent(share);
    }

    private void renderSettings() {
        addSectionTitle("Settings", "Preferences and local data");
        LinearLayout preferences = card();
        preferences.addView(text("Display currency", 15, R.color.text, true));
        preferences.addView(text("Used for amounts throughout the app.", 11, R.color.muted, false));
        final Spinner currency = spinner(DataStore.CURRENCIES.toArray(new String[0]));
        currency.setSelection(Math.max(0, DataStore.CURRENCIES.indexOf(data.currency)));
        preferences.addView(currency);
        Button applyCurrency = button("Apply currency");
        applyCurrency.setOnClickListener(view -> {
            data.setCurrency(DataStore.CURRENCIES.get(currency.getSelectedItemPosition()));
            data.save();
            render();
            toast("Currency updated.");
        });
        preferences.addView(applyCurrency);
        addCard(content, preferences);

        Button reset = button("Reset demo data");
        reset.setOnClickListener(view -> confirmAction("Reset demo data", "Replace your current data with fresh demo data?", "Reset", () -> {
            data.resetDemo();
            selectedMonth = YearMonth.now();
            render();
            toast("Demo data restored.");
        }));
        addToContent(reset);
        Button clear = button("Clear all data");
        clear.setOnClickListener(view -> confirmAction("Clear all data", "Clear all transactions, budgets, and recurring series? This cannot be undone.", "Clear", () -> {
            data.clear();
            render();
            toast("All local data cleared.");
        }));
        addToContent(clear);
        addSectionTitle("About", "Clean-room native edition");
        addToContent(text("Pocketwise is an original Android app built with platform APIs. Your information stays on this device.", 12, R.color.muted, false));
    }

    private void addTransactionRow(LinearLayout parent, final DataStore.Transaction item, boolean actions) {
        LinearLayout row = card();
        LinearLayout top = row();
        TextView title = text(item.description, 15, R.color.text, true);
        title.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        top.addView(title);
        top.addView(text(("income".equals(item.type) ? "+" : "−") + formatMoney(item.amount), 14, "income".equals(item.type) ? R.color.green : R.color.text, true));
        row.addView(top);
        row.addView(text(item.category + " · " + formatDate(item.date), 11, R.color.muted, false));
        if (actions) {
            LinearLayout buttons = row();
            Button edit = button("Edit");
            edit.setOnClickListener(view -> showTransactionDialog(item, false));
            buttons.addView(edit);
            Button delete = button("Delete");
            delete.setOnClickListener(view -> confirmAction("Delete transaction", "Delete “" + item.description + "”?", "Delete", () -> {
                data.transactions.remove(item);
                data.save();
                render();
                toast("Transaction deleted.");
            }));
            buttons.addView(delete);
            row.addView(buttons);
        }
        addCard(parent, row);
    }

    private void addRecurringRow(LinearLayout parent, final DataStore.Recurring item) {
        LinearLayout row = card();
        row.addView(text(item.description + (item.active ? "" : " (paused)"), 14, R.color.text, true));
        row.addView(text(frequencyLabel(item.frequency) + " · Next: " + formatDate(item.nextDate), 11, R.color.muted, false));
        row.addView(text(("income".equals(item.type) ? "+" : "−") + formatMoney(item.amount), 13, R.color.text, true));
        LinearLayout buttons = row();
        Button toggle = button(item.active ? "Pause" : "Resume");
        toggle.setOnClickListener(view -> {
            item.active = !item.active;
            data.save();
            processRecurring();
            render();
            toast(item.active ? "Recurring item resumed." : "Recurring item paused.");
        });
        buttons.addView(toggle);
        Button delete = button("Delete");
        delete.setOnClickListener(view -> confirmAction("Delete recurring item", "Delete this recurring series? Existing entries will be kept.", "Delete", () -> {
            data.recurring.remove(item);
            data.save();
            render();
            toast("Recurring series deleted.");
        }));
        buttons.addView(delete);
        row.addView(buttons);
        addCard(parent, row);
    }

    private void addBudgetCard(final DataStore.Budget budget) {
        double spent = spentForCategory(selectedMonth, budget.category);
        LinearLayout card = card();
        card.addView(text(budget.category, 16, R.color.text, true));
        card.addView(text(formatMoney(spent) + " of " + formatMoney(budget.amount), 12, R.color.muted, false));
        card.addView(progress(percent(spent, budget.amount)));
        double remaining = budget.amount - spent;
        card.addView(text(percent(spent, budget.amount) + "% used · " + formatMoney(Math.abs(remaining)) + (remaining >= 0 ? " left" : " over"), 11, remaining >= 0 ? R.color.green : R.color.red, false));
        LinearLayout buttons = row();
        Button edit = button("Edit");
        edit.setOnClickListener(view -> showBudgetDialog(budget));
        buttons.addView(edit);
        Button delete = button("Delete");
        delete.setOnClickListener(view -> confirmAction("Delete budget", "Delete the " + budget.category + " budget?", "Delete", () -> {
            data.budgets.remove(budget);
            data.save();
            render();
            toast("Budget deleted.");
        }));
        buttons.addView(delete);
        card.addView(buttons);
        addCard(content, card);
    }

    private void showTransactionDialog(final DataStore.Transaction existing, boolean recurringPreset) {
        LinearLayout fields = dialogLayout();
        final Spinner type = spinner(new String[]{"Expense", "Income"});
        fields.addView(label("Type"));
        fields.addView(type);
        final EditText amount = input("Amount", true);
        amount.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        fields.addView(label("Amount"));
        fields.addView(amount);
        final EditText description = input("Description", true);
        fields.addView(label("Description"));
        fields.addView(description);
        final EditText category = input("Category", true);
        fields.addView(label("Category"));
        fields.addView(category);
        final EditText date = input("Date (YYYY-MM-DD)", true);
        date.setFocusable(false);
        date.setOnClickListener(view -> showDatePicker(date));
        fields.addView(label("Date"));
        fields.addView(date);
        final EditText notes = input("Notes (optional)", false);
        notes.setMinLines(2);
        fields.addView(label("Notes"));
        fields.addView(notes);
        final Spinner repeat = spinner(new String[]{"Does not repeat", "Weekly", "Every 2 weeks", "Monthly", "Yearly"});
        fields.addView(label("Repeat"));
        fields.addView(repeat);

        if (existing != null) {
            type.setSelection("income".equals(existing.type) ? 1 : 0);
            amount.setText(String.valueOf(existing.amount));
            description.setText(existing.description);
            category.setText(existing.category);
            date.setText(existing.date);
            notes.setText(existing.notes);
            if (existing.recurringId != null) {
                DataStore.Recurring series = findRecurring(existing.recurringId);
                if (series != null) repeat.setSelection(frequencyIndex(series.frequency));
                repeat.setEnabled(false);
            }
        } else {
            date.setText(LocalDate.now().toString());
            if (recurringPreset) repeat.setSelection(3);
        }

        final AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(existing != null ? "Edit transaction" : recurringPreset ? "New recurring transaction" : "Add transaction")
                .setView(dialogScroll(fields))
                .setPositiveButton("Save", null)
                .setNegativeButton("Cancel", null)
                .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            final double parsedAmount;
            try {
                parsedAmount = Double.parseDouble(amount.getText().toString().trim());
            } catch (NumberFormatException error) {
                toast("Enter a valid amount.");
                return;
            }
            final LocalDate parsedDate;
            try {
                parsedDate = LocalDate.parse(date.getText().toString().trim());
            } catch (DateTimeParseException error) {
                toast("Choose a valid date.");
                return;
            }
            if (parsedAmount <= 0 || description.getText().toString().trim().isEmpty() || category.getText().toString().trim().isEmpty()) {
                toast("Complete the required fields.");
                return;
            }
            String savedType = type.getSelectedItemPosition() == 1 ? "income" : "expense";
            String frequency = frequencyAt(repeat.getSelectedItemPosition());
            String savedDescription = description.getText().toString().trim();
            String savedCategory = category.getText().toString().trim();
            String savedNotes = notes.getText().toString().trim();
            if (existing != null) {
                existing.type = savedType;
                existing.amount = parsedAmount;
                existing.description = savedDescription;
                existing.category = savedCategory;
                existing.date = parsedDate.toString();
                existing.notes = savedNotes;
                if (existing.recurringId == null && !"none".equals(frequency)) {
                    DataStore.Recurring series = newRecurring(savedType, parsedAmount, savedDescription, savedCategory, parsedDate, frequency, savedNotes);
                    data.recurring.add(series);
                    existing.recurringId = series.id;
                }
            } else {
                DataStore.Transaction item = new DataStore.Transaction(UUID.randomUUID().toString(), savedType, parsedAmount, savedDescription, savedCategory, parsedDate.toString(), savedNotes, null);
                if (!"none".equals(frequency)) {
                    DataStore.Recurring series = newRecurring(savedType, parsedAmount, savedDescription, savedCategory, parsedDate, frequency, savedNotes);
                    data.recurring.add(series);
                    item.recurringId = series.id;
                }
                data.transactions.add(item);
            }
            data.save();
            processRecurring();
            dialog.dismiss();
            render();
            toast(existing != null ? "Transaction updated." : "Transaction added.");
        }));
        dialog.show();
    }

    private void showBudgetDialog(final DataStore.Budget existing) {
        LinearLayout fields = dialogLayout();
        final EditText category = input("Category", true);
        final EditText amount = input("Monthly limit", true);
        amount.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        final EditText month = input("Month (YYYY-MM)", true);
        fields.addView(label("Category"));
        fields.addView(category);
        fields.addView(label("Monthly limit"));
        fields.addView(amount);
        fields.addView(label("Month"));
        fields.addView(month);
        if (existing != null) {
            category.setText(existing.category);
            amount.setText(String.valueOf(existing.amount));
            month.setText(existing.month);
        } else month.setText(selectedMonth.toString());

        final AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(existing != null ? "Edit budget" : "Add budget")
                .setView(dialogScroll(fields))
                .setPositiveButton("Save", null)
                .setNegativeButton("Cancel", null)
                .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            final double parsedAmount;
            try {
                parsedAmount = Double.parseDouble(amount.getText().toString().trim());
            } catch (NumberFormatException error) {
                toast("Enter a valid budget amount.");
                return;
            }
            final YearMonth parsedMonth;
            try {
                parsedMonth = YearMonth.parse(month.getText().toString().trim());
            } catch (DateTimeParseException error) {
                toast("Use a month in YYYY-MM format.");
                return;
            }
            String savedCategory = category.getText().toString().trim();
            if (parsedAmount <= 0 || savedCategory.isEmpty()) {
                toast("Complete the required fields.");
                return;
            }
            for (DataStore.Budget item : data.budgets) {
                boolean same = existing != null && item.id.equals(existing.id);
                if (!same && item.month.equals(parsedMonth.toString()) && item.category.equalsIgnoreCase(savedCategory)) {
                    toast("A budget for this category and month already exists.");
                    return;
                }
            }
            if (existing != null) {
                existing.category = savedCategory;
                existing.amount = parsedAmount;
                existing.month = parsedMonth.toString();
            } else data.budgets.add(new DataStore.Budget(UUID.randomUUID().toString(), savedCategory, parsedAmount, parsedMonth.toString()));
            selectedMonth = parsedMonth;
            data.save();
            dialog.dismiss();
            render();
            toast(existing != null ? "Budget updated." : "Budget created.");
        }));
        dialog.show();
    }

    private void showDatePicker(final EditText target) {
        LocalDate initial = LocalDate.now();
        try {
            initial = LocalDate.parse(target.getText().toString().trim());
        } catch (DateTimeParseException ignored) { }
        new DatePickerDialog(this, (view, year, month, day) -> target.setText(String.format(Locale.US, "%04d-%02d-%02d", year, month + 1, day)), initial.getYear(), initial.getMonthValue() - 1, initial.getDayOfMonth()).show();
    }

    private void processRecurring() {
        boolean changed = false;
        LocalDate today = LocalDate.now();
        for (DataStore.Recurring item : data.recurring) {
            if (!item.active) continue;
            LocalDate next;
            try {
                next = LocalDate.parse(item.nextDate);
            } catch (DateTimeParseException error) {
                continue;
            }
            int guard = 0;
            while (!next.isAfter(today) && guard < 100) {
                data.transactions.add(new DataStore.Transaction(UUID.randomUUID().toString(), item.type, item.amount, item.description, item.category, next.toString(), item.notes, item.id));
                next = addFrequency(next, item.frequency);
                item.nextDate = next.toString();
                changed = true;
                guard++;
            }
        }
        if (changed) data.save();
    }

    private DataStore.Recurring newRecurring(String type, double amount, String description, String category, LocalDate start, String frequency, String notes) {
        return new DataStore.Recurring(UUID.randomUUID().toString(), type, amount, description, category, start, frequency, addFrequency(start, frequency), notes, true);
    }

    private LocalDate addFrequency(LocalDate date, String frequency) {
        if ("weekly".equals(frequency)) return date.plusWeeks(1);
        if ("biweekly".equals(frequency)) return date.plusWeeks(2);
        if ("yearly".equals(frequency)) return date.plusYears(1);
        return date.plusMonths(1);
    }

    private DataStore.Recurring findRecurring(String id) {
        for (DataStore.Recurring item : data.recurring) if (item.id.equals(id)) return item;
        return null;
    }

    private List<DataStore.Transaction> filteredTransactions() {
        List<DataStore.Transaction> result = new ArrayList<>();
        String query = searchQuery.trim().toLowerCase(Locale.US);
        for (DataStore.Transaction item : data.transactions) {
            String searchable = (item.description + " " + item.category + " " + item.notes).toLowerCase(Locale.US);
            if (!query.isEmpty() && !searchable.contains(query)) continue;
            if (!"all".equals(typeFilter) && !typeFilter.equals(item.type)) continue;
            result.add(item);
        }
        return sortedCopy(result);
    }

    private List<DataStore.Transaction> sortedTransactions() {
        return sortedCopy(new ArrayList<>(data.transactions));
    }

    private List<DataStore.Transaction> sortedCopy(List<DataStore.Transaction> items) {
        Collections.sort(items, new Comparator<DataStore.Transaction>() {
            @Override public int compare(DataStore.Transaction first, DataStore.Transaction second) {
                int date = safe(second.date).compareTo(safe(first.date));
                return date != 0 ? date : safe(first.description).compareTo(safe(second.description));
            }
        });
        return items;
    }

    private double income(YearMonth month) {
        double total = 0;
        for (DataStore.Transaction item : data.transactions) if ("income".equals(item.type) && safe(item.date).startsWith(month.toString())) total += item.amount;
        return total;
    }

    private double expenses(YearMonth month) {
        double total = 0;
        for (DataStore.Transaction item : data.transactions) if ("expense".equals(item.type) && safe(item.date).startsWith(month.toString())) total += item.amount;
        return total;
    }

    private double allIncome() {
        double total = 0;
        for (DataStore.Transaction item : data.transactions) if ("income".equals(item.type)) total += item.amount;
        return total;
    }

    private double allExpenses() {
        double total = 0;
        for (DataStore.Transaction item : data.transactions) if ("expense".equals(item.type)) total += item.amount;
        return total;
    }

    private double spentForCategory(YearMonth month, String category) {
        double total = 0;
        for (DataStore.Transaction item : data.transactions) if ("expense".equals(item.type) && safe(item.date).startsWith(month.toString()) && safe(category).equals(item.category)) total += item.amount;
        return total;
    }

    private double maxCategorySpending(List<String> categories) {
        double maximum = 1;
        for (String category : categories) maximum = Math.max(maximum, spentForCategory(selectedMonth, category));
        return maximum;
    }

    private int percent(double value, double maximum) {
        if (maximum <= 0) return 0;
        return (int) Math.min(100, Math.round((value / maximum) * 100));
    }

    private void addMonthNavigator() {
        LinearLayout navigator = row();
        Button previous = button("<");
        previous.setOnClickListener(view -> {
            selectedMonth = selectedMonth.minusMonths(1);
            render();
        });
        navigator.addView(previous);
        TextView title = text(monthTitle(selectedMonth), 16, R.color.text, true);
        title.setGravity(Gravity.CENTER);
        title.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        navigator.addView(title);
        Button next = button(">");
        next.setOnClickListener(view -> {
            selectedMonth = selectedMonth.plusMonths(1);
            render();
        });
        navigator.addView(next);
        addToContent(navigator);
    }

    private void shareReport() {
        StringBuilder report = new StringBuilder("Pocketwise report — ").append(monthTitle(selectedMonth)).append('\n');
        report.append("Income: ").append(formatMoney(income(selectedMonth))).append('\n');
        report.append("Expenses: ").append(formatMoney(expenses(selectedMonth))).append('\n');
        report.append("Net savings: ").append(formatMoney(income(selectedMonth) - expenses(selectedMonth))).append('\n');
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.setType("text/plain");
        intent.putExtra(Intent.EXTRA_TEXT, report.toString());
        startActivity(Intent.createChooser(intent, "Share Pocketwise report"));
    }

    private void confirmAction(String title, String message, String positive, Runnable action) {
        new AlertDialog.Builder(this)
                .setTitle(title)
                .setMessage(message)
                .setNegativeButton("Cancel", null)
                .setPositiveButton(positive, (dialog, which) -> action.run())
                .show();
    }

    private LinearLayout summaryCard(String label, String value, String note, boolean featured) {
        LinearLayout card = card();
        if (featured) card.setBackground(background(getColor(R.color.primary), R.color.primary));
        card.addView(text(label, 10, featured ? R.color.white : R.color.muted, true));
        card.addView(text(value, 23, featured ? R.color.white : R.color.text, true));
        card.addView(text(note, 11, featured ? R.color.white : R.color.muted, false));
        return card;
    }

    private void addSummaryPair(LinearLayout first, LinearLayout second) {
        LinearLayout row = row();
        LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rowParams.bottomMargin = dp(12);
        content.addView(row, rowParams);
        LinearLayout.LayoutParams firstParams = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        firstParams.rightMargin = dp(8);
        first.setLayoutParams(firstParams);
        row.addView(first);
        LinearLayout.LayoutParams secondParams = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        secondParams.leftMargin = dp(8);
        second.setLayoutParams(secondParams);
        row.addView(second);
    }

    private void addSectionTitle(String title, String subtitle) {
        LinearLayout section = vertical();
        section.addView(text(title, 21, R.color.text, true));
        section.addView(text(subtitle, 12, R.color.muted, false));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(12);
        params.bottomMargin = dp(12);
        content.addView(section, params);
    }

    private void addCard(LinearLayout parent, LinearLayout card) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(10);
        parent.addView(card, params);
    }

    private void addToContent(View view) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(10);
        content.addView(view, params);
    }

    private LinearLayout card() {
        LinearLayout card = vertical();
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(background(getColor(R.color.surface), R.color.border));
        return card;
    }

    private GradientDrawable background(int color, int strokeColor) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(dp(16));
        drawable.setStroke(dp(1), getColor(strokeColor));
        return drawable;
    }

    private ProgressBar progress(int value) {
        ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        bar.setProgress(Math.max(0, Math.min(100, value)));
        bar.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(8)));
        return bar;
    }

    private TextView text(String value, float size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value == null ? "" : value);
        view.setTextSize(size);
        view.setTextColor(getColor(color));
        if (bold) view.setTypeface(Typeface.DEFAULT_BOLD);
        return view;
    }

    private TextView emptyText(String value) {
        TextView view = text(value, 13, R.color.muted, false);
        view.setPadding(dp(8), dp(18), dp(8), dp(18));
        view.setGravity(Gravity.CENTER);
        return view;
    }

    private Button button(String label) {
        Button view = new Button(this);
        view.setText(label);
        view.setTextSize(12);
        view.setAllCaps(false);
        return view;
    }

    private EditText input(String hint, boolean singleLine) {
        EditText view = new EditText(this);
        view.setHint(hint);
        view.setSingleLine(singleLine);
        view.setTextSize(16);
        view.setPadding(dp(12), dp(10), dp(12), dp(10));
        if (!singleLine) {
            view.setMinLines(2);
            view.setGravity(Gravity.TOP);
        }
        return view;
    }

    private TextView label(String value) {
        TextView view = text(value, 12, R.color.text, true);
        view.setPadding(0, dp(8), 0, dp(4));
        return view;
    }

    private Spinner spinner(String[] values) {
        Spinner view = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, values);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        view.setAdapter(adapter);
        return view;
    }

    private LinearLayout dialogLayout() {
        LinearLayout layout = vertical();
        layout.setPadding(dp(24), dp(8), dp(24), dp(8));
        return layout;
    }

    private ScrollView dialogScroll(LinearLayout layout) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.addView(layout);
        return scroll;
    }

    private LinearLayout row() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.HORIZONTAL);
        layout.setGravity(Gravity.CENTER_VERTICAL);
        return layout;
    }

    private LinearLayout vertical() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private String formatMoney(double amount) {
        DecimalFormat format = new DecimalFormat("#,##0.##");
        String symbol = "Rs";
        if ("USD".equals(data.currency)) symbol = "$";
        else if ("EUR".equals(data.currency)) symbol = "€";
        else if ("GBP".equals(data.currency)) symbol = "£";
        else if ("INR".equals(data.currency)) symbol = "₹";
        return (amount < 0 ? "−" : "") + symbol + " " + format.format(Math.abs(amount));
    }

    private String formatDate(String value) {
        try {
            return LocalDate.parse(value).format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.US));
        } catch (DateTimeParseException | NullPointerException error) {
            return safe(value);
        }
    }

    private String monthTitle(YearMonth month) {
        return month.atDay(1).format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.US));
    }

    private String monthShort(YearMonth month) {
        return month.atDay(1).format(DateTimeFormatter.ofPattern("MMM", Locale.US));
    }

    private String greeting() {
        int hour = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY);
        if (hour < 12) return "Good morning";
        if (hour < 18) return "Good afternoon";
        return "Good evening";
    }

    private String frequencyLabel(String frequency) {
        if ("weekly".equals(frequency)) return "Weekly";
        if ("biweekly".equals(frequency)) return "Every 2 weeks";
        if ("yearly".equals(frequency)) return "Yearly";
        return "Monthly";
    }

    private int frequencyIndex(String frequency) {
        if ("weekly".equals(frequency)) return 1;
        if ("biweekly".equals(frequency)) return 2;
        if ("yearly".equals(frequency)) return 4;
        return 3;
    }

    private String frequencyAt(int index) {
        return new String[]{"none", "weekly", "biweekly", "monthly", "yearly"}[index];
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }

    private void toast(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
