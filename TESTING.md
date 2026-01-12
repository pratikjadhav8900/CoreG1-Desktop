# Testing Guide for CoreG1 Pharmacy ERP

## Overview

This document provides comprehensive testing documentation for the CoreG1 pharmacy management system. The testing suite includes unit tests, integration tests, and end-to-end tests to ensure all features work correctly.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Test Structure](#test-structure)
3. [Running Tests](#running-tests)
4. [Test Coverage](#test-coverage)
5. [Writing New Tests](#writing-new-tests)
6. [Understanding Test Results](#understanding-test-results)
7. [Continuous Integration](#continuous-integration)

## Getting Started

### Prerequisites

- Node.js 16+ installed
- All project dependencies installed

### Installation

```bash
# Install all dependencies including test dependencies
npm install
```

The following testing libraries are included:
- **Jest**: JavaScript testing framework
- **@testing-library/react**: React component testing
- **@playwright/test**: End-to-end testing
- **sql.js**: In-memory SQLite for isolated database tests

## Test Structure

```
tests/
├── setup.js                    # Global test setup
├── utils/
│   └── test-db.js             # Database utilities for testing
├── fixtures/
│   └── test-data.js           # Mock data for tests
├── unit/                      # Unit tests
│   ├── product-handlers.test.js
│   ├── inventory-handlers.test.js
│   ├── sales-handlers.test.js
│   ├── purchase-handlers.test.js
│   └── customer-handlers.test.js
├── integration/               # Integration tests
│   ├── sales-workflow.test.js
│   ├── purchase-workflow.test.js
│   ├── inventory-management.test.js
│   └── credit-sales.test.js
└── e2e/                       # End-to-end tests
    ├── sales-flow.spec.js
    ├── purchase-flow.spec.js
    └── reports.spec.js
```

## Running Tests

### Run All Tests

```bash
npm test
```

This runs all unit and integration tests with coverage reporting.

### Run Specific Test Suites

```bash
# Run only unit tests
npm run test:unit

# Run only integration tests
npm run test:integration

# Run only E2E tests
npm run test:e2e

# Run tests in watch mode (re-runs on file changes)
npm run test:watch
```

### Run Specific Test Files

```bash
# Run a specific test file
npx jest tests/unit/product-handlers.test.js

# Run tests matching a pattern
npx jest --testNamePattern="Create Product"
```

## Test Coverage

### Viewing Coverage Reports

After running `npm test`, a coverage report is generated in the `coverage/` directory.

```bash
# Open HTML coverage report
start coverage/lcov-report/index.html  # Windows
open coverage/lcov-report/index.html   # Mac
xdg-open coverage/lcov-report/index.html  # Linux
```

### Coverage Thresholds

The project maintains the following minimum coverage thresholds:

- **Branches**: 60%
- **Functions**: 70%
- **Lines**: 70%
- **Statements**: 70%

Tests will fail if coverage drops below these thresholds.

### What's Covered

✅ **Backend (main/)**
- Database operations
- IPC handlers for all modules
- Business logic calculations
- Data validation

✅ **Frontend (renderer/src/)**
- Component rendering
- Form validation
- User interactions
- State management

## Understanding Test Results

### Successful Test Run

```
PASS  tests/unit/product-handlers.test.js
  Product Management Tests
    Create Product
      ✓ should create a new product successfully (15ms)
      ✓ should not allow duplicate product codes (8ms)
      ✓ should set default values correctly (5ms)
    Update Product
      ✓ should update product details (12ms)
    Delete Product
      ✓ should soft delete product by setting is_active to 0 (7ms)

Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
Time:        2.456s
```

### Failed Test

```
FAIL  tests/unit/sales-handlers.test.js
  Sales Management Tests
    Create Sale
      ✕ should create a cash sale successfully (25ms)

  ● Sales Management Tests › Create Sale › should create a cash sale successfully

    expect(received).toBe(expected)

    Expected: "PAID"
    Received: "PENDING"

      at Object.<anonymous> (tests/unit/sales-handlers.test.js:23:35)
```

This indicates:
- Which test failed
- What was expected vs. what was received
- The exact line number of the failure

## What Each Test Suite Validates

### Unit Tests

#### Product Handlers (`product-handlers.test.js`)
- ✅ Create products with validation
- ✅ Update product details
- ✅ Soft delete products
- ✅ Search products by name/code/category
- ✅ Prevent duplicate product codes
- ✅ Fetch products with inventory levels
- ✅ Identify low stock products

#### Inventory Handlers (`inventory-handlers.test.js`)
- ✅ Add inventory batches
- ✅ Update inventory quantities
- ✅ Prevent duplicate batches
- ✅ Track multiple batches per product
- ✅ FIFO inventory deduction
- ✅ Low stock alerts
- ✅ Expiry date alerts (30 days)
- ✅ Identify expired products
- ✅ Inventory valuation reports

#### Sales Handlers (`sales-handlers.test.js`)
- ✅ Create cash sales
- ✅ Create credit sales
- ✅ Add sale items
- ✅ Calculate totals (discount, tax, net amount)
- ✅ Prevent duplicate invoice numbers
- ✅ Deduct inventory on sale
- ✅ Update payment status
- ✅ Generate sales reports
- ✅ Auto-generate invoice numbers

### Integration Tests

#### Sales Workflow (`sales-workflow.test.js`)
- ✅ Complete end-to-end sales process:
  1. Create product
  2. Add inventory
  3. Create customer
  4. Create sale
  5. Deduct inventory (FIFO)
  6. Update customer ledger
  7. Process payments
  8. Verify all balances

- ✅ Cash sale workflow
- ✅ Credit sale workflow
- ✅ Partial payment handling
- ✅ Credit limit validation
- ✅ Insufficient stock prevention

## Business Logic Validated

### Inventory Management
1. **FIFO (First In, First Out)**: Oldest batches are sold first
2. **Batch Tracking**: Each batch has unique batch number and expiry date
3. **Stock Deduction**: Inventory decreases when sales are made
4. **Stock Addition**: Inventory increases when purchases are made
5. **Low Stock Alerts**: Triggered when stock < reorder level
6. **Expiry Alerts**: Triggered 30 days before expiry
7. **Negative Stock Prevention**: Should not allow overselling

### Sales Management
1. **Invoice Generation**: Unique, sequential invoice numbers
2. **Tax Calculation**: Correct GST calculation per item
3. **Discount Application**: Discounts applied before tax
4. **Payment Modes**: Cash, Credit, Cheque, UPI
5. **Payment Status**: PAID, PENDING, PARTIAL
6. **Customer Ledger**: Debit/Credit entries for all transactions

### Customer Management
1. **Credit Limit**: Warns when customer exceeds credit limit
2. **Outstanding Balance**: Tracks pending payments
3. **Ledger Entries**: Complete transaction history
4. **Payment Tracking**: Multiple payment entries per sale

### Purchase Management
1. **Batch Creation**: New batches created on purchase
2. **Free Quantity**: Tracks bonus/free items
3. **Supplier Tracking**: Links purchases to suppliers
4. **Stock Addition**: Inventory updated on purchase

## Writing New Tests

### Unit Test Template

```javascript
const { initTestDatabase, cleanupTestDatabase, query, queryOne, execute, clearAllData } = require('../utils/test-db');

describe('Feature Name Tests', () => {
  beforeAll(async () => {
    await initTestDatabase();
  });

  afterAll(() => {
    cleanupTestDatabase();
  });

  beforeEach(() => {
    clearAllData();
  });

  test('should do something specific', () => {
    // Arrange: Set up test data
    const data = { /* test data */ };
    
    // Act: Perform the action
    const result = execute('INSERT INTO ...', [data]);
    
    // Assert: Verify the result
    expect(result).toBeTruthy();
  });
});
```

### Integration Test Template

```javascript
test('Complete workflow description', () => {
  // Step 1: Create prerequisites
  const productId = execute('INSERT INTO products ...');
  
  // Step 2: Perform main action
  const saleId = execute('INSERT INTO sales ...');
  
  // Step 3: Verify side effects
  const inventory = queryOne('SELECT * FROM inventory ...');
  expect(inventory.quantity).toBe(expectedValue);
  
  // Step 4: Verify final state
  const finalState = queryOne('SELECT * FROM ...');
  expect(finalState).toMatchObject({ /* expected state */ });
});
```

## Troubleshooting

### Tests Failing After Code Changes

1. **Check the error message**: Read what was expected vs. received
2. **Run specific test**: `npx jest path/to/failing-test.js`
3. **Check database state**: Tests use isolated in-memory database
4. **Verify test data**: Check `tests/fixtures/test-data.js`

### Coverage Not Meeting Thresholds

1. **View coverage report**: `start coverage/lcov-report/index.html`
2. **Identify uncovered lines**: Red/yellow highlighting shows gaps
3. **Add tests for uncovered code**: Focus on critical business logic

### Tests Running Slowly

1. **Run specific suites**: Use `npm run test:unit` instead of `npm test`
2. **Use watch mode**: `npm run test:watch` for development
3. **Parallelize tests**: Jest runs tests in parallel by default

## Best Practices

1. **Test Isolation**: Each test should be independent
2. **Clear Test Names**: Describe what is being tested
3. **Arrange-Act-Assert**: Structure tests clearly
4. **Test Edge Cases**: Not just happy paths
5. **Mock External Dependencies**: Use test database, not production
6. **Keep Tests Fast**: Unit tests should run in milliseconds
7. **Meaningful Assertions**: Test the right things

## Continuous Integration

### GitHub Actions (Future)

```yaml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: npm install
      - run: npm test
```

## Support

For questions or issues with tests:
1. Check this documentation
2. Review existing tests for examples
3. Check test output for specific error messages
4. Review the test utilities in `tests/utils/`

## Summary

This testing suite provides:
- ✅ **Automated validation** of all features
- ✅ **Confidence** that changes don't break existing functionality
- ✅ **Documentation** of how features should work
- ✅ **Regression prevention** through continuous testing
- ✅ **Business logic validation** without domain expertise

Run `npm test` regularly to ensure your application works correctly!
