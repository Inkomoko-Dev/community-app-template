const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const mifosX = {
    ng: { application: { filter() { return { run() {} }; } } }
};
const context = vm.createContext({ mifosX, _: { extend: Object.assign, find: (items, predicate) => items.find(predicate) } });
vm.runInContext(read('app/scripts/models/RepaymentFrequency.js'), context);
vm.runInContext(read('app/scripts/filters/RepaymentFrequencyLabel.js'), context);

for (const view of ['createloanproduct', 'editloanproduct']) {
    for (const directory of ['app/views', 'static/html/views']) {
        test(directory + '/' + view + ' applies named presets from a child scope', () => {
            const template = read(directory + '/products/' + view + '.html');
            const select = template.match(/<select id="repaymentFrequencyPreset"[^>]*>/)[0];
            const model = select.match(/ng-model="([^"]+)"/)[1].split('.');
            const handler = select.match(/ng-change="([^"]+)"/)[1];
            const scope = { formData: { repaymentEvery: 1, repaymentFrequencyType: 2, numberOfRepayments: 12 } };
            mifosX.models.RepaymentFrequency.bindTo(scope);
            const child = Object.create(scope);
            for (const [code, interval] of [['QUARTERLY', 3], ['SEMI_ANNUAL', 6]]) {
                const target = model.slice(0, -1).reduce((state, key) => state[key], child);
                target[model[model.length - 1]] = code;
                vm.runInNewContext('with (child) { ' + handler + '; }', { child });
                assert.equal(scope.formData.repaymentEvery, interval);
                assert.equal(scope.formData.repaymentFrequencyType, 2);
                assert.equal(scope.formData.numberOfRepayments, 12 / interval);
                assert.match(scope.repaymentFrequencyTooltipKey, interval === 3 ? /quarterly$/ : /semiannual$/);
            }
        });
    }
}

test('frequency label tolerates absent schedule details while the loan loads', () => {
    const label = mifosX.filters.RepaymentFrequencyLabel();
    assert.equal(label(undefined, undefined), '');
    assert.equal(label(3, { id: 2, value: 'Months' }), 'Quarterly');
    assert.equal(label(6, 2), 'Semi-Annual');
    assert.equal(label(1, 2), 'Monthly');
});

test('loan product previews retain a custom frequency with a numeric unit', () => {
    assert.equal(mifosX.filters.RepaymentFrequencyLabel()(2, 1), '2 Weeks');
});
