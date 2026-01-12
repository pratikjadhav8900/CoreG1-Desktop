module.exports = {
    testEnvironment: 'node',
    testMatch: [
        '**/tests/**/*.test.js',
        '!**/tests/e2e/**'
    ],
    collectCoverageFrom: [
        'main/**/*.js',
        '!main/main.js',
        '!main/preload.js'
    ],
    coverageThreshold: {
        global: {
            branches: 0,
            functions: 0,
            lines: 0,
            statements: 0
        }
    },
    coverageDirectory: 'coverage',
    verbose: true,
    testTimeout: 10000,
    setupFilesAfterEnv: ['<rootDir>/tests/setup.js']
};
