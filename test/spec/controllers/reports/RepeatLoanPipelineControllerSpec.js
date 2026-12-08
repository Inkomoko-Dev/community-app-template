describe("RepeatLoanPipelineController", function () {
    var calls, scope, http, resourceFactory, dateFilter;

    var OPTIONS = {
        OfficeIdSelectOne: [[1, 'Head Office'], [3, 'Kenya']],
        CountryIdSelectAll: [[-1, 'All'], [27, 'Kenya'], [68, 'Rwanda']],
        locationIdSelectAll: [[-1, 'All'], [530, 'Kakuma'], [-10, 'Not Assigned']],
        strataIdSelectAll: [[-1, 'All'], [341, 'Refugee'], [340, 'Host Community']],
        loanOfficerIdSelectAll: [[-1, 'All'], [808, 'Jane Officer'], [-10, 'Unassigned']],
        loanProductIdSelectAllWithoutCurrency: [[-1, 'All'], [1, 'Business Loan'], [16, 'Asset Loan']],
        regionIdSelectAll: [[-1, 'All'], [5, 'Nairobi']],
        latestLoanStatusSelectAll: [[-1, 'All'], [600, 'Closed Obligations Met'], [700, 'Overpaid']],
        paidOffBandSelectAll: [[-1, 'All'], ['ONTIME', 'ONTIME'], ['SLOW', 'SLOW']],
        excludeActiveLoansSelect: [[1, 'Yes'], [0, 'No']],
        excludePendingApplicationsSelect: [[1, 'Yes'], [0, 'No']]
    };

    function reportCalls() {
        return _.filter(calls, function (call) {
            return call.params.reportSource === 'Repeat Loan Pipeline Eligibility';
        });
    }

    function lastReport() {
        var list = reportCalls();
        return list[list.length - 1];
    }

    function select(variable, id) {
        scope.toAdd[variable] = id;
        scope.addOption(_.findWhere(scope.multiFilters, {variable: variable}));
    }

    beforeEach(function () {
        calls = [];
        scope = {};
        dateFilter = jasmine.createSpy('dateFilter').andCallFake(function (value) {
            if (!(value instanceof Date)) {
                return value;
            }
            var month = String(value.getMonth() + 1);
            var day = String(value.getDate());
            return value.getFullYear() + '-' + (month.length < 2 ? '0' + month : month) + '-' + (day.length < 2 ? '0' + day : day);
        });
        http = {
            get: jasmine.createSpy('http.get').andReturn({then: function () { return {finally: function () {}}; }})
        };
        resourceFactory = {
            runReportsResource: {
                getReport: jasmine.createSpy('getReport').andCallFake(function (params, success, failure) {
                    calls.push({params: params, success: success, failure: failure});
                    if (params.parameterType) {
                        success({data: _.map(OPTIONS[params.reportSource] || [], function (row) {
                            return {row: row};
                        })});
                    }
                })
            }
        };
        new mifosX.controllers.RepeatLoanPipelineController(scope, {hostUrl: 'https://cbs'}, http, '/fineract-provider/api/v1',
            resourceFactory, dateFilter);
    });

    it("runs the report once on open with every filter at its story default", function () {
        expect(reportCalls().length).toBe(1);
        var params = lastReport().params;
        expect(params.R_officeId).toBe('1');
        expect(params.R_countryId).toBe('-1');
        expect(params.R_locationId).toBe('-1');
        expect(params.R_strataId).toBe('-1');
        expect(params.R_loanOfficerId).toBe('-1');
        expect(params.R_loanProductId).toBe('-1');
        expect(params.R_regionId).toBe('-1');
        expect(params.R_latestLoanStatusId).toBe('-1');
        expect(params.R_paidOffBandId).toBe('-1');
        expect(params.R_excludeActiveLoans).toBe('1');
        expect(params.R_excludePendingApplications).toBe('1');
        expect(params.R_minLoanCycle).toBe('2');
        expect(params.R_startDate).toBe('2015-01-01');
        expect(params.limit).toBe(15);
        expect(params.offset).toBe(0);
        expect(params.includeCount).toBe(true);
    });

    it("sends several selections per filter as a dot-separated list", function () {
        select('countryId', '27');
        select('countryId', '68');
        select('locationId', '530');
        select('locationId', '-10');
        select('strataId', '341');
        select('loanOfficerId', '-10');
        select('loanOfficerId', '808');
        select('loanProductId', '16');
        select('loanProductId', '1');
        scope.applyFilters();

        var params = lastReport().params;
        expect(params.R_countryId).toBe('27.68');
        expect(params.R_locationId).toBe('530.-10');
        expect(params.R_strataId).toBe('341');
        expect(params.R_loanOfficerId).toBe('-10.808');
        expect(params.R_loanProductId).toBe('16.1');
    });

    it("keeps All out of the multi-select lists and hides values already chosen", function () {
        var country = _.findWhere(scope.multiFilters, {variable: 'countryId'});
        expect(_.pluck(scope.options.countryId, 'id')).toEqual(['27', '68']);
        select('countryId', '27');
        expect(_.pluck(scope.availableOptions(country), 'id')).toEqual(['68']);
        scope.removeOption(country, {id: '27'});
        scope.applyFilters();
        expect(lastReport().params.R_countryId).toBe('-1');
    });

    it("does not run the report while filters are being chosen, only on Apply Filters", function () {
        var before = reportCalls().length;
        select('countryId', '27');
        scope.filters.paidOffBandId = 'SLOW';
        expect(reportCalls().length).toBe(before);
        scope.applyFilters();
        expect(reportCalls().length).toBe(before + 1);
        expect(lastReport().params.R_paidOffBandId).toBe('SLOW');
    });

    it("pages with the filters that were applied, not ones picked since", function () {
        select('countryId', '27');
        scope.applyFilters();
        select('countryId', '68');
        scope.pageChanged(3);

        var params = lastReport().params;
        expect(params.R_countryId).toBe('27');
        expect(params.offset).toBe(30);
        expect(params.includeCount).toBe(false);
    });

    it("refuses to run with an invalid cycle or a reversed pay-off date range", function () {
        var before = reportCalls().length;
        scope.filters.minLoanCycle = '2.5';
        scope.applyFilters();
        expect(scope.errors).toContain('Minimum Completed Loan Cycle must be a whole number.');

        scope.filters.minLoanCycle = '3';
        scope.filters.startDate = new Date(2026, 5, 1);
        scope.filters.endDate = new Date(2026, 0, 1);
        scope.applyFilters();
        expect(scope.errors).toContain('Pay-Off Date From must not be after Pay-Off Date To.');
        expect(reportCalls().length).toBe(before);
    });

    it("ignores a slow earlier response that arrives after a newer one", function () {
        var stale = lastReport();
        scope.applyFilters();
        var latest = lastReport();
        latest.success({columnHeaders: [{columnName: 'Client UUID'}], data: [{row: ['579308']}], count: 1});
        stale.success({columnHeaders: [{columnName: 'Client UUID'}], data: [{row: ['1']}, {row: ['2']}], count: 1319});

        expect(scope.totalRecords).toBe(1);
        expect(scope.rows).toEqual([['579308']]);
    });

    it("exports with the same applied filters as the screen", function () {
        select('loanProductId', '1');
        select('loanProductId', '16');
        scope.applyFilters();
        select('loanProductId', '3');
        scope.download('csv');

        var request = http.get.mostRecentCall.args;
        expect(request[0]).toBe('https://cbs/fineract-provider/api/v1/runreports/Repeat%20Loan%20Pipeline%20Eligibility');
        expect(request[1].params.R_loanProductId).toBe('1.16');
        expect(request[1].params.exportCSV).toBe(true);
        expect(request[1].params.reportSource).toBeUndefined();
    });

    it("reloads loan officers for the chosen office and drops officers no longer offered", function () {
        select('loanOfficerId', '808');
        OPTIONS.loanOfficerIdSelectAll = [[-1, 'All'], [-10, 'Unassigned']];
        scope.filters.officeId = '3';
        scope.officeChanged();

        var officerCall = _.last(_.filter(calls, function (call) {
            return call.params.reportSource === 'loanOfficerIdSelectAll';
        }));
        expect(officerCall.params.R_officeId).toBe('3');
        expect(scope.filters.selected.loanOfficerId).toEqual([]);
        OPTIONS.loanOfficerIdSelectAll = [[-1, 'All'], [808, 'Jane Officer'], [-10, 'Unassigned']];
    });
});
