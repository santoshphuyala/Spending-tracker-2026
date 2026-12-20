package com.pocketwise.tracker;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

/** Local-only persistence for the native app. No network or account is required. */
public final class DataStore {
    private static final String PREFERENCES_NAME = "pocketwise_data";
    private static final String DATA_KEY = "app_data";
    public static final List<String> CURRENCIES = Arrays.asList("NPR", "USD", "EUR", "GBP", "INR");

    public final List<Transaction> transactions = new ArrayList<>();
    public final List<Budget> budgets = new ArrayList<>();
    public final List<Recurring> recurring = new ArrayList<>();
    public String currency = "NPR";

    private final SharedPreferences preferences;

    public DataStore(Context context) {
        preferences = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE);
        load();
    }

    public void save() {
        try {
            preferences.edit().putString(DATA_KEY, serialize().toString()).apply();
        } catch (JSONException error) {
            throw new IllegalStateException("Could not serialize Pocketwise data", error);
        }
    }

    public void resetDemo() {
        seed();
        save();
    }

    public void clear() {
        transactions.clear();
        budgets.clear();
        recurring.clear();
        save();
    }

    public void setCurrency(String value) {
        if (CURRENCIES.contains(value)) currency = value;
    }

    private void load() {
        String raw = preferences.getString(DATA_KEY, "");
        if (raw == null || raw.trim().isEmpty()) {
            seed();
            save();
            return;
        }
        try {
            JSONObject root = new JSONObject(raw);
            transactions.clear();
            budgets.clear();
            recurring.clear();
            JSONArray transactionArray = root.optJSONArray("transactions");
            if (transactionArray != null) {
                for (int index = 0; index < transactionArray.length(); index++) {
                    transactions.add(Transaction.fromJson(transactionArray.getJSONObject(index)));
                }
            }
            JSONArray budgetArray = root.optJSONArray("budgets");
            if (budgetArray != null) {
                for (int index = 0; index < budgetArray.length(); index++) {
                    budgets.add(Budget.fromJson(budgetArray.getJSONObject(index)));
                }
            }
            JSONArray recurringArray = root.optJSONArray("recurring");
            if (recurringArray != null) {
                for (int index = 0; index < recurringArray.length(); index++) {
                    recurring.add(Recurring.fromJson(recurringArray.getJSONObject(index)));
                }
            }
            String savedCurrency = root.optString("currency", "NPR");
            currency = CURRENCIES.contains(savedCurrency) ? savedCurrency : "NPR";
        } catch (JSONException error) {
            seed();
            save();
        }
    }

    private JSONObject serialize() throws JSONException {
        JSONObject root = new JSONObject();
        root.put("version", 1);
        root.put("currency", currency);
        JSONArray transactionArray = new JSONArray();
        for (Transaction item : transactions) transactionArray.put(item.toJson());
        root.put("transactions", transactionArray);
        JSONArray budgetArray = new JSONArray();
        for (Budget item : budgets) budgetArray.put(item.toJson());
        root.put("budgets", budgetArray);
        JSONArray recurringArray = new JSONArray();
        for (Recurring item : recurring) recurringArray.put(item.toJson());
        root.put("recurring", recurringArray);
        return root;
    }

    private void seed() {
        transactions.clear();
        budgets.clear();
        recurring.clear();
        currency = "NPR";

        YearMonth current = YearMonth.now();
        YearMonth previous = current.minusMonths(1);
        YearMonth earlier = current.minusMonths(2);

        String salarySeries = UUID.randomUUID().toString();
        String rentSeries = UUID.randomUUID().toString();
        Transaction salary = transaction("income", 85000, "Monthly salary", "Salary", currentDate(1), "Primary income");
        salary.recurringId = salarySeries;
        transactions.add(salary);
        Transaction freelance = transaction("income", 18000, "Freelance project", "Freelance", currentDate(12), "Design consultation");
        transactions.add(freelance);
        Transaction rent = transaction("expense", 18000, "Apartment rent", "Housing", currentDate(1), "Monthly rent");
        rent.recurringId = rentSeries;
        transactions.add(rent);
        transactions.add(transaction("expense", 2450, "Weekly groceries", "Food & Drink", currentDate(3), ""));
        transactions.add(transaction("expense", 1200, "Metro card top-up", "Transport", currentDate(5), ""));
        transactions.add(transaction("expense", 950, "Dinner with friends", "Food & Drink", currentDate(8), ""));
        transactions.add(transaction("expense", 1800, "Electricity bill", "Utilities", currentDate(10), ""));
        transactions.add(transaction("expense", 1500, "Books and courses", "Education", currentDate(11), ""));
        transactions.add(transaction("expense", 650, "Movie night", "Entertainment", currentDate(14), ""));
        transactions.add(transaction("expense", 1800, "Fuel", "Transport", currentDate(16), ""));
        transactions.add(transaction("expense", 3200, "New sneakers", "Shopping", currentDate(18), ""));

        transactions.add(transaction("income", 85000, "Monthly salary", "Salary", date(previous, 1), ""));
        transactions.add(transaction("income", 12000, "Freelance project", "Freelance", date(previous, 20), ""));
        transactions.add(transaction("expense", 18000, "Apartment rent", "Housing", date(previous, 1), ""));
        transactions.add(transaction("expense", 3100, "Groceries", "Food & Drink", date(previous, 4), ""));
        transactions.add(transaction("expense", 2600, "Transport", "Transport", date(previous, 7), ""));
        transactions.add(transaction("expense", 1200, "Weekend plans", "Entertainment", date(previous, 15), ""));
        transactions.add(transaction("income", 85000, "Monthly salary", "Salary", date(earlier, 1), ""));
        transactions.add(transaction("expense", 18000, "Apartment rent", "Housing", date(earlier, 1), ""));
        transactions.add(transaction("expense", 4200, "Groceries and utilities", "Food & Drink", date(earlier, 6), ""));
        transactions.add(transaction("expense", 3000, "Transport", "Transport", date(earlier, 12), ""));

        LocalDate salaryStart = current.atDay(1);
        recurring.add(new Recurring(salarySeries, "income", 85000, "Monthly salary", "Salary", salaryStart, "monthly", salaryStart.plusMonths(1), "Primary income", true));
        recurring.add(new Recurring(rentSeries, "expense", 18000, "Apartment rent", "Housing", salaryStart, "monthly", salaryStart.plusMonths(1), "Monthly rent", true));

        budgets.add(new Budget(UUID.randomUUID().toString(), "Housing", 20000, current.toString()));
        budgets.add(new Budget(UUID.randomUUID().toString(), "Food & Drink", 10000, current.toString()));
        budgets.add(new Budget(UUID.randomUUID().toString(), "Transport", 5000, current.toString()));
        budgets.add(new Budget(UUID.randomUUID().toString(), "Shopping", 8000, current.toString()));
        budgets.add(new Budget(UUID.randomUUID().toString(), "Entertainment", 4000, current.toString()));
        budgets.add(new Budget(UUID.randomUUID().toString(), "Utilities", 3000, current.toString()));

    }

    private LocalDate currentDate(int day) {
        int actualDay = Math.min(day, LocalDate.now().getDayOfMonth());
        return LocalDate.now().withDayOfMonth(actualDay);
    }

    private LocalDate date(YearMonth month, int day) {
        return month.atDay(Math.min(day, month.lengthOfMonth()));
    }

    private Transaction transaction(String type, double amount, String description, String category, LocalDate date, String notes) {
        return new Transaction(UUID.randomUUID().toString(), type, amount, description, category, date.toString(), notes, null);
    }

    public static final class Transaction {
        public String id;
        public String type;
        public double amount;
        public String description;
        public String category;
        public String date;
        public String notes;
        public String recurringId;

        public Transaction() {
        }

        public Transaction(String id, String type, double amount, String description, String category, String date, String notes, String recurringId) {
            this.id = id;
            this.type = type;
            this.amount = amount;
            this.description = description;
            this.category = category;
            this.date = date;
            this.notes = notes;
            this.recurringId = recurringId;
        }

        public JSONObject toJson() throws JSONException {
            JSONObject json = new JSONObject();
            json.put("id", id);
            json.put("type", type);
            json.put("amount", amount);
            json.put("description", description);
            json.put("category", category);
            json.put("date", date);
            json.put("notes", notes == null ? "" : notes);
            json.put("recurringId", recurringId == null ? JSONObject.NULL : recurringId);
            return json;
        }

        public static Transaction fromJson(JSONObject json) {
            Transaction item = new Transaction();
            item.id = json.optString("id", UUID.randomUUID().toString());
            item.type = "income".equals(json.optString("type")) ? "income" : "expense";
            item.amount = Math.abs(json.optDouble("amount", 0));
            item.description = json.optString("description", "Untitled transaction");
            item.category = json.optString("category", "Other");
            item.date = json.optString("date", LocalDate.now().toString());
            item.notes = json.optString("notes", "");
            item.recurringId = json.has("recurringId") && !json.isNull("recurringId") ? json.optString("recurringId") : null;
            return item;
        }
    }

    public static final class Budget {
        public String id;
        public String category;
        public double amount;
        public String month;

        public Budget() {
        }

        public Budget(String id, String category, double amount, String month) {
            this.id = id;
            this.category = category;
            this.amount = amount;
            this.month = month;
        }

        public JSONObject toJson() throws JSONException {
            JSONObject json = new JSONObject();
            json.put("id", id);
            json.put("category", category);
            json.put("amount", amount);
            json.put("month", month);
            return json;
        }

        public static Budget fromJson(JSONObject json) {
            Budget item = new Budget();
            item.id = json.optString("id", UUID.randomUUID().toString());
            item.category = json.optString("category", "Other");
            item.amount = Math.abs(json.optDouble("amount", 0));
            item.month = json.optString("month", YearMonth.now().toString());
            return item;
        }
    }

    public static final class Recurring {
        public String id;
        public String type;
        public double amount;
        public String description;
        public String category;
        public String startDate;
        public String frequency;
        public String nextDate;
        public String notes;
        public boolean active;

        public Recurring() {
        }

        public Recurring(String id, String type, double amount, String description, String category, LocalDate startDate, String frequency, LocalDate nextDate, String notes, boolean active) {
            this.id = id;
            this.type = type;
            this.amount = amount;
            this.description = description;
            this.category = category;
            this.startDate = startDate.toString();
            this.frequency = frequency;
            this.nextDate = nextDate.toString();
            this.notes = notes;
            this.active = active;
        }

        public JSONObject toJson() throws JSONException {
            JSONObject json = new JSONObject();
            json.put("id", id);
            json.put("type", type);
            json.put("amount", amount);
            json.put("description", description);
            json.put("category", category);
            json.put("startDate", startDate);
            json.put("frequency", frequency);
            json.put("nextDate", nextDate);
            json.put("notes", notes == null ? "" : notes);
            json.put("active", active);
            return json;
        }

        public static Recurring fromJson(JSONObject json) {
            Recurring item = new Recurring();
            item.id = json.optString("id", UUID.randomUUID().toString());
            item.type = "income".equals(json.optString("type")) ? "income" : "expense";
            item.amount = Math.abs(json.optDouble("amount", 0));
            item.description = json.optString("description", "Recurring transaction");
            item.category = json.optString("category", "Other");
            item.startDate = json.optString("startDate", LocalDate.now().toString());
            item.frequency = json.optString("frequency", "monthly");
            item.nextDate = json.optString("nextDate", item.startDate);
            item.notes = json.optString("notes", "");
            item.active = json.optBoolean("active", true);
            return item;
        }
    }
}
