(function (module) {
    mifosX.controllers = _.extend(module, {
        CreditDecisionLogController: function (scope, resourceFactory, $uibModal, $timeout, $http, $rootScope, API_VERSION, dateFilter) {
            var Log = window.CreditDecisionLog;
            var pending = null;
            var requestNo = 0;

            scope.section = 'log';
            scope.rows = [];
            scope.loaded = false;
            scope.loading = false;
            scope.failed = false;
            scope.exporting = false;
            scope.filter = Log.blank();
            scope.tabs = ['', 'AUTO_APPROVE', 'IC_REVIEW_REQUIRED', 'INELIGIBLE', 'HELD', 'AWAITING'];
            scope.modes = ['SHADOW', 'LIVE'];
            scope.assessmentStatuses = Log.ASSESSMENT_STATUSES;
            scope.sorts = Log.SORTS;
            scope.pageSizes = Log.PAGE_SIZES;
            scope.pageSize = 25;
            scope.page = 1;
            scope.totalPages = 1;
            scope.total = 0;
            scope.counts = {total: 0, autoApprove: 0, icReview: 0, ineligible: 0, held: 0, awaiting: 0};
            scope.profiles = [];
            scope.riskTiers = [];
            scope.modelVersions = [];
            scope.pageNumbers = [1];
            scope.range = Log.range(1, 25, 0);
            scope.showMore = false;

            resourceFactory.creditDecisionProfileResource.getAll(function (profiles) {
                scope.profiles = _.sortBy(profiles, function (p) {
                    return (p.name || '').toLowerCase();
                });
            });

            scope.tabCount = function (tab) {
                var c = scope.counts;
                return {'': c.total, 'AUTO_APPROVE': c.autoApprove, 'IC_REVIEW_REQUIRED': c.icReview, 'INELIGIBLE': c.ineligible, 'HELD': c.held, 'AWAITING': c.awaiting}[tab];
            };

            scope.decisionCode = function (decision) {
                return Log.normaliseDecision(decision);
            };

            scope.decisionLabelClass = function (decision) {
                var d = Log.normaliseDecision(decision);
                if (d === 'AUTO_APPROVE') {
                    return 'label-success';
                }
                if (d === 'IC_REVIEW_REQUIRED') {
                    return 'label-warning';
                }
                if (d === 'INELIGIBLE') {
                    return 'label-danger';
                }
                return 'label-default';
            };

            scope.assessmentLabelClass = function (status) {
                if (status === 'COMPLETED') {
                    return 'label-success';
                }
                if (status === 'INCOMPLETE') {
                    return 'label-warning';
                }
                if (status === 'FAILED') {
                    return 'label-danger';
                }
                return 'label-default';
            };

            function load(page) {
                var mine = ++requestNo;
                scope.loading = true;
                scope.failed = false;
                var query = Log.query(scope.filter, page || 1, scope.pageSize);
                resourceFactory.creditDecisionLogResource.get(query, function (result) {
                    if (mine !== requestNo) {
                        return;
                    }
                    scope.rows = result.content || [];
                    scope.total = result.total;
                    scope.page = result.page;
                    scope.pageSize = result.pageSize;
                    scope.totalPages = result.totalPages;
                    scope.counts = result.counts;
                    scope.riskTiers = result.riskTiers || [];
                    scope.modelVersions = result.modelVersions || [];
                    scope.pageNumbers = Log.pages(scope.page, scope.totalPages);
                    scope.range = Log.range(scope.page, scope.pageSize, scope.total);
                    scope.loaded = true;
                    scope.loading = false;
                }, function () {
                    if (mine === requestNo) {
                        scope.loading = false;
                        scope.failed = true;
                    }
                });
            }

            // any change to a filter goes back to the first page
            scope.refilter = function () {
                $timeout.cancel(pending);
                load(1);
            };

            // typing waits for a short pause before asking the server
            scope.typed = function () {
                $timeout.cancel(pending);
                pending = $timeout(function () {
                    load(1);
                }, 400);
            };

            scope.setOutcome = function (tab) {
                scope.filter.outcome = tab;
                scope.refilter();
            };

            scope.goTo = function (page) {
                if (page < 1 || page > scope.totalPages || page === scope.page) {
                    return;
                }
                load(page);
            };

            scope.setPageSize = function () {
                scope.refilter();
            };

            scope.clear = function () {
                scope.filter = Log.blank();
                scope.refilter();
            };

            scope.activeFilters = function () {
                return Log.activeCount(scope.filter);
            };

            scope.isFiltered = function () {
                return Log.isFiltered(scope.filter);
            };

            // the export is capped by the server at this many rows, whatever the page size
            scope.exportLimit = 5000;

            scope.exportExcel = function () {
                scope.exporting = true;
                var params = Log.query(scope.filter, 1, 100);
                delete params.page;
                delete params.pageSize;
                var url = $rootScope.hostUrl + API_VERSION + '/creditdecision/log/export';
                $http.get(url, {responseType: 'blob', params: params}).then(function (response) {
                    var blob = new Blob([response.data], {
                        type: response.headers('Content-Type') || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    });
                    var objectUrl = window.URL.createObjectURL(blob);
                    var link = document.createElement('a');
                    link.href = objectUrl;
                    link.download = 'credit-decision-log-' + dateFilter(new Date(), 'yyyy-MM-dd') + '.xlsx';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.setTimeout(function () {
                        window.URL.revokeObjectURL(objectUrl);
                    }, 0);
                }).finally(function () {
                    scope.exporting = false;
                });
            };

            scope.show = function (row) {
                $uibModal.open({
                    templateUrl: 'creditDecisionLogEntry.html',
                    size: 'lg',
                    controller: ['$scope', '$uibModalInstance', function ($scope, $uibModalInstance) {
                        $scope.row = row;
                        $scope.loading = true;
                        $scope.showRaw = false;
                        $scope.decisionCode = scope.decisionCode;
                        $scope.decisionLabelClass = scope.decisionLabelClass;
                        $scope.assessmentLabelClass = scope.assessmentLabelClass;

                        function parseLists(entry) {
                            $scope.failedRules = Log.parseRuleList(entry.failedRulesJson);
                            $scope.passedRules = Log.parseRuleList(entry.passedRulesJson);
                            $scope.notApplicableRules = Log.parseRuleList(entry.notApplicableRulesJson);
                            $scope.deferredRules = Log.parseRuleList(entry.deferredRulesJson);
                            $scope.failureReasons = Log.parseRuleList(entry.failureReasonsJson);
                            $scope.missingFields = Log.parseRuleList(entry.missingFieldsJson);
                        }

                        parseLists(row);
                        resourceFactory.creditDecisionLogEntryResource.get({logId: row.id}, function (full) {
                            $scope.row = full;
                            $scope.request = Log.prettify(full.requestJson);
                            $scope.reply = Log.prettify(full.replyJson);
                            parseLists(full);
                            $scope.loading = false;
                        }, function () {
                            $scope.loading = false;
                        });
                        $scope.close = function () {
                            $uibModalInstance.dismiss('cancel');
                        };
                    }]
                });
            };

            load(1);
        }
    });
    mifosX.ng.application.controller('CreditDecisionLogController', [
        '$scope', 'ResourceFactory', '$uibModal', '$timeout', '$http', '$rootScope', 'API_VERSION', 'dateFilter',
        mifosX.controllers.CreditDecisionLogController
    ]).run(function ($log) {
        $log.info('CreditDecisionLogController initialized');
    });
}(mifosX.controllers || {}));
