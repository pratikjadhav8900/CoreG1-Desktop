// Test setup file
// This runs before all tests

// Suppress console warnings during tests
global.console = {
    ...console,
    warn: jest.fn(),
    error: jest.fn(),
};

// Set test environment variables
process.env.NODE_ENV = 'test';
