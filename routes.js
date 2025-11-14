const express = require("express");
const router = express.Router();

// Import Controller
const { getCompanies, getLedgers, getStockItems, getSalesHistory, getSalesSummary, getProfitLoss, getPurchaseHistory, createPurchase, getDayBook, getTrialBalance, createGroup, deleteEmloyee, getEmployees, getEmployeeGroups, deleteEmployeeCategory, createEmployeeCategory, getEmployeeCategory, deleteGodown, createGodown, getGodown, getStockCategories, createStockGroups, createStockGroup, getStockGroups, getScenarios, getBudgets, getTestTally, deleteGroup, deleteUnit, deleteLedger, deleteStockItem, createStockItem, createUnit, updateLedger, getLedgerGroups, createLedger, getVoucherTypes, getUnits, getCurrenices, getGroups, createSale } = require("./controller");

// Routes
router.get("/test-tally", getTestTally);
router.get("/companies", getCompanies);
router.get("/stock-items", getStockItems);
router.get("/groups", getGroups);
router.get("/currency", getCurrenices);
router.get("/voucher-types", getVoucherTypes);
router.get("/ledger-groups", getLedgerGroups);

router.get("/units", getUnits);
router.post("/create-unit", createUnit);
router.post("/delete-unit", deleteUnit);

router.get("/ledgers", getLedgers);
router.post("/create-ledger", createLedger);
router.post("/update-ledger", updateLedger);

router.post("/create-stock-item", createStockItem);
router.post("/delete-stock-item", deleteStockItem);

router.post("/delete-ledger", deleteLedger);

router.get("/budgets", getBudgets);
router.get("/scenarios", getScenarios);

router.get("/stock-groups", getStockGroups);
router.post("/create-stock-group", createStockGroup);

router.get("/stock-categories", getStockCategories);

router.get("/godowns", getGodown);
router.post("/create-godown", createGodown);
router.post("/delete-godown", deleteGodown);

router.get("/employee-categories", getEmployeeCategory);
router.post("/create-employee-category", createEmployeeCategory);
router.post("/delete-employee-category", deleteEmployeeCategory);

router.get("/employees", getEmployees);
router.post("/delete-employee", deleteEmloyee);

router.post("/create-group", createGroup);
router.post("/delete-group", deleteGroup);

router.get("/employee-groups", getEmployeeGroups);

router.post("/create-purchase", createPurchase);
router.post("/create-sale", createSale);

router.get("/trial-balance", getTrialBalance);
router.get("/day-book", getDayBook);
router.get("/purchase-history", getPurchaseHistory);
router.get("/profit-loss", getProfitLoss);
router.get("/stock-summary", getSalesSummary);
router.get("/sales-history", getSalesHistory);

module.exports = router;
