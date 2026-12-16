(function (module) {
    mifosX.controllers = _.extend(module, {
        RepeatLoanPipelineController: function (scope, $rootScope, http, API_VERSION, resourceFactory, dateFilter) {

            var REPORT_NAME = 'Repeat Loan Pipeline Eligibility';
            var ALL = '-1';
            var SEPARATOR = '.';

            scope.multiFilters = [
                {variable: 'countryId', parameter: 'CountryIdSelectAll', label: 'Country'},
                {variable: 'locationId', parameter: 'locationIdSelectAll', label: 'Location'},
                {variable: 'strataId', parameter: 'strataIdSelectAll', label: 'Strata'},
                {variable: 'loanOfficerId', parameter: 'loanOfficerIdSelectAll', label: 'Loan Officer', dependsOnOffice: true},
                {variable: 'loanProductId', parameter: 'loanProductIdSelectAllWithoutCurrency', label: 'Loan Product'}
            ];

            scope.singleFilters = [
                {variable: 'regionId', parameter: 'regionIdSelectAll', label: 'Region', allowAll: true},
                {variable: 'latestLoanStatusId', parameter: 'latestLoanStatusSelectAll', label: 'Most Recent Loan Status', allowAll: true},
                {variable: 'paidOffBandId', parameter: 'paidOffBandSelectAll', label: 'Paid-Off Performance Band', allowAll: true},
                {variable: 'excludeActiveLoans', parameter: 'excludeActiveLoansSelect', label: 'Exclude Clients With Active Loans'},
                {variable: 'excludePendingApplications', parameter: 'excludePendingApplicationsSelect', label: 'Exclude Clients With Pending Applications'}
            ];

            scope.options = {};
            scope.toAdd = {};
            scope.officeOptions = [];
            scope.pageSize = 15;
            scope.pagination = {current: 1};
            scope.totalRecords = 0;
            scope.columns = [];
            scope.rows = [];
            scope.errors = [];
            scope.exporting = false;
            var latestRequest = 0;

            function emptyFilters() {
                var filters = {
                    officeId: scope.officeOptions.length ? scope.officeOptions[0].id : null,
                    regionId: ALL,
                    latestLoanStatusId: ALL,
                    paidOffBandId: ALL,
                    excludeActiveLoans: '1',
                    excludePendingApplications: '1',
                    minLoanCycle: '2',
                    startDate: new Date(2015, 0, 1),
                    endDate: new Date(),
                    selected: {}
                };
                _.each(scope.multiFilters, function (filter) {
                    filters.selected[filter.variable] = [];
                });
                return filters;
            }

            scope.filters = emptyFilters();
            var appliedFilters = null;

            function toOptions(data) {
                return _.map((data && data.data) || [], function (record) {
                    return {id: String(record.row[0]), name: record.row[1]};
                });
            }

            function loadOptions(filter, params, done) {
                resourceFactory.runReportsResource.getReport(angular.extend({reportSource: filter.parameter, parameterType: true}, params || {}), function (data) {
                    done(toOptions(data));
                });
            }

            function loadMultiOptions(filter) {
                var params = filter.dependsOnOffice ? {R_officeId: scope.filters.officeId} : {};
                loadOptions(filter, params, function (options) {
                    scope.options[filter.variable] = _.reject(options, function (option) {
                        return option.id === ALL;
                    });
                    var available = _.pluck(scope.options[filter.variable], 'id');
                    scope.filters.selected[filter.variable] = _.filter(scope.filters.selected[filter.variable], function (option) {
                        return _.contains(available, option.id);
                    });
                });
            }

            function loadSingleOptions(filter) {
                loadOptions(filter, {}, function (options) {
                    options = _.reject(options, function (option) {
                        return option.id === ALL;
                    });
                    if (filter.allowAll) {
                        options.unshift({id: ALL, name: 'All'});
                    }
                    scope.options[filter.variable] = options;
                });
            }

            function multiValue(filters, variable) {
                var ids = _.pluck(filters.selected[variable], 'id');
                return ids.length ? ids.join(SEPARATOR) : ALL;
            }

            function formatDate(value) {
                return value ? dateFilter(value, 'yyyy-MM-dd') : '';
            }

            scope.reportParameters = function () {
                var filters = appliedFilters || scope.filters;
                var params = {
                    reportSource: REPORT_NAME,
                    R_officeId: filters.officeId,
                    R_minLoanCycle: filters.minLoanCycle,
                    R_startDate: formatDate(filters.startDate),
                    R_endDate: formatDate(filters.endDate)
                };
                _.each(scope.singleFilters, function (filter) {
                    params['R_' + filter.variable] = filters[filter.variable];
                });
                _.each(scope.multiFilters, function (filter) {
                    params['R_' + filter.variable] = multiValue(filters, filter.variable);
                });
                return params;
            };

            function validationErrors(filters) {
                var errors = [];
                if (filters.officeId === null || filters.officeId === undefined || filters.officeId === '') {
                    errors.push('Office is required.');
                }
                if (!/^\d+$/.test(String(filters.minLoanCycle || ''))) {
                    errors.push('Minimum Completed Loan Cycle must be a whole number.');
                }
                if (!filters.startDate || !filters.endDate) {
                    errors.push('Pay-Off Date From and Pay-Off Date To are required.');
                } else if (formatDate(filters.startDate) > formatDate(filters.endDate)) {
                    errors.push('Pay-Off Date From must not be after Pay-Off Date To.');
                }
                return errors;
            }

            scope.fetchPage = function (pageNumber, includeCount) {
                scope.pagination.current = pageNumber;
                var payload = angular.extend(scope.reportParameters(), {
                    limit: scope.pageSize,
                    offset: (pageNumber - 1) * scope.pageSize,
                    includeCount: includeCount
                });
                var request = ++latestRequest;
                scope.loading = true;
                resourceFactory.runReportsResource.getReport(payload, function (data) {
                    if (request !== latestRequest) {
                        return;
                    }
                    scope.loading = false;
                    scope.columns = _.pluck((data && data.columnHeaders) || [], 'columnName');
                    scope.rows = _.pluck((data && data.data) || [], 'row');
                    if (includeCount && data && data.count !== undefined && data.count !== null) {
                        scope.totalRecords = data.count;
                    }
                }, function () {
                    if (request !== latestRequest) {
                        return;
                    }
                    scope.loading = false;
                    scope.rows = [];
                    scope.totalRecords = 0;
                });
            };

            scope.applyFilters = function () {
                scope.errors = validationErrors(scope.filters);
                if (scope.errors.length) {
                    return;
                }
                appliedFilters = angular.copy(scope.filters);
                scope.fetchPage(1, true);
            };

            scope.pageChanged = function (newPageNumber) {
                scope.fetchPage(newPageNumber, false);
            };

            scope.clearFilters = function () {
                scope.filters = emptyFilters();
                scope.officeChanged();
                scope.applyFilters();
            };

            scope.officeChanged = function () {
                _.each(_.where(scope.multiFilters, {dependsOnOffice: true}), loadMultiOptions);
            };

            scope.availableOptions = function (filter) {
                var selected = _.pluck(scope.filters.selected[filter.variable], 'id');
                return _.filter(scope.options[filter.variable] || [], function (option) {
                    return !_.contains(selected, option.id);
                });
            };

            scope.addOption = function (filter) {
                var option = _.findWhere(scope.options[filter.variable] || [], {id: scope.toAdd[filter.variable]});
                scope.toAdd[filter.variable] = null;
                if (option) {
                    scope.filters.selected[filter.variable].push(option);
                }
            };

            scope.removeOption = function (filter, option) {
                scope.filters.selected[filter.variable] = _.reject(scope.filters.selected[filter.variable], function (selected) {
                    return selected.id === option.id;
                });
            };

            scope.isLoanLink = function (index) {
                return scope.columns[index] === 'Most Recent Loan ID';
            };

            scope.download = function (format) {
                if (!appliedFilters) {
                    return;
                }
                scope.exporting = true;
                var url = $rootScope.hostUrl + API_VERSION + '/runreports/' + encodeURIComponent(REPORT_NAME);
                var params = scope.reportParameters();
                delete params.reportSource;
                params[format === 'csv' ? 'exportCSV' : 'exportXLSX'] = true;
                http.get(url, {responseType: 'blob', params: params})
                    .then(function (response) {
                        var blob = new Blob([response.data], {type: response.headers('Content-Type')});
                        var objectUrl = window.URL.createObjectURL(blob);
                        var link = document.createElement('a');
                        link.href = objectUrl;
                        link.download = 'repeat-loan-pipeline-' + dateFilter(new Date(), 'yyyy-MM-dd') + '.' + format;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        window.setTimeout(function () {
                            window.URL.revokeObjectURL(objectUrl);
                        }, 0);
                    })
                    .finally(function () {
                        scope.exporting = false;
                    });
            };

            scope.scrollto = function (id) {
                var element = document.getElementById(id);
                if (element) {
                    element.scrollIntoView(true);
                }
            };

            _.each(scope.singleFilters, loadSingleOptions);
            _.each(_.reject(scope.multiFilters, function (filter) {
                return filter.dependsOnOffice;
            }), loadMultiOptions);

            loadOptions({parameter: 'OfficeIdSelectOne'}, {}, function (options) {
                scope.officeOptions = options;
                if (options.length && !scope.filters.officeId) {
                    scope.filters.officeId = options[0].id;
                }
                scope.officeChanged();
                scope.applyFilters();
            });
        }
    });
    mifosX.ng.application.controller('RepeatLoanPipelineController', [
        '$scope', '$rootScope', '$http', 'API_VERSION', 'ResourceFactory', 'dateFilter',
        mifosX.controllers.RepeatLoanPipelineController
    ]).run(function ($log) {
        $log.info("RepeatLoanPipelineController initialized");
    });
}(mifosX.controllers || {}));
