let transactions = [
  { id: 1, type: "income", description: "Salary", amount: 2000, category: "" },
  { id: 2, type: "expense", description: "Rent", amount: 500, category: "Utilities" },
  { id: 3, type: "expense", description: "Groceries", amount: 150, category: "Food" },
  { id: 4, type: "expense", description: "Transport", amount: 50, category: "Transport" }
];


const transactionsListEl = document.getElementById("transactions");
const totalBalanceEl = document.getElementById("totalBalance");
const totalIncomeEl = document.getElementById("totalIncome");
const totalExpenseEl = document.getElementById("totalExpense");

const addTransactionBtn = document.getElementById("addTransaction");

const incomeRadio = document.getElementById("income");
const expenseRadio = document.getElementById("expense");

const amountInput = document.getElementById("amount");
const descriptionInput = document.getElementById("description");
const categorySelect = document.getElementById("category");
const categoryWrapper = document.getElementById("categoryWrapper");


function formatMoney(value) {
  return value.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
  });
}


function toggleCategory() {
  if (incomeRadio.checked) {
    categoryWrapper.style.display = "none";
    categorySelect.value = "";
  } else {
    categoryWrapper.style.display = "block";
  }
}

incomeRadio.addEventListener("change", toggleCategory);
expenseRadio.addEventListener("change", toggleCategory);
toggleCategory();


function render() {
  renderTransactions();
  renderTotals();
}

function renderTransactions() {
  transactionsListEl.innerHTML = "";
  transactions.forEach((t) => {
    const li = document.createElement("li");
    li.className = "list-group-item d-flex justify-content-between";

    li.innerHTML = `<div> <strong>${t.description
      }</strong><br/> <small class="text-muted">${t.type} • ${t.category
      }</small> </div> <div class="d-flex gap-2 align-items-center"> <span class="${t.type === "income" ? "transaction-income" : "transaction-expense"
      }"> ${formatMoney(
        t.amount
      )} </span> <button class="btn btn-sm btn-outline-danger">Delete</button> </div> `;

    transactionsListEl.appendChild(li);
  });
}

function renderTotals() {
  let income = 0;
  let expense = 0;

  transactions.forEach((t) => {
    if (t.type === "income") income += t.amount;
    else expense += t.amount;
  });

  totalIncomeEl.textContent = formatMoney(income);
  totalExpenseEl.textContent = formatMoney(expense);
  totalBalanceEl.textContent = formatMoney(income - expense);
}


function addTransaction() {
  const type = incomeRadio.checked ? "income" : "expense";
  const amount = Number(amountInput.value);
  const description = descriptionInput.value.trim();
  const category = categorySelect.value;

  if (!description || amount <= 0) {
    alert("Please enter valid data");
    return;
  }

  if (type === "expense" && !category) {
    alert("Please select category for expense");
    return;
  }

  transactions.unshift({
    id: Date.now(),
    type: type,
    description: description,
    category: type === "income" ? "" : category,
    amount: amount,
  });

  render();
  clearForm();
}

function deleteTransaction(id) {
  transactions = transactions.filter((t) => t.id !== id);
  render();
}

function clearForm() {
  amountInput.value = "";
  descriptionInput.value = "";
  categorySelect.value = "";
}


addTransactionBtn.addEventListener("click", addTransaction);
render();

// Prediction Logic
// Prediction Logic
const predictArimaBtn = document.getElementById("predictArimaBtn");
const predictProphetBtn = document.getElementById("predictProphetBtn");
const forecastValueEl = document.getElementById("forecastValue");

async function predictExpense(modelType, btnElement) {
  try {
    const originalText = btnElement.textContent;
    btnElement.disabled = true;
    btnElement.textContent = "Loading...";

    // Filter for expenses and extract amounts
    const expenseAmounts = transactions
      .filter(t => t.type === "expense")
      .map(t => t.amount);

    const response = await fetch("/predict", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        expense_amounts: expenseAmounts,
        model_type: modelType
      }),
    });

    if (!response.ok) {
      const errJson = await response.json();
      throw new Error(errJson.error || "Prediction API failed");
    }

    const data = await response.json();
    if (data.predicted_expense) {
      forecastValueEl.textContent = formatMoney(data.predicted_expense);
    } else {
      forecastValueEl.textContent = "Error";
    }

  } catch (error) {
    console.error("Error predicting:", error);
    alert(`Could not fetch prediction: ${error.message}`);
    forecastValueEl.textContent = "Error";
  } finally {
    btnElement.disabled = false;
    btnElement.textContent = btnElement.id === "predictArimaBtn" ? "Forecast (ARIMA)" : "Forecast (Prophet)";
  }
}

predictArimaBtn.addEventListener("click", () => predictExpense("arima", predictArimaBtn));
predictProphetBtn.addEventListener("click", () => predictExpense("prophet", predictProphetBtn));

// Anomaly Detection Logic
const detectAnomalyBtn = document.getElementById("detectAnomalyBtn");
const anomalyAmountInput = document.getElementById("anomalyAmount");
const anomalyResultEl = document.getElementById("anomalyResult");

detectAnomalyBtn.addEventListener("click", async () => {
  const amount = Number(anomalyAmountInput.value);

  if (isNaN(amount) || amount <= 0) {
    alert("Please enter a valid amount");
    return;
  }

  try {
    detectAnomalyBtn.disabled = true;
    detectAnomalyBtn.textContent = "Checking...";
    anomalyResultEl.textContent = "";

    const response = await fetch("/detect_anomaly", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: amount }),
    });

    if (!response.ok) {
      throw new Error("Detection API failed");
    }

    const data = await response.json();

    // Assumption: Result -1 is anomaly, 1 is normal (Standard Isolation Forest)
    // Adjust based on actual model output if different.
    const isAnomaly = data.result === -1;

    if (isAnomaly) {
      anomalyResultEl.textContent = "Anomaly Detected! ⚠️";
      anomalyResultEl.className = "mb-0 text-danger";
    } else {
      anomalyResultEl.textContent = "Normal Transaction ✅";
      anomalyResultEl.className = "mb-0 text-success";
    }

  } catch (error) {
    console.error("Error detecting anomaly:", error);
    alert("Could not detect anomaly. Make sure the API is running.");
    anomalyResultEl.textContent = "Error";
    anomalyResultEl.className = "mb-0 text-danger";
  } finally {
    detectAnomalyBtn.disabled = false;
    detectAnomalyBtn.textContent = "Detect Anomaly";
  }
});