(function (module) {
    mifosX.controllers = _.extend(module, {
        CreditDecisionOperationsController: function (scope, resourceFactory) {
            scope.section = 'operations';
            scope.metrics = null;
            scope.loading = false;
            scope.filter = {from: '', to: '', currency: '', productId: ''};
            scope.currencies = [];
            scope.products = [];

            resourceFactory.getApprovalMatrixEngineTemplateResource.get({}, function (data) {
                scope.currencies = data.currencyOptions || [];
            });
            resourceFactory.loanProductResource.getAllLoanProducts(function (products) {
                scope.products = products || [];
            });

            scope.distributions = [
                {id: 'cd-by-product', field: 'byProduct', title: 'label.creditdecision.operations.byproduct', column: 'label.creditdecision.operations.product'},
                {id: 'cd-by-risk', field: 'byRiskTier', title: 'label.creditdecision.operations.byrisk', column: 'label.creditdecision.operations.risktier'},
                {id: 'cd-dropoff', field: 'dropOffReasons', title: 'label.creditdecision.operations.dropoff', column: 'label.creditdecision.exceptions.col.reason'}
            ];

            // Turnaround is minutes or hours for people, not thousands of milliseconds.
            scope.duration = function (ms) {
                if (ms === null || ms === undefined) { return '-'; }
                if (ms < 1000) { return ms + ' ms'; }
                var seconds = Math.round(ms / 1000);
                if (seconds < 90) { return seconds + ' s'; }
                var minutes = Math.round(seconds / 60);
                if (minutes < 120) { return minutes + ' min'; }
                return (Math.round(minutes / 6) / 10) + ' h';
            };

            scope.load = function () {
                scope.loading = true;
                var params = {};
                if (scope.filter.from) { params.from = scope.filter.from; }
                if (scope.filter.to) { params.to = scope.filter.to; }
                if (scope.filter.currency) { params.currency = scope.filter.currency; }
                if (scope.filter.productId) { params.productId = scope.filter.productId; }
                resourceFactory.creditDecisionMetricsResource.get(params, function (data) {
                    scope.metrics = data;
                    scope.loading = false;
                }, function () {
                    scope.loading = false;
                });
            };

            scope.load();
        }
    });
    mifosX.ng.application.controller('CreditDecisionOperationsController',
        ['$scope', 'ResourceFactory', mifosX.controllers.CreditDecisionOperationsController]).run(function ($log) {
        $log.info('CreditDecisionOperationsController initialized');
    });
}(mifosX.controllers || {}));
