(function (module) {
    mifosX.controllers = _.extend(module, {
        EditLoanAccAppController: function (scope, routeParams, resourceFactory, location, dateFilter, uiConfigService, timeout) {
            function loanOrProductSetting(loanValue, productValue) {
                if (loanValue === undefined || loanValue === null || String(loanValue).trim() === '') {
                    return productValue;
                }
                return loanValue;
            }

            function blankTrancheValue(value) {
                if (value === undefined || value === null || String(value).trim() === '') {
                    return null;
                }
                return value;
            }

            function prepareTrancheOverrides(formData) {
                scope.multiDisburseLoan = scope.productAllowsMultiDisburse === true && formData.multiDisburseLoan === true;
                formData.multiDisburseLoan = scope.multiDisburseLoan;
                if (!scope.multiDisburseLoan) {
                    formData.disbursementData = [];
                    formData.firstInstallmentPrincipal = null;
                    formData.firstInstallmentAsPercentage = null;
                    formData.tranchePrincipalPercentages = null;
                    formData.previousTrancheRepaidPercentage = null;
                    formData.previousTrancheThresholdAsPercentage = null;
                    formData.maxOutstandingLoanBalance = null;
                    delete formData.firstTrancheAmount;
                    delete formData.firstTrancheAsPercentage;
                    return;
                }
                formData.maxOutstandingLoanBalance = null;
                formData.firstInstallmentPrincipal = blankTrancheValue(formData.firstInstallmentPrincipal);
                formData.firstInstallmentAsPercentage = formData.firstInstallmentPrincipal === null ? null : formData.firstInstallmentAsPercentage === true;
                formData.tranchePrincipalPercentages = null;
                formData.previousTrancheRepaidPercentage = blankTrancheValue(formData.previousTrancheRepaidPercentage);
                delete formData.previousTrancheThresholdAsPercentage;
                delete formData.firstTrancheAmount;
                delete formData.firstTrancheAsPercentage;
                if (formData.disbursementData) {
                    var row;
                    for (row = 0; row < formData.disbursementData.length; row++) {
                        formData.disbursementData[row].principalAsPercentage = formData.disbursementData[row].principalAsPercentage === true;
                        if (!formData.disbursementData[row].principalAsPercentage) {
                            formData.disbursementData[row].principalPercentage = null;
                        } else {
                            formData.disbursementData[row].principalPercentage = blankTrancheValue(
                                formData.disbursementData[row].principalPercentage);
                        }
                        if (row === 0) {
                            formData.disbursementData[row].previousTrancheRepaidMinimum = null;
                            formData.disbursementData[row].previousTrancheRepaidAsPercentage = null;
                        } else {
                            formData.disbursementData[row].previousTrancheRepaidAsPercentage = formData.disbursementData[row].previousTrancheRepaidAsPercentage === true;
                            formData.disbursementData[row].previousTrancheRepaidMinimum = blankTrancheValue(
                                formData.disbursementData[row].previousTrancheRepaidMinimum);
                        }
                    }
                }
            }

            function trancheDecimalPlaces() {
                if (scope.loanaccountinfo && scope.loanaccountinfo.currency && scope.loanaccountinfo.currency.decimalPlaces !== undefined && scope.loanaccountinfo.currency.decimalPlaces !== null) {
                    return scope.loanaccountinfo.currency.decimalPlaces;
                }
                return 2;
            }

            function roundTrancheMoney(value, factor) {
                return Math.round(value * factor) / factor;
            }

            scope.applyFirstTrancheAndRemainder = function () {
                if (!scope.multiDisburseLoan || !scope.formData || !scope.formData.disbursementData || !scope.formData.disbursementData.length) {
                    return;
                }
                var principal = Number(String(scope.formData.principal == null ? '' : scope.formData.principal).replace(/,/g, ''));
                if (!isFinite(principal)) {
                    return;
                }
                var factor = Math.pow(10, trancheDecimalPlaces());
                var rows = scope.formData.disbursementData;
                var first;
                if (scope.formData.firstTrancheAsPercentage === true) {
                    var pct = Number(scope.formData.firstTrancheAmount);
                    if (!isFinite(pct) || pct <= 0 || pct > 100) {
                        return;
                    }
                    first = roundTrancheMoney(principal * pct / 100, factor);
                    rows[0].principalAsPercentage = true;
                    rows[0].principalPercentage = scope.formData.firstTrancheAmount;
                } else {
                    first = Number(String(scope.formData.firstTrancheAmount == null ? '' : scope.formData.firstTrancheAmount).replace(/,/g, ''));
                    if (!isFinite(first) || first < 0) {
                        return;
                    }
                    if (first > principal) {
                        first = principal;
                    }
                    first = roundTrancheMoney(first, factor);
                    rows[0].principalAsPercentage = false;
                    rows[0].principalPercentage = null;
                }
                if (rows[0].actualDisbursementDate) {
                    first = Number(String(rows[0].principal == null ? 0 : rows[0].principal).replace(/,/g, ''));
                } else {
                    rows[0].principal = first;
                }
                var rest = rows.length - 1;
                if (rest <= 0) {
                    return;
                }
                var remaining = roundTrancheMoney(principal - first, factor);
                if (remaining < 0) {
                    remaining = 0;
                }
                var share = roundTrancheMoney(remaining / rest, factor);
                var allocated = 0;
                var i;
                for (i = 1; i < rows.length; i++) {
                    if (rows[i].actualDisbursementDate) {
                        allocated = roundTrancheMoney(allocated + Number(String(rows[i].principal == null ? 0 : rows[i].principal).replace(/,/g, '')), factor);
                        continue;
                    }
                    var amount = i === rows.length - 1 ? roundTrancheMoney(remaining - allocated, factor) : share;
                    if (amount < 0) {
                        amount = 0;
                    }
                    rows[i].principalAsPercentage = false;
                    rows[i].principalPercentage = null;
                    rows[i].principal = amount;
                    allocated = roundTrancheMoney(allocated + amount, factor);
                }
            };

            scope.syncTranchePercentageAmounts = function () {
                scope.applyFirstTrancheAndRemainder();
            };

            scope.onTrancheRowChanged = function (index) {
                if (index !== 0 || !scope.formData.disbursementData || !scope.formData.disbursementData.length) {
                    return;
                }
                var row = scope.formData.disbursementData[0];
                scope.formData.firstTrancheAsPercentage = row.principalAsPercentage === true;
                scope.formData.firstTrancheAmount = row.principalAsPercentage === true ? row.principalPercentage : row.principal;
                scope.applyFirstTrancheAndRemainder();
            };

            scope.onLoanMultiDisburseChanged = function () {
                scope.multiDisburseLoan = scope.productAllowsMultiDisburse === true && scope.formData.multiDisburseLoan === true;
                if (!scope.multiDisburseLoan) {
                    scope.formData.disbursementData = [];
                    scope.formData.firstTrancheAmount = null;
                    scope.formData.firstTrancheAsPercentage = false;
                    scope.formData.firstInstallmentPrincipal = null;
                    scope.formData.firstInstallmentAsPercentage = false;
                    return;
                }
                scope.seedMinimumTranches();
            };

            scope.seedMinimumTranches = function () {
                var product = (scope.loanaccountinfo && scope.loanaccountinfo.product) || {};
                if (!scope.formData.disbursementData) {
                    scope.formData.disbursementData = [];
                }
                if (scope.formData.disbursementData.length === 0) {
                    scope.formData.firstTrancheAsPercentage = product.firstTrancheAsPercentage === true;
                    scope.formData.firstTrancheAmount = product.firstTrancheAmount;
                    var minimum = parseInt(product.minTrancheCount, 10);
                    if (!isFinite(minimum) || minimum < 1) {
                        minimum = 1;
                    }
                    var maximum = parseInt(product.maxTrancheCount, 10);
                    if (isFinite(maximum) && maximum > 0 && minimum > maximum) {
                        minimum = maximum;
                    }
                    var i;
                    for (i = 0; i < minimum; i++) {
                        var row = {principalAsPercentage: false};
                        if (i > 0) {
                            row.previousTrancheRepaidAsPercentage = false;
                        }
                        scope.formData.disbursementData.push(row);
                    }
                    scope.applyFirstTrancheAndRemainder();
                    return;
                }
                var firstRow = scope.formData.disbursementData[0];
                scope.formData.firstTrancheAsPercentage = firstRow.principalAsPercentage === true;
                scope.formData.firstTrancheAmount = firstRow.principalAsPercentage === true ? firstRow.principalPercentage : firstRow.principal;
            };

            scope.previewRepayment = false;
            scope.formData = {};
            scope.chargeFormData = {}; //For charges
            scope.collateralFormData = {}; //For collaterals
            scope.collaterals = [];
            scope.restrictDate = new Date();
            scope.date = {};
            scope.rateFlag = false;
            scope.interestRateChart = {}

            scope.toVendorClients = []
            scope.toVendorAccounts = [];
            scope.vendorSavingsAccountOptions = [];

            resourceFactory.loanResource.get({loanId: routeParams.id, template: true, associations: 'charges,collateral,meeting,multiDisburseDetails'}, function (data) {
                scope.loanaccountinfo = data;

                // Get full loan details to retrieve thirdPartyDisbursementProvider value
                resourceFactory.loanResource.get({loanId: routeParams.id, associations: 'charges,collateral,meeting,multiDisburseDetails',staffInSelectedOfficeOnly:true}, function (fullData) {
                    if (fullData.thirdPartyDisbursementProvider) {
                        scope.loanaccountinfo.thirdPartyDisbursementProvider = fullData.thirdPartyDisbursementProvider;
                    }
                });

                if (scope.loanaccountinfo.collateral) {
                    for (var i in scope.loanaccountinfo.collateral) {
                        scope.collaterals.push({collateralId: scope.loanaccountinfo.collateral[i].clientCollateralId, id: scope.loanaccountinfo.collateral[i].id, quantity: scope.loanaccountinfo.collateral[i].quantity,
                            total: scope.loanaccountinfo.collateral[i].total, totalCollateral: scope.loanaccountinfo.collateral[i].totalCollateral});
                    }
                }

                resourceFactory.loanResource.get({resourceType: 'template', templateType: 'collateral', productId: data.loanProductId, fields: 'id,loanCollateralOptions'}, function (data) {
                    scope.collateralOptions = data.loanCollateralOptions || [];
                });

                if (data.clientId) {
                    scope.clientId = data.clientId;
                    scope.clientName = data.clientName;
                    scope.formData.clientId = scope.clientId;
                }

                if (data.group) {
                    scope.groupId = data.group.id;
                    scope.groupName = data.group.name;
                    scope.formData.groupId = scope.groupId;
                }

                if (scope.clientId && scope.groupId) {
                    scope.templateType = 'jlg';
                }
                else if (scope.groupId) {
                    scope.templateType = 'group';
                }
                else if (scope.clientId) {
                    scope.templateType = 'individual';
                }

                scope.formData.loanOfficerId = data.loanOfficerId;
                scope.formData.loanPurposeId = data.loanPurposeId;
                scope.formData.externalId = data.externalId;
                scope.formData.department = data.department.id
                scope.formData.description = data.description
                scope.formData.kivaId = data.kivaId

                // Set third-party disbursement provider flags and value
                scope.enableThirdPartyDisbursement = !!scope.loanaccountinfo.enableThirdPartyDisbursement;
                scope.thirdPartyDisbursementProviderOptions = scope.loanaccountinfo.thirdPartyDisbursementProviderOptions || [];
                if (scope.loanaccountinfo.thirdPartyDisbursementProvider) {
                    scope.formData.thirdPartyDisbursementProvider = scope.loanaccountinfo.thirdPartyDisbursementProvider;
                }

                //update collaterals
                resourceFactory.clientcollateralTemplateResource.getAllCollaterals({clientId: scope.clientId}, function(data) {
                    scope.collateralsData = data;
                    if (scope.loanaccountinfo.collateral) {
                        for (var i in scope.loanaccountinfo.collateral) {
                        scope.collateralAddedDataArray.push(scope.collateralsData.filter((collateral) => collateral.collateralId == scope.loanaccountinfo.collateral[i].clientCollateralId)[0]);
                            scope.collateralsData = scope.collateralsData.filter((x) => x.collateralId !== scope.loanaccountinfo.collateral[i].clientCollateralId);
                        }
                    }
                });


                scope.previewClientLoanAccInfo();
                scope.ratesEnabled= scope.loanaccountinfo.isRatesEnabled;

            });

            scope.loanProductChange = function (loanProductId) {
                if (scope.selectedProductId != null && loanProductId == scope.selectedProductId) {
                    return;
                }
                if (scope.selectedProductId != null) {
                    var proceed = confirm("Changing the product replaces this application's terms, charges, and repayment settings with the new product's defaults. The application is updated only when you click Save. Continue?");
                    if (!proceed) {
                        var previousProductId = scope.selectedProductId;
                        timeout(function () {
                            scope.formData.productId = previousProductId;
                        });
                        return;
                    }
                }

                var inparams = { resourceType: 'template', productId: loanProductId, templateType: scope.templateType };
                if (scope.clientId) {
                    inparams.clientId = scope.clientId;
                }
                if (scope.groupId) {
                    inparams.groupId = scope.groupId;
                }

                var existing = scope.loanaccountinfo || {};
                scope.selectedProductId = loanProductId;
                resourceFactory.loanResource.get(inparams, function (data) {
                    // The product template is a new-application skeleton: status, id, and timeline are empty.
                    // Replacing the loaded application with it makes Save throw before the update is sent.
                    data.id = existing.id;
                    data.accountNo = existing.accountNo;
                    data.status = existing.status;
                    data.subStatus = existing.subStatus;
                    data.timeline = existing.timeline;
                    if (!data.department && existing.department) {
                        data.department = existing.department;
                    }
                    scope.loanaccountinfo = data;

                    // Update third-party disbursement related values when product changes
                    scope.enableThirdPartyDisbursement = !!scope.loanaccountinfo.enableThirdPartyDisbursement;
                    scope.thirdPartyDisbursementProviderOptions = scope.loanaccountinfo.thirdPartyDisbursementProviderOptions || [];
                    if (!scope.enableThirdPartyDisbursement) {
                        scope.formData.thirdPartyDisbursementProvider = null;
                    }

                    scope.previewClientLoanAccInfo();
                });

                resourceFactory.loanResource.get({resourceType: 'template', templateType: 'collateral', productId: loanProductId, fields: 'id,loanCollateralOptions'}, function (data) {
                    scope.collateralOptions = data.loanCollateralOptions || [];
                });
            }

            scope.collateralAddedDataArray = [];

            scope.addCollateral = function () {
                if (scope.collateralFormData.collateralId == undefined || scope.collateralFormData.collateralId == null) {
                    scope.collateralRequired = true;
                    return;
                }
                if (scope.collateralFormData.quantity == undefined || scope.collateralFormData.quantity == null) {
                    scope.qtyRequired = true;
                    return;
                }
                scope.collateralRequired = false;
                scope.qtyRequired = false;
                scope.collateralAddedDataArray.push(scope.collateralsData.filter((collateral) => scope.collateralFormData.collateralId == collateral.collateralId)[0]);
                scope.collateralsData = scope.collateralsData.filter((collateral) => scope.collateralFormData.collateralId != collateral.collateralId);
                scope.collaterals.push({collateralId: scope.collateralFormData.collateralId, quantity: scope.collateralFormData.quantity, total: scope.collateralFormData.total, totalCollateral: scope.collateralFormData.totalCollateral});
                scope.collateralFormData.quantity = undefined;
                scope.collateralFormData.total = undefined;
                scope.collateralFormData.totalCollateral = undefined;
            };

            scope.updateValues = function() {
                scope.collateralObject = scope.collateralsData.filter((collateral) => collateral.collateralId == scope.collateralFormData.collateralId)[0];
                if (scope.collateralObject != undefined) {
                    scope.collateralFormData.total = scope.collateralFormData.quantity * scope.collateralObject.basePrice;
                    scope.collateralFormData.totalCollateral = scope.collateralFormData.total * scope.collateralObject.pctToBase / 100.0;
                }
            }

            scope.deleteCollateral = function (index) {
                scope.collateralId = scope.collaterals[index].collateralId;
                scope.collateralObject = scope.collateralAddedDataArray.filter((collateral) => collateral.collateralId == scope.collateralId)[0];
                scope.collateralsData.push(scope.collateralObject);
                scope.collaterals.splice(index, 1);
            };

            scope.previewClientLoanAccInfo = function () {
                scope.previewRepayment = false;
                for (var i in scope.loanaccountinfo.charges) {
                    if (scope.loanaccountinfo.charges[i].dueDate) {
                        if(scope.loanaccountinfo.charges[i].chargeTimeType.value == "Disbursement" ||
                            scope.loanaccountinfo.charges[i].chargeTimeType.value == "Tranche Disbursement"){
                            scope.loanaccountinfo.charges[i].dueDate = null;
                        }else{
                            scope.loanaccountinfo.charges[i].dueDate = new Date(scope.loanaccountinfo.charges[i].dueDate);
                        }

                    }
                }


                scope.charges = scope.loanaccountinfo.charges || [];
                scope.formData.disbursementData = scope.loanaccountinfo.disbursementDetails || [];
                var timeline = scope.loanaccountinfo.timeline || {};
                if (scope.formData.disbursementData.length > 0) {
                    for (var i in scope.formData.disbursementData) {
                        scope.formData.disbursementData[i].expectedDisbursementDate = new Date(scope.formData.disbursementData[i].expectedDisbursementDate);
                    }
                }
                if (timeline.applicationDate) {
                    scope.formData.applicationDate = new Date(timeline.applicationDate);
                }

                if (timeline.submittedOnDate) {
                    scope.formData.submittedOnDate = new Date(timeline.submittedOnDate);
                }
                if (timeline.expectedDisbursementDate) {
                    scope.formData.expectedDisbursementDate = new Date(timeline.expectedDisbursementDate);
                }
                if (scope.loanaccountinfo.interestChargedFromDate) {
                    scope.formData.interestChargedFromDate = new Date(scope.loanaccountinfo.interestChargedFromDate);
                }
                if (scope.loanaccountinfo.expectedFirstRepaymentOnDate) {
                    scope.formData.repaymentsStartingFromDate = new Date(scope.loanaccountinfo.expectedFirstRepaymentOnDate);
                }
                var trancheProductChoice = scope.loanaccountinfo.product || {};
                scope.productAllowsMultiDisburse = trancheProductChoice.multiDisburseLoan === true;
                scope.formData.multiDisburseLoan = scope.productAllowsMultiDisburse && scope.loanaccountinfo.multiDisburseLoan === true;
                scope.multiDisburseLoan = scope.formData.multiDisburseLoan;
                scope.formData.productId = scope.loanaccountinfo.loanProductId;
                if (scope.originalProductId == null) {
                    scope.originalProductId = scope.formData.productId;
                }
                scope.selectedProductId = scope.formData.productId;
                scope.productChangeWarning = scope.originalProductId != null && scope.formData.productId != scope.originalProductId;
                scope.formData.fundId = scope.loanaccountinfo.fundId;
                scope.formData.principal = scope.loanaccountinfo.principal;
                scope.formData.loanTermFrequency = scope.loanaccountinfo.termFrequency;
                scope.formData.loanTermFrequencyType = scope.loanaccountinfo.termPeriodFrequencyType.id;
                scope.formData.numberOfRepayments = scope.loanaccountinfo.numberOfRepayments;
                scope.formData.repaymentEvery = scope.loanaccountinfo.repaymentEvery;
                scope.formData.repaymentFrequencyType = scope.loanaccountinfo.repaymentFrequencyType.id;
                if (scope.loanaccountinfo.repaymentFrequencyNthDayType != null){
                    scope.formData.repaymentFrequencyNthDayType = scope.loanaccountinfo.repaymentFrequencyNthDayType.id;
                }
                if(scope.loanaccountinfo.repaymentFrequencyDayOfWeekType != null){
                    scope.formData.repaymentFrequencyDayOfWeekType = scope.loanaccountinfo.repaymentFrequencyDayOfWeekType.id
                }
                mifosX.models.RepaymentFrequency.bindTo(scope);
                scope.formData.interestRatePerPeriod = scope.loanaccountinfo.interestRatePerPeriod;
                scope.formData.interestRateFrequencyType = scope.loanaccountinfo.interestRateFrequencyType.id;
                scope.formData.amortizationType = scope.loanaccountinfo.amortizationType.id;
                scope.formData.fixedPrincipalPercentagePerInstallment = scope.loanaccountinfo.fixedPrincipalPercentagePerInstallment;
                scope.formData.interestType = scope.loanaccountinfo.interestType.id;
                scope.formData.isEqualAmortization = scope.loanaccountinfo.isEqualAmortization;
                scope.formData.interestCalculationPeriodType = scope.loanaccountinfo.interestCalculationPeriodType.id;
                scope.formData.allowPartialPeriodInterestCalcualtion = scope.loanaccountinfo.allowPartialPeriodInterestCalcualtion;
                scope.formData.inArrearsTolerance = scope.loanaccountinfo.inArrearsTolerance;
                scope.formData.graceOnPrincipalPayment = scope.loanaccountinfo.graceOnPrincipalPayment;
                scope.formData.graceOnInterestPayment = scope.loanaccountinfo.graceOnInterestPayment;
                scope.formData.graceOnArrearsAgeing = scope.loanaccountinfo.graceOnArrearsAgeing;
                scope.formData.transactionProcessingStrategyId = scope.loanaccountinfo.transactionProcessingStrategyId;
                scope.formData.graceOnInterestCharged = scope.loanaccountinfo.graceOnInterestCharged;
                scope.formData.syncDisbursementWithMeeting = scope.loanaccountinfo.syncDisbursementWithMeeting;
                scope.formData.fixedEmiAmount = scope.loanaccountinfo.fixedEmiAmount;
                scope.formData.maxOutstandingLoanBalance = null;
                var trancheProduct = scope.loanaccountinfo.product || {};
                scope.formData.previousTrancheRepaidPercentage = loanOrProductSetting(scope.loanaccountinfo.previousTrancheRepaidPercentage, trancheProduct.previousTrancheRepaidPercentage);
                if (scope.loanaccountinfo.firstInstallmentPrincipal === undefined || scope.loanaccountinfo.firstInstallmentPrincipal === null || String(scope.loanaccountinfo.firstInstallmentPrincipal).trim() === '') {
                    scope.formData.firstInstallmentPrincipal = trancheProduct.firstInstallmentPrincipal;
                    scope.formData.firstInstallmentAsPercentage = trancheProduct.firstInstallmentAsPercentage === true;
                } else {
                    scope.formData.firstInstallmentPrincipal = scope.loanaccountinfo.firstInstallmentPrincipal;
                    scope.formData.firstInstallmentAsPercentage = scope.loanaccountinfo.firstInstallmentAsPercentage === true;
                }
                if (scope.multiDisburseLoan) {
                    scope.seedMinimumTranches();
                }
                scope.formData.createStandingInstructionAtDisbursement = scope.loanaccountinfo.createStandingInstructionAtDisbursement;
                scope.formData.isTopup = scope.loanaccountinfo.isTopup;
                scope.formData.loanIdToClose = scope.loanaccountinfo.closureLoanId;

                scope.formData.isBnplLoan = scope.loanaccountinfo.isBnplLoan;
                scope.formData.equityContributionLoanPercentage = scope.loanaccountinfo.equityContributionLoanPercentage;
                scope.formData.requiresEquityContribution = scope.loanaccountinfo.requiresEquityContribution;
                scope.toVendorClients = scope.loanaccountinfo.vendorClientOptions;
                scope.vendorSavingsAccountOptions = scope.loanaccountinfo.vendorSavingsAccountOptions;
                if(scope.loanaccountinfo.vendorClientOptions != null && scope.loanaccountinfo.linkedVendorAccount != null){
                    for (var i in scope.loanaccountinfo.vendorClientOptions) {
                        var vendorClient = scope.loanaccountinfo.vendorClientOptions[i];
                        if( vendorClient.id == scope.loanaccountinfo.linkedVendorAccount.clientId ){
                            scope.toVendorClientData = vendorClient.id + ' ' + vendorClient.displayName;
                            break;
                        }
                    }
                }

                if (scope.loanaccountinfo.meeting) {
                    scope.formData.syncRepaymentsWithMeeting = true;
                }

                if (scope.loanaccountinfo.linkedAccount) {
                    scope.formData.linkAccountId = scope.loanaccountinfo.linkedAccount.id;
                }
                if (scope.loanaccountinfo.linkedVendorAccount) {
                    scope.formData.linkVendorAccountId = scope.loanaccountinfo.linkedVendorAccount.id;
                }
                if (scope.loanaccountinfo.groupSavingsAccountId) {
                   scope.formData.groupSavingsAccountId = scope.loanaccountinfo.groupSavingsAccountId;
                }
                if (scope.loanaccountinfo.isInterestRecalculationEnabled && scope.loanaccountinfo.interestRecalculationData
                        && scope.loanaccountinfo.interestRecalculationData.recalculationRestFrequencyDate) {
                    scope.date.recalculationRestFrequencyDate = new Date(scope.loanaccountinfo.interestRecalculationData.recalculationRestFrequencyDate);
                }
                if (scope.loanaccountinfo.isInterestRecalculationEnabled && scope.loanaccountinfo.interestRecalculationData
                        && scope.loanaccountinfo.interestRecalculationData.recalculationCompoundingFrequencyDate) {
                    scope.date.recalculationCompoundingFrequencyDate = new Date(scope.loanaccountinfo.interestRecalculationData.recalculationCompoundingFrequencyDate);
                }
                scope.formData.interestRateDifferential = scope.loanaccountinfo.interestRateDifferential ;
                scope.formData.isFloatingInterestRate = scope.loanaccountinfo.isFloatingInterestRate ;
                //Load Rates information. A product template often has no rates list.
                var productRates = (scope.loanaccountinfo.product && scope.loanaccountinfo.product.rates) || [];
                scope.formData.rates = scope.loanaccountinfo.rates || [];
                scope.firstChange = false;
                scope.rateOptions = productRates.filter(function(rate){
                    var exist = false;
                    scope.formData.rates.forEach(function(addedRate){
                        if(rate.id === addedRate.id){
                            exist = true;
                        }
                    });
                    return !exist;
                });
                if (scope.formData.rates && scope.formData.rates.length>0){
                    scope.rateFlag=true;
                }else{
                    scope.rateFlag=false;
                }
                 if(scope.loanaccountinfo.jlgInterestChartRateSummaryData != null && scope.loanaccountinfo.jlgInterestChartRateSummaryData !== undefined){
                  scope.interestRateChart = scope.loanaccountinfo.jlgInterestChartRateSummaryData;
                  }

                if (scope.loanaccountinfo.loanWithAnotherInstitutionAmount) {
                    scope.formData.loanWithAnotherInstitution = true;
                    scope.formData.loanWithAnotherInstitutionAmount = scope.loanaccountinfo.loanWithAnotherInstitutionAmount;
                } else {
                    scope.formData.loanWithAnotherInstitution = false;
                }
            };

            //Rate
            scope.rateSelected = function(currentRate){
                if(currentRate && !scope.checkIfRateAlreadyExist(currentRate)){
                    scope.rateFlag=true;
                    scope.formData.rates.push(currentRate);
                    scope.rateOptions.splice(scope.rateOptions.indexOf(currentRate),1);
                    scope.currentRate = '';
                    currentRate = '';
                    scope.calculateRates();
                }
            };

            scope.checkIfRateAlreadyExist = function(currentRate){
                var exist = false;
                scope.formData.rates.forEach(function(rate){
                    if(rate.id === currentRate.id){
                        exist = true;
                    }
                });
                return exist;
            };

            scope.bnplValueChanged = () => {
                scope.formData.requiresEquityContribution = scope.loanaccountinfo.requiresEquityContribution;
                scope.formData.equityContributionLoanPercentage = scope.loanaccountinfo.equityContributionLoanPercentage;
            };

            scope.changeVendorClient = function (client) {
                var inparams = { resourceType: 'template', productId: scope.formData.productId, templateType: scope.templateType };
                if (scope.clientId) {
                    inparams.clientId = scope.clientId;
                }
                if (scope.groupId) {
                    inparams.groupId = scope.groupId;
                }
                inparams.staffInSelectedOfficeOnly = true;

                inparams.vendorClientId = client.id;
                resourceFactory.loanResource.get(inparams, function (data) {
                    scope.vendorSavingsAccountOptions = data.vendorSavingsAccountOptions;
                });
            };

            scope.calculateRates = function(){
                var total = 0;
                scope.formData.rates.forEach(function(rate){
                    total += rate.percentage;
                });
                if (total===0){
                    scope.rateFlag=false;
                    total=undefined;
                }
                scope.formData.interestRatePerPeriod = total;


            };

            scope.deleteRate = function (index){
                scope.rateOptions.push(scope.formData.rates[index]);
                scope.formData.rates.splice(index,1);
                scope.calculateRates();
            };

            scope.addCharge = function () {
                if (scope.chargeFormData.chargeId) {
                    resourceFactory.chargeResource.get({chargeId: this.chargeFormData.chargeId, template: 'true'}, function (data) {
                        data.chargeId = data.id;
                        data.id = null;
                        data.amountOrPercentage = data.amount;
                        scope.charges.push(data);
                        scope.chargeFormData.chargeId = undefined;
                    });
                }
            }

            scope.deleteCharge = function (index) {
                scope.charges.splice(index, 1);
            }

            scope.addTranches = function () {
                if (!scope.formData.disbursementData || scope.formData.disbursementData.length === 0) {
                    scope.seedMinimumTranches();
                    return;
                }
                var row = {principalAsPercentage: false, previousTrancheRepaidAsPercentage: false};
                var preset = blankTrancheValue(scope.formData.previousTrancheRepaidPercentage);
                if (preset !== null && Number(preset) > 0 && Number(preset) < 100) {
                    row.previousTrancheRepaidAsPercentage = true;
                    row.previousTrancheRepaidMinimum = preset;
                }
                scope.formData.disbursementData.push(row);
                scope.applyFirstTrancheAndRemainder();
            };
            scope.deleteTranches = function (index) {
                scope.formData.disbursementData.splice(index, 1);
                scope.applyFirstTrancheAndRemainder();
            }


            scope.syncRepaymentsWithMeetingchange = function () {
                if (!scope.formData.syncRepaymentsWithMeeting) {
                    scope.formData.syncDisbursementWithMeeting = false;
                }
            };

            scope.computeInterestRateForJlg = function() {
                   //Reset interest to default
                  scope.formData.interestRatePerPeriod =  scope.loanaccountinfo != null ? scope.loanaccountinfo.interestRatePerPeriod : '';
                  if(scope.formData.loanTermFrequency == 1 && scope.formData.loanTermFrequencyType == 1){
                   var disbursementDate = dateFilter(scope.formData.expectedDisbursementDate, scope.df);
                   var nextMeetingDate  = dateFilter(new Date(scope.loanaccountinfo.calendarOptions[0].nextTenRecurringDates[0]),scope.df);
                   var loanTermFrequency = scope.formData.loanTermFrequency;
                   var loanTermFrequencyType = scope.formData.loanTermFrequencyType;
                   var diffInDisbursementAndMeetingDates = scope.diffDate(disbursementDate,nextMeetingDate);

            angular.forEach(scope.loanaccountinfo.jlgInterestChartRateSummaryData, function(value, key) {
                  if(diffInDisbursementAndMeetingDates == value.dayOfWeek){
                       scope.formData.interestRatePerPeriod = value.interestRate;
                   }
                   })
                  }
                 };

            scope.diffDate = function(disbursementDate,nextMeetingDate){
                     var msPerDay = 8.64e7;

                       var x0 = new Date(disbursementDate);
                       var x1 = new Date(nextMeetingDate);

                       x0.setHours(12,0,0);
                       x1.setHours(12,0,0);

                       return Math.round( (x1 - x0) / msPerDay );
                      };

            scope.syncDisbursementWithMeetingchange = function () {
                if (scope.formData.syncDisbursementWithMeeting) {
                    scope.formData.syncRepaymentsWithMeeting = true;
                }
            };

            scope.previewRepayments = function () {
                // Make sure charges and collaterals are empty before initializing.
                delete scope.formData.charges;
                delete scope.formData.collateral;

                if (scope.charges.length > 0) {
                    scope.formData.charges = [];
                    for (var i in scope.charges) {
                        scope.formData.charges.push({ chargeId: scope.charges[i].chargeId, amount: scope.charges[i].amountOrPercentage, dueDate: dateFilter(scope.charges[i].dueDate, scope.df) });
                    }
                }

                if (scope.formData.disbursementData.length > 0) {
                    for (var i in scope.formData.disbursementData) {
                        scope.formData.disbursementData[i].expectedDisbursementDate = dateFilter(scope.formData.disbursementData[i].expectedDisbursementDate,  scope.df);
                    }
                }

                if (this.formData.syncRepaymentsWithMeeting) {
                    if(scope.loanaccountinfo.calendarOptions){
                        this.formData.calendarId = scope.loanaccountinfo.calendarOptions[0].id;
                    }
                    scope.syncRepaymentsWithMeeting = this.formData.syncRepaymentsWithMeeting;
                }
                delete this.formData.syncRepaymentsWithMeeting;
                this.formData.locale = scope.optlang.code;
                this.formData.dateFormat = scope.df;
                this.formData.loanType = scope.templateType;
                this.formData.expectedDisbursementDate = dateFilter(this.formData.expectedDisbursementDate, scope.df);
                this.formData.submittedOnDate = dateFilter(this.formData.submittedOnDate, scope.df);
                this.formData.applicationDate = dateFilter(this.formData.applicationDate, scope.df);
                this.formData.interestChargedFromDate = dateFilter(this.formData.interestChargedFromDate, scope.df);
                this.formData.repaymentsStartingFromDate = dateFilter(this.formData.repaymentsStartingFromDate, scope.df);
                if(!scope.loanaccountinfo.isLoanProductLinkedToFloatingRate) {
                    delete this.formData.interestRateDifferential ;
                    delete this.formData.isFloatingInterestRate ;
                }
                prepareTrancheOverrides(this.formData);
                var schedulePreviewData = angular.copy(this.formData);
                delete schedulePreviewData.applicationDate;
                delete schedulePreviewData.thirdPartyDisbursementProvider;
                resourceFactory.loanResource.save({command: 'calculateLoanSchedule'}, schedulePreviewData, function (data) {
                    scope.repaymentscheduleinfo = data;
                    scope.previewRepayment = true;
                    scope.formData.syncRepaymentsWithMeeting = scope.syncRepaymentsWithMeeting;
                });

            }

            scope.hidePreviewRepayments = function() {
                scope.previewRepayment = false;
            }

            uiConfigService.appendConfigToScope(scope);

             scope.$watch("formData.expectedDisbursementDate", function(newValue, oldValue) {
                        scope.computeInterestRateForJlg();
                        });

            scope.submit = function () {
                // Disallow modification at disbursement approval stage or when disbursement is approved.
                // status is absent on a product template, so do not read it unless it is present.
                var statusValue = scope.loanaccountinfo && scope.loanaccountinfo.status && scope.loanaccountinfo.status.value;
                var subStatusValue = scope.loanaccountinfo && scope.loanaccountinfo.subStatus && scope.loanaccountinfo.subStatus.value;
                var isDisbursementApprovalStage = statusValue === "Approved" && subStatusValue === "PENDING_DISBURSEMENT";
                var isDisbursementApproved = statusValue === "Approved" && !(scope.loanaccountinfo && scope.loanaccountinfo.subStatus);

                if (isDisbursementApprovalStage || isDisbursementApproved) {
                    alert("Loan modification is not allowed when loan is in disbursement approval stage or when disbursement is approved.");
                    return;
                }

                // Delete thirdPartyDisbursementProvider if product doesn't support it or if value is null
                if (!scope.enableThirdPartyDisbursement || !scope.formData.thirdPartyDisbursementProvider) {
                    delete scope.formData.thirdPartyDisbursementProvider;
                }

                if (scope.assertRepaymentFrequencyValid && !scope.assertRepaymentFrequencyValid(true)) {
                    return;
                }
                // Make sure charges and collaterals are empty before initializing.
                delete scope.formData.charges;
                delete scope.formData.collateral;

                if (scope.formData.disbursementData.length > 0) {
                    for (var i in scope.formData.disbursementData) {
                        scope.formData.disbursementData[i].expectedDisbursementDate = dateFilter(scope.formData.disbursementData[i].expectedDisbursementDate, scope.df);
                    }
                }

                scope.formData.charges = [];
                if (scope.charges.length > 0) {
                    for (var i in scope.charges) {
                        scope.formData.charges.push({id: scope.charges[i].id, chargeId: scope.charges[i].chargeId, amount: scope.charges[i].amountOrPercentage, dueDate: dateFilter(scope.charges[i].dueDate, scope.df) });
                    }
                }

                if (scope.collaterals.length > 0) {
                    scope.formData.collateral = [];
                    for (var i in scope.collaterals) {
                        var colId = scope.collaterals[i].id == undefined ? null : scope.collaterals[i].id;
                        scope.formData.collateral.push({clientCollateralId: scope.collaterals[i].collateralId, id: colId, quantity: scope.collaterals[i].quantity * 1.0});
                    }
                }

                if (this.formData.syncRepaymentsWithMeeting) {
                    if(scope.loanaccountinfo.calendarOptions){
                        this.formData.calendarId = scope.loanaccountinfo.calendarOptions[0].id;
                    }
                }
                delete this.formData.syncRepaymentsWithMeeting;
                delete this.formData.interestRateFrequencyType;
                delete this.formData.applicationDate;
                if(!scope.loanaccountinfo.isLoanProductLinkedToFloatingRate) {
                    delete this.formData.interestRateDifferential ;
                    delete this.formData.isFloatingInterestRate ;
                }
                this.formData.locale = scope.optlang.code;
                this.formData.dateFormat = scope.df;
                this.formData.loanType = scope.templateType;
                this.formData.expectedDisbursementDate = dateFilter(this.formData.expectedDisbursementDate, scope.df);
                this.formData.submittedOnDate = dateFilter(this.formData.submittedOnDate, scope.df);
                this.formData.interestChargedFromDate = dateFilter(this.formData.interestChargedFromDate, scope.df);
                this.formData.repaymentsStartingFromDate = dateFilter(this.formData.repaymentsStartingFromDate, scope.df);
                this.formData.createStandingInstructionAtDisbursement = scope.formData.createStandingInstructionAtDisbursement;
                if (scope.date.recalculationRestFrequencyDate) {
                    var restFrequencyDate = dateFilter(scope.date.recalculationRestFrequencyDate, scope.df);
                    scope.formData.recalculationRestFrequencyDate = restFrequencyDate;
                }
                if (scope.date.recalculationCompoundingFrequencyDate) {
                    var restFrequencyDate = dateFilter(scope.date.recalculationCompoundingFrequencyDate, scope.df);
                    scope.formData.recalculationCompoundingFrequencyDate = restFrequencyDate;
                }
                if(this.formData.interestCalculationPeriodType == 0){
                    this.formData.allowPartialPeriodInterestCalcualtion = false;
                }
                prepareTrancheOverrides(this.formData);
                resourceFactory.loanResource.put({loanId: routeParams.id}, this.formData, function (data) {
                    location.path('/viewloanaccount/' + data.loanId);
                });
            };

            scope.cancel = function () {
                location.path('/viewloanaccount/' + routeParams.id);
            }
        }
    });
    mifosX.ng.application.controller('EditLoanAccAppController', ['$scope', '$routeParams', 'ResourceFactory', '$location', 'dateFilter', 'UIConfigService', '$timeout', mifosX.controllers.EditLoanAccAppController]).run(function ($log) {
        $log.info("EditLoanAccAppController initialized");
    });
}(mifosX.controllers || {}));
