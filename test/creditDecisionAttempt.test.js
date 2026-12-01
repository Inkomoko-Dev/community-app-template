const test = require('node:test');
const assert = require('node:assert/strict');
const loan = require('../app/scripts/modules/creditDecisionLoan');

function status(over) {
    return Object.assign({
        required: true, reviewStageOpen: true, verificationStatus: 'VERIFIED', requestStatus: 'NOT_SENT',
        decision: null, priorCompleted: null, errorMessage: null
    }, over || {});
}

test('only a CURRENT assessment is shown as the result; the state comes from the server when it says so', function () {
    assert.equal(loan.attemptState(null), 'NONE');
    assert.equal(loan.attemptState(status({required: false})), 'NONE');
    assert.equal(loan.attemptState(status({attemptState: 'CURRENT', requestStatus: 'DECIDED', decision: 'AUTO_APPROVE'})), 'CURRENT');
    assert.equal(loan.isCurrent(status({attemptState: 'CURRENT'})), true);
    assert.equal(loan.isCurrent(status({attemptState: 'NOT_SENT'})), false);
    // a payload without the field is read from the request status
    assert.equal(loan.attemptState(status({requestStatus: 'DECIDED', decision: 'AUTO_APPROVE'})), 'CURRENT');
    assert.equal(loan.attemptState(status({requestStatus: 'FAILED'})), 'FAILED');
    assert.equal(loan.attemptState(status()), 'NOT_SENT');
});

test('a reopened assessment says so and never presents the old result as current', function () {
    const reopened = status({attemptState: 'NOT_SENT', priorCompleted: {decision: 'AUTO_APPROVE'}});
    assert.equal(loan.isCurrent(reopened), false);
    assert.equal(loan.attemptNoticeKey(reopened), 'label.creditdecision.tab.notice.reopened');
    // a loan that was never sent says that instead
    assert.equal(loan.attemptNoticeKey(status({attemptState: 'NOT_SENT'})), 'label.creditdecision.tab.notice.notsent');
});

test('a held send says what is missing, and a held send after a decision keeps the completed one on record', function () {
    assert.equal(loan.attemptNoticeKey(status({attemptState: 'HELD'})), 'label.creditdecision.tab.notice.held');
    assert.equal(loan.attemptNoticeKey(status({attemptState: 'HELD_AFTER_DECISION', requestStatus: 'DECIDED'})),
        'label.creditdecision.tab.notice.heldafterdecision');
    assert.equal(loan.attemptNoticeKey(status({attemptState: 'FAILED', requestStatus: 'FAILED'})), 'label.creditdecision.tab.notice.failed');
});

test('a current assessment has no notice', function () {
    assert.equal(loan.attemptNoticeKey(status({attemptState: 'CURRENT', requestStatus: 'DECIDED', decision: 'AUTO_APPROVE'})), null);
    assert.equal(loan.attemptNoticeKey(status({attemptState: 'NONE', required: false})), null);
});

test('decisions stored under the old names read under the current ones', function () {
    assert.equal(loan.decisionName('NO-GO'), 'INELIGIBLE');
    assert.equal(loan.decisionName('GO'), 'AUTO_APPROVE');
    assert.equal(loan.decisionName('REVIEW'), 'IC_REVIEW_REQUIRED');
    assert.equal(loan.decisionName('no-go'), 'INELIGIBLE');
    assert.equal(loan.decisionName('INELIGIBLE'), 'INELIGIBLE');
    assert.equal(loan.decisionKey('NO-GO'), 'label.creditdecision.decision.INELIGIBLE');
    assert.equal(loan.decisionKey('GO'), 'label.creditdecision.decision.AUTO_APPROVE');
    assert.equal(loan.decisionKey('SOMETHING_ELSE'), 'label.creditdecision.decision.OTHER');
    assert.equal(loan.labelClass('NO-GO'), 'label-danger');
    assert.equal(loan.labelClass('REVIEW'), 'label-warning');
    assert.equal(loan.decisionKey(null), 'label.creditdecision.decision.OTHER');
});

test('rules are grouped by what they said, failures first, and empty groups are left out', function () {
    const rows = [
        {name: 'passA', status: 'PASSED', badge: 'label-success'},
        {name: 'failA', status: 'FAILED', badge: 'label-danger'},
        {name: 'failB', status: 'FAILED', badge: 'label-danger'},
        {name: 'deferA', status: 'DEFERRED', badge: 'label-warning'}
    ];
    const grouped = loan.groupRules(rows);
    assert.deepEqual(grouped.map(function (r) {
        return r.header ? 'header:' + r.status + ':' + r.count : r.name;
    }), ['header:FAILED:2', 'failA', 'failB', 'header:DEFERRED:1', 'deferA', 'header:PASSED:1', 'passA']);
    assert.deepEqual(loan.groupRules([]), []);
    assert.deepEqual(loan.groupRules(undefined), []);
});
