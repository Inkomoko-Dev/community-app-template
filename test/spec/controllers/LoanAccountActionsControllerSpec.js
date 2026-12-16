describe("LoanAccountActionsController", function () {
    var scope, resourceFactory, location, routeParams, savedParams, savedPayload;

    function dateFilter(value) {
        if (value instanceof Date) {
            return "14 January 2026";
        }
        return value;
    }

    function createController(chargeData, action, templateFake) {
        scope = {
            $watch: jasmine.createSpy("$watch"),
            $watchGroup: jasmine.createSpy("$watchGroup"),
            optlang: {
                code: "en"
            },
            df: "dd MMMM yyyy",
            tf: "HH:mm"
        };
        routeParams = {
            id: 413468,
            action: action || "waivecharge",
            chargeId: 1
        };
        savedParams = null;
        savedPayload = null;
        resourceFactory = {
            LoanAccountResource: {
                getLoanAccountDetails: jasmine.createSpy("LoanAccountResource.getLoanAccountDetails").andCallFake(function (params, callback) {
                    callback({
                        currency: { code: "SSP" },
                        loanProductId: 20,
                        clientId: 10
                    });
                }),
                get: jasmine.createSpy("LoanAccountResource.get").andCallFake(function (params, callback) {
                    callback(chargeData || {
                        penalty: true,
                        paid: false,
                        waived: true,
                        amountOutstanding: 537400,
                        chargeTimeType: { value: "Specified due date" }
                    });
                }),
                save: jasmine.createSpy("LoanAccountResource.save").andCallFake(function (params, payload, callback) {
                    savedParams = params;
                    savedPayload = payload;
                    callback({ loanId: 413468 });
                })
            },
            loanTrxnsTemplateResource: {
                get: templateFake ? jasmine.createSpy("loanTrxnsTemplateResource.get").andCallFake(templateFake)
                    : jasmine.createSpy("loanTrxnsTemplateResource.get")
            },
            entityDatatableChecksResource: {
                getAll: jasmine.createSpy("entityDatatableChecksResource.getAll")
            },
            DataTablesResource: {
                getTableDetails: jasmine.createSpy("DataTablesResource.getTableDetails")
            },
            loanTemplateResource: {
                get: jasmine.createSpy("loanTemplateResource.get")
            },
            clientOtherInfoResource: {
                getAll: jasmine.createSpy("clientOtherInfoResource.getAll")
            }
        };
        location = jasmine.createSpyObj("location", ["path"]);

        new mifosX.controllers.LoanAccountActionsController(scope, {}, resourceFactory, location, routeParams, dateFilter);
    }

    it("sets up residual penalty waiver with expected residual amount, mandatory reason and permission", function () {
        createController({
            penalty: true,
            paid: false,
            waived: true,
            amountOutstanding: 537400,
            chargeTimeType: { value: "Specified due date" }
        });

        expect(scope.title).toBe("label.heading.waiveloancharge");
        expect(scope.showExpectedResidualAmount).toBe(true);
        expect(scope.formData.expectedResidualAmount).toBe(537400);
        expect(scope.showNoteField).toBe(true);
        expect(scope.noteFieldMandatory).toBe(true);
        expect(scope.taskPermissionName).toBe("WAIVE_LOANCHARGE");
    });

    it("posts residual penalty waiver through the existing waive command with reason and expected residual amount", function () {
        createController({
            penalty: true,
            paid: false,
            waived: true,
            amountOutstanding: 537400,
            chargeTimeType: { value: "Specified due date" }
        });

        scope.formData.note = "Finance approved residual penalty correction";
        scope.submit();

        expect(savedParams).toEqual({
            loanId: 413468,
            resourceType: "charges",
            chargeId: 1,
            command: "waive"
        });
        expect(savedPayload.expectedResidualAmount).toBe(537400);
        expect(savedPayload.reason).toBe("Finance approved residual penalty correction");
        expect(savedPayload.note).toBe("Finance approved residual penalty correction");
        expect(savedPayload.locale).toBe("en");
        expect(savedPayload.dateFormat).toBe("dd MMMM yyyy");
    });

    function payOffQuote(params, callback) {
        if (params.transactionDate === "11 September 2026") {
            callback({ date: [2026, 9, 11], amount: 1018548.39, futureInterestCancelled: 231451.61, paymentTypeOptions: [{ id: 1 }] });
            return;
        }
        callback({ date: [2026, 9, 14], amount: 1020161.29, futureInterestCancelled: 229838.71, paymentTypeOptions: [{ id: 1 }] });
    }

    function transactionDateWatcher() {
        var calls = scope.$watch.calls;
        for (var i = 0; i < calls.length; i++) {
            if (calls[i].args[0] === "formData.transactionDate") {
                return calls[i].args[1];
            }
        }
        throw new Error("no formData.transactionDate watcher");
    }

    it("re-quotes a pay off as at the back-dated date the user picks", function () {
        createController(null, "payoff", payOffQuote);
        scope.formData.paymentTypeId = 7;

        scope.formData.transactionDate = "11 September 2026";
        transactionDateWatcher()();

        var lastParams = resourceFactory.loanTrxnsTemplateResource.get.mostRecentCall.args[0];
        expect(lastParams.command).toBe("payoff");
        expect(lastParams.transactionDate).toBe("11 September 2026");
        expect(lastParams.dateFormat).toBe("dd MMMM yyyy");
        expect(lastParams.locale).toBe("en");
        expect(scope.formData.transactionAmount).toBe(1018548.39);
        expect(scope.futureInterestCancelled).toBe(231451.61);
        expect(scope.formData.paymentTypeId).toBe(7);
    });

    it("does not re-quote a pay off when the date has not changed", function () {
        createController(null, "payoff", payOffQuote);
        var callsAfterOpening = resourceFactory.loanTrxnsTemplateResource.get.calls.length;

        transactionDateWatcher()();

        expect(resourceFactory.loanTrxnsTemplateResource.get.calls.length).toBe(callsAfterOpening);
        expect(scope.formData.transactionAmount).toBe(1020161.29);
    });
});
