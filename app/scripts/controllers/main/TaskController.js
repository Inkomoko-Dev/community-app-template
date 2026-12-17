(function (module) {
    mifosX.controllers = _.extend(module, {
        TaskController: function (scope, resourceFactory, route, dateFilter, $uibModal, location, $rootScope, $translate) {
            scope.clients = [];
            scope.loans = [];
            scope.offices = [];
            var idToNodeMap = {};
            scope.formData = {};
            scope.loanTemplate = {};
            scope.loanDisbursalTemplate = {};
            scope.disbursementApprovalSelected = {}; // id => true/false
            scope.disbursementApprovalTemplate = {}; // id => loan object
            scope.date = {};
            scope.checkData = [];
            scope.isCollapsed = true;
            scope.approveData = {};
            scope.restrictDate = new Date();
            //this value will be changed within each specific tab
            scope.requestIdentifier = "loanId";
            scope.isExtendLoanLifeCycleConfig = false;
            scope.pendingHistoricalCorrections = [];
            scope.pendingCreditDecisionProfiles = [];

            // CGLT-656: historical penalty waivers held for approval. Loaded on tab select rather than up front,
            // matching the other queues on this screen.
            scope.getPendingHistoricalCorrections = function () {
                resourceFactory.historicalPenaltyWaiverResource.getAll({}, function (data) {
                    scope.pendingHistoricalCorrections = data || [];
                });
            };

            // CGLT-886 TC-17: dedicated Maker & Checker queue for credit decision profiles awaiting approval. A profile
            // can have a version waiting for approval and a request to go Live; each is its own row so each can be
            // approved or rejected here without opening the profile.
            scope.getPendingCreditDecisionProfiles = function () {
                resourceFactory.creditDecisionProfileResource.getAll(function (profiles) {
                    var rows = [];
                    _.each(profiles || [], function (profile) {
                        var pending = _.find(profile.versions, function (v) {
                            return v.status === 'PENDING';
                        });
                        if (pending) {
                            rows.push({
                                type: 'version',
                                id: profile.id,
                                name: profile.name,
                                versionNo: pending.versionNo,
                                submittedBy: pending.submittedBy || pending.preparedBy,
                                preparedBy: pending.preparedBy
                            });
                        }
                        if (profile.pendingMode) {
                            rows.push({
                                type: 'live',
                                id: profile.id,
                                name: profile.name,
                                submittedBy: profile.pendingBy,
                                preparedBy: profile.pendingBy
                            });
                        }
                    });
                    scope.pendingCreditDecisionProfiles = rows;
                });
            };

            // Search box above the queue: matches the profile name, the person who sent it, and the version (v2 or 2).
            scope.creditDecisionFilter = {text: ''};
            scope.matchesCreditDecisionFilter = function (row) {
                var text = (scope.creditDecisionFilter.text || '').trim().toLowerCase();
                if (!text) {
                    return true;
                }
                var haystack = [row.name, row.submittedBy, row.versionNo ? 'v' + row.versionNo : ''].join(' ').toLowerCase();
                return haystack.indexOf(text) >= 0;
            };

            scope.openCreditDecisionProfile = function (profile) {
                location.path('/creditdecision/profile/' + profile.id);
            };

            scope.canSeeCreditDecisionTasks = function () {
                return scope.hasPermission('APPROVE_CREDITDECISION')
                    || scope.hasPermission('ACTIVATE_CREDITDECISION_CHECKER')
                    || scope.hasPermission('READ_CREDITDECISION');
            };

            function canApproveCreditDecision() {
                return scope.hasPermission('APPROVE_CREDITDECISION') || scope.hasPermission('ACTIVATE_CREDITDECISION_CHECKER');
            }

            function sameCreditDecisionUser(name) {
                var session = scope.currentSession || ($rootScope && $rootScope.currentSession);
                var user = session && session.user;
                var me = user && (user.name || user.username);
                return !!name && !!me && name.toLowerCase() === me.toLowerCase();
            }

            // Whoever prepared or sent it cannot approve it. The server refuses it too; this only keeps the button away.
            scope.canApproveCreditDecisionTask = function (row) {
                return canApproveCreditDecision() && !sameCreditDecisionUser(row.preparedBy) && !sameCreditDecisionUser(row.submittedBy);
            };

            // A version is returned by someone other than its maker. A Live request can be turned down by any approver
            // (the profile page offers the same as "Cancel request").
            scope.canRejectCreditDecisionTask = function (row) {
                return row.type === 'live' ? canApproveCreditDecision() : scope.canApproveCreditDecisionTask(row);
            };

            function askCreditDecision(templateId, row, onOk) {
                $uibModal.open({
                    templateUrl: templateId,
                    controller: ['$scope', '$uibModalInstance', 'data', function ($scope, $uibModalInstance, data) {
                        $scope.data = data;
                        $scope.form = {reason: ''};
                        $scope.attempted = false;
                        $scope.ok = function () {
                            $scope.attempted = true;
                            if (templateId === 'cdTaskReject.html' && data.type === 'version' && !$scope.form.reason.trim()) {
                                return;
                            }
                            $uibModalInstance.close($scope.form.reason.trim());
                        };
                        $scope.cancel = function () {
                            $uibModalInstance.dismiss('cancel');
                        };
                    }],
                    resolve: {
                        data: function () {
                            return row;
                        }
                    }
                }).result.then(onOk, function () {
                });
            }

            function creditDecisionDone(row) {
                return function () {
                    row.busy = false;
                    scope.getPendingCreditDecisionProfiles();
                };
            }

            scope.approveCreditDecisionTask = function (row) {
                askCreditDecision('cdTaskApprove.html', row, function () {
                    row.busy = true;
                    var done = creditDecisionDone(row);
                    var failed = function () {
                        row.busy = false;
                    };
                    if (row.type === 'live') {
                        resourceFactory.creditDecisionModeResource.command({profileId: row.id, command: 'approve'}, {}, done, failed);
                    } else {
                        resourceFactory.creditDecisionVersionResource.command({profileId: row.id, versionNo: row.versionNo, command: 'approve'}, {}, done, failed);
                    }
                });
            };

            scope.rejectCreditDecisionTask = function (row) {
                askCreditDecision('cdTaskReject.html', row, function (reason) {
                    row.busy = true;
                    var done = creditDecisionDone(row);
                    var failed = function () {
                        row.busy = false;
                    };
                    if (row.type === 'live') {
                        resourceFactory.creditDecisionModeResource.command({profileId: row.id, command: 'cancel'}, {}, done, failed);
                    } else {
                        resourceFactory.creditDecisionVersionResource.command({profileId: row.id, versionNo: row.versionNo, command: 'reject'}, {reason: reason}, done, failed);
                    }
                });
            };

            scope.approveHistoricalCorrection = function (waiver) {
                resourceFactory.historicalPenaltyWaiverResource.approve({ waiverId: waiver.id }, {}, function () {
                    scope.getPendingHistoricalCorrections();
                });
            };

            scope.rejectHistoricalCorrection = function (waiver) {
                var reason = window.prompt('Reason for rejecting this historical penalty waiver');
                if (!reason) {
                    return;
                }
                resourceFactory.historicalPenaltyWaiverResource.reject({ waiverId: waiver.id }, { reason: reason }, function () {
                    scope.getPendingHistoricalCorrections();
                });
            };

            scope.itemsPerPage = 15;

            scope.loanRescheduleData = [];
            scope.checkForBulkLoanRescheduleApprovalData = [];
            scope.rescheduleData = function () {
                resourceFactory.loanRescheduleResource.getAll({command: 'pending'}, function (data) {
                    scope.loanRescheduleData = data;
                });
            };
            scope.rescheduleData();
            resourceFactory.configurationResourceByName.get({name: 'Add-More-Stages-To-A-Loan-Life-Cycle'}, function (data) {
                scope.isExtendLoanLifeCycleConfig = data.enabled;
            });

            // Fetch configured IC Review Levels from backend
            scope.configuredIcLevels = {};
            scope.activeIcReviewLevels = [];

            // Initialize empty data arrays for all possible IC Review Levels (1-10)
            // These will be populated only for configured levels
            var levelNames = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
            levelNames.forEach(function(name) {
                scope['loanPendingIcReviewLevel' + name + 'Data'] = [];
            });

            resourceFactory.getApprovalMatrixEngineTemplateResource.get(function (data) {
                if (data && data.activeIcReviewLevels) {
                    scope.activeIcReviewLevels = data.activeIcReviewLevels;

                    // Process each configured level from backend
                    data.activeIcReviewLevels.forEach(function(level) {
                        // Create a map for quick lookup
                        scope.configuredIcLevels[level.levelNumber] = level;

                        // Get level name from levelNumber (1 -> 'One', 2 -> 'Two', etc.)
                        var levelName = levelNames[level.levelNumber - 1];
                        if (!levelName) return;

                        var dataKey = 'loanPendingIcReviewLevel' + levelName + 'Data';

                        // Fetch pending loans for this level using state value from backend
                        var stateValue = level.stateValue || level.decisionState || level.loanDecisionState;
                        if (stateValue) {
                            resourceFactory.getAllLoansPendingDecisionEngineResource.getAll({
                                nextLoanDecisionState: String(stateValue)
                            }, function (loansData) {
                                scope[dataKey] = loansData;
                            });
                        }
                    });
                }
            });

            // Helper function to check if an IC level is configured
            scope.isIcLevelConfigured = function(levelNumber) {
                return scope.configuredIcLevels[levelNumber] !== undefined;
            };

            //Review Application
            scope.loanPendingReviewApplicationData = [];
            scope.getLoanPendingReviewApplication = function () {
                var nextLoanDecisionStateValue = '100'; //100 will be interpreted as null in Backend
                resourceFactory.getAllLoansPendingDecisionEngineResource.getAll({nextLoanDecisionState: nextLoanDecisionStateValue}, function (data) {
                    scope.loanPendingReviewApplicationData = data;
                });
            };
            scope.getLoanPendingReviewApplication();

            //Due Diligence
            scope.loanPendingDueDiligenceData = [];
            scope.getLoanPendingDueDiligence = function () {
                var nextLoanDecisionStateValue = '1000';
                resourceFactory.getAllLoansPendingDecisionEngineResource.getAll({nextLoanDecisionState: nextLoanDecisionStateValue}, function (data) {
                    scope.loanPendingDueDiligenceData = data;
                });
            };
            scope.getLoanPendingDueDiligence();

            //Prepare And Sign Contract
            scope.loanPendingPrepareAndSignContractData = [];
            scope.getLoanPendingPrepareAndSignContract = function () {
                var nextLoanDecisionStateValue = '1900';
                resourceFactory.getAllLoansPendingDecisionEngineResource.getAll({nextLoanDecisionState: nextLoanDecisionStateValue}, function (data) {
                    scope.loanPendingPrepareAndSignContractData = data;
                });
            };
            scope.getLoanPendingPrepareAndSignContract();


            resourceFactory.checkerInboxResource.get({templateResource: 'searchtemplate'}, function (data) {
                scope.checkerTemplate = data;
            });
            resourceFactory.checkerInboxResource.search(function (data) {
                scope.searchData = data;
            });
            scope.viewUser = function (item) {
                scope.userTypeahead = true;
                scope.formData.user = item.id;
            };

            // Toggle all checkboxes in a collection
            scope.toggleAllCheckboxes = function(collection, template) {
                const allChecked = scope.allCheckboxesMet(collection, template);
                angular.forEach(collection, function(item) {
                    template[item.id] = !allChecked;
                });
            };

            // Check if all checkboxes in a collection are checked
            scope.allCheckboxesMet = function(collection, template) {
                if (!collection) {return false;}
                return collection.every(item => template[item.id] === true);
            };

            // For loans awaiting approval (grouped by office)
            scope.loanApprovalAllCheckBoxesClicked = function(office) {
                if (!office || !office.loans) { return; }
                scope.toggleAllCheckboxes(office.loans, scope.loanTemplate);
            };

            scope.loanApprovalAllCheckBoxesMet = function(office) {
                if (!office || !office.loans) { return false; }
                return scope.allCheckboxesMet(office.loans, scope.loanTemplate);
            };

            // Helper function to get IC Review Level data by level name
            scope.getIcReviewLevelData = function(levelName) {
                return scope['loanPendingIcReviewLevel' + levelName + 'Data'] || [];
            };

            // For loan disbursal
            scope.loanDisbursalAllCheckBoxesClicked = function(office) {
                scope.toggleAllCheckboxes(office.awaitingDisbursalLoans, scope.loanDisbursalTemplate);
            };

            scope.loanDisbursalAllCheckBoxesMet = function(office) {
                return scope.allCheckboxesMet(office.awaitingDisbursalLoans, scope.loanDisbursalTemplate);
            };

            // For loan disbursement approval
            scope.disbursementApprovalAllCheckBoxesClicked = function(office) {
                scope.toggleAllCheckboxes(office.disbursementLoans, scope.disbursementApprovalSelected);
            };

            scope.disbursementApprovalAllCheckBoxesMet = function(office) {
                scope.allCheckboxesMet(office.disbursementLoans, scope.disbursementApprovalSelected);
            };

            // For client approvals
            scope.clientApprovalAllCheckBoxesClicked = function(officeName) {
                scope.toggleAllCheckboxes(scope.groupedClients[officeName], scope.approveData);
            };

            scope.clientApprovalAllCheckBoxesMet = function(officeName) {
                return scope.allCheckboxesMet(scope.groupedClients[officeName], scope.approveData);
            };

            // For checker inbox
            scope.checkerInboxAllCheckBoxesClicked = function() {
                scope.toggleAllCheckboxes(scope.searchData, scope.checkData);
            };

            scope.checkerInboxAllCheckBoxesMet = function() {
                return scope.allCheckboxesMet(scope.searchData, scope.checkData);
            };

            // For bulk loan reschedule
            scope.checkerInboxAllCheckBoxesClickedForBulkLoanRescheduleApproval = function() {
                scope.toggleAllCheckboxes(scope.loanRescheduleData, scope.checkForBulkLoanRescheduleApprovalData);
            };

            scope.checkerInboxAllCheckBoxesMetForBulkLoanRescheduleApproval = function() {
                return scope.allCheckboxesMet(scope.loanRescheduleData, scope.checkForBulkLoanRescheduleApprovalData);
            };



            scope.approveOrRejectChecker = function (action) {
                if (scope.checkData) {
                    $uibModal.open({
                        templateUrl: 'approvechecker.html',
                        controller: CheckerApproveCtrl,
                        resolve: {
                            action: function () {
                                return action;
                            }
                        }
                    });
                }
            };
            var CheckerApproveCtrl = function ($scope, $uibModalInstance, action) {
                $scope.action = action;
                $scope.note = '';
                $scope.approve = function () {
                    var totalApprove = 0;
                    var approveCount = 0;
                    _.each(scope.checkData, function (value, key) {
                        if (value == true) {
                            totalApprove++;
                        }
                    });
                    _.each(scope.checkData, function (value, key) {
                        if (value == true) {

                            resourceFactory.checkerInboxResource.save({
                                templateResource: key,
                                command: action
                            }, {note: $scope.note}, function (data) {
                                approveCount++;
                                if (approveCount == totalApprove) {
                                    scope.search();
                                }
                            }, function (data) {
                                approveCount++;
                                if (approveCount == totalApprove) {
                                    scope.search();
                                }
                            });
                        }
                    });
                    scope.checkData = {};
                    $uibModalInstance.close('approve');

                };
                $scope.cancel = function () {
                    $uibModalInstance.dismiss('cancel');
                };
            };

            scope.deleteChecker = function () {
                if (scope.checkData) {
                    $uibModal.open({
                        templateUrl: 'deletechecker.html',
                        controller: CheckerDeleteCtrl
                    });
                }
            };
            var CheckerDeleteCtrl = function ($scope, $uibModalInstance) {
                $scope.delete = function () {
                    var totalDelete = 0;
                    var deleteCount = 0
                    _.each(scope.checkData, function (value, key) {
                        if (value == true) {
                            totalDelete++;
                        }
                    });
                    _.each(scope.checkData, function (value, key) {
                        if (value == true) {

                            resourceFactory.checkerInboxResource.delete({templateResource: key}, {}, function (data) {
                                deleteCount++;
                                if (deleteCount == totalDelete) {
                                    scope.search();
                                }
                            }, function (data) {
                                deleteCount++;
                                if (deleteCount == totalDelete) {
                                    scope.search();
                                }
                            });
                        }
                    });
                    scope.checkData = {};
                    $uibModalInstance.close('delete');
                };
                $scope.cancel = function () {
                    $uibModalInstance.dismiss('cancel');
                };
            };

            scope.approveClient = function () {
                if (scope.approveData) {
                    $uibModal.open({
                        templateUrl: 'approveclient.html',
                        controller: ApproveClientCtrl,
                        resolve: {
                            items: function () {
                                return scope.approveData;
                            }
                        }
                    });
                }
            };

            $('#mifos-reskin-ui-container').on('scroll', function () {
                if ($(this).scrollTop() > 100) {
                    $('.head-affix').css({
                        position: "fixed",
                        top: "50px",
                        width: "80%"
                    });

                } else {
                    $('.head-affix').css({
                        position: 'static',
                        width: "100%"
                    });
                }
            });

            var ApproveClientCtrl = function ($scope, $uibModalInstance, items) {
                $scope.restrictDate = new Date();
                $scope.date = {};
                $scope.date.actDate = new Date();
                $scope.approve = function (act) {
                    var activate = {}
                    activate.activationDate = dateFilter(act, scope.df);
                    activate.dateFormat = scope.df;
                    activate.locale = scope.optlang.code;
                    var totalClient = 0;
                    var clientCount = 0
                    _.each(items, function (value, key) {
                        if (value == true) {
                            totalClient++;
                        }
                    });

                    scope.batchRequests = [];
                    scope.requestIdentifier = "clientId";

                    var reqId = 1;
                    _.each(items, function (value, key) {
                        if (value == true) {
                            scope.batchRequests.push({
                                requestId: reqId++, relativeUrl: "clients/" + key + "?command=activate",
                                method: "POST", body: JSON.stringify(activate)
                            });
                        }
                    });

                    resourceFactory.batchResource.post(scope.batchRequests, function (data) {
                        for (var i = 0; i < data.length; i++) {
                            if (data[i].statusCode = '200') {
                                clientCount++;
                                if (clientCount == totalClient) {
                                    route.reload();
                                }
                            }

                        }
                    });

                    scope.approveData = {};
                    $uibModalInstance.close('delete');
                };
                $scope.cancel = function () {
                    $uibModalInstance.dismiss('cancel');
                };
            };

            scope.routeTo = function (id) {
                location.path('viewcheckerinbox/' + id);
            };

            scope.routeToClient = function (id) {
                location.path('viewclient/' + id);
            };

            resourceFactory.officeResource.getAllOffices(function (data) {
                const idToNodeMap = {};
                scope.offices = data.map(office => {
                    office.loans = [];
                    office.awaitingDisbursalLoans = [];
                    office.disbursementLoans = [];
                    idToNodeMap[office.id] = office;
                    return office;
                });

                function placeLoansOnTabs(loans) {
                    scope.offices.forEach(office => {
                        office.loans.length = 0;
                        office.awaitingDisbursalLoans.length = 0;
                        office.disbursementLoans.length = 0;
                    });

                    loans.forEach(loan => {
                        let office = null;

                        if (loan.clientOfficeId) {
                            office = idToNodeMap[loan.clientOfficeId];
                        } else if (loan.group && loan.group.officeId) {
                            office = idToNodeMap[loan.group.officeId];
                        }

                        if (!office) {return;}

                        var subStatusId = loan.subStatus && loan.subStatus.id;
                        // Same gate as the loan account Disbursement Request button: an active multi-tranche
                        // loan with a tranche still waiting. Sub-status 200 is already with the payment hub,
                        // and 300 belongs on Disbursement Approval.
                        var laterTrancheRequest = loan.status.id === 300 && loan.multiDisburseLoanListing && loan.nextTrancheNumber
                            && subStatusId !== 200 && subStatusId !== 300;

                        if ((loan.status.id === 200 && !subStatusId) || laterTrancheRequest) {
                            office.awaitingDisbursalLoans.push(loan);
                        }

                        // Disbursement Approval: substatus 300, including a later tranche on an active loan.
                        else if (subStatusId === 300 && (loan.status.id === 200
                            || (loan.status.id === 300 && loan.multiDisburseLoanListing && loan.nextTrancheNumber))) {
                            office.disbursementLoans.push(loan);
                            scope.disbursementApprovalTemplate[loan.id] = loan;
                        }

                        // Pending Approval: the status 100 query is already limited to decision state 1900.
                        else if (loan.status.id === 100) {
                            office.loans.push(loan);
                        }
                    });

                    scope.offices.forEach(office => {
                        office.totalLoanAmount = office.loans.reduce((sum, l) => sum + (l.principal || 0), 0);
                        office.totalAwaitingDisbursal = office.awaitingDisbursalLoans.reduce((sum, l) => sum + (l.principal || 0), 0);
                        office.totalDisbursementNet = office.disbursementLoans.reduce(
                            (sum, l) => sum + (l.expectedNetDisbursalAmount || l.principal || 0), 0
                        );
                    });

                    scope.grandTotalDisbursementNet = scope.offices.reduce(
                        (sum, o) => sum + (o.totalDisbursementNet || 0), 0
                    );

                    scope.offices = scope.offices.filter(o =>
                        (o.loans && o.loans.length) ||
                        (o.awaitingDisbursalLoans && o.awaitingDisbursalLoans.length) ||
                        (o.disbursementLoans && o.disbursementLoans.length)
                    );
                }

                scope.loanResource = function () {
                    var searches = [
                        'l.loan_status_id = 200 AND l.loan_sub_status_id IS NULL',
                        'l.loan_status_id = 200 AND l.loan_sub_status_id = 300',
                        'l.loan_status_id = 300 AND l.multi_disburse_loan = 1 AND (l.loan_sub_status_id IS NULL OR l.loan_sub_status_id > 300)',
                        'l.loan_status_id = 300 AND l.multi_disburse_loan = 1 AND l.loan_sub_status_id = 300',
                        'l.loan_status_id = 100 AND l.loan_decision_state = 1900'
                    ];
                    var pageSize = 200;
                    var loans = [];
                    var pending = searches.length;

                    function finishSearch() {
                        pending--;
                        if (pending === 0) {
                            placeLoansOnTabs(loans);
                        }
                    }

                    function fetchPage(sqlSearch, offset) {
                        resourceFactory.loanResource.getAllLoans({
                            limit: pageSize,
                            offset: offset,
                            sqlSearch: sqlSearch
                        }, function (loanData) {
                            var pageItems = loanData.pageItems || [];
                            loans = loans.concat(pageItems);
                            if (pageItems.length === pageSize) {
                                fetchPage(sqlSearch, offset + pageSize);
                                return;
                            }
                            finishSearch();
                        }, finishSearch);
                    }

                    searches.forEach(function (sqlSearch) {
                        fetchPage(sqlSearch, 0);
                    });
                };

                scope.loanResource();
            });


            resourceFactory.clientResource.getAllClients({limit: 50, status: 'pending'}, function (data) {
                scope.groupedClients = _.groupBy(data.pageItems, "officeName");
            });

            scope.search = function () {
                scope.isCollapsed = true;
                var reqFromDate = dateFilter(scope.date.from, 'yyyy-MM-dd');
                var reqToDate = dateFilter(scope.date.to, 'yyyy-MM-dd');
                var params = {};
                if (scope.formData.action) {
                    params.actionName = scope.formData.action;
                }

                if (scope.formData.entity) {
                    params.entityName = scope.formData.entity;
                }

                if (scope.formData.resourceId) {
                    params.resourceId = scope.formData.resourceId;
                }

                if (scope.formData.user) {
                    params.makerId = scope.formData.user;
                }

                if (scope.date.from) {
                    params.makerDateTimeFrom = reqFromDate;
                }

                if (scope.date.to) {
                    params.makerDateTimeto = reqToDate;
                }
                resourceFactory.checkerInboxResource.search(params, function (data) {
                    scope.searchData = data;
                    if (scope.userTypeahead) {
                        scope.formData.user = '';
                        scope.userTypeahead = false;
                        scope.user = '';
                    }
                });
            };


            // ========================
            // 🔁 Generic Bulk Executor
            // ========================
            function backendBankDisbursementFailureMessage(item) {
                try {
                    var responseBody = item && item.body ? JSON.parse(item.body) : {};
                    var backendError = responseBody.errors && responseBody.errors.length
                        ? responseBody.errors[0]
                        : responseBody;
                    return backendError.defaultUserMessage || 'The disbursement could not be sent. Please contact support.';
                } catch (ignore) {
                    // The raw response remains available in backend logs; it is deliberately not shown here.
                    return 'The disbursement could not be sent. Please contact support.';
                }
            }

            scope.bulkBatchExecutor = function ({
                                                    template,
                                                    command,
                                                    extraBody = {},
                                                    extraBodyBuilder = null,
                                                    successMessage,
                                                    failureMessage,
                                                    isBankDisbursement = false,
                                                    getUrl // optional function(loanId) => string
                                                }) {
                const selectedIds = Object.keys(template).filter(id => template[id]);
                if (selectedIds.length === 0) {
                    (scope.$root.presentUserErrors || function (errors) {
                        scope.$root.errorStatus = null;
                        scope.$root.errorDetails = errors;
                    })([{
                        code: 'error.msg.bulk.none.selected',
                        message: 'No items selected for this action.'
                    }], null);
                    return;
                }

                const batchRequests = selectedIds.map((id, i) => {
                    const loan = template[id];
                    let body = extraBodyBuilder ? extraBodyBuilder(loan) : extraBody || {};
                    return {
                        requestId: i + 1,
                        relativeUrl: getUrl ? getUrl(id) : `loans/${id}?command=${command}`,
                        method: "POST",
                        body: JSON.stringify(body)
                    };
                });

                resourceFactory.batchResource.post(
                    batchRequests,
                    function (responses) {
                        let successful = 0;
                        const failedItems = [];
                        var bankSuccessMessage = null;

                        _.each(responses, function (item) {
                            try {
                                const itemId = (() => {
                                    if (item.statusCode === 200) {
                                        const body = JSON.parse(item.body);
                                        template[body.loanId || body.resourceId] = false;
                                        successful++;
                                        if (isBankDisbursement && body.changes && body.changes.defaultUserMessage) {
                                            bankSuccessMessage = body.changes.defaultUserMessage;
                                        }
                                        return body.loanId || body.resourceId;
                                    } else {
                                        const matches = item.relativeUrl.match(/(\d+)/);
                                        return matches ? matches[1] : "unknown";
                                    }
                                })();

                                if (item.statusCode !== 200) {
                                    failedItems.push({
                                        id: itemId,
                                        reason: isBankDisbursement ? backendBankDisbursementFailureMessage(item) : item.body
                                    });
                                }
                            } catch (e) {
                                failedItems.push({
                                    id: "unknown",
                                    reason: isBankDisbursement
                                        ? backendBankDisbursementFailureMessage(item)
                                        : item.body || e.message
                                });
                            }
                        });

                        if (successful > 0) { scope.loanResource(); }

                        let msg = `${isBankDisbursement && bankSuccessMessage
                            ? bankSuccessMessage
                            : successMessage || "Bulk operation complete."}\nSuccessful: ${successful}`;
                        if (failedItems.length > 0) {
                            msg += `\nFailed: ${failedItems.length}`;
                            failedItems.forEach(f => { msg += `\n  Item ${f.id}: ${f.reason}`; });
                        }

                        if (failedItems.length > 0) {
                            (scope.$root.presentUserErrors || function (errors) {
                                scope.$root.errorStatus = null;
                                scope.$root.errorDetails = errors;
                            })([{message: msg}], null);
                        } else {
                            window.alert(msg);
                        }
                    },
                    function (error) {
                        console.error("Batch request failed:", error);
                        if (scope.$root.errorStatus || (scope.$root.errorDetails && scope.$root.errorDetails.length)) {
                            return;
                        }
                        (scope.$root.presentUserErrors || function (errors) {
                            scope.$root.errorStatus = null;
                            scope.$root.errorDetails = errors;
                        })([{
                            message: isBankDisbursement
                                ? 'The disbursement could not be sent. Please contact support.'
                                : (failureMessage || 'The batch request failed. Try again. If this continues, contact support.')
                        }], null);
                    }
                );
            };

            // ========================
            // 📝 Bulk Modal Controller
            // ========================
            var BulkActionModalCtrl = function ($scope, $uibModalInstance, config) {
                $scope.reason = '';

                $scope.cancel = () => $uibModalInstance.dismiss('cancel');

                $scope.confirm = () => {
                    if (config.requireReason && !$scope.reason.trim()) {
                        $scope.errorDetails = [{
                            field: 'reason',
                            code: 'error.msg.field.required',
                            args: {params: [{value: 'Reason'}]},
                            message: 'A reason is required.'
                        }];
                        return;
                    }

                    const extraBody = config.requireReason ? { note: $scope.reason.trim() } : config.extraBody || {};

                    scope.bulkBatchExecutor({
                        template: config.template,
                        command: config.command,
                        extraBody: extraBody,
                        extraBodyBuilder: config.extraBodyBuilder || null,
                        successMessage: config.successMessage,
                        failureMessage: config.failureMessage,
                        isBankDisbursement: config.isBankDisbursement || false,
                        getUrl: config.getUrl
                    });

                    $uibModalInstance.close(config.actionName);
                };
            };

            // ========================
            // 🔔 Open Bulk Action Modal
            // ========================
            scope.openBulkActionModal = function (config) {
                if (!config.template) return;

                $uibModal.open({
                    templateUrl: config.templateUrl,
                    controller: BulkActionModalCtrl,
                    resolve: { config: () => config }
                });
            };

            // ========================
            // 💼 Bulk Actions
            // ========================

            function datedCommandBody(dateFieldName) {
                const body = {
                    dateFormat: scope.df,
                    locale: scope.optlang.code
                };
                body[dateFieldName] = dateFilter(new Date(), scope.df);
                return body;
            }

            // Bulk Loan Approval
            scope.approveLoan = () => scope.openBulkActionModal({
                actionName: "approveLoan",
                templateUrl: 'approveloan.html',
                template: scope.loanTemplate,
                command: 'approve',
                extraBody: datedCommandBody('approvedOnDate'),
                successMessage: "Bulk loan approval completed.",
                failureMessage: "Bulk loan approval failed."
            });

            function loansOnOffices(listName) {
                var loans = [];
                (scope.offices || []).forEach(function (office) {
                    loans = loans.concat(office[listName] || []);
                });
                return loans;
            }

            function warnIfMultiTrancheBulkDisbursement(loans, isSelected) {
                var includesMultiTranche = (loans || []).some(function (loan) {
                    return isSelected(loan) && loan.multiDisburseLoanListing;
                });
                if (!includesMultiTranche) {
                    return false;
                }
                (scope.$root.presentUserErrors || function (errors) {
                    scope.$root.errorStatus = null;
                    scope.$root.errorDetails = errors;
                })([{
                    message: $translate.instant('label.warning.multitranche.bulk.disbursement')
                }], null);
                return true;
            }

            // Bulk Disbursement. Fineract rejects actualDisbursementDate unless dateFormat and locale travel with it.
            scope.disburseLoan = function () {
                if (warnIfMultiTrancheBulkDisbursement(loansOnOffices('awaitingDisbursalLoans'), function (loan) {
                    return scope.loanDisbursalTemplate[loan.id];
                })) {
                    return;
                }
                scope.openBulkActionModal({
                    actionName: 'disburse',
                    templateUrl: 'disburseloan.html',
                    template: scope.loanDisbursalTemplate,
                    command: 'disbursementpreapprovalrequest',
                    extraBody: datedCommandBody('actualDisbursementDate'),
                    successMessage: 'Bulk disbursal completed.',
                    failureMessage: 'Bulk disbursal failed.'
                });
            };

            // Bulk Disbursement Approval
            scope.approveDisbursement = function () {
                const selectedLoanIds = Object.keys(scope.disbursementApprovalSelected)
                    .filter(id => scope.disbursementApprovalSelected[id]);

                if (!selectedLoanIds.length) return;

                if (warnIfMultiTrancheBulkDisbursement(selectedLoanIds.map(function (id) {
                    return scope.disbursementApprovalTemplate[id];
                }), function () {
                    return true;
                })) {
                    return;
                }

                const selectedLoans = {};
                selectedLoanIds.forEach(id => {
                    selectedLoans[id] = scope.disbursementApprovalTemplate[id];
                });

                scope.openBulkActionModal({
                    actionName: "disbursementApproval",
                    templateUrl: 'disbursementapproval.html',
                    template: selectedLoans, // only selected loans
                    command: "disbursementapproval",
                    extraBodyBuilder: function (loan) {
                        return angular.extend(datedCommandBody('actualDisbursementDate'), {
                            note: loan.note || "",
                            externalId: loan.externalId || "",
                            resultCode: loan.resultCode || "",
                            paymentTypeId: loan.paymentType?.id || null,
                            accountNumber: loan.accountNumber || "",
                            checkNumber: loan.checkNumber || "",
                            routingCode: loan.routingCode || "",
                            receiptNumber: loan.receiptNumber || "",
                            bankNumber: loan.bankNumber || "",
                            transactionAmount: loan.principal || null,
                            postDatedChecks: null,
                            netDisbursalAmount: loan.expectedNetDisbursalAmount || loan.netDisbursalAmount || null
                        });
                    },
                    isBankDisbursement: true
                });
            };

            scope.rejectPreDisbursement = () => scope.openBulkActionModal({
                actionName: 'disbursementRejection',
                templateUrl: 'disbursementrejection.html',
                template: scope.loanDisbursalTemplate,
                command: 'rejectDisbursement',
                requireReason: true,
                successMessage: "Bulk disbursement rejection completed.",
                failureMessage: "Bulk disbursement rejection failed."
            });


            // Bulk Disbursement Rejection
            scope.rejectDisbursement = () => scope.openBulkActionModal({
                actionName: 'disbursementRejection',
                templateUrl: 'disbursementrejection.html',
                template: scope.disbursementApprovalTemplate,
                command: 'rejectDisbursement',
                requireReason: true,
                successMessage: "Bulk disbursement rejection completed.",
                failureMessage: "Bulk disbursement rejection failed."
            });

// Bulk Loan Reschedule Approval (custom URL)
            scope.approveBulkLoanReschedule = () => scope.openBulkActionModal({
                actionName: "bulkLoanRescheduleApproval",
                templateUrl: 'loanreschedule.html',
                template: scope.checkForBulkLoanRescheduleApprovalData,
                command: 'approve',
                getUrl: id => `rescheduleloans/${id}?command=approve`,
                extraBody: datedCommandBody('approvedOnDate'),
                successMessage: "Bulk loan reschedule approval completed.",
                failureMessage: "Bulk loan reschedule approval failed."
            });
        }
    });
    mifosX.ng.application.controller('TaskController', ['$scope', 'ResourceFactory', '$route', 'dateFilter', '$uibModal', '$location', '$rootScope', '$translate', mifosX.controllers.TaskController]).run(function ($log) {
        $log.info("TaskController initialized");
    });
}(mifosX.controllers || {}));
