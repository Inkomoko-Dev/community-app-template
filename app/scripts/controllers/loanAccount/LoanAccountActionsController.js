(function (module) {
    mifosX.controllers = _.extend(module, {
        LoanAccountActionsController: function (scope, rootScope, resourceFactory, location, routeParams, dateFilter, translate, filter, $uibModal) {

            scope.action = routeParams.action || "";
            scope.accountId = routeParams.id;

            scope.trancheMinimumProceed = false;
            scope.trancheAuthorizationSummary = { show: false };

            function trancheWarningMessages(report) {
                var messages = [];
                if (!report || report.subsequentTranche === false) {
                    return messages;
                }
                if (report.thresholdNotConfigured) {
                    messages.push(translate.instant('label.warning.tranche.threshold.not.configured'));
                } else if (report.minimumNotMet) {
                    messages.push(translate.instant('label.warning.tranche.minimum.not.met', {
                        repaid: filter('number')(report.principalRepaid),
                        required: filter('number')(report.requiredPrincipal)
                    }));
                }
                if (report.surveyIncomplete) {
                    messages.push(translate.instant('label.warning.tranche.survey.incomplete'));
                } else if (report.surveyOutstanding) {
                    messages.push(translate.instant('label.warning.tranche.survey.outstanding'));
                }
                if (report.surveyNegative) {
                    messages.push(translate.instant('label.warning.tranche.survey.negative'));
                }
                if (report.pastDeadline && !report.deadlineExceptionApproved) {
                    messages.push(translate.instant('label.warning.tranche.past.deadline'));
                }
                return messages;
            }

            function openTrancheMinimumDialog() {
                if (!$uibModal || scope.trancheMinimumDialogOpen) {
                    return;
                }
                scope.trancheMinimumDialogOpen = true;
                $uibModal.open({
                    templateUrl: 'trancheMinimumDialog.html',
                    backdrop: 'static',
                    keyboard: false,
                    controller: function ($scope, $uibModalInstance, messages) {
                        $scope.messages = messages;
                        $scope.proceed = function () {
                            $uibModalInstance.close('proceed');
                        };
                        $scope.cancel = function () {
                            $uibModalInstance.close('cancel');
                        };
                    },
                    resolve: {
                        messages: function () {
                            return scope.trancheWarningMessages;
                        }
                    }
                }).result.then(function (choice) {
                    scope.trancheMinimumDialogOpen = false;
                    if (choice === 'proceed') {
                        scope.trancheMinimumProceed = true;
                    } else {
                        location.path('/viewloanaccount/' + scope.accountId);
                    }
                }, function () {
                    scope.trancheMinimumDialogOpen = false;
                    location.path('/viewloanaccount/' + scope.accountId);
                });
            }

            function applyTrancheReleaseWarning(report) {
                scope.trancheWarningReport = report;
                if (!scope.currentTrancheNumber) {
                    return;
                }
                if (scope.currentTrancheNumber < 2) {
                    scope.trancheWarningMessages = [];
                    scope.trancheReleaseWarning = null;
                    scope.trancheMinimumProceed = false;
                    return;
                }
                scope.trancheWarningMessages = report ? trancheWarningMessages(report) : [];
                scope.trancheReleaseWarning = scope.trancheWarningMessages.length ? report : null;
                scope.trancheMinimumProceed = false;
                if (scope.trancheReleaseWarning) {
                    openTrancheMinimumDialog();
                }
            }

            function loadTrancheReleaseWarning() {
                resourceFactory.trancheReleaseReportResource.get({ loanId: scope.accountId }, function (report) {
                    applyTrancheReleaseWarning(report);
                });
            }

            scope.showBankDisbursementSuccess = function (outcome) {
                rootScope.bankDisbursementResult = {
                    code: outcome.userMessageGlobalisationCode,
                    message: outcome.defaultUserMessage,
                    reference: outcome.transactionReference || null
                };
            };

            function presentActionError(message, field, code) {
                scope.error = message;
                var payload = [{
                    field: field || '',
                    code: code || '',
                    message: message
                }];
                if (rootScope.presentUserErrors) {
                    rootScope.presentUserErrors(payload, null);
                } else {
                    rootScope.errorStatus = null;
                    rootScope.errorDetails = payload;
                }
                if (window.scrollTo) {
                    window.scrollTo(0, 0);
                }
            }

            scope.showBankDisbursementFailure = function (response) {
                var errors = response && response.data && response.data.errors;
                var backendError = errors && errors.length ? errors[0] : null;
                var message = backendError && backendError.defaultUserMessage
                    ? backendError.defaultUserMessage
                    : 'The disbursement could not be sent to the bank. Please check your connection and try again.';
                presentActionError(message, '', backendError && backendError.userMessageGlobalisationCode);
            };
            
            // Pre-fetch loan details to get currency code for South Sudan logic
            function extractLoanCountry(data) {
                if (!data || !data.loanDueDiligenceData || !data.loanDueDiligenceData.country) {
                    return null;
                }
                return data.loanDueDiligenceData.country;
            }

            function normalizeCountry(country) {
                if (!country) {
                    return null;
                }
                return String(country).replace(/\s+/g, ' ').trim().toUpperCase();
            }

            function applicableDisbursementDetail(loan) {
                var details = loan && loan.disbursementDetails ? loan.disbursementDetails.slice() : [];
                if (!details.length) {
                    return null;
                }
                if (!loan.multiDisburseLoan) {
                    return details[0];
                }
                var undisbursedDetails = details.filter(function (detail) {
                    return !detail.actualDisbursementDate;
                });
                undisbursedDetails.sort(function (first, second) {
                    var firstDate = first.expectedDisbursementDate || [];
                    var secondDate = second.expectedDisbursementDate || [];
                    var firstDateValue = Array.isArray(firstDate) ? firstDate.join('-') : String(firstDate);
                    var secondDateValue = Array.isArray(secondDate) ? secondDate.join('-') : String(secondDate);
                    var dateComparison = firstDateValue.localeCompare(secondDateValue);
                    return dateComparison || ((first.id || 0) - (second.id || 0));
                });
                if (undisbursedDetails.length) {
                    return undisbursedDetails[0];
                }
                details.sort(function (first, second) {
                    var firstDate = first.actualDisbursementDate || [];
                    var secondDate = second.actualDisbursementDate || [];
                    var firstDateValue = Array.isArray(firstDate) ? firstDate.join('-') : String(firstDate);
                    var secondDateValue = Array.isArray(secondDate) ? secondDate.join('-') : String(secondDate);
                    return secondDateValue.localeCompare(firstDateValue);
                });
                return details[0];
            }

            resourceFactory.LoanAccountResource.getLoanAccountDetails({
                loanId: scope.accountId
            }, function (data) {
                scope.loanCurrencyCode = data.currency ? data.currency.code : scope.loanCurrencyCode;
                scope.loanCountry = extractLoanCountry(data);
                scope.clientName = data.clientName || scope.clientName;
                scope.multiDisburseLoan = !!data.multiDisburseLoan;
                scope.isTopup = !!data.isTopup;
                scope.closureLoanAccountNo = data.closureLoanAccountNo;
                if (scope.action === "undodisbursal") {
                    scope.noteFieldMandatory = scope.isTopup;
                }
            });

            scope.formData = {};
            scope.entityformData = {datatables: {}};
            scope.showDateField = true;
            scope.showNoteField = true;
            scope.noteFieldMandatory = false;
            scope.showAmountField = false;
            scope.restrictDate = new Date();
            scope.error = false;
            // Transaction UI Related
            scope.isTransaction = false;
            scope.showMfiCode = false;
            scope.showPaymentDetails = false;
            scope.paymentTypes = [];
            scope.form = {};
            scope.form.expectedDisbursementDate = [];
            scope.disbursementDetails = [];
            scope.showTrancheAmountTotal = 0;
            scope.processDate = false;
            scope.submittedDatatables = [];
            scope.showClientOtherInfoForm = false;
            scope.clientOtherInfoData = {};
            scope.paymentToOptions = [
                {id: 1, name: 'label.input.paymentto.client'},
                {id: 2, name: 'label.input.paymentto.supplier'}
            ];
            scope.disbursementTypeOptions = [
                {id: 'CLIENT', name: 'CLIENT'},
                {id: 'VENDOR', name: 'VENDOR'}
            ];
            // Helper function to extract level number from action name (e.g., 'icreviewlevelsix' -> 6)
            var icLevelWordToNumber = {
                'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
                'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
                'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
                'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19, 'twenty': 20
            };

            scope.getIcReviewLevelNumber = function(action) {
                if (!action) return null;
                var match = action.match(/^(reject)?icreviewlevel(\w+)$/);
                if (match) {
                    var levelWord = match[2].toLowerCase();
                    return icLevelWordToNumber[levelWord] || null;
                }
                return null;
            };

            scope.isDynamicIcReviewLevel = function(action) {
                var levelNumber = scope.getIcReviewLevelNumber(action);
                return levelNumber !== null && levelNumber >= 6;
            };

            scope.applyIcReviewTemplateDefaults = function (data) {
                if (!data) {
                    return;
                }
                // CGLT-772: default the recommended amount from the latest completed IC review
                // level (previousIcReviewRecommendedAmount, resolved by the backend); only when
                // no prior completed level exists fall back to the Due Diligence recommendation.
                if (scope.formData.icReviewRecommendedAmount == null) {
                    if (data.previousIcReviewRecommendedAmount != null) {
                        scope.formData.icReviewRecommendedAmount = data.previousIcReviewRecommendedAmount;
                    } else if (data.dueDiligenceRecommendedAmount != null) {
                        scope.formData.icReviewRecommendedAmount = data.dueDiligenceRecommendedAmount;
                    }
                }
                if (data.dueDiligenceTermFrequency != null && scope.formData.icReviewTermFrequency == null) {
                    scope.formData.icReviewTermFrequency = data.dueDiligenceTermFrequency;
                }
                if (data.dueDiligenceTermFrequencyType != null && scope.formData.icReviewTermPeriodFrequencyEnum == null) {
                    scope.formData.icReviewTermPeriodFrequencyEnum = data.dueDiligenceTermFrequencyType;
                }
            };

            scope.formLoading = 0;
            var startLoading = function () {
                var finished = false;
                scope.formLoading++;
                return function () {
                    if (!finished) {
                        finished = true;
                        scope.formLoading--;
                    }
                };
            };
            scope.isFormLoading = function () {
                return scope.formLoading > 0;
            };

            var showApprovalStageDate = function (title, labelName, modelName) {
                scope.title = title;
                scope.labelName = labelName;
                scope.modelName = modelName;
                scope.formData[scope.modelName] = new Date();
            };

            var approvalStageDateLabels = {
                approve: 'Approved on date',
                reviewapplication: 'Review application date',
                collateralreview: 'Collateral review date',
                prepareandsigncontract: 'Prepare and sign contract date'
            };

            var loadApprovalTemplate = function () {
                var finishLoading = startLoading();
                resourceFactory.loanTemplateResource.get({
                    loanId: scope.accountId,
                    templateType: 'approval'
                }, finishLoading, finishLoading);
            };

            scope.loadIcReviewTemplate = function(levelNumber, onLoaded) {
                var finishLoading = startLoading();
                var params = {
                    loanId: scope.accountId,
                    templateType: 'icreview'
                };
                if (levelNumber != null) {
                    params.approvingLevelNumber = levelNumber;
                }
                resourceFactory.loanTemplateResource.get(params, function (data) {
                    finishLoading();
                    scope.icreviewTemplate = data;
                    scope.applyIcReviewTemplateDefaults(data);
                    if (onLoaded) {
                        onLoaded(data);
                    }
                }, finishLoading);
            };

            scope.isICReview = scope.action === 'icreviewlevelone' || scope.action === 'icreviewleveltwo' || scope.action === 'icreviewlevelthree' || scope.action === 'icreviewlevelfour' || scope.action === 'icreviewlevelfive' || (scope.isDynamicIcReviewLevel(scope.action) && scope.action.indexOf('rejecticreviewlevel') !== 0);
            scope.isRecoveryPaymentAction = routeParams.action === 'recoverypayment';
            scope.transactionDateMinDate = '2000-01-01';
            scope.recoveryPaymentWriteOffOnDate = null;
            scope.recoveryPaymentDateErrorCode = null;
            scope.recoveryPaymentDateErrorArgs = null;
            var submitStatus = [];
            var recoveryPaymentDateValidationCode = 'error.msg.loan.recovery.payment.date.cannot.be.before.writeoff.date';

            function isResidualPenaltyWaiver(charge) {
                return charge && charge.penalty && charge.waived && !charge.paid && Number(charge.amountOutstanding) > 0;
            }

            rootScope.RequestEntities = function (entity, status, productId) {
                resourceFactory.entityDatatableChecksResource.getAll({limit: -1}, function (response) {
                    scope.entityDatatableChecks = _.filter(response.pageItems, function (datatable) {
                        if (!datatable || !datatable.status) {
                            return false;
                        }
                        var specificProduct = (datatable.entity == entity && datatable.status.value == status && datatable.productId == productId);
                        var AllProducts = (datatable.entity == entity && datatable.status.value == status);
                        return (datatable.productId ? specificProduct : AllProducts);
                    });
                    scope.entityDatatableChecks = _.pluck(scope.entityDatatableChecks, 'datatableName');
                    scope.datatables = [];
                    var k = 0;
                    _.each(scope.entityDatatableChecks, function (entitytable) {
                        resourceFactory.DataTablesResource.getTableDetails({
                            datatablename: entitytable,
                            entityId: routeParams.id,
                            genericResultSet: 'true'
                        }, function (data) {
                            data.registeredTableName = entitytable;
                            var colName = data.columnHeaders[0].columnName;
                            if (colName == 'id') {
                                data.columnHeaders.splice(0, 1);
                            }

                            colName = data.columnHeaders[0].columnName;
                            if (colName == 'client_id' || colName == 'office_id' || colName == 'group_id' || colName == 'center_id' || colName == 'loan_id' || colName == 'savings_account_id') {
                                data.columnHeaders.splice(0, 1);
                                scope.isCenter = (colName == 'center_id') ? true : false;
                            }


                            data.noData = (data.data.length == 0);
                            if (data.noData) {
                                scope.datatables.push(data);
                                scope.entityformData.datatables[k] = {data: {}};
                                submitStatus[k] = "save";
                                _.each(data.columnHeaders, function (Header) {
                                    scope.entityformData.datatables[k].data[Header.columnName] = "";
                                });
                                k++;
                                scope.isEntityDatatables = true;
                            }
                        });


                    });

                });
            };

            scope.fetchEntities = function (entity, status, productId) {
                if (!productId) {
                    resourceFactory.LoanAccountResource.getLoanAccountDetails({loanId: routeParams.id}, function (data) {
                        scope.productId = data.loanProductId;
                        scope.clientId = data.clientId;
                        rootScope.RequestEntities(entity, status, scope.productId);
                    });
                } else {
                    rootScope.RequestEntities(entity, status, productId);
                }
            };

            //Stack overflow
            function asyncLoop(iterations, func, callback) {
                var index = 0;
                var done = false;
                var loop = {
                    next: function () {
                        if (done) {
                            return;
                        }

                        if (index < iterations) {
                            index++;
                            func(loop);

                        } else {
                            done = true;
                            callback();
                        }
                    },

                    iteration: function () {
                        return index - 1;
                    },

                    break: function () {
                        done = true;
                    }
                };
                loop.next();
                return loop;
            }

            function normalizeDate(value) {
                if (!value) {
                    return null;
                }
                if (angular.isDate(value)) {
                    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
                }
                if (angular.isArray(value) && value.length >= 3) {
                    return new Date(value[0], value[1] - 1, value[2]);
                }
                if (typeof value === 'string') {
                    var dateParts = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                    if (dateParts) {
                        return new Date(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3]));
                    }
                }

                var parsedDate = new Date(value);
                if (isNaN(parsedDate.getTime())) {
                    return null;
                }

                return new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
            }

            function buildRecoveryPaymentDateErrorArgs() {
                if (!scope.recoveryPaymentWriteOffOnDate) {
                    return null;
                }

                return {
                    params: [{
                        value: dateFilter(scope.recoveryPaymentWriteOffOnDate, scope.df || 'dd MMMM yyyy')
                    }]
                };
            }

            function clearRecoveryPaymentDateValidation() {
                scope.recoveryPaymentDateErrorCode = null;
                scope.recoveryPaymentDateErrorArgs = null;
            }

            scope.isSouthSudanLoan = function () {
                var normalizedCountry = normalizeCountry(scope.loanCountry);
                if (normalizedCountry) {
                    return normalizedCountry === 'SOUTH SUDAN';
                }
                return scope.loanCurrencyCode && scope.loanCurrencyCode.toUpperCase() === 'SSP';
            };

            scope.isSouthSudanSspLoan = function () {
                return scope.isSouthSudanLoan() && scope.loanCurrencyCode && scope.loanCurrencyCode.toUpperCase() === 'SSP';
            };

            scope.isVendorDisbursement = function () {
                return scope.formData.disbursementType === 'VENDOR';
            };

            scope.isApprovalOrDisbursementAction = function () {
                return scope.action === 'approve' || scope.action === 'disbursementpreapprovalrequest' || scope.action === 'approveDisbursement' || scope.action === 'disbursementapproval';
            };

            scope.isApprovalAction = function () {
                return scope.action === 'approve';
            };

            scope.isDisbursementReviewAction = function () {
                return scope.action === 'disbursementpreapprovalrequest' || scope.action === 'approveDisbursement' || scope.action === 'disbursementapproval';
            };

            scope.getRepaymentAtDisbursementAmount = function () {
                var approvedAmount = Number(String(scope.formData.approvedLoanAmount || 0).replace(/,/g, ''));
                var netDisbursalAmount = Number(String(scope.formData.transactionAmount || 0).replace(/,/g, ''));
                return Math.max(approvedAmount - netDisbursalAmount, 0);
            };

            scope.applyKenyaCapitalDisbursementDefaults = function (templateData) {
                scope.isKenyaCapitalDisbursement = templateData && templateData.kenyaCapitalDisbursementDefaults === true;
                if (!scope.isKenyaCapitalDisbursement) {
                    return;
                }
                scope.kenyaCapitalDefaults = {
                    departmentName: templateData.defaultDepartmentName,
                    budgetLocation: templateData.defaultBudgetLocation,
                    budgetReviewRequired: templateData.budgetReviewRequired === true
                };
                scope.formData.budgetLocation = templateData.defaultBudgetLocation;
            };

            scope.refreshKenyaCapitalBudgetForDisbursementDate = function (disbursementDate) {
                if (!scope.isKenyaCapitalDisbursement || !disbursementDate) {
                    return;
                }
                const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
                const budgetLocation = 'Investments - ' + monthNames[disbursementDate.getMonth()] + ' ' + disbursementDate.getFullYear();
                scope.formData.budgetLocation = budgetLocation;
                if (scope.kenyaCapitalDefaults) {
                    scope.kenyaCapitalDefaults.budgetLocation = budgetLocation;
                }
            };

            scope.shouldShowFxDetails = function () {
                return scope.isSouthSudanSspLoan() && scope.isVendorDisbursement();
            };

            scope.isFxRateMissing = function () {
                return scope.shouldShowFxDetails() && (!scope.formData.fxRate || scope.formData.fxRate <= 0);
            };

            scope.computeUsdEquivalent = function () {
                if (!scope.shouldShowFxDetails()) {
                    delete scope.formData.usdAmount;
                    return;
                }
                
                // Prefer transactionAmount if available (for disbursement actions), otherwise use approvedLoanAmount (for approval)
                var amount = Number(scope.formData.transactionAmount || scope.formData.approvedLoanAmount || 0);
                var rate = Number(scope.formData.fxRate || 0);
                
                if (amount > 0 && rate > 0) {
                    scope.formData.usdAmount = (amount / rate).toFixed(2);
                } else {
                    delete scope.formData.usdAmount;
                }
            };

            scope.refreshFxRateForDisbursementDate = function (disbursementDate) {
                if (!scope.isSouthSudanSspLoan() || !disbursementDate || !scope.isVendorDisbursement()) {
                    return;
                }

                resourceFactory.loanTemplateResource.get({
                    loanId: scope.accountId,
                    templateType: 'approval',
                    disbursementDate: dateFilter(disbursementDate, scope.df),
                    dateFormat: scope.df,
                    locale: scope.optlang.code
                }, function (data) {
                    // Only update fxRate from template if user hasn't manually entered one
                    if (!scope.formData.fxRate) {
                        scope.formData.fxRate = data.fxRate || null;
                    }
                    scope.formData.fxTimestamp = data.fxTimestamp || null;
                    scope.formData.fxSource = data.fxSource || 'CBS_DAILY_RATE';
                    scope.computeUsdEquivalent();
                });
            };

            scope.isReviewRelatedAction = function () {
                var reviewActions = [
                    'reviewapplication', 'rejectduediligence', 'rejectreviewapplication',
                    'collateralreview', 'rejectcollateralreview',
                    'prepareandsigncontract', 'rejectprepareandsigncontract'
                ];
                var isIcReview = /^icreviewlevel/.test(scope.action) || /^rejecticreviewlevel/.test(scope.action);
                return reviewActions.indexOf(scope.action) !== -1 || isIcReview;
            };

            function cleanupFxFields() {
                delete scope.formData.fxRate;
                delete scope.formData.usdAmount;
                delete scope.formData.fxSource;
                delete scope.formData.fxTimestamp;
                delete scope.formData.disbursementType;
                delete scope.formData.paymentTo;
                delete scope.formData.beneficiaryName;
                delete scope.formData.clientPhoneNumber;
                delete scope.formData.clientAccountNumber;
                delete scope.formData.clientBankName;
            }

            function cachePersistedDisbursementRecipientDetails(source) {
                if (!source) {
                    return;
                }

                scope.persistedDisbursementRecipientDetails = angular.copy({
                    paymentTo: source.paymentTo,
                    disbursementType: source.disbursementType,
                    beneficiaryName: source.beneficiaryName,
                    clientPhoneNumber: source.clientPhoneNumber,
                    clientAccountNumber: source.clientAccountNumber,
                    clientBankName: source.clientBankName,
                    paymentTypeId: source.paymentTypeId,
                    fxRate: source.fxRate,
                    usdAmount: source.usdAmount,
                    fxSource: source.fxSource,
                    fxTimestamp: source.fxTimestamp
                });
            }

            function restorePersistedDisbursementRecipientDetails(target) {
                var persisted = scope.persistedDisbursementRecipientDetails;
                if (!persisted || !target) {
                    return;
                }

                if (!target.disbursementType && persisted.disbursementType) {
                    target.disbursementType = persisted.disbursementType;
                }
                if (!target.paymentTo && persisted.paymentTo) {
                    target.paymentTo = persisted.paymentTo;
                }
                if (!target.paymentTypeId && persisted.paymentTypeId) {
                    target.paymentTypeId = persisted.paymentTypeId;
                }
                if (!target.clientPhoneNumber && persisted.clientPhoneNumber) {
                    target.clientPhoneNumber = persisted.clientPhoneNumber;
                }
                if (!target.clientAccountNumber && persisted.clientAccountNumber) {
                    target.clientAccountNumber = persisted.clientAccountNumber;
                }
                if (!target.clientBankName && persisted.clientBankName) {
                    target.clientBankName = persisted.clientBankName;
                }
                if (!target.beneficiaryName && persisted.beneficiaryName) {
                    target.beneficiaryName = persisted.beneficiaryName;
                }
                if (!target.fxRate && persisted.fxRate) {
                    target.fxRate = persisted.fxRate;
                }
                if (!target.usdAmount && persisted.usdAmount) {
                    target.usdAmount = persisted.usdAmount;
                }
                if (!target.fxSource && persisted.fxSource) {
                    target.fxSource = persisted.fxSource;
                }
                if (!target.fxTimestamp && persisted.fxTimestamp) {
                    target.fxTimestamp = persisted.fxTimestamp;
                }
            }

            function eachDisplayedError(details, visitor) {
                if (!details || !details.length) {
                    return;
                }
                for (var i = 0; i < details.length; i++) {
                    var entry = details[i];
                    if (Object.prototype.toString.call(entry) === '[object Array]') {
                        for (var j = 0; j < entry.length; j++) {
                            visitor(entry[j]);
                        }
                    } else {
                        visitor(entry);
                    }
                }
            }

            function findRecoveryPaymentBackendError() {
                if (!scope.isRecoveryPaymentAction || !rootScope.errorDetails) {
                    return null;
                }

                var match = null;
                eachDisplayedError(rootScope.errorDetails, function (error) {
                    if (!match && error && error.field === 'transactionDate' && error.code === recoveryPaymentDateValidationCode) {
                        match = error;
                    }
                });
                return match;
            }

            function clearRecoveryPaymentBackendError() {
                if (!scope.isRecoveryPaymentAction || !rootScope.errorDetails) {
                    return;
                }

                var remainingErrors = [];
                eachDisplayedError(rootScope.errorDetails, function (error) {
                    if (!(error && error.field === 'transactionDate' && error.code === recoveryPaymentDateValidationCode)) {
                        remainingErrors.push(error);
                    }
                });

                if (remainingErrors.length > 0) {
                    rootScope.errorDetails = remainingErrors;
                } else {
                    delete rootScope.errorDetails;
                }
            }

            scope.getRecoveryPaymentDateErrorCode = function () {
                if (!scope.isRecoveryPaymentAction) {
                    return null;
                }

                if (scope.recoveryPaymentDateErrorCode) {
                    return scope.recoveryPaymentDateErrorCode;
                }

                var backendError = findRecoveryPaymentBackendError();
                return backendError ? backendError.code : null;
            };

            scope.getRecoveryPaymentDateErrorArgs = function () {
                if (!scope.isRecoveryPaymentAction) {
                    return null;
                }

                if (scope.recoveryPaymentDateErrorCode) {
                    return scope.recoveryPaymentDateErrorArgs;
                }

                var backendError = findRecoveryPaymentBackendError();
                return backendError ? backendError.args : null;
            };

            scope.getRecoveryPaymentWriteOffDateArgs = function () {
                if (!scope.isRecoveryPaymentAction) {
                    return null;
                }

                return buildRecoveryPaymentDateErrorArgs();
            };

            scope.hasRecoveryPaymentDateError = function () {
                return !!scope.getRecoveryPaymentDateErrorCode();
            };

            scope.validateRecoveryPaymentDate = function () {
                if (!scope.isRecoveryPaymentAction || !scope.recoveryPaymentWriteOffOnDate) {
                    clearRecoveryPaymentDateValidation();
                    return true;
                }

                clearRecoveryPaymentBackendError();
                var transactionDate = normalizeDate(scope.formData.transactionDate);
                if (!transactionDate) {
                    clearRecoveryPaymentDateValidation();
                    return true;
                }

                if (transactionDate.getTime() < scope.recoveryPaymentWriteOffOnDate.getTime()) {
                    scope.recoveryPaymentDateErrorCode = recoveryPaymentDateValidationCode;
                    scope.recoveryPaymentDateErrorArgs = buildRecoveryPaymentDateErrorArgs();
                    return false;
                }

                clearRecoveryPaymentDateValidation();
                return true;
            };

            // CGLT-632: the breakdown is calculated as at the write-off date, so re-fetch whenever the user changes it.
            scope.onWriteOffDateChange = function () {
                if (!scope.isWriteOffAction || !scope.formData.transactionDate) {
                    return;
                }
                var selectedDate = dateFilter(scope.formData.transactionDate, scope.df);
                if (selectedDate !== scope.writeOffBreakdownDate) {
                    scope.loadWriteOffBreakdown(selectedDate);
                }
            };

            scope.loadPayOffQuote = function (selectedDate) {
                var params = {loanId: scope.accountId, command: 'payoff'};
                if (selectedDate) {
                    params.locale = scope.optlang.code;
                    params.dateFormat = scope.df;
                    params.transactionDate = selectedDate;
                }
                resourceFactory.loanTrxnsTemplateResource.get(params, function (data) {
                    if (!selectedDate) {
                        scope.paymentTypes = data.paymentTypeOptions || [];
                        if (scope.paymentTypes.length > 0) {
                            scope.formData.paymentTypeId = scope.paymentTypes[0].id;
                        }
                    }
                    scope.payOffQuoteDate = selectedDate || dateFilter(new Date(data.date), scope.df);
                    if (!scope.formData[scope.modelName]) {
                        scope.formData[scope.modelName] = new Date(data.date) || new Date();
                    }
                    scope.writeOffAmount = data.amount;
                    scope.formData.transactionAmount = data.amount;
                    scope.isLoanWriteOff = true;
                    scope.futureInterestCancelled = data.futureInterestCancelled;
                });
            };

            scope.onPayOffDateChange = function () {
                if (!scope.isPayOffAction || !scope.formData.transactionDate) {
                    return;
                }
                var selectedDate = dateFilter(scope.formData.transactionDate, scope.df);
                if (selectedDate !== scope.payOffQuoteDate) {
                    scope.loadPayOffQuote(selectedDate);
                }
            };

            scope.loadWriteOffBreakdown = function (selectedDate) {
                var params = {loanId: scope.accountId, command: 'writeoff'};
                if (selectedDate) {
                    params.locale = scope.optlang.code;
                    params.dateFormat = scope.df;
                    params.transactionDate = selectedDate;
                }
                resourceFactory.loanTrxnsTemplateResource.get(params, function (data) {
                    scope.writeOffBreakdownDate = selectedDate || dateFilter(new Date(data.date), scope.df);
                    if (!scope.formData[scope.modelName]) {
                        scope.formData[scope.modelName] = new Date(data.date) || new Date();
                    }
                    scope.writeOffAmount = data.amount;
                    scope.writeOffPrincipal = data.principalPortion;
                    scope.writeOffRecognisedInterest = data.interestPortion;
                    scope.writeOffFees = data.feeChargesPortion;
                    scope.writeOffPenalties = data.penaltyChargesPortion;
                    scope.futureInterestCancelled = data.futureInterestCancelled;
                    scope.productBasis = data.productBasis;
                    scope.isLoanWriteOff = true;
                });
            };

            switch (scope.action) {
                case "approve":
                    scope.taskPermissionName = 'APPROVE_LOAN';
                    scope.noteFieldMandatory = true;
                    showApprovalStageDate('label.heading.approveloanaccount', 'label.input.approvedondate', 'approvedOnDate');
                    var finishApprovalLoading = startLoading();
                    
                    // First get loan account details first to set loanCountry and loanCurrencyCode!
                    resourceFactory.LoanAccountResource.getLoanAccountDetails({
                        loanId: routeParams.id,
                        associations: 'multiDisburseDetails'
                    }, function (loanData) {
                        scope.loanCurrencyCode = loanData.currency ? loanData.currency.code : scope.loanCurrencyCode;
                        scope.loanCountry = extractLoanCountry(loanData);
                        scope.clientName = loanData.clientName || scope.clientName;
                        scope.multiDisburseLoan = !!loanData.multiDisburseLoan;
                        scope.form.expectedDisbursementDate = normalizeDate(loanData.timeline.expectedDisbursementDate);
                        scope.productId = loanData.loanProductId;
                        scope.enableThirdPartyDisbursement = !!loanData.enableThirdPartyDisbursement;
                        scope.thirdPartyDisbursementProvider = loanData.thirdPartyDisbursementProvider || null;
                        if (loanData.disbursementDetails != "") {
                            scope.disbursementDetails = loanData.disbursementDetails;
                            scope.approveTranches = true;
                        }
                        for (var i in loanData.disbursementDetails) {
                            scope.disbursementDetails[i].expectedDisbursementDate = normalizeDate(loanData.disbursementDetails[i].expectedDisbursementDate);
                            scope.disbursementDetails[i].principal = loanData.disbursementDetails[i].principal;
                            scope.showTrancheAmountTotal += Number(loanData.disbursementDetails[i].principal);
                        }
                        scope.validateApprovalTranchePrincipalTotal();
                        
                        // Now fetch disbursal template to get saved vendor/FX details
                        resourceFactory.loanTemplateResource.get({
                            loanId: scope.accountId,
                            templateType: 'disbursal'
                        }, function (disbursalData) {
                            // Save the vendor details from the disbursal template
                            const savedVendorDetails = {
                                clientPhoneNumber: disbursalData.clientPhoneNumber,
                                clientAccountNumber: disbursalData.clientAccountNumber,
                                clientBankName: disbursalData.clientBankName,
                                beneficiaryName: disbursalData.beneficiaryName,
                                paymentTo: disbursalData.paymentTo,
                                disbursementType: disbursalData.disbursementType,
                                paymentTypeId: disbursalData.paymentType && disbursalData.paymentType.id
                                    ? disbursalData.paymentType.id : disbursalData.paymentTypeId,
                                fxRate: disbursalData.fxRate,
                                fxSource: disbursalData.fxSource,
                                fxTimestamp: disbursalData.fxTimestamp,
                                usdAmount: disbursalData.usdAmount
                            };
                            cachePersistedDisbursementRecipientDetails(savedVendorDetails);

                            // Now fetch approval template
                            resourceFactory.loanTemplateResource.get({
                                loanId: scope.accountId,
                                templateType: 'approval'
                            }, function (data) {
                                finishApprovalLoading();
                                if (!scope.formData.approvedOnDate) {
                                    scope.formData.approvedOnDate = new Date();
                                }
                                scope.showApprovalAmount = true;
                                scope.showAmountField = true;
                                scope.isTransaction = !scope.enableThirdPartyDisbursement;
                                scope.showMfiCode = scope.isTransaction;
                                scope.formData.approvedLoanAmount = data.approvalAmount;
                                scope.alignUndisbursedTranchesToApprovedAmount(scope.formData.approvedLoanAmount);
                                scope.formData.transactionAmount = data.netDisbursalAmount;
                                scope.loanCurrencyCode = data.currency ? data.currency.code : scope.loanCurrencyCode;
                                scope.paymentTypes = data.paymentTypeOptions;

                                if (scope.approveTranches && !scope.enableThirdPartyDisbursement) {
                                    angular.forEach(scope.disbursementDetails, function (detail) {
                                        detail.paymentTypeId = detail.paymentType && detail.paymentType.id
                                            ? detail.paymentType.id : detail.paymentTypeId;
                                        if (!detail.paymentTypeId && savedVendorDetails.paymentTypeId) {
                                            detail.paymentTypeId = savedVendorDetails.paymentTypeId;
                                        } else if (!detail.paymentTypeId && scope.paymentTypes && scope.paymentTypes.length === 1) {
                                            detail.paymentTypeId = scope.paymentTypes[0].id;
                                        }
                                        if (!detail.paymentTo) {
                                            detail.paymentTo = 1;
                                        }
                                    });
                                    scope.populateFirstTrancheFromClient();
                                }

                                // Partner instruction supplies payout details for third-party products.
                                if (!scope.enableThirdPartyDisbursement) {
                                    scope.formData.paymentTo = savedVendorDetails.paymentTo || 1;
                                    scope.formData.disbursementType = savedVendorDetails.disbursementType || null;
                                    if (scope.paymentTypes && scope.paymentTypes.length > 0) {
                                        scope.formData.paymentTypeId = savedVendorDetails.paymentTypeId || scope.paymentTypes[0].id;
                                    }
                                    if (savedVendorDetails.clientPhoneNumber) scope.formData.clientPhoneNumber = savedVendorDetails.clientPhoneNumber;
                                    if (savedVendorDetails.clientAccountNumber) scope.formData.clientAccountNumber = savedVendorDetails.clientAccountNumber;
                                    if (savedVendorDetails.clientBankName) scope.formData.clientBankName = savedVendorDetails.clientBankName;
                                    if (savedVendorDetails.beneficiaryName) scope.formData.beneficiaryName = savedVendorDetails.beneficiaryName;

                                    if (savedVendorDetails.fxRate) {
                                        scope.formData.fxRate = savedVendorDetails.fxRate;
                                    } else {
                                        scope.formData.fxRate = data.fxRate || null;
                                    }
                                    scope.formData.fxTimestamp = savedVendorDetails.fxTimestamp || data.fxTimestamp || null;
                                    scope.formData.fxSource = savedVendorDetails.fxSource || data.fxSource || 'CBS_DAILY_RATE';
                                    scope.formData.usdAmount = savedVendorDetails.usdAmount || null;
                                    scope.computeUsdEquivalent();
                                    if (scope.isSouthSudanSspLoan() && scope.isVendorDisbursement()) {
                                        scope.showPaymentDetails = true;
                                        scope.showClientOtherInfoForm = true;
                                    } else {
                                        scope.showPaymentDetails = false;
                                        scope.showClientOtherInfoForm = false;
                                    }
                                } else {
                                    scope.showPaymentDetails = false;
                                    scope.showClientOtherInfoForm = false;
                                }
                                scope.isLoanDisbursementRequestEnabled = !scope.enableThirdPartyDisbursement;
                                scope.fetchEntities('m_loan', 'APPROVE');
                                scope.fetchEntities('m_loan', 'APPROVE', scope.productId);
                            }, finishApprovalLoading);
                        }, finishApprovalLoading);
                    }, finishApprovalLoading);
                    break;
                case "reject":
                    scope.title = 'label.heading.rejectloanaccount';
                    scope.labelName = 'label.input.rejectedondate';
                    scope.modelName = 'rejectedOnDate';
                    scope.formData[scope.modelName] = new Date();
                    scope.taskPermissionName = 'REJECT_LOAN';
                    scope.fetchEntities('m_loan', 'REJECTED');
                    break;
                case "withdrawnByApplicant":
                    scope.title = 'label.heading.withdrawloanaccount';
                    scope.labelName = 'label.input.withdrawnondate';
                    scope.modelName = 'withdrawnOnDate';
                    scope.formData[scope.modelName] = new Date();
                    scope.taskPermissionName = 'WITHDRAW_LOAN';
                    scope.fetchEntities('m_loan', 'WITHDRAWN');
                    break;
                case "undoapproval":
                    scope.title = 'label.heading.undoapproveloanaccount';
                    scope.showDateField = false;
                    scope.taskPermissionName = 'APPROVALUNDO_LOAN';
                    scope.noteFieldMandatory = true;
                    break;
                case "undodisbursal":
                    scope.title = 'label.heading.undodisburseloanaccount';
                    scope.showDateField = false;
                    scope.taskPermissionName = 'DISBURSALUNDO_LOAN';
                    // Require the reason until the loan details confirm this is not a top-up undo.
                    scope.noteFieldMandatory = scope.isTopup !== false;
                    break;
                case "disbursementpreapprovalrequest":
                case "approveDisbursement":
                case "disbursementapproval":
                    loadTrancheReleaseWarning();
                    var isDisbursementReviewTitle = scope.action === "approveDisbursement" || scope.action === "disbursementapproval";

                    // These actions should be read-only
                    scope.isReadOnly = true;

                    var command = "";
                    var rejectCommand = "";
                    
                    if (scope.action === "approveDisbursement") {
                        command = "disbursementapproval";
                        rejectCommand = "rejectdisbursement";
                    } else if (scope.action === "disbursementapproval") {
                        command = "disbursementapproval";
                        rejectCommand = "rejectdisbursement";
                    } else {
                        command = "disbursementpreapprovalrequest";
                        rejectCommand = "rejectdisbursementpreapproval";
                    }

                    scope.modelName = 'actualDisbursementDate';

                    // First fetch loan details to get the saved vendor/FX details
                    resourceFactory.LoanAccountResource.getLoanAccountDetails({
                        loanId: routeParams.id,
                        associations: 'multiDisburseDetails'
                    }, function (data) {
                        scope.loanCurrencyCode = data.currency ? data.currency.code : scope.loanCurrencyCode;
                        scope.loanCountry = extractLoanCountry(data);
                        scope.clientName = data.clientName || scope.clientName;
                        scope.enableThirdPartyDisbursement = !!data.enableThirdPartyDisbursement;
                        scope.thirdPartyDisbursementProvider = data.thirdPartyDisbursementProvider || null;

                        var savedDetail = applicableDisbursementDetail(data);

                        scope.showMfiCode = !scope.enableThirdPartyDisbursement;

                        // Now fetch the template and apply saved details on top of it
                        resourceFactory.loanTrxnsTemplateResource.get({
                            loanId: scope.accountId,
                            command: command
                        }, function (templateData) {
                            if (templateData.disbursementDetailId && data.disbursementDetails) {
                                savedDetail = data.disbursementDetails.find(function (detail) {
                                    return detail.id === templateData.disbursementDetailId;
                                }) || savedDetail;
                            }
                            scope.currentTrancheNumber = templateData.trancheNumber;
                            if (scope.trancheWarningReport) {
                                applyTrancheReleaseWarning(scope.trancheWarningReport);
                            }
                            scope.trancheAuthorizationSummary = scope.buildTrancheAuthorizationSummary(data, templateData);
                            var approvedDisplay = scope.approvedDisbursementDisplay(data, templateData);
                            scope.remainingUndisbursedAmount = approvedDisplay.remaining;
                            scope.currentTranchePrincipal = approvedDisplay.amount;
                            scope.loanCurrencyCode = templateData.currency ? templateData.currency.code : scope.loanCurrencyCode;
                            scope.paymentTypes = templateData.paymentTypeOptions;
                            if (scope.paymentTypes && scope.paymentTypes.length > 0) {
                                scope.formData.paymentTypeId = scope.paymentTypes[0].id;
                            }
                            scope.formData.accountNumber = templateData.accountNumber || '';
                            scope.formData.checkNumber = templateData.checkNumber || '';
                            scope.formData.routingCode = templateData.routingCode || '';
                            scope.formData.receiptNumber = templateData.receiptNumber || '';
                            scope.formData.bankNumber = templateData.bankNumber || '';
                            scope.formData.mfiCode = templateData.mfiCode || '';
                            
                            // Apply saved disbursement details first
                            if (savedDetail) {
                                scope.formData.paymentTo = savedDetail.paymentTo || (templateData.paymentTo ? Number(templateData.paymentTo) : 1);
                                scope.formData.clientPhoneNumber = savedDetail.clientPhoneNumber || templateData.clientPhoneNumber || '';
                                scope.formData.clientAccountNumber = savedDetail.clientAccountNumber || templateData.clientAccountNumber || '';
                                scope.formData.clientBankName = savedDetail.clientBankName || templateData.clientBankName || '';
                                scope.formData.beneficiaryName = savedDetail.beneficiaryName || templateData.beneficiaryName || '';
                                scope.formData.paymentTypeId = savedDetail.paymentType ? savedDetail.paymentType.id
                                    : (savedDetail.paymentTypeId || Number(templateData.paymentTypeId));
                                scope.formData.disbursementType = savedDetail.disbursementType || (templateData.disbursementType || (scope.formData.paymentTo === 2 ? 'VENDOR' : 'CLIENT'));
                                scope.formData.fxRate = savedDetail.fxRate || templateData.fxRate || null;
                                scope.formData.fxSource = savedDetail.fxSource || templateData.fxSource || 'CBS_DAILY_RATE';
                                scope.formData.fxTimestamp = savedDetail.fxTimestamp || templateData.fxTimestamp || null;
                                scope.formData.usdAmount = savedDetail.usdAmount || templateData.usdAmount || null;
                            } else {
                                scope.formData.paymentTo = templateData.paymentTo ? Number(templateData.paymentTo) : 1;
                                scope.formData.clientPhoneNumber = templateData.clientPhoneNumber || '';
                                scope.formData.clientAccountNumber = templateData.clientAccountNumber || '';
                                scope.formData.clientBankName = templateData.clientBankName || '';
                                scope.formData.beneficiaryName = templateData.beneficiaryName || '';
                                scope.formData.paymentTypeId = Number(templateData.paymentTypeId);
                                scope.formData.disbursementType = templateData.disbursementType || (scope.formData.paymentTo === 2 ? 'VENDOR' : 'CLIENT');
                                scope.formData.fxRate = templateData.fxRate || null;
                                scope.formData.fxSource = templateData.fxSource || 'CBS_DAILY_RATE';
                                scope.formData.fxTimestamp = templateData.fxTimestamp || null;
                                scope.formData.usdAmount = templateData.usdAmount || null;
                            }
                            cachePersistedDisbursementRecipientDetails(scope.formData);
                            
                            scope.formData.transactionAmount = scope.cappedDisbursementTransactionAmount(approvedDisplay, templateData);
                            scope.principalPortion = approvedDisplay.amount || templateData.principalPortion || '';
                            scope.interestPortion = templateData.interestPortion || '';
                            scope.feeChargesPortion = templateData.feeChargesPortion || '';
                            scope.formData[scope.modelName] = new Date();
                            if (templateData.fixedEmiAmount) {
                                scope.formData.fixedEmiAmount = templateData.fixedEmiAmount;
                                scope.showEMIAmountField = true;
                            }
                            scope.isDisbursementPreApprovalRequest = scope.action === "disbursementpreapprovalrequest";
                            scope.applyKenyaCapitalDisbursementDefaults(templateData);
                            scope.computeUsdEquivalent();
                            
                            // Expand payment details for review (SS vendor, third-party partner instruction, or client bank payment)
                            if (scope.isSouthSudanSspLoan() || scope.enableThirdPartyDisbursement || scope.isClientBankPaymentReview()) {
                                scope.showPaymentDetails = true;
                                scope.showClientOtherInfoForm = true;
                            }
                            // Third-party: staff confirms and disburses; do not use Kenya-style reject-disbursement here.
                            if (scope.enableThirdPartyDisbursement && isDisbursementReviewTitle) {
                                scope.showRejectButton = false;
                            }
                        });
                    });

                    scope.title = isDisbursementReviewTitle ? 'label.heading.approvedisbursement' : 'label.heading.disbursementpreapproval';
                    scope.labelName = 'label.input.disbursedondate';
                    scope.isTransaction = true;
                    scope.showAmountField = true;
                    scope.principalPortion = true;
                    scope.interestPortion = true;
                    scope.feeChargesPortion = true;
                    scope.noteFieldMandatory = true;
                    scope.taskPermissionName = 'DISBURSE_LOAN';
                    scope.fetchEntities('m_loan', 'DISBURSE');

                    // UI toggles for rejection
                    scope.isReject = false;
                    scope.toggleReject = function () {
                        scope.isReject = !scope.isReject;
                    };
                    scope.rejectReason = "";
                    scope.showRejectButton = true;

                    // attach commands for later use in submit()
                    scope.disburseCommands = {command, rejectCommand};
                    break;
                case "disbursetosavings":
                    scope.modelName = 'actualDisbursementDate';
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'disburseToSavings'
                    }, function (data) {
                        scope.formData.transactionAmount = data.amount;
                        scope.formData[scope.modelName] = new Date();
                        if (data.fixedEmiAmount) {
                            scope.formData.fixedEmiAmount = data.fixedEmiAmount;
                            scope.showEMIAmountField = true;
                        }
                    });
                    scope.title = 'label.heading.disburseloanaccount';
                    scope.labelName = 'label.input.disbursedondate';
                    scope.isTransaction = false;
                    scope.showAmountField = true;
                    scope.taskPermissionName = 'DISBURSETOSAVINGS_LOAN';
                    break;
                    case "repayment":
                    scope.modelName = 'transactionDate';
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'repayment'
                    }, function (data) {
                        // Guard undefined/null paymentTypeOptions so a broken template never blanks the form silently.
                        scope.paymentTypes = data.paymentTypeOptions || [];
                        if (scope.paymentTypes.length > 0) {
                            scope.formData.paymentTypeId = scope.paymentTypes[0].id;
                        }
                        scope.formData.transactionAmount = data.amount;
                        scope.formData[scope.modelName] = new Date(data.date) || new Date();
                        if (data.penaltyChargesPortion > 0) {
                            scope.showPenaltyPortionDisplay = true;
                        }
                    });
                    scope.title = 'label.heading.loanrepayments';
                    scope.labelName = 'label.input.transactiondate';
                    scope.isTransaction = true;
                    scope.showMfiCode = true;
                    scope.showAmountField = true;
                    scope.taskPermissionName = 'REPAYMENT_LOAN';
                    break;
                case "prepayloan":
                    scope.modelName = 'transactionDate';
                    scope.formData.transactionDate = new Date();
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'prepayLoan'
                    }, function (data) {
                        scope.paymentTypes = data.paymentTypeOptions;
                        if (data.paymentTypeOptions.length > 0) {
                            scope.formData.paymentTypeId = data.paymentTypeOptions[0].id;
                        }
                        scope.formData.transactionAmount = data.amount;
                        if (data.penaltyChargesPortion > 0) {
                            scope.showPenaltyPortionDisplay = true;
                        }
                        scope.principalPortion = data.principalPortion;
                        scope.interestPortion = data.interestPortion;
                        scope.feeChargesPortion = data.feeChargesPortion;
                        scope.processDate = true;
                    });
                    scope.title = 'label.heading.prepayloan';
                    scope.labelName = 'label.input.transactiondate';
                    scope.isTransaction = true;
                    scope.showMfiCode = true;
                    scope.showAmountField = true;
                    scope.taskPermissionName = 'REPAYMENT_LOAN';
                    scope.action = 'repayment';
                    break;
                case "waiveinterest":
                    scope.modelName = 'transactionDate';
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'waiveinterest'
                    }, function (data) {
                        console.log("waive interest payment types:"+data)
                        scope.paymentTypes = data.paymentTypeOptions;
                        scope.formData.transactionAmount = data.amount;
                        scope.formData[scope.modelName] = new Date(data.date) || new Date();
                    });
                    scope.title = 'label.heading.loanwaiveinterest';
                    scope.labelName = 'label.input.interestwaivedon';
                    scope.showAmountField = true;
                    scope.taskPermissionName = 'WAIVEINTERESTPORTION_LOAN';
                    break;
                case "writeoff":
                    scope.modelName = 'transactionDate';
                    scope.isWriteOffAction = true;
                    scope.loadWriteOffBreakdown();
                    scope.title = 'label.heading.writeoffloanaccount';
                    scope.labelName = 'label.input.writeoffondate';
                    scope.taskPermissionName = 'WRITEOFF_LOAN';
                    scope.fetchEntities('m_loan', 'WRITE_OFF');
                    break;

                case "partialwriteoff":
                    scope.modelName = 'transactionDate';
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'partialwriteoff'
                    }, function (data) {
                        scope.formData[scope.modelName] = new Date(data.date) || new Date();
                        scope.outstandingBalance = data.outstandingLoanBalance || data.amount;
                        scope.isPartialWriteOff = true;
                    });
                    scope.title = 'label.heading.partialwriteoffloanaccount';
                    scope.labelName = 'label.input.partialwriteoffondate';
                    scope.taskPermissionName = 'PARTIALWRITEOFF_LOAN';
                    scope.showComponentFields = true;
                    break;

                case "payoff":
                    scope.modelName = 'transactionDate';
                    scope.isPayOffAction = true;
                    scope.loadPayOffQuote();
                    scope.title = 'label.heading.payoffloanaccount';
                    scope.labelName = 'label.input.payoffondate';
                    scope.isTransaction = true;
                    scope.taskPermissionName = 'PAY_OFF_LOAN';
                    scope.fetchEntities('m_loan', 'PAY_OFF');
                    break;
                case "close-rescheduled":
                    scope.modelName = 'transactionDate';
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'close-rescheduled'
                    }, function (data) {
                        scope.formData[scope.modelName] = new Date(data.date) || new Date();
                    });
                    scope.title = 'label.heading.closeloanaccountasrescheduled';
                    scope.labelName = 'label.input.closedondate';
                    scope.taskPermissionName = 'CLOSEASRESCHEDULED_LOAN';
                    break;
                case "close":
                    scope.modelName = 'transactionDate';
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'close'
                    }, function (data) {
                        scope.formData[scope.modelName] = new Date(data.date) || new Date();
                    });
                    scope.title = 'label.heading.closeloanaccount';
                    scope.labelName = 'label.input.closedondate';
                    scope.taskPermissionName = 'CLOSE_LOAN';
                    break;
                case "unassignloanofficer":
                    scope.title = 'label.heading.unassignloanofficer';
                    scope.labelName = 'label.input.loanofficerunassigneddate';
                    scope.modelName = 'unassignedDate';
                    scope.showNoteField = false;
                    scope.formData[scope.modelName] = new Date();
                    scope.taskPermissionName = 'REMOVELOANOFFICER_LOAN';
                    break;
                case "modifytransaction":
                    scope.title = 'label.heading.editloanaccounttransaction';
                    scope.labelName = 'label.input.transactiondate';
                    scope.modelName = 'transactionDate';
                    var finishTransactionLoading = startLoading();
                    resourceFactory.loanTrxnsResource.get({
                            loanId: scope.accountId,
                            transactionId: routeParams.transactionId,
                            template: 'true'
                        },
                        function (data) {
                            finishTransactionLoading();
                            scope.editingRepayment = !!(data.type && (data.type.repayment || data.type.recoveryRepayment));
                            scope.paymentTypes = data.paymentTypeOptions || [];
                            scope.formData.transactionAmount = data.amount;
                            scope.formData[scope.modelName] = new Date(data.date) || new Date();
                            if (data.paymentDetailData) {
                                if (data.paymentDetailData.paymentType) {
                                    scope.formData.paymentTypeId = data.paymentDetailData.paymentType.id;
                                }
                                scope.formData.accountNumber = data.paymentDetailData.accountNumber;
                                scope.formData.checkNumber = data.paymentDetailData.checkNumber;
                                scope.formData.routingCode = data.paymentDetailData.routingCode;
                                scope.formData.receiptNumber = data.paymentDetailData.receiptNumber;
                                scope.formData.bankNumber = data.paymentDetailData.bankNumber;
                                scope.formData.mfiCode = data.paymentDetailData.mfiCode;
                            }
                        }, finishTransactionLoading);
                    scope.showDateField = true;
                    scope.showNoteField = false;
                    scope.showAmountField = true;
                    scope.isTransaction = true;
                    scope.showMfiCode = true;
                    scope.showPaymentDetails = false;
                    scope.taskPermissionName = 'ADJUST_LOAN';
                    break;
                case "deleteloancharge":
                    scope.showDelete = true;
                    scope.showNoteField = false;
                    scope.showDateField = false;
                    scope.taskPermissionName = 'DELETE_LOANCHARGE';
                    break;
                case "recoverguarantee":
                    scope.showDelete = true;
                    scope.showNoteField = false;
                    scope.showDateField = false;
                    scope.taskPermissionName = 'RECOVERGUARANTEES_LOAN';
                    break;
                case "waivecharge":
                    scope.title = 'label.heading.waiveloancharge';
                    scope.labelName = 'label.input.installment';
                    scope.showNoteField = false;
                    scope.noteFieldMandatory = false;
                    scope.showExpectedResidualAmount = false;
                    scope.showDateField = false;
                    scope.taskPermissionName = 'WAIVE_LOANCHARGE';
                    resourceFactory.LoanAccountResource.get({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId
                    }, function (data) {
                        scope.residualPenaltyWaiver = isResidualPenaltyWaiver(data);
                        if (scope.residualPenaltyWaiver) {
                            scope.formData.expectedResidualAmount = data.amountOutstanding;
                            scope.showExpectedResidualAmount = true;
                            scope.showNoteField = true;
                            scope.noteFieldMandatory = true;
                        }
                        if (data.chargeTimeType.value !== "Specified due date" && data.installmentChargeData) {
                            scope.installmentCharges = data.installmentChargeData;
                            scope.formData.installmentNumber = data.installmentChargeData[0].installmentNumber;
                            scope.installmentchargeField = true;
                        } else {
                            scope.installmentchargeField = false;
                            scope.showwaiveforspecicficduedate = true;
                        }
                    });
                    break;
                case "paycharge":
                    resourceFactory.LoanAccountResource.get({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId,
                        command: 'pay'
                    }, function (data) {
                        if (data.dueDate) {
                            scope.formData.transactionDate = new Date(data.dueDate);
                        }
                        if (data.chargeTimeType.value === "Instalment Fee" && data.installmentChargeData) {
                            scope.installmentCharges = data.installmentChargeData;
                            scope.formData.installmentNumber = data.installmentChargeData[0].installmentNumber;
                            scope.installmentchargeField = true;
                        }
                    });
                    scope.title = 'label.heading.payloancharge';
                    scope.showNoteField = false;
                    scope.showDateField = false;
                    scope.paymentDatefield = true;
                    scope.taskPermissionName = 'PAY_LOANCHARGE';
                    break;
                case "editcharge":
                    resourceFactory.LoanAccountResource.get({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId
                    }, function (data) {
                        if (data.amountOrPercentage) {
                            scope.showEditChargeAmount = true;
                            scope.formData.amount = data.amountOrPercentage;
                            if (data.dueDate) {
                                scope.formData.dueDate = new Date(data.dueDate);
                                scope.showEditChargeDueDate = true;
                            }
                        }

                    });
                    scope.title = 'label.heading.editcharge';
                    scope.showNoteField = false;
                    scope.showDateField = false;
                    scope.taskPermissionName = 'UPDATE_LOANCHARGE';
                    break;
                case "editdisbursedate":
                    resourceFactory.LoanAccountResource.getLoanAccountDetails({
                        loanId: routeParams.id,
                        associations: 'multiDisburseDetails'
                    }, function (data) {
                        scope.showEditDisburseDate = true;
                        scope.enableThirdPartyDisbursement = !!data.enableThirdPartyDisbursement;
                        scope.disbursementDetails = data.disbursementDetails || [];
                        scope.formData.approvedLoanAmount = data.approvedPrincipal;
                        scope.form.expectedDisbursementDate = normalizeDate(data.timeline.expectedDisbursementDate);
                        for (var i in data.disbursementDetails) {
                            if (routeParams.disbursementId == data.disbursementDetails[i].id) {
                                var detail = data.disbursementDetails[i];
                                scope.formData.updatedExpectedDisbursementDate = normalizeDate(detail.expectedDisbursementDate);
                                scope.formData.updatedPrincipal = detail.principal;
                                scope.formData.paymentTypeId = detail.paymentTypeId;
                                scope.formData.paymentTo = detail.paymentTo;
                                scope.formData.disbursementType = detail.disbursementType;
                                scope.formData.beneficiaryName = detail.beneficiaryName;
                                scope.formData.clientPhoneNumber = detail.clientPhoneNumber;
                                scope.formData.clientAccountNumber = detail.clientAccountNumber;
                                scope.formData.clientBankName = detail.clientBankName;
                                scope.formData.mfiCode = detail.mfiCode;
                                scope.formData.fxRate = detail.fxRate;
                                scope.formData.usdAmount = detail.usdAmount;
                                scope.formData.fxSource = detail.fxSource;
                                scope.id = detail.id;
                            }
                        }
                        scope.validateUpdatedTranchePrincipal();
                        resourceFactory.loanTemplateResource.get({
                            loanId: scope.accountId,
                            templateType: 'approval'
                        }, function (templateData) {
                            scope.paymentTypes = templateData.paymentTypeOptions || [];
                        });
                    });

                    scope.title = 'label.heading.editdisbursedate';
                    scope.showNoteField = false;
                    scope.showDateField = false;
                    scope.taskPermissionName = 'UPDATE_DISBURSEMENTDETAIL';
                    break;
                case "recoverypayment":
                    scope.modelName = 'transactionDate';
                    resourceFactory.loanTrxnsTemplateResource.get({
                        loanId: scope.accountId,
                        command: 'recoverypayment'
                    }, function (data) {
                        var templateTransactionDate = normalizeDate(data.date) || new Date();

                        scope.paymentTypes = data.paymentTypeOptions;
                        if (data.paymentTypeOptions.length > 0) {
                            scope.formData.paymentTypeId = data.paymentTypeOptions[0].id;
                        }
                        scope.formData.transactionAmount = data.amount;
                        scope.recoveryPaymentWriteOffOnDate = normalizeDate(data.writeOffOnDate);

                        if (scope.recoveryPaymentWriteOffOnDate) {
                            scope.transactionDateMinDate = new Date(scope.recoveryPaymentWriteOffOnDate.getTime());
                            if (templateTransactionDate.getTime() < scope.recoveryPaymentWriteOffOnDate.getTime()) {
                                templateTransactionDate = new Date(scope.recoveryPaymentWriteOffOnDate.getTime());
                            }
                        }

                        scope.formData[scope.modelName] = templateTransactionDate;
                        scope.validateRecoveryPaymentDate();
                    });
                    scope.title = 'label.heading.recoverypayment';
                    scope.labelName = 'label.input.transactiondate';
                    scope.isTransaction = true;
                    scope.showAmountField = true;
                    scope.taskPermissionName = 'RECOVERYPAYMENT_LOAN';
                    break;
                case "adddisbursedetails":
                    resourceFactory.LoanAccountResource.getLoanAccountDetails({
                        loanId: routeParams.id,
                        associations: 'multiDisburseDetails'
                    }, function (data) {
                        scope.addDisburseDetails = true;
                        scope.multiDisburseLoan = !!data.multiDisburseLoan;
                        scope.formData.approvedLoanAmount = data.approvedPrincipal;
                        scope.form.expectedDisbursementDate = normalizeDate(data.timeline.expectedDisbursementDate);

                        if (data.disbursementDetails != "") {
                            scope.disbursementDetails = data.disbursementDetails;
                        }
                        if (scope.disbursementDetails.length > 0) {
                            for (var i in scope.disbursementDetails) {
                                scope.disbursementDetails[i].expectedDisbursementDate = normalizeDate(scope.disbursementDetails[i].expectedDisbursementDate);
                            }
                        }
                        scope.addTrancheAmounts();
                    });

                    scope.title = 'label.heading.adddisbursedetails';
                    scope.showNoteField = false;
                    scope.showDateField = false;
                    scope.taskPermissionName = 'UPDATE_DISBURSEMENTDETAIL';
                    break;
                case "deletedisbursedetails":
                    resourceFactory.LoanAccountResource.getLoanAccountDetails({
                        loanId: routeParams.id,
                        associations: 'multiDisburseDetails'
                    }, function (data) {
                        scope.deleteDisburseDetails = true;
                        scope.formData.approvedLoanAmount = data.approvedPrincipal;
                        scope.form.expectedDisbursementDate = normalizeDate(data.timeline.expectedDisbursementDate);
                        if (data.disbursementDetails != "") {
                            scope.disbursementDetails = data.disbursementDetails;
                        }
                        if (scope.disbursementDetails.length > 0) {
                            for (var i in scope.disbursementDetails) {
                                scope.disbursementDetails[i].expectedDisbursementDate = normalizeDate(scope.disbursementDetails[i].expectedDisbursementDate);
                            }
                        }
                    });

                    scope.title = 'label.heading.deletedisbursedetails';
                    scope.showNoteField = false;
                    scope.showDateField = false;
                    scope.taskPermissionName = 'UPDATE_DISBURSEMENTDETAIL';
                    break;
                case "reviewapplication":
                    scope.taskPermissionName = 'ACCEPT_LOANAPPLICATIONREVIEW';
                    showApprovalStageDate('label.heading.reviewapplicationloanaccount', 'label.input.reviewApplicationOn', 'loanReviewOnDate');
                    scope.noteFieldMandatory = true;
                    loadApprovalTemplate();

                    break;
                case "rejectreviewapplication":
                    scope.taskPermissionName = 'REJECT_LOANAPPLICATIONREVIEW';
                    scope.title = 'label.heading.rejectreviewapplicationloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
                case "collateralreview":
                    scope.taskPermissionName = 'ACCEPT_LOANCOLLATERALREVIEW';
                    showApprovalStageDate('label.heading.collateralreviewloanaccount', 'label.input.collateralReviewOn', 'collateralReviewOn');
                    scope.noteFieldMandatory = true;
                    loadApprovalTemplate();

                    break;
                case "rejectduediligence":
                    scope.taskPermissionName = 'REJECT_DUEDILIGENCE';
                    scope.title = 'label.heading.rejectduediligenceloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
                case "rejectcollateralreview":
                    scope.taskPermissionName = 'REJECT_LOANCOLLATERALREVIEW';
                    scope.title = 'label.heading.rejectcollateralreviewloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
                case "icreviewlevelone":
                    scope.taskPermissionName = 'ACCEPT_LOANICREVIEWDECISIONLEVELONE';
                    showApprovalStageDate('label.heading.icreviewleveloneloanaccount', 'label.input.icReviewOn', 'icReviewOn');
                    scope.loadIcReviewTemplate(1, function () {
                        scope.noteFieldMandatory = true;
                        scope.showRejectButton = true;
                    });

                    break;
                case "rejecticreviewlevelone":
                    scope.taskPermissionName = 'REJECT_LOANICREVIEWDECISIONLEVELONE';
                    scope.title = 'label.heading.rejecticreviewleveloneloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
                case "icreviewleveltwo":
                    scope.taskPermissionName = 'ACCEPT_LOANICREVIEWDECISIONLEVELTWO';
                    showApprovalStageDate('label.heading.icreviewleveltwoloanaccount', 'label.input.icReviewOn', 'icReviewOn');
                    scope.loadIcReviewTemplate(2, function (data) {
                        scope.noteFieldMandatory = true;
                        scope.showRejectButton = true;
                        scope.icReviewPreviousRecommendedAmount = icReviewLoanDecisionDataObjectToArray(data.loanDecisionData, 2);
                    });

                    break;
                case "rejecticreviewleveltwo":
                    scope.taskPermissionName = 'REJECT_LOANICREVIEWDECISIONLEVELTWO';
                    scope.title = 'label.heading.rejecticreviewleveltwoloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
                case "icreviewlevelthree":
                    scope.taskPermissionName = 'ACCEPT_LOANICREVIEWDECISIONLEVELTHREE';
                    showApprovalStageDate('label.heading.icreviewlevelthreeloanaccount', 'label.input.icReviewOn', 'icReviewOn');
                    scope.loadIcReviewTemplate(3, function (data) {
                        scope.noteFieldMandatory = true;
                        scope.showRejectButton = true;
                        scope.icReviewPreviousRecommendedAmount = icReviewLoanDecisionDataObjectToArray(data.loanDecisionData, 3);
                    });

                    break;
                case "rejecticreviewlevelthree":
                    scope.taskPermissionName = 'REJECT_LOANICREVIEWDECISIONLEVELTHREE';
                    scope.title = 'label.heading.rejecticreviewlevelthreeloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
                case "icreviewlevelfour":
                    scope.taskPermissionName = 'ACCEPT_LOANICREVIEWDECISIONLEVELFOUR';
                    showApprovalStageDate('label.heading.icreviewlevelfourloanaccount', 'label.input.icReviewOn', 'icReviewOn');
                    scope.loadIcReviewTemplate(4, function (data) {
                        scope.noteFieldMandatory = true;
                        scope.showRejectButton = true;
                        scope.icReviewPreviousRecommendedAmount = icReviewLoanDecisionDataObjectToArray(data.loanDecisionData, 4);
                    });

                    break;
                case "rejecticreviewlevelfour":
                    scope.taskPermissionName = 'REJECT_LOANICREVIEWDECISIONLEVELFOUR';
                    scope.title = 'label.heading.rejecticreviewlevelfourloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
                case "icreviewlevelfive":
                    scope.taskPermissionName = 'ACCEPT_LOANICREVIEWDECISIONLEVELFIVE';
                    showApprovalStageDate('label.heading.icreviewlevelfiveloanaccount', 'label.input.icReviewOn', 'icReviewOn');
                    scope.loadIcReviewTemplate(5, function (data) {
                        scope.noteFieldMandatory = true;
                        scope.showRejectButton = true;
                        scope.icReviewPreviousRecommendedAmount = icReviewLoanDecisionDataObjectToArray(data.loanDecisionData, 5);
                    });

                    break;
                case "rejecticreviewlevelfive":
                    scope.taskPermissionName = 'REJECT_LOANICREVIEWDECISIONLEVELFIVE';
                    scope.title = 'label.heading.rejecticreviewlevelfiveloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;


                    break;
                // Dynamic IC Review Levels (6+)
                case "icreviewlevelsix":
                case "icreviewlevelseven":
                case "icreviewleveleight":
                case "icreviewlevelnine":
                case "icreviewlevelten":
                case "icreviewleveleleven":
                case "icreviewleveltwelve":
                case "icreviewlevelthirteen":
                case "icreviewlevelfourteen":
                case "icreviewlevelfifteen":
                case "icreviewlevelsixteen":
                case "icreviewlevelseventeen":
                case "icreviewleveleighteen":
                case "icreviewlevelnineteen":
                case "icreviewleveltwenty":
                    var dynamicLevelNumber = scope.getIcReviewLevelNumber(scope.action);
                    var levelWord = scope.action.replace('icreviewlevel', '').toUpperCase();
                    scope.taskPermissionName = 'ACCEPT_LOANICREVIEWDECISIONLEVEL' + levelWord;
                    showApprovalStageDate('label.heading.icreviewlevel' + scope.action.replace('icreviewlevel', '') + 'loanaccount', 'label.input.icReviewOn', 'icReviewOn');
                    scope.loadIcReviewTemplate(dynamicLevelNumber, function (data) {
                        scope.noteFieldMandatory = true;
                        scope.showRejectButton = true;
                        scope.icReviewPreviousRecommendedAmount = icReviewLoanDecisionDataObjectToArray(data.loanDecisionData, dynamicLevelNumber);
                    });
                    break;
                case "rejecticreviewlevelsix":
                case "rejecticreviewlevelseven":
                case "rejecticreviewleveleight":
                case "rejecticreviewlevelnine":
                case "rejecticreviewlevelten":
                case "rejecticreviewleveleleven":
                case "rejecticreviewleveltwelve":
                case "rejecticreviewlevelthirteen":
                case "rejecticreviewlevelfourteen":
                case "rejecticreviewlevelfifteen":
                case "rejecticreviewlevelsixteen":
                case "rejecticreviewlevelseventeen":
                case "rejecticreviewleveleighteen":
                case "rejecticreviewlevelnineteen":
                case "rejecticreviewleveltwenty":
                    var rejectLevelWord = scope.action.replace('rejecticreviewlevel', '').toUpperCase();
                    scope.taskPermissionName = 'REJECT_LOANICREVIEWDECISIONLEVEL' + rejectLevelWord;
                    scope.title = 'label.heading.rejecticreviewlevel' + scope.action.replace('rejecticreviewlevel', '') + 'loanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;
                    break;
                case "prepareandsigncontract":
                    scope.taskPermissionName = 'ACCEPT_LOANPREPAREANDSIGNCONTRACT';
                    showApprovalStageDate('label.heading.prepareandsigncontractloanaccount', 'label.input.prepareAndSignContractOn', 'icReviewOn');
                    scope.noteFieldMandatory = true;
                    loadApprovalTemplate();

                    break;
                case "rejectprepareandsigncontract":
                    scope.taskPermissionName = 'REJECT_LOANPREPAREANDSIGNCONTRACT';
                    scope.title = 'label.heading.rejectprepareandsigncontractloanaccount';
                    scope.showDateField = false;
                    scope.noteFieldMandatory = true;

                    break;
            }

            scope.cancel = function () {
                location.path('/viewloanaccount/' + routeParams.id);
            };

            var parseTrancheAmount = function (amount) {
                var parsed = Number(String(amount == null ? 0 : amount).replace(/,/g, ''));
                return isNaN(parsed) ? 0 : parsed;
            };

            var approvedPrincipalFromLoan = function (loan) {
                return parseTrancheAmount(loan && (loan.approvedPrincipal || loan.approvedICReview));
            };

            scope.alignUndisbursedTranchesToApprovedAmount = function (approvedAmount) {
                var approved = parseTrancheAmount(approvedAmount);
                if (!(approved > 0) || !scope.disbursementDetails || !scope.disbursementDetails.length) {
                    return;
                }
                var undisbursed = [];
                var disbursedTotal = 0;
                for (var i in scope.disbursementDetails) {
                    if (!scope.disbursementDetails[i].actualDisbursementDate) {
                        undisbursed.push(scope.disbursementDetails[i]);
                    } else {
                        disbursedTotal += parseTrancheAmount(scope.disbursementDetails[i].principal);
                    }
                }
                if (undisbursed.length === 1) {
                    var remaining = approved - disbursedTotal;
                    undisbursed[0].principal = remaining > 0 ? remaining : 0;
                    scope.showTrancheAmountTotal = 0;
                    for (var j in scope.disbursementDetails) {
                        scope.showTrancheAmountTotal += parseTrancheAmount(scope.disbursementDetails[j].principal);
                    }
                    if (scope.validateTranchePrincipalTotal) {
                        scope.validateTranchePrincipalTotal();
                    }
                }
            };

            scope.cappedDisbursementTransactionAmount = function (approvedDisplay, templateData) {
                if (!approvedDisplay) {
                    return '';
                }
                if (Number(templateData && templateData.amount) === approvedDisplay.amount) {
                    return (templateData && templateData.netDisbursalAmount) || approvedDisplay.amount || '';
                }
                var disbursementCharges = 0;
                if (templateData && templateData.trancheNumber === 1 && templateData.amount != null && templateData.netDisbursalAmount != null) {
                    disbursementCharges = parseTrancheAmount(templateData.amount) - parseTrancheAmount(templateData.netDisbursalAmount);
                    if (disbursementCharges < 0) {
                        disbursementCharges = 0;
                    }
                }
                var cappedNet = approvedDisplay.amount - disbursementCharges;
                return cappedNet < 0 ? 0 : cappedNet;
            };

            scope.buildTrancheAuthorizationSummary = function (loan, templateData) {
                var details = loan && loan.disbursementDetails ? loan.disbursementDetails : [];
                var approved = approvedPrincipalFromLoan(loan);
                var totalDisbursed = 0;
                var firstTrancheDisbursed = null;
                var proposedTrancheAmount = null;
                for (var i = 0; i < details.length; i++) {
                    var principal = parseTrancheAmount(details[i].principal);
                    if (details[i].actualDisbursementDate) {
                        totalDisbursed += principal;
                        if (firstTrancheDisbursed === null) {
                            firstTrancheDisbursed = principal;
                        }
                    } else if (proposedTrancheAmount === null) {
                        proposedTrancheAmount = principal;
                    }
                }
                if (proposedTrancheAmount === null) {
                    proposedTrancheAmount = parseTrancheAmount(templateData && templateData.amount);
                }
                var remaining = approved > 0 ? approved - totalDisbursed : 0;
                if (remaining < 0) {
                    remaining = 0;
                }
                var trancheNumber = Number(templateData && templateData.trancheNumber);
                return {
                    show: trancheNumber > 1,
                    approvedLoanAmount: approved,
                    firstTrancheDisbursed: firstTrancheDisbursed || 0,
                    totalDisbursed: totalDisbursed,
                    remainingApprovedCommitment: remaining,
                    proposedTrancheAmount: proposedTrancheAmount,
                    proposedIsSecondTranche: trancheNumber === 2
                };
            };

            scope.approvedDisbursementDisplay = function (loan, templateData) {
                var approved = approvedPrincipalFromLoan(loan);
                var remaining = parseTrancheAmount(templateData && templateData.remainingUndisbursedAmount);
                var amount = parseTrancheAmount(templateData && templateData.amount);
                if (approved > 0 && (remaining <= 0 || remaining > approved)) {
                    remaining = approved;
                }
                if (approved > 0 && (amount <= 0 || amount > remaining)) {
                    amount = remaining > 0 ? remaining : approved;
                }
                return {amount: amount, remaining: remaining};
            };

            var formatTrancheDate = function (date) {
                if (angular.isArray(date) && date.length >= 3) {
                    date = new Date(date[0], date[1] - 1, date[2]);
                }
                return dateFilter(date, scope.df);
            };

            scope.syncTranchePercentageAmounts = function () {
                var base = parseTrancheAmount(scope.formData.approvedLoanAmount);
                if (!isFinite(base) || base <= 0 || !scope.disbursementDetails) {
                    return;
                }
                var rows = scope.disbursementDetails;
                var remaining = base;
                var i;
                for (i = 0; i < rows.length; i++) {
                    var amount;
                    if (rows[i].actualDisbursementDate) {
                        amount = parseTrancheAmount(rows[i].principal);
                    } else if (rows[i].principalAsPercentage === true) {
                        var share = Number(rows[i].principalPercentage);
                        if (!isFinite(share) || share <= 0 || share > 100) {
                            continue;
                        }
                        amount = Math.round(remaining * share) / 100;
                        if (amount > remaining) {
                            amount = Math.round(remaining * 100) / 100;
                        }
                        rows[i].principal = amount;
                    } else {
                        amount = parseTrancheAmount(rows[i].principal);
                        if (!isFinite(amount) || amount < 0) {
                            continue;
                        }
                        if (amount > remaining) {
                            amount = Math.round(remaining * 100) / 100;
                            rows[i].principal = amount;
                        }
                    }
                    remaining = Math.round((remaining - amount) * 100) / 100;
                    if (remaining < 0) {
                        remaining = 0;
                    }
                }
            };

            scope.addTrancheAmounts = function () {
                scope.syncTranchePercentageAmounts();
                scope.showTrancheAmountTotal = 0;
                for (var i in scope.disbursementDetails) {
                    scope.showTrancheAmountTotal += parseTrancheAmount(scope.disbursementDetails[i].principal);
                }
                scope.validateTranchePrincipalTotal();
            };

            scope.validateTranchePrincipalTotal = function () {
                var approvedPrincipal = parseTrancheAmount(scope.formData.approvedLoanAmount);
                scope.tranchePrincipalMismatch = (scope.action === 'approve' && scope.approveTranches
                    || scope.action === 'adddisbursedetails' && scope.addDisburseDetails)
                    && approvedPrincipal > 0 && Math.abs(scope.showTrancheAmountTotal - approvedPrincipal) > 0.000001;
                scope.approvalTranchePrincipalMismatch = scope.action === 'approve' && scope.tranchePrincipalMismatch;
                return !scope.tranchePrincipalMismatch;
            };

            scope.validateApprovalTranchePrincipalTotal = scope.validateTranchePrincipalTotal;

            scope.validateUpdatedTranchePrincipal = function () {
                var approvedPrincipal = parseTrancheAmount(scope.formData.approvedLoanAmount);
                var updatedPrincipal = parseTrancheAmount(scope.formData.updatedPrincipal);
                var totalTranchePrincipal = 0;

                angular.forEach(scope.disbursementDetails || [], function (detail) {
                    totalTranchePrincipal += String(detail.id) === String(scope.id)
                        ? updatedPrincipal : parseTrancheAmount(detail.principal);
                });

                scope.updatedTrancheTotal = totalTranchePrincipal;
                scope.updatedTranchePrincipalMismatch = approvedPrincipal > 0
                    && Math.abs(totalTranchePrincipal - approvedPrincipal) > 0.000001;

                if (scope.loanactionform && scope.loanactionform.updatedPrincipal) {
                    scope.loanactionform.updatedPrincipal.$setValidity('trancheTotal',
                        !scope.updatedTranchePrincipalMismatch);
                }
                return !scope.updatedTranchePrincipalMismatch;
            };

            scope.deleteTranches = function (index) {
                if (scope.disbursementDetails[index] && scope.disbursementDetails[index].actualDisbursementDate) {
                    return;
                }
                scope.disbursementDetails.splice(index, 1);
            };

            scope.isActiveTrancheManagement = function () {
                return scope.action === 'adddisbursedetails' && scope.addDisburseDetails;
            };

            scope.isTrancheEditable = function (details) {
                return !scope.isActiveTrancheManagement() || !details.actualDisbursementDate;
            };

            var tranchePaymentDetailFields = [
                'paymentTypeId', 'paymentTo', 'disbursementType', 'beneficiaryName',
                'clientPhoneNumber', 'clientBankName', 'clientAccountNumber', 'mfiCode', 'fxRate'
            ];

            scope.populateFirstTrancheFromClient = function () {
                if (!scope.disbursementDetails || scope.disbursementDetails.length === 0) {
                    return;
                }
                var firstTranche = scope.disbursementDetails[0];
                if (firstTranche.paymentTo === 2 || firstTranche.disbursementType === 'VENDOR') {
                    firstTranche.beneficiaryName = '';
                    angular.forEach(scope.disbursementDetails.slice(1), function (target) {
                        target.beneficiaryName = '';
                    });
                    return;
                }
                var clientInfo = scope.clientOtherInfoData || {};
                firstTranche.beneficiaryName = scope.clientName || clientInfo.clientName || clientInfo.displayName || '';
                firstTranche.clientPhoneNumber = clientInfo.telephoneNumber || clientInfo.clientPhoneNumber
                    || firstTranche.clientPhoneNumber || '';
                firstTranche.clientAccountNumber = clientInfo.bankAccountNumber || firstTranche.clientAccountNumber || '';
                firstTranche.clientBankName = clientInfo.bank && clientInfo.bank.bankName
                    ? clientInfo.bank.bankName
                    : (clientInfo.bankName || firstTranche.clientBankName || '');

                angular.forEach(scope.disbursementDetails.slice(1), function (target) {
                    target.beneficiaryName = firstTranche.beneficiaryName;
                    target.clientPhoneNumber = firstTranche.clientPhoneNumber;
                    target.clientAccountNumber = firstTranche.clientAccountNumber;
                    target.clientBankName = firstTranche.clientBankName;
                });
            };

            scope.populateOtherTranchePaymentDetails = function (sourceIndex, field) {
                if (sourceIndex !== 0 || !scope.disbursementDetails || scope.disbursementDetails.length === 0) {
                    return;
                }
                var source = scope.disbursementDetails[0];
                if (field === 'paymentTypeId' || field === 'paymentTo' || field === 'disbursementType') {
                    scope.populateFirstTrancheFromClient();
                }
                if (scope.disbursementDetails.length < 2) {
                    return;
                }
                angular.forEach(scope.disbursementDetails.slice(1), function (target) {
                    target[field] = source[field];
                });
            };

            scope.addTranches = function () {
                if (scope.multiDisburseLoan === false && scope.disbursementDetails.length >= 1) {
                    return;
                }
                var tranche = {};
                if (scope.disbursementDetails.length > 0) {
                    angular.forEach(tranchePaymentDetailFields, function (field) {
                        tranche[field] = scope.disbursementDetails[0][field];
                    });
                }
                tranche.principalAsPercentage = false;
                if (scope.disbursementDetails.length > 0) {
                    tranche.previousTrancheRepaidAsPercentage = false;
                }
                scope.disbursementDetails.push(tranche);
                scope.addTrancheAmounts();
            };

            scope.isPaymentTypeRequired = function () {
                if (scope.action === 'repayment' || scope.action === 'recoverypayment' || scope.action === 'payoff') {
                    return true;
                }
                if (scope.action === 'modifytransaction' && scope.editingRepayment) {
                    var amount = parseFloat(String(scope.formData.transactionAmount || '').replace(/,/g, ''));
                    return amount > 0;
                }
                return false;
            };

            var mfiForm;
            scope.registerMfiForm = function (form) {
                mfiForm = form;
            };

            scope.hasInvalidMfiCode = function () {
                var control = mfiForm && mfiForm.mfiCode;
                return !!(scope.isMfiCodeAccepted() && !scope.isMfiCodeReadOnly() && control && control.$invalid);
            };

            scope.submit = function () {
                if (!scope.isReject && scope.hasInvalidMfiCode()) {
                    return;
                }
                scope.processDate = false;
                scope.error = null;
                scope.errorStatus = null;
                scope.errorDetails = [];
                if (rootScope.dismissUserErrors) {
                    rootScope.dismissUserErrors();
                } else {
                    rootScope.errorStatus = null;
                    rootScope.errorDetails = [];
                }

                if (scope.isFormLoading()) {
                    scope.error = 'The form is still loading. Please wait a moment and try again.';
                    return;
                }

                if (scope.trancheReleaseWarning && !scope.trancheMinimumProceed) {
                    return;
                }

                var requiredDateLabel = scope.isICReview ? 'IC review date' : approvalStageDateLabels[scope.action];
                if (requiredDateLabel && !scope.formData[scope.modelName]) {
                    scope.error = requiredDateLabel + ' is required.';
                    return;
                }

                if (scope.isPaymentTypeRequired() && !scope.formData.paymentTypeId) {
                    presentActionError((scope.paymentTypes && scope.paymentTypes.length)
                        ? 'Please select a payment type.'
                        : 'Payment types did not load. Refresh the page and try again.', 'paymentTypeId',
                        'validation.msg.loan.transaction.paymentTypeId.cannot.be.blank');
                    return;
                }

                // Prepare form data by filtering based on payment type (Cash vs Bank)
                scope.filterDisburseFormData();

                // For SSP loans, backend requires `disbursementType`. If user selects Payment to Supplier/Client
                // but doesn't explicitly pick disbursementType, infer it to keep payload consistent.
                if (scope.isSouthSudanSspLoan() && !scope.formData.disbursementType && (scope.action === 'approve' || scope.action === 'approveDisbursement' || scope.action === 'disbursementpreapprovalrequest' || scope.action === 'disbursementapproval')) {
                    scope.formData.disbursementType = (scope.formData.paymentTo === 2) ? 'VENDOR' : 'CLIENT';
                }

                if (scope.isRecoveryPaymentAction && !scope.validateRecoveryPaymentDate()) {
                    return;
                }

                if (scope.isSouthSudanSspLoan() && scope.isApprovalAction() && scope.isVendorDisbursement()) {
                    cachePersistedDisbursementRecipientDetails(scope.formData);
                }

                if (scope.isSouthSudanSspLoan() && scope.isDisbursementReviewAction()) {
                    restorePersistedDisbursementRecipientDetails(scope.formData);
                }

                var submitData = angular.copy(scope.formData);
                delete submitData['undefined'];
                delete submitData['null'];
                restorePersistedDisbursementRecipientDetails(submitData);

                // Trim leading/trailing whitespace from MFI code before submission
                if (submitData.mfiCode) {
                    submitData.mfiCode = submitData.mfiCode.trim();
                }

                var isDisbursementReviewAction = scope.action === "approveDisbursement"
                    || scope.action === "disbursementpreapprovalrequest"
                    || scope.action === "disbursementapproval";

                if (!scope.isMfiCodeAccepted()) {
                    delete submitData.mfiCode;
                } else if (scope.action === "approveDisbursement" || scope.action === "disbursementapproval") {
                    var postingMfi = mfiForm && mfiForm.mfiCode;
                    if (postingMfi && postingMfi.$dirty) {
                        submitData.mfiCode = (submitData.mfiCode || '').trim();
                    } else {
                        delete submitData.mfiCode;
                    }
                }

                // Clean up FX details separately from payment recipient details.
                if ((scope.isReviewRelatedAction() || !scope.shouldShowFxDetails() || isDisbursementReviewAction) && !(scope.isSouthSudanSspLoan() && (scope.isApprovalAction() || scope.isDisbursementReviewAction()))) {
                    delete submitData.fxRate;
                    delete submitData.usdAmount;
                    delete submitData.fxSource;
                    delete submitData.fxTimestamp;

                    if (!scope.isSouthSudanSspLoan()) {
                        delete submitData.disbursementType;
                    }
                }

                if ((scope.isReviewRelatedAction() || scope.isCashPayment()) && !(scope.isSouthSudanSspLoan() && (scope.isApprovalAction() || scope.isDisbursementReviewAction()))) {
                    delete submitData.paymentTo;
                    delete submitData.beneficiaryName;
                    delete submitData.clientPhoneNumber;
                    delete submitData.clientAccountNumber;
                    delete submitData.clientBankName;
                }

                // Only validate the note field if it is shown and mandatory
                if (scope.showNoteField && scope.noteFieldMandatory && !((scope.formData.note || '').trim())) {
                    scope.formData.note = (scope.formData.note || '').trim();
                    presentActionError('Note field is mandatory', 'note', 'validation.msg.user.notes.required');
                    return; // Prevent submission if note is invalid
                }
                if (scope.formData.note) {
                    scope.formData.note = scope.formData.note.trim();
                    submitData.note = scope.formData.note;
                }
                // Skip supplier payment validation for third-party disbursement - details come from partner instruction
                if (scope.isSupplierNonCashPayment() && !scope.enableThirdPartyDisbursement) {
                    // Phone number is always required for supplier payments
                    if (!scope.formData.clientPhoneNumber) {
                        presentActionError('Phone number is mandatory for vendor disbursement', 'clientPhoneNumber', 'error.msg.loanapproval.phone.required');
                        return;
                    }
                    // Bank details only required for non-mobile-money payments
                    if (!scope.isMobileMoneyPayment()) {
                        if (!scope.formData.clientAccountNumber || !scope.formData.clientBankName) {
                            presentActionError('Account number and bank name are mandatory for bank vendor disbursement', 'clientAccountNumber', 'error.msg.loanapproval.bank.vendor.required');
                            return;
                        }
                    }
                    // Beneficiary name is always required
                    if (!scope.formData.beneficiaryName) {
                        presentActionError('Beneficiary name is mandatory for vendor disbursement', 'beneficiaryName', 'error.msg.loanapproval.beneficiary.required');
                        return;
                    }
                }
                // Mirror the backend rule: bank (non-cash, non-mobile-money) payments to the client
                // require account number + bank name, otherwise approval is rejected server-side
                if (scope.isLoanDisbursementRequestEnabled
                        && scope.isClientBankPayment()
                        && (!scope.formData.clientAccountNumber || !scope.formData.clientBankName)) {
                    presentActionError('Client bank details (Account Number, Bank Name) are required for bank disbursement. Enter them under Payment Details or update the client\'s Other Info.', 'clientAccountNumber', 'error.msg.loanapproval.client.bank.required');
                    scope.showPaymentDetails = true;
                    return;
                }
                if (scope.shouldShowFxDetails() && !scope.formData.fxRate) {
                    presentActionError('FX rate is mandatory for vendor disbursement in SSP', 'fxRate', 'validation.msg.loanapproval.fxRate.required');
                    return;
                }
                var params = {command: scope.action};
                if (scope.action == "recoverguarantee") {
                    params.command = "recoverGuarantees";
                }
                
                // Fields for approval vs disbursement review
                if (scope.action === "approve") {
                    scope.addTrancheAmounts();
                    if (!scope.validateApprovalTranchePrincipalTotal()) {
                        presentActionError('Total tranche amount must equal the approved loan principal.', 'updatedPrincipal', 'error.msg.loan.tranche.total');
                        return;
                    }
                    if (scope.enableThirdPartyDisbursement) {
                        delete submitData.paymentTypeId;
                        delete submitData.paymentTo;
                        delete submitData.beneficiaryName;
                        delete submitData.clientPhoneNumber;
                        delete submitData.clientAccountNumber;
                        delete submitData.clientBankName;
                        delete submitData.disbursementType;
                        delete submitData.fxRate;
                        delete submitData.usdAmount;
                        delete submitData.fxSource;
                        delete submitData.fxTimestamp;
                    }
                    submitData.expectedDisbursementDate = dateFilter(scope.form.expectedDisbursementDate, scope.df);
                    if (scope.disbursementDetails != null) {
                        submitData.disbursementData = [];
                        for (var i in scope.disbursementDetails) {
                            submitData.disbursementData.push({
                                id: scope.disbursementDetails[i].id,
                                principal: scope.disbursementDetails[i].principal,
                                principalAsPercentage: scope.disbursementDetails[i].principalAsPercentage === true,
                                principalPercentage: scope.disbursementDetails[i].principalAsPercentage === true ? scope.disbursementDetails[i].principalPercentage : null,
                                previousTrancheRepaidAsPercentage: Number(i) === 0 ? null : scope.disbursementDetails[i].previousTrancheRepaidAsPercentage === true,
                                previousTrancheRepaidMinimum: Number(i) === 0 ? null : scope.disbursementDetails[i].previousTrancheRepaidMinimum,
                                expectedDisbursementDate: dateFilter(scope.disbursementDetails[i].expectedDisbursementDate, scope.df),
                                loanChargeId: scope.disbursementDetails[i].loanChargeId,
                                paymentTypeId: scope.disbursementDetails[i].paymentTypeId,
                                paymentTo: scope.disbursementDetails[i].disbursementType === 'VENDOR' ? 2
                                    : (scope.disbursementDetails[i].disbursementType === 'CLIENT' ? 1 : scope.disbursementDetails[i].paymentTo),
                                disbursementType: scope.disbursementDetails[i].disbursementType,
                                beneficiaryName: scope.disbursementDetails[i].beneficiaryName,
                                clientPhoneNumber: scope.disbursementDetails[i].clientPhoneNumber,
                                clientAccountNumber: scope.disbursementDetails[i].clientAccountNumber,
                                clientBankName: scope.disbursementDetails[i].clientBankName,
                                mfiCode: scope.disbursementDetails[i].mfiCode,
                                fxRate: scope.disbursementDetails[i].fxRate
                            });
                        }
                    }
                    if (!scope.multiDisburseLoan && submitData.disbursementData && submitData.disbursementData.length === 1) {
                        var singleDetail = submitData.disbursementData[0];
                        submitData.paymentTypeId = singleDetail.paymentTypeId;
                        submitData.paymentTo = singleDetail.paymentTo;
                        submitData.disbursementType = singleDetail.disbursementType;
                        submitData.beneficiaryName = singleDetail.beneficiaryName;
                        submitData.clientPhoneNumber = singleDetail.clientPhoneNumber;
                        submitData.clientAccountNumber = singleDetail.clientAccountNumber;
                        submitData.clientBankName = singleDetail.clientBankName;
                        submitData.mfiCode = singleDetail.mfiCode;
                        submitData.fxRate = singleDetail.fxRate;
                    }
                    if (submitData.approvedLoanAmount == null) {
                        submitData.approvedLoanAmount = scope.showTrancheAmountTotal;
                    }
                } else if (scope.action === "approveDisbursement" || scope.action === "disbursementpreapprovalrequest" || scope.action === "disbursementapproval") {
                    // For disbursement review actions, remove fields that are only for initial approval
                    delete submitData.expectedDisbursementDate;
                    delete submitData.disbursementData;
                    delete submitData.approvedLoanAmount;
                }

                if (scope.action == "approve" || scope.action === "approveDisbursement" || scope.action === "disbursementpreapprovalrequest" || scope.action === "disbursementapproval") {
                    if (scope.isKenyaCapitalDisbursement && scope.formData.budgetLocation) {
                        submitData.budgetLocation = scope.formData.budgetLocation;
                    }
                    if (submitData.disbursementType === 'VENDOR') {
                        submitData.paymentTo = 2;
                    } else if (submitData.disbursementType === 'CLIENT') {
                        submitData.paymentTo = 1;
                    } else if (scope.action !== "approve") {
                        delete submitData.paymentTo;
                    }

                    // Ensure paymentTypeId is set if missing but available in template
                    if (!submitData.paymentTypeId && scope.paymentTypes && scope.paymentTypes.length > 0) {
                        if (scope.paymentTypes.length === 1) {
                            submitData.paymentTypeId = scope.paymentTypes[0].id;
                        }
                    }

                    if (scope.shouldShowFxDetails()) {
                        submitData.fxSource = submitData.fxSource || (submitData.fxRate ? 'MANUAL_ENTRY' : 'CBS_DAILY_RATE');
                    } else {
                        delete submitData.fxRate;
                        delete submitData.usdAmount;
                        delete submitData.fxSource;
                        delete submitData.fxTimestamp;
                    }

                    if (scope.isSouthSudanSspLoan() && !submitData.disbursementType) {
                        // Attempt to infer one last time before failing
                        submitData.disbursementType = (submitData.paymentTo === 2) ? 'VENDOR' : 'CLIENT';
                        
                        if (!submitData.disbursementType) {
                            scope.errorStatus = 'validation.msg.loanapproval.disbursementType.required';
                            scope.errorDetails = [{
                                args: [],
                                code: 'validation.msg.loanapproval.disbursementType.required',
                                defaultUserMessage: 'Disbursement type is mandatory for South Sudan loans.',
                                parameterName: 'disbursementType'
                            }];
                            window.scrollTo(0, 0);
                            return;
                        }
                    }
                }

                if (scope.formData[scope.modelName]) {
                    submitData[scope.modelName] = dateFilter(scope.formData[scope.modelName], scope.df);
                }

                if (scope.action === "undoapproval" || scope.action === "undodisbursal" || scope.action === "reject" || scope.action === "withdrawnByClient") {
                    delete submitData.locale;
                    delete submitData.dateFormat;
                    if (scope.action === "undoapproval" || scope.action === "undodisbursal") {
                        delete submitData.paymentTo;
                        delete submitData.beneficiaryName;
                        delete submitData.clientPhoneNumber;
                        delete submitData.clientAccountNumber;
                        delete submitData.clientBankName;
                        delete submitData.disbursementType;
                        delete submitData.fxRate;
                        delete submitData.usdAmount;
                        delete submitData.fxSource;
                        delete submitData.fxTimestamp;
                    }
                } else {
                    submitData.locale = scope.optlang.code;
                    submitData.dateFormat = scope.df;
                }
                if (scope.action == "repayment" || scope.action == "waiveinterest" || scope.action == "payoff" || scope.action == "writeoff" || scope.action == "partialwriteoff" || scope.action == "close-rescheduled"
                    || scope.action == "close" || scope.action == "modifytransaction" || scope.action == "recoverypayment" || scope.action == "prepayloan") {
                    if (scope.action == "modifytransaction") {
                        params.command = 'modify';
                        params.transactionId = routeParams.transactionId;
                    }
                    params.loanId = scope.accountId;
                    resourceFactory.loanTrxnsResource.save(params, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "deleteloancharge") {
                    resourceFactory.LoanAccountResource.delete({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId
                    }, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action === "waivecharge") {
                    if (scope.residualPenaltyWaiver) {
                        submitData.expectedResidualAmount = scope.formData.expectedResidualAmount;
                        submitData.reason = scope.formData.note;
                    }
                    resourceFactory.LoanAccountResource.save({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId,
                        'command': 'waive'
                    }, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action === "paycharge") {
                    submitData.transactionDate = dateFilter(scope.formData.transactionDate, scope.df);
                    resourceFactory.LoanAccountResource.save({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId,
                        'command': 'pay'
                    }, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action === "editcharge") {
                    submitData.dueDate = dateFilter(scope.formData.dueDate, scope.df);
                    resourceFactory.LoanAccountResource.update({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId
                    }, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action === "editdisbursedate") {
                    if (!scope.validateUpdatedTranchePrincipal()) {
                        if (scope.loanactionform && scope.loanactionform.updatedPrincipal) {
                            scope.loanactionform.updatedPrincipal.$setTouched();
                        }
                        presentActionError('Total tranche amount must equal the approved loan principal.', 'updatedPrincipal', 'error.msg.loan.tranche.total');
                        return;
                    }
                    submitData.expectedDisbursementDate = dateFilter(scope.formData.expectedDisbursementDate, scope.df);
                    for (var i in scope.disbursementDetails) {
                        if (scope.disbursementDetails[i].id == scope.id) {
                            scope.disbursementDetails[i].principal = scope.formData.updatedPrincipal;
                            scope.disbursementDetails[i].expectedDisbursementDate = dateFilter(scope.formData.updatedExpectedDisbursementDate, scope.df);
                        }
                    }
                    submitData.disbursementData = [];
                    submitData.updatedExpectedDisbursementDate = dateFilter(scope.formData.updatedExpectedDisbursementDate, scope.df);
                    submitData.expectedDisbursementDate = dateFilter(scope.form.expectedDisbursementDate, scope.df);

                    for (var i in scope.disbursementDetails) {
                        submitData.disbursementData.push({
                            id: scope.disbursementDetails[i].id,
                            principal: scope.disbursementDetails[i].principal,
                            principalAsPercentage: scope.disbursementDetails[i].principalAsPercentage === true,
                            principalPercentage: scope.disbursementDetails[i].principalAsPercentage === true ? scope.disbursementDetails[i].principalPercentage : null,
                            previousTrancheRepaidAsPercentage: Number(i) === 0 ? null : scope.disbursementDetails[i].previousTrancheRepaidAsPercentage === true,
                            previousTrancheRepaidMinimum: Number(i) === 0 ? null : scope.disbursementDetails[i].previousTrancheRepaidMinimum,
                            expectedDisbursementDate: formatTrancheDate(scope.disbursementDetails[i].expectedDisbursementDate),
                            loanChargeId: scope.disbursementDetails[i].loanChargeId
                        });
                    }
                    resourceFactory.LoanEditDisburseResource.update({
                        loanId: routeParams.id,
                        disbursementId: routeParams.disbursementId
                    }, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    }, function (response) {
                        if (rootScope.errorDetails && rootScope.errorDetails.length) {
                            if (window.scrollTo) {
                                window.scrollTo(0, 0);
                            }
                            return;
                        }
                        var errors = response && response.data && response.data.errors;
                        presentActionError(errors && errors.length && errors[0].defaultUserMessage
                            ? errors[0].defaultUserMessage
                            : (response && response.data && response.data.defaultUserMessage)
                                || 'Unable to update the tranche. Please review the tranche details and try again.');
                    });
                } else if (scope.action === "adddisbursedetails" || scope.action === "deletedisbursedetails") {
                    if (scope.action === "adddisbursedetails" && !scope.validateTranchePrincipalTotal()) {
                        presentActionError('Total tranche amount must equal the approved loan principal.', 'updatedPrincipal', 'error.msg.loan.tranche.total');
                        return;
                    }
                    submitData.disbursementData = [];
                    for (var i in scope.disbursementDetails) {
                        submitData.disbursementData.push({
                            id: scope.disbursementDetails[i].id,
                            principal: scope.disbursementDetails[i].principal,
                            principalAsPercentage: scope.disbursementDetails[i].principalAsPercentage === true,
                            principalPercentage: scope.disbursementDetails[i].principalAsPercentage === true ? scope.disbursementDetails[i].principalPercentage : null,
                            previousTrancheRepaidAsPercentage: Number(i) === 0 ? null : scope.disbursementDetails[i].previousTrancheRepaidAsPercentage === true,
                            previousTrancheRepaidMinimum: Number(i) === 0 ? null : scope.disbursementDetails[i].previousTrancheRepaidMinimum,
                            expectedDisbursementDate: formatTrancheDate(scope.disbursementDetails[i].expectedDisbursementDate),
                            loanChargeId: scope.disbursementDetails[i].loanChargeId
                        });
                    }

                    submitData.expectedDisbursementDate = dateFilter(scope.form.expectedDisbursementDate, scope.df);
                    resourceFactory.LoanAddTranchesResource.update({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    }, function (response) {
                        if (rootScope.errorDetails && rootScope.errorDetails.length) {
                            if (window.scrollTo) {
                                window.scrollTo(0, 0);
                            }
                            return;
                        }
                        var errors = response && response.data && response.data.errors;
                        presentActionError(errors && errors.length && errors[0].defaultUserMessage
                            ? errors[0].defaultUserMessage
                            : (response && response.data && response.data.defaultUserMessage)
                                || 'Unable to update the tranche details. Please review the tranches and try again.');
                    });
                } else if (scope.action == "deleteloancharge") {
                    resourceFactory.LoanAccountResource.delete({
                        loanId: routeParams.id,
                        resourceType: 'charges',
                        chargeId: routeParams.chargeId
                    }, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "reviewapplication") {
                    resourceFactory.loanDecisionEngineResource.reviewApplication({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejectduediligence") {
                    resourceFactory.rejectDueDiligenceLoanDecisionEngineResource.rejectDueDiligence({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                }else if (scope.action == "rejectreviewapplication") {
                    resourceFactory.rejectLoanDecisionEngineResource.rejectReviewApplication({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                }else if (scope.action == "collateralreview") {
                    resourceFactory.collateralReviewLoanDecisionEngineResource.collateralReview({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejectcollateralreview") {
                    resourceFactory.rejectCollateralReviewLoanDecisionEngineResource.rejectCollateralReview({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "icreviewlevelone") {
                    resourceFactory.icReviewLevelOneLoanDecisionEngineResource.acceptIcReviewLevelOne({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejecticreviewlevelone") {
                    resourceFactory.rejectIcReviewLevelOneLoanDecisionEngineResource.rejectIcReviewLevelOne({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "icreviewleveltwo") {
                    resourceFactory.icReviewLevelTwoLoanDecisionEngineResource.acceptIcReviewLevelTwo({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejecticreviewleveltwo") {
                    resourceFactory.rejectIcReviewLevelTwoLoanDecisionEngineResource.rejectIcReviewLevelTwo({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "icreviewlevelthree") {
                    resourceFactory.icReviewLevelThreeLoanDecisionEngineResource.acceptIcReviewLevelThree({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejecticreviewlevelthree") {
                    resourceFactory.rejectIcReviewLevelThreeLoanDecisionEngineResource.rejectIcReviewLevelThree({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "icreviewlevelfour") {
                    resourceFactory.icReviewLevelFourLoanDecisionEngineResource.acceptIcReviewLevelFour({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejecticreviewlevelfour") {
                    resourceFactory.rejectIcReviewLevelFourLoanDecisionEngineResource.rejectIcReviewLevelFour({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "icreviewlevelfive") {
                    resourceFactory.icReviewLevelFiveLoanDecisionEngineResource.acceptIcReviewLevelFive({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejecticreviewlevelfive") {
                    resourceFactory.rejectIcReviewLevelFiveLoanDecisionEngineResource.rejectIcReviewLevelFive({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.isDynamicIcReviewLevel(scope.action)) {
                    // Dynamic IC Review Levels (6+) - Use dynamic endpoint
                    var levelNumber = scope.getIcReviewLevelNumber(scope.action);
                    var isReject = scope.action.startsWith('reject');

                    if (isReject) {
                        resourceFactory.rejectIcReviewDynamicLevelResource.reject({levelNumber: levelNumber, loanId: routeParams.id}, submitData, function (data) {
                            location.path('/viewloanaccount/' + data.loanId);
                        });
                    } else {
                        resourceFactory.icReviewDynamicLevelResource.accept({levelNumber: levelNumber, loanId: routeParams.id}, submitData, function (data) {
                            location.path('/viewloanaccount/' + data.loanId);
                        });
                    }
                } else if (scope.action == "prepareandsigncontract") {
                    resourceFactory.prepareAndSignContractLoanDecisionEngineResource.acceptPrepareAndSignContract({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else if (scope.action == "rejectprepareandsigncontract") {
                    resourceFactory.rejectPrepareAndSignContractLoanDecisionEngineResource.rejectPrepareAndSignContract({loanId: routeParams.id}, submitData, function (data) {
                        location.path('/viewloanaccount/' + data.loanId);
                    });
                } else {
                    params.loanId = scope.accountId;
                    var allCharges = [];
                    if (scope.action == "disbursetosavings") {
                        var count = 0;
                        var increasedCount = 0;
                        var amount = 0;
                        var fundTransferData = {};
                        var actualDisbursementDateForTransaction = scope.formData.actualDisbursementDate;
                        resourceFactory.LoanAccountResource.save(params, submitData, function (data) {
                            resourceFactory.LoanAccountResource.getLoanAccountDetails({
                                    loanId: data.loanId, associations: 'all',
                                    exclude: 'guarantors,futureSchedule'
                                }, function (loanData) {
                                    console.log(loanData.charges);
                                    if (angular.isDefined(loanData.charges)) {
                                        for (let i = 0; i < loanData.charges.length; i++) {
                                            var charge = loanData.charges[i];
                                            if (charge.chargeTimeType.code == "chargeTimeType.disburseToSavings" && charge.amountPaid == 0) {
                                                amount = amount + charge.amount;
                                                fundTransferData = {
                                                    dateFormat: scope.df,
                                                    fromAccountId: loanData.linkedAccount.id,
                                                    fromAccountType: 2,
                                                    fromClientId: loanData.clientId,
                                                    fromOfficeId: data.officeId,
                                                    locale: scope.optlang.code,
                                                    toAccountId: loanData.id,
                                                    toAccountType: 1,
                                                    toClientId: loanData.clientId,
                                                    toOfficeId: data.officeId,
                                                    transferAmount: amount,
                                                    transferDate: actualDisbursementDateForTransaction,
                                                    transferDescription: "DisBurseToSavingsCharges"
                                                };
                                                count++;
                                            } else {
                                                location.path('/viewloanaccount/' + data.loanId);
                                            }
                                            console.log(fundTransferData, "fundtransfer");
                                        }
                                        fundTransferData.transferAmount = amount;
                                        resourceFactory.accountTransferResource.save(fundTransferData, function (accData) {
                                            if (count == loanData.charges.length) {
                                                location.path('/viewloanaccount/' + data.loanId);
                                            }
                                        });
                                    } else {
                                        location.path('/viewloanaccount/' + data.loanId);
                                    }
                                    ;
                                }
                            );
                        });
                    } else if (scope.action === "disbursementpreapprovalrequest" || scope.action === "approveDisbursement" || scope.action === "disbursementapproval") {
                        var isApproveAct = scope.action === "approveDisbursement" || scope.action === "disbursementapproval";

                        const chosenCommand = scope.isReject
                            ? scope.disburseCommands.rejectCommand
                            : scope.disburseCommands.command;

                        params.loanId = scope.accountId;
                        params.command = chosenCommand;

                        params.command = isApproveAct && (scope.isCashPayment() || scope.enableThirdPartyDisbursement)
                            ? 'disburse' : params.command;
                        
                        // If command is disburse, delete vendor details (endpoint doesn't accept them)
                        if (params.command === 'disburse') {
                            delete submitData.clientPhoneNumber;
                            delete submitData.clientAccountNumber;
                            delete submitData.clientBankName;
                            delete submitData.beneficiaryName;
                            delete submitData.disbursementType;
                            delete submitData.paymentTo;
                            delete submitData.fxRate;
                            delete submitData.usdAmount;
                            delete submitData.fxSource;
                            delete submitData.fxTimestamp;
                            // Keep mfiCode — disburse whitelist accepts it; needed at actual posting (CGLT-825).
                            // Third-party payout fields live on the loan already; omit so staff submit cannot overwrite them.
                            if (scope.enableThirdPartyDisbursement) {
                                delete submitData.paymentTypeId;
                            }
                        }

                        if (scope.action === "undoapproval" || scope.action === "undodisbursal") {
                            delete submitData.locale;
                            delete submitData.dateFormat;
                        } else {
                            submitData.locale = scope.optlang.code;
                            submitData.dateFormat = scope.df;
                        }

                        if (scope.isReject && scope.rejectReason) {
                            submitData.rejectReason = scope.rejectReason;
                        }

                        resourceFactory.LoanAccountResource.save(params, submitData, function (data) {
                            if (params.command === 'disbursementapproval') {
                                scope.showBankDisbursementSuccess(data.changes || {});
                            }
                            location.path('/viewloanaccount/' + data.loanId);
                        }, function (response) {
                            if (params.command === 'disbursementapproval') {
                                scope.showBankDisbursementFailure(response);
                            }
                        });
                    } else {
                        params.loanId = scope.accountId;
                        params.command = scope.isDisbursementPreApprovalRequest ? 'disbursementpreapprovalrequest' : params.command;
                        if (scope.action == "approve") {
                            submitData.approvedOnDate = dateFilter(scope.formData.approvedOnDate, scope.df);
                        } else if (scope.action == "reject") {
                            submitData.rejectedOnDate = dateFilter(scope.formData.rejectedOnDate, scope.df);
                        } else if (scope.action == "withdrawnByClient") {
                            submitData.withdrawnOnDate = dateFilter(scope.formData.withdrawnOnDate, scope.df);
                        }
                        if (scope.action === "undoapproval" || scope.action === "undodisbursal") {
                            delete submitData.locale;
                            delete submitData.dateFormat;
                        } else {
                            submitData.locale = scope.optlang.code;
                            submitData.dateFormat = scope.df;
                        }
                        if (scope.action == "reject") {
                            submitData.rejectReason = scope.rejectReason;
                        }
                        if (scope.action === "undodisbursal" && !confirmUndoDisbursal()) {
                            return;
                        }
                        resourceFactory.LoanAccountResource.save(params, submitData, function (data) {
                            location.path('/viewloanaccount/' + data.loanId);
                        });
                    }
                }
            };

            scope.submitDatatable = function () {
                if (!scope.isReject && scope.hasInvalidMfiCode()) {
                    return;
                }
                if (scope.datatables) {
                    asyncLoop(Object.keys(scope.entityformData.datatables).length, function (loop) {
                        var cnt = loop.iteration();
                        var formData = scope.entityformData.datatables[cnt];
                        formData.registeredTableName = scope.datatables[cnt].registeredTableName;

                        var params = {
                            datatablename: formData.registeredTableName,
                            entityId: routeParams.id,
                            genericResultSet: 'true'
                        };

                        angular.extend(formData.data, {dateFormat: scope.df, locale: scope.optlang.code});

                        _.each(formData.data, function (columnHeader) {
                            if (columnHeader.dateType) {
                                columnHeader = dateFilter(columnHeader.dateType.date, params.dateFormat);
                            } else if (columnHeader.dateTimeType) {
                                columnHeader = dateFilter(columnHeader.columnName.date, scope.df) + " " + dateFilter(columnHeader.columnName.time, scope.tf);
                            }
                        });

                        var action = submitStatus[cnt];
                        resourceFactory.DataTablesResource[action](params, formData.data, function (data) {

                            submitStatus[cnt] = "update";
                            scope.submittedDatatables.push(scope.datatables[cnt].registeredTableName);
                            loop.next();

                        }, function () {
                            rootScope.errorDetails = rootScope.errorDetails || [];
                            rootScope.errorDetails.push({
                                code: 'error.msg.datatable.entry.failed',
                                datatable: scope.datatables[cnt].registeredTableName,
                                args: {params: [{value: scope.datatables[cnt].registeredTableName}]},
                                message: 'Could not save the ' + scope.datatables[cnt].registeredTableName + ' entry.'
                            });
                            loop.break();
                        });

                    }, function () {
                        scope.submit();
                    });
                } else {
                    scope.submit();
                }
            };

            scope.$watch('formData.transactionDate', function () {
                scope.validateRecoveryPaymentDate();
                scope.onDateChange();
                scope.onWriteOffDateChange();
                scope.onPayOffDateChange();
            });


            scope.fieldType = function (type) {
                var fieldType = "";
                if (type) {
                    if (type == 'CODELOOKUP' || type == 'CODEVALUE') {
                        fieldType = 'SELECT';
                    } else if (type == 'DATE') {
                        fieldType = 'DATE';
                    } else if (type == 'DATETIME') {
                        fieldType = 'DATETIME';
                    } else if (type == 'BOOLEAN') {
                        fieldType = 'BOOLEAN';
                    } else {
                        fieldType = 'TEXT';
                    }
                }
                return fieldType;
            };


            scope.onDateChange = function () {
                if (scope.processDate) {
                    var params = {};
                    params.locale = scope.optlang.code;
                    params.dateFormat = scope.df;
                    params.transactionDate = dateFilter(scope.formData.transactionDate, scope.df);
                    params.loanId = scope.accountId;
                    params.command = 'prepayLoan';
                    resourceFactory.loanTrxnsTemplateResource.get(params, function (data) {
                        scope.formData.transactionAmount = data.amount;
                        if (data.penaltyChargesPortion > 0) {
                            scope.showPenaltyPortionDisplay = true;
                        }
                        scope.principalPortion = data.principalPortion;
                        scope.interestPortion = data.interestPortion;
                    });
                }
            };

            scope.fetchClientOtherInfo = function (clientId) {
                resourceFactory.clientOtherInfoResource.getAll({clientId: clientId}, function (data) {
                    if (data.length > 0) {
                        scope.clientOtherInfoData = data[0];
                        scope.setPaymentRecipientInfo();
                        scope.populateFirstTrancheFromClient();
                    }
                    // Surface the (possibly empty) bank fields so the user can fill in what's missing
                    if (scope.showClientOtherInfoForm && scope.shouldRevealClientBankDetails()) {
                        scope.showPaymentDetails = true;
                    }
                });
            }

            scope.filterDisburseFormData = function () {
                if (scope.enableThirdPartyDisbursement) {
                    return;
                }
                const isCashPayment = scope.isCashPayment();
                const isSouthSudan = scope.isSouthSudanSspLoan();
                
                // For South Sudan loans, do NOT filter the vendor details!
                if (isSouthSudan) {
                    if (scope.shouldShowPaymentRecipientInfo() && scope.isPaymentToClient() && !isCashPayment
                            && !scope.isVendorRecipient()) {
                        scope.applyClientPaymentDetailsFromOtherInfo();
                    }
                    return;
                }
                
                // Original logic for non-South Sudan loans
                if ((!scope.isLoanDisbursementRequestEnabled && !isSouthSudan) || (isCashPayment && (scope.isLoanDisbursementRequestEnabled || isSouthSudan))) {
                    delete scope.formData.clientPhoneNumber;
                    delete scope.formData.clientAccountNumber;
                    delete scope.formData.clientBankName;
                    delete scope.formData.beneficiaryName;
                    delete scope.formData.paymentTo;
                } else {
                    if (scope.isPaymentToClient()) {
                        // Prefer the client's stored Other Info, but keep manually entered values when it's blank
                        scope.formData.clientPhoneNumber = scope.clientOtherInfoData.telephoneNumber || scope.formData.clientPhoneNumber;
                        scope.formData.clientAccountNumber = scope.clientOtherInfoData.bankAccountNumber || scope.formData.clientAccountNumber;
                        scope.formData.clientBankName = scope.clientOtherInfoData.bank && scope.clientOtherInfoData.bank.bankName
                            ? scope.clientOtherInfoData.bank.bankName
                            : (scope.clientOtherInfoData.bankName || scope.formData.clientBankName);
                        scope.formData.beneficiaryName = scope.clientName || scope.clientOtherInfoData.clientName
                            || scope.clientOtherInfoData.displayName || '';
                    } else {
                        scope.formData.beneficiaryName = '';
                    }
                }
            }

            scope.$watch('clientId', function() {
                if(scope.action === 'approve' && scope.clientId !== undefined) {
                    scope.fetchClientOtherInfo(scope.clientId);
                }

            });

            scope.$watch('formData.paymentTypeId', function () {
                if (scope.formData.paymentTypeId !== undefined) {
                    scope.showClientOtherInfoForm = scope.shouldShowPaymentRecipientInfo();
                    scope.setPaymentRecipientInfo();
                    // Auto-expand so missing client bank details are visible and can be entered
                    if (scope.showClientOtherInfoForm && scope.shouldRevealClientBankDetails()) {
                        scope.showPaymentDetails = true;
                    }
                }
            });

            scope.$watch('formData.paymentTo', function () {
                if (scope.formData.paymentTo !== undefined) {
                    scope.setPaymentRecipientInfo();
                    scope.computeUsdEquivalent();
                }
            });

            scope.$watch('isSouthSudanSspLoan()', function (isSsp) {
                if (isSsp && scope.isDisbursementReviewAction()) {
                    scope.showPaymentDetails = true;
                    scope.showClientOtherInfoForm = scope.shouldShowPaymentRecipientInfo();
                }
            });

            scope.$watchGroup(['formData.approvedLoanAmount', 'formData.transactionAmount', 'formData.fxRate'], function () {
                scope.computeUsdEquivalent();
            });

            scope.$watch('formData.disbursementType', function () {
                if (scope.formData.disbursementType === 'VENDOR') {
                    scope.formData.paymentTo = 2;
                    // Auto-expand payment details for vendor disbursement to ensure details are captured
                    if (scope.isSouthSudanSspLoan()) {
                        scope.showPaymentDetails = true;
                        // Force recalculation of info form visibility when VENDOR is picked
                        scope.showClientOtherInfoForm = scope.shouldShowPaymentRecipientInfo();
                    }
                } else if (scope.formData.disbursementType === 'CLIENT') {
                    scope.formData.paymentTo = 1;
                    if (scope.isSouthSudanSspLoan()) {
                        scope.showClientOtherInfoForm = scope.shouldShowPaymentRecipientInfo();
                    }
                }
                scope.computeUsdEquivalent();
            });

            scope.$watch('formData.transactionAmount', function () {
                scope.computeUsdEquivalent();
            });

            scope.$watch('formData.fxRate', function () {
                scope.computeUsdEquivalent();
            });

            scope.$watch('form.expectedDisbursementDate', function (newDate) {
                if (scope.action === 'approve' && newDate) {
                    scope.refreshFxRateForDisbursementDate(newDate);
                }
            });

            scope.$watch('formData.actualDisbursementDate', function (newDate) {
                if (scope.isDisbursementReviewAction() && newDate) {
                    scope.refreshFxRateForDisbursementDate(newDate);
                    scope.refreshKenyaCapitalBudgetForDisbursementDate(newDate);
                }
            });

            scope.isMfiCodeAccepted = function () {
                if (!scope.showMfiCode) return false;
                // Hide only for third-party disbursement; Cash and Mobile Money keep MFI at posting.
                return !scope.enableThirdPartyDisbursement;
            };

            scope.isMfiCodeReadOnly = function () {
                const isApprovalOrDRStage = scope.action === "approve"
                    || scope.action === "disbursementpreapprovalrequest"
                    || scope.action === "approveDisbursement"
                    || scope.action === "disbursementapproval";
                const isRepaymentOrPrepay = scope.action === "repayment"
                    || scope.action === "modifytransaction";
                return !(isApprovalOrDRStage || isRepaymentOrPrepay);
            };

            scope.isCashPayment = function () {
                if (!Array.isArray(scope.paymentTypes)) return false;

                const paymentTypeId = scope.formData?.paymentTypeId;

                return scope.paymentTypes
                    .find(pt => pt.id === paymentTypeId)
                    ?.isCashPayment || false;
            };

            scope.isPaymentToClient = function () {
                return scope.formData.paymentTo !== 2;
            };

            scope.isPaymentToSupplier = function () {
                return scope.formData.paymentTo === 2;
            };

            scope.shouldShowPaymentRecipientInfo = function () {
                const isNonCashPayment = !scope.isCashPayment();
                const isApprovalAction = scope.action === 'approve' || scope.action === 'disbursementpreapprovalrequest' || scope.action === 'approveDisbursement' || scope.action === 'disbursementapproval';
                
                // For South Sudan vendor disbursements, always show recipient info regardless of cash payment flag
                if (scope.isSouthSudanSspLoan() && scope.isVendorDisbursement() && isApprovalAction) {
                    return true;
                }

                // Third-party: show partner-supplied supplier payout details on staff review
                if (scope.enableThirdPartyDisbursement && scope.isDisbursementReviewAction()) {
                    return true;
                }
                
                return isApprovalAction && isNonCashPayment;
            };

            scope.isSupplierNonCashPayment = function () {
                return scope.shouldShowPaymentRecipientInfo() && scope.isPaymentToSupplier();
            };

            scope.isMobileMoneyPayment = function () {
                if (!Array.isArray(scope.paymentTypes)) return false;

                const paymentTypeId = scope.formData?.paymentTypeId;

                return scope.paymentTypes
                    .find(pt => pt.id === paymentTypeId)
                    ?.isMobileMoney || false;
            };

            scope.clientOtherInfoHas = function (field) {
                const info = scope.clientOtherInfoData || {};
                if (field === 'clientPhoneNumber') {
                    return !!(info.telephoneNumber || info.clientPhoneNumber);
                }
                if (field === 'clientBankName') {
                    return !!((info.bank && info.bank.bankName) || info.bankName);
                }
                return !!info[field];
            };

            // Bank payments (non-cash, non-mobile-money) to the client need account number + bank name,
            // which normally come from the client's Other Info record. Client Other Info is only
            // fetched on the approval screen, so all of this is scoped to the approve action.
            scope.isClientBankPayment = function () {
                return scope.isApprovalAction() && scope.shouldShowPaymentRecipientInfo()
                    && scope.isPaymentToClient() && !scope.isMobileMoneyPayment();
            };

            scope.isClientBankDetailsMissing = function () {
                return scope.isClientBankPayment()
                    && (!scope.clientOtherInfoHas('bankAccountNumber') || !scope.clientOtherInfoHas('clientBankName'));
            };

            scope.isClientBankPaymentReview = function () {
                return scope.isDisbursementReviewAction() && scope.shouldShowPaymentRecipientInfo()
                    && scope.isPaymentToClient() && !scope.isMobileMoneyPayment();
            };

            scope.isReviewBankDetailsMissing = function () {
                return scope.isClientBankPaymentReview()
                    && (!scope.formData.clientAccountNumber || !scope.formData.clientBankName);
            };

            scope.clientBankDetailsMessageKey = function () {
                if (scope.isReviewBankDetailsMissing()) {
                    return 'label.message.client.bank.details.not.captured';
                }
                var hasAccountNumber = scope.clientOtherInfoHas('bankAccountNumber');
                var hasBankName = scope.clientOtherInfoHas('clientBankName');
                if (hasAccountNumber && !hasBankName) {
                    return 'label.message.client.bank.name.missing';
                }
                if (!hasAccountNumber && hasBankName) {
                    return 'label.message.client.bank.account.missing';
                }
                return 'label.message.client.bank.details.missing';
            };

            scope.shouldRevealClientBankDetails = function () {
                return scope.isClientBankDetailsMissing() || scope.isClientBankPaymentReview();
            };

            scope.clientPaymentFieldValue = function (field) {
                if (field === 'bankAccountNumber') return scope.formData.clientAccountNumber;
                if (field === 'clientBankName') return scope.formData.clientBankName;
                return scope.formData[field];
            };

            scope.isClientPaymentFieldLocked = function (field) {
                if (!scope.isPaymentToClient()) return false;
                if (!scope.clientPaymentFieldValue(field)) return false;
                // Non-approval screens (e.g. disbursement review) keep the fields read-only as before
                if (!scope.isApprovalAction()) return true;
                return scope.clientOtherInfoHas(field);
            };

            scope.isVendorRecipient = function () {
                return scope.isPaymentToSupplier() || scope.isVendorDisbursement();
            };

            scope.applyClientPaymentDetailsFromOtherInfo = function () {
                // Prefer the client's stored Other Info, but keep manually entered values when it's blank
                const info = scope.clientOtherInfoData || {};
                scope.formData.clientPhoneNumber = info.telephoneNumber || info.clientPhoneNumber || scope.formData.clientPhoneNumber || '';
                scope.formData.clientAccountNumber = info.bankAccountNumber || scope.formData.clientAccountNumber || '';
                scope.formData.clientBankName = info.bank && info.bank.bankName
                    ? info.bank.bankName
                    : (info.bankName || scope.formData.clientBankName || '');
            };

            scope.setPaymentRecipientInfo = function () {
                if (scope.isSouthSudanSspLoan() && scope.isVendorRecipient()) {
                    // For South Sudan vendor disbursements, leave saved vendor details as is!
                    return;
                }
                if (!scope.shouldShowPaymentRecipientInfo()) {
                    return;
                }
                if (scope.isPaymentToClient()) {
                    scope.applyClientPaymentDetailsFromOtherInfo();
                    scope.formData.beneficiaryName = scope.clientName || scope.clientOtherInfoData.clientName
                        || scope.clientOtherInfoData.displayName || '';
                } else {
                    scope.formData.clientPhoneNumber = scope.formData.clientPhoneNumber ||'';
                    scope.formData.clientAccountNumber = scope.formData.clientAccountNumber|| '';
                    scope.formData.clientBankName = scope.formData.clientBankName || '';
                    scope.formData.beneficiaryName = '';
                }
            };

            function icReviewLoanDecisionDataObjectToArray(icReviewData, currentLevelNumber) {
                if (!icReviewData) {
                    return [];
                }

                var levelWordByNumber = {
                    1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five',
                    6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten',
                    11: 'Eleven', 12: 'Twelve', 13: 'Thirteen', 14: 'Fourteen', 15: 'Fifteen',
                    16: 'Sixteen', 17: 'Seventeen', 18: 'Eighteen', 19: 'Nineteen', 20: 'Twenty'
                };

                var legacyFieldByLevel = {
                    1: 'icReviewDecisionLevelOneRecommendedAmount',
                    2: 'icReviewDecisionLevelTwoRecommendedAmount',
                    3: 'icReviewDecisionLevelThreeRecommendedAmount',
                    4: 'icReviewDecisionLevelFourRecommendedAmount',
                    5: 'icReviewDecisionLevelFiveRecommendedAmount'
                };

                var amountByLevel = {};
                var levelNumber;

                for (levelNumber = 1; levelNumber <= 5; levelNumber++) {
                    var legacyKey = legacyFieldByLevel[levelNumber];
                    if (legacyKey && icReviewData[legacyKey] != null) {
                        amountByLevel[levelNumber] = icReviewData[legacyKey];
                    }
                }

                if (icReviewData.decisionLevels && icReviewData.decisionLevels.length) {
                    icReviewData.decisionLevels.forEach(function (level) {
                        if (level && level.levelNumber && level.recommendedAmount != null
                                && level.decision === 'APPROVED') {
                            amountByLevel[level.levelNumber] = level.recommendedAmount;
                        }
                    });
                }

                var result = [];
                var maxLevel = currentLevelNumber || 999;

                Object.keys(amountByLevel).map(Number).sort(function (a, b) {
                    return a - b;
                }).forEach(function (levelNum) {
                    if (levelNum < maxLevel && levelWordByNumber[levelNum]) {
                        result.push({
                            label: 'icReviewDecisionLevel' + levelWordByNumber[levelNum] + 'RecommendedAmount',
                            value: amountByLevel[levelNum]
                        });
                    }
                });

                return result;
            }

            function confirmUndoDisbursal() {
                var message = "Are you sure you want to undo this disbursement?";
                if (scope.isTopup) {
                    message = scope.closureLoanAccountNo
                        ? "Undoing this disbursement will reopen loan " + scope.closureLoanAccountNo + ", which this top-up closed. Continue?"
                        : "Undoing this disbursement will reopen the loan this top-up closed. Continue?";
                }
                return confirm(message);
            }

            scope.rejectDisbursement = function () {
                var note = (scope.formData.note || '').trim();
                if (!note) {
                    presentActionError('Note field is mandatory', 'note', 'validation.msg.user.notes.required');
                    return;
                }

                var confirmReject = confirm("Are you sure you want to reject this disbursement?");
                if (!confirmReject) {
                    return;
                }

                var params = {loanId: scope.accountId, command: 'rejectDisbursement'};
                resourceFactory.LoanAccountResource.save(params, { note: note }, function (data) {
                    location.path('/viewloanaccount/' + data.loanId);
                });
            };

            scope.rejectICLevel = function () {
                // Check if this is a dynamic IC level (6+) - delegate to the proper function
                if (scope.isDynamicIcReviewLevel(scope.action)) {
                    scope.rejectDynamicICLevel();
                    return;
                }

                var params = {loanId: scope.accountId, command: 'reject'};

                var confirmReject = confirm("Are you sure you want to reject this loan level?");
                if (!confirmReject) {
                    return;
                }
                var payload = {
                    rejectedOnDate: dateFilter(scope.formData[scope.modelName],scope.df) || dateFilter(new Date(),scope.df),
                    dateFormat: scope.df,
                    locale: scope.optlang.code,
                    note: scope.formData.note

                };

                // Call backend API to reject disbursement and move back to awaiting approval
                resourceFactory.LoanAccountResource.save(params, payload, function (data) {
                    // Redirect to loan view after successful rejection
                    location.path('/viewloanaccount/' + data.loanId);
                });
            };

            // Reject function for dynamic IC Review Levels (6+)
            scope.rejectDynamicICLevel = function () {
                var levelNumber = scope.getIcReviewLevelNumber(scope.action);

                var confirmReject = confirm("Are you sure you want to reject this loan at IC Review Level " + levelNumber + "?");
                if (!confirmReject) {
                    return;
                }

                var payload = {
                    rejectedOnDate: dateFilter(scope.formData[scope.modelName], scope.df) || dateFilter(new Date(), scope.df),
                    dateFormat: scope.df,
                    locale: scope.optlang.code,
                    note: scope.formData.note
                };

                // Call backend API using command: 'reject' (same as levels 1-5)
                var params = {loanId: scope.accountId, command: 'reject'};
                resourceFactory.LoanAccountResource.save(params, payload, function (data) {
                    // Redirect to loan view after successful rejection
                    location.path('/viewloanaccount/' + data.loanId);
                });
            };

            scope.handleReject = function () {
                // Only validate the note field if it is shown and mandatory
                if (scope.showNoteField && scope.noteFieldMandatory && !((scope.formData.note || '').trim())) {
                    presentActionError('Note field is mandatory', 'note', 'validation.msg.user.notes.required');
                    return; // Prevent submission if note is invalid
                }
                switch (scope.action) {
                    case 'disbursementpreapprovalrequest':
                    case 'approveDisbursement':
                        scope.rejectDisbursement();
                        break;
                    case 'icreviewlevelone':
                    case 'icreviewleveltwo':
                    case 'icreviewlevelthree':
                    case 'icreviewlevelfour':
                    case 'icreviewlevelfive':
                        scope.rejectICLevel();
                        break;
                    // Dynamic IC Review Levels (6+)
                    case 'icreviewlevelsix':
                    case 'icreviewlevelseven':
                    case 'icreviewleveleight':
                    case 'icreviewlevelnine':
                    case 'icreviewlevelten':
                    case 'icreviewleveleleven':
                    case 'icreviewleveltwelve':
                    case 'icreviewlevelthirteen':
                    case 'icreviewlevelfourteen':
                    case 'icreviewlevelfifteen':
                    case 'icreviewlevelsixteen':
                    case 'icreviewlevelseventeen':
                    case 'icreviewleveleighteen':
                    case 'icreviewlevelnineteen':
                    case 'icreviewleveltwenty':
                        scope.rejectDynamicICLevel();
                        break;
                    // add more cases as needed
                    default:
                        // fallback or error
                        break;
                }
            };



        }
    });
    mifosX.ng.application.controller('LoanAccountActionsController', ['$scope', '$rootScope', 'ResourceFactory', '$location', '$routeParams', 'dateFilter', '$translate', '$filter', '$uibModal', mifosX.controllers.LoanAccountActionsController]).run(function ($log) {
        $log.info("LoanAccountActionsController initialized");
    });
}(mifosX.controllers || {}));
