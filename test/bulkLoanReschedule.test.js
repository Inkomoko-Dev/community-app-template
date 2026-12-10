const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const register = () => ({ run() {} });
const mifosX = {
    ng: { application: { controller: register, filter: register }, services: { service: register } },
    models: { RepaymentFrequency: { bindTo() {} } }
};
const context = vm.createContext({
    mifosX,
    angular: {
        copy: structuredClone,
        extend: Object.assign,
        forEach: (items, fn) => Object.keys(items).forEach(key => fn(items[key], key)),
        isArray: Array.isArray,
        isObject: value => typeof value === 'object' && value !== null
    },
    _: {
        extend: Object.assign,
        some: (items, predicate) => items.some(predicate),
        uniq: items => [...new Set(items)],
        isEmpty: value => Object.keys(value).length === 0
    },
    window: { confirm: () => true }
});
for (const file of [
    'controllers/organization/BulkLoanRescheduleCreateController.js',
    'controllers/organization/BulkLoanRescheduleDetailController.js',
    'services/BulkReschedulePreviewHelper.js',
    'filters/DateFormat.js'
]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../app/scripts', file), 'utf8'), context);
}

const translate = { instant: key => key };
const previewHelper = new mifosX.services.BulkReschedulePreviewHelper();
const rows = [
    { status: 'FAILED', newTotalOutstanding: null, proposedOutstanding: 50 },
    { status: 'PREVIEW_MATCHED', newInterestRate: 0, newTotalOutstanding: 0, proposedOutstanding: 50 },
    { status: 'SKIPPED', resultReason: 'Already at the target rate' }
];

function createController(validationRules, offices = [
    { id: 1, name: 'Head office', isHeadOffice: true },
    { id: 2, name: 'Country office', headOffice: false, parentOfficeId: null },
    { id: 3, name: 'Branch', parentOfficeId: 2 }
]) {
    const scope = { $on() {} };
    const templateRequests = [];
    const payloads = [];
    const resourceFactory = {
        bulkLoanRescheduleTemplateResource: {
            get(params, success) {
                templateRequests.push(params.officeId);
                success({ filterOptions: { offices }, validationRules });
            }
        },
        bulkLoanRescheduleResource: {
            preview(payload, success) {
                payloads.push(payload);
                success({ executionId: 10 });
            }
        },
        bulkLoanRescheduleExecutionResource: {
            preview(params, success) {
                success({ pageItems: rows, totalElements: 288, totalMatched: 230, totalExcluded: 0, totalSkipped: 57, totalFailed: 1 });
            },
            get(params, success) { success({ status: 'PREVIEW' }); },
            approvers(params, success) { success([]); }
        }
    };

    mifosX.controllers.BulkLoanRescheduleCreateController(scope, resourceFactory, {}, (value, format) => {
        assert.equal(format, 'yyyy-MM-dd');
        return '2026-12-07';
    }, {}, translate, previewHelper);
    Object.assign(scope.formData.filters, { currentInterestRate: 10, interestMethod: 'FLAT' });
    Object.assign(scope.formData.reschedulingDetails, { rescheduleReasonId: 4, overdueChargeHandling: 'NONE' });
    return { scope, templateRequests, payloads };
}

test('requires an explicit non-root office before preview, including for a user with one accessible branch', () => {
    const { scope, templateRequests, payloads } = createController(undefined, [
        { id: 1, name: 'Head office', isHeadOffice: true },
        { id: 2, name: 'Country office', headOffice: false, parentOfficeId: null }
    ]);
    assert.deepEqual(Array.from(scope.officeOptions, office => office.id), [2]);
    assert.equal(scope.formData.filters.officeId, null);

    for (const officeId of [null, 1, 999]) {
        scope.formData.filters.officeId = officeId;
        scope.runPreview();
        assert.equal(scope.validation.officeId, true);
    }
    assert.equal(payloads.length, 0);

    scope.formData.filters.officeId = 2;
    scope.selectOffice();
    scope.runPreview();
    assert.deepEqual(templateRequests, [undefined, 2]);
    assert.equal(payloads[0].filters.officeId, 2);
    assert.equal(payloads[0].dateFormat, 'yyyy-MM-dd');
    assert.equal(payloads[0].reschedulingDetails.submittedOnDate, '2026-12-07');
});

test('passes only valid, distinct reviewed due-date override IDs to preview', () => {
    const { scope, payloads } = createController();
    scope.formData.filters.officeId = 2;
    for (const input of ['415781, wrong', '0', '9007199254740992', '1.5']) {
        scope.formData.filters.reviewedDueDateOverrideLoanIdsText = input;
        scope.runPreview();
        assert.equal(scope.validation.reviewedDueDateOverrideLoanIds, true);
    }
    assert.equal(payloads.length, 0);

    scope.formData.filters.reviewedDueDateOverrideLoanIdsText = '415781, 416866 415781';
    scope.runPreview();
    assert.deepEqual(Array.from(payloads[0].filters.reviewedDueDateOverrideLoanIds), [415781, 416866]);
});

test('shows the unfiltered preview aggregates even when execution details omit counts', () => {
    const { scope } = createController();
    scope.formData.filters.officeId = 2;
    scope.runPreview();

    assert.deepEqual({ ...scope.previewData.metrics }, { found: 288, affected: 230, excluded: 0, skipped: 57, failed: 1 });
    assert.equal(scope.previewQuery.total, 288);
});

test('enforces inclusive template rate bounds and accepts an empty optional rate', () => {
    const { scope, payloads } = createController({ newInterestRateMinValue: 5, newInterestRateMaxValue: 20 });
    scope.formData.filters.officeId = 2;
    for (const rate of [4.99, 20.01]) {
        scope.formData.newInterestRate = rate;
        scope.runPreview();
        assert.equal(scope.validation.newInterestRate, true);
    }

    scope.formData.newInterestRate = undefined;
    scope.rateForm = { $invalid: true };
    scope.runPreview();
    assert.equal(payloads.length, 0);

    scope.rateForm.$invalid = false;
    for (const rate of [5, 20, null]) {
        scope.formData.newInterestRate = rate;
        scope.runPreview();
    }
    assert.deepEqual(payloads.map(payload => payload.reschedulingDetails.newInterestRate), [5, 20, undefined]);
});

test('uses zero through 100 as the default range and sends a zero rate', () => {
    const { scope, payloads } = createController();
    scope.formData.filters.officeId = 2;
    for (const rate of [-1, 101, 0, 100]) {
        scope.formData.newInterestRate = rate;
        scope.runPreview();
    }
    assert.deepEqual(payloads.map(payload => payload.reschedulingDetails.newInterestRate), [0, 100]);
});

function detailController({
    rollbackAvailable = true, canApprove = true, totalSucceeded = 1, reviewedDueDateOverrideLoanIds,
    status = 'COMPLETED', recoveryAvailable = false
} = {}) {
    const scope = { $on() {} };
    const rollbacks = [];
    const resourceFactory = {
        bulkLoanRescheduleTemplateResource: {
            get(params, success) { success({ userPermissions: { canApprove } }); }
        },
        bulkLoanRescheduleExecutionResource: {
            get(params, success) { success({ status, rollbackAvailable, totalSucceeded, reviewedDueDateOverrideLoanIds, recoveryAvailable }); },
            audit(params, success) { success([]); },
            preview(params, success) { success({ pageItems: rows, totalSucceeded }); }
        },
        bulkLoanRescheduleCommandResource: {
            rollback(params, payload) { rollbacks.push(payload.rollbackReason); }
        }
    };
    mifosX.controllers.BulkLoanRescheduleDetailController(scope, resourceFactory, { executionId: 10 },
        {}, {}, '', {}, () => {}, translate, previewHelper);
    return { scope, rollbacks };
}

test('shows persisted reviewed override IDs to the checker and handles older runs', () => {
    const { scope: reviewedRun } = detailController({ reviewedDueDateOverrideLoanIds: [415781, 416866] });
    const { scope: olderRun } = detailController();
    assert.deepEqual(Array.from(reviewedRun.request.reviewedDueDateOverrideLoanIds), [415781, 416866]);
    assert.deepEqual(Array.from(olderRun.request.reviewedDueDateOverrideLoanIds), []);
});

test('offers Resume for retryable failures even when no rows are still pending', () => {
    const { scope: recoverable } = detailController({ status: 'PARTIAL_SUCCESS', recoveryAvailable: true });
    const { scope: permanentFailure } = detailController({ status: 'FAILED' });
    assert.equal(recoverable.canRecoverExecution(), true);
    assert.equal(permanentFailure.canRecoverExecution(), false);
});

test('offers rollback only for a run with successful updates when the API and permissions allow it', () => {
    for (const [options, available] of [
        [{}, true],
        [{ totalSucceeded: 0 }, false],
        [{ rollbackAvailable: false }, false],
        [{ canApprove: false }, false]
    ]) {
        const { scope, rollbacks } = detailController(options);
        assert.equal(scope.canRollbackExecution(), available);
        scope.decision.reason = '  Incorrect criteria  ';
        scope.rollbackExecution();
        assert.deepEqual(rollbacks, available ? ['Incorrect criteria'] : []);
    }
});

test('preserves unavailable and zero projected balances and shows the skip reason in both views', () => {
    const { scope: create } = createController();
    create.formData.filters.officeId = 2;
    create.runPreview();
    const { scope: detail } = detailController();
    for (const results of [create.previewData.loanResults, detail.request.loanResults]) {
        assert.equal(results[0].newTotalOutstanding, null);
        assert.equal(results[1].newInterestRate, 0);
        assert.equal(results[1].newTotalOutstanding, 0);
        assert.equal(results[2].resultStatus, 'SKIPPED');
        assert.equal(results[2].resultReason, 'Already at the target rate');
    }
});

test('formats API timestamps using the configured date-time format', () => {
    const format = mifosX.filters.DateFormat((date, pattern) => [date.getDate(), date.getHours(), date.getMinutes(), pattern],
        { getFromLocalStorage: () => 'dd MMMM yyyy' });
    const pattern = 'yyyy/MM/dd HH:mm:ss';
    assert.deepEqual(format('2026-12-07T15:42:00', pattern), [7, 15, 42, pattern]);
    assert.deepEqual(format([2026, 12, 7, 15, 42], pattern), [7, 15, 42, pattern]);
    assert.deepEqual(format('2026-12-07', pattern), [7, 0, 0, pattern]);
    assert.deepEqual(format([2026, 12, 7]), [7, 0, 0, 'dd MMMM yyyy']);
    assert.equal(format(null, pattern), '');
});
