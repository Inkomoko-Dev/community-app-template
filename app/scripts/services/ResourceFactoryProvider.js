(function (module) {
    mifosX.services = _.extend(module, {
        ResourceFactoryProvider: function () {
            var baseUrl = "", apiVer = "/fineract-provider/api/v1", tenantIdentifier = "";
            this.setBaseUrl = function (url) {
                baseUrl = url;
                console.log(baseUrl);
            };

            this.setTenantIdenetifier = function (tenant) {
                tenantIdentifier = tenant;
            }
            this.$get = ['$resource', '$rootScope', function (resource, $rootScope) {
                var defineResource = function (url, paramDefaults, actions) {
                    var tempUrl = baseUrl;
                    $rootScope.hostUrl = tempUrl;
                    $rootScope.tenantIdentifier = tenantIdentifier;
                    return resource(baseUrl + url, paramDefaults, actions);
                };
                return {
                    userResource: defineResource(apiVer + "/users/:userId", { userId: '@userId' }, {
                        getAllUsers: { method: 'GET', params: { fields: "id,firstname,lastname,username,officeName" }, isArray: true },
                        getUser: { method: 'GET', params: {} }
                    }),
                    roleResource: defineResource(apiVer + "/roles/:roleId", { roleId: '@roleId', command: '@command' }, {
                        getAllRoles: { method: 'GET', params: {}, isArray: true },
                        deleteRoles: { method: 'DELETE' },
                        disableRoles: { method: 'POST' },
                        enableRoles: { method: 'POST' }
                    }),
                    rolePermissionResource: defineResource(apiVer + "/roles/:roleId/permissions", { roleId: '@roleId' }, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT' }
                    }),
                    permissionResource: defineResource(apiVer + "/permissions", {}, {
                        get: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' }
                    }),
                    officeResource: defineResource(apiVer + "/offices/:officeId", { officeId: "@officeId" }, {
                        getAllOffices: { method: 'GET', params: {}, isArray: true },
                        getAllOfficesInAlphabeticalOrder: { method: 'GET', params: { orderBy: 'name', sortOrder: 'ASC' }, isArray: true },
                        update: { method: 'PUT' }
                    }),
                    officeImportTemplateResource: defineResource(apiVer + "/offices/bulkimporttemplate", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    importResource: defineResource(apiVer + "/imports", {}, {
                        getImports: { method: 'GET', params: {}, isArray: true }
                    }),
                    clientResource: defineResource(apiVer + "/clients/:clientId/:anotherresource", { clientId: '@clientId', anotherresource: '@anotherresource', status: '@status', limit: '@limit' }, {
                        getAllClients: { method: 'GET', params: { limit: '@limit', status: '@status' } },
                        getAllClientsWithoutStatus: { method: 'GET', params: { limit: '@limit' } },
                        getClientClosureReasons: { method: 'GET', params: {} },
                        getAllClientDocuments: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' },
                        retrieveTransferDate: { method: 'GET', params: {}, isArray: true }
                    }),
                    clientChargesResource: defineResource(apiVer + "/clients/:clientId/charges/:resourceType", { clientId: '@clientId', resourceType: '@resourceType' }, {
                        getCharges: { method: 'GET' },
                        waive: { method: 'POST', params: { command: 'waive' } }
                    }),
                    clientTransactionResource: defineResource(apiVer + "/clients/:clientId/transactions/:transactionId", { clientId: '@clientId', transactionId: '@transactionId' }, {
                        getTransactions: { method: 'GET', isArray: true },
                        undoTransaction: { method: 'POST', params: { command: 'undo' } }
                    }),
                    clientIdentifierResource: defineResource(apiVer + "/client_identifiers/:clientIdentityId/documents", { clientIdentityId: '@clientIdentityId' }, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    clientDocumentsResource: defineResource(apiVer + "/clients/:clientId/documents/:documentId", { clientId: '@clientId', documentId: '@documentId' }, {
                        getAllClientDocuments: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    clientAccountResource: defineResource(apiVer + "/clients/:clientId/accounts", { clientId: '@clientId', fields: '@fields' }, {
                        getAllAccounts: { method: 'GET', params: { fields: '@fields' } }
                    }),
                    clientNotesResource: defineResource(apiVer + "/clients/:clientId/notes/:noteId", { clientId: '@clientId', noteId: '@noteId' }, {
                        getAllNotes: { method: 'GET', params: {}, isArray: true },
                        delete: { method: 'DELETE', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    clientTemplateResource: defineResource(apiVer + "/clients/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    clientIdenfierTemplateResource: defineResource(apiVer + "/clients/:clientId/identifiers/template", { clientId: '@clientId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    clientIdenfierResource: defineResource(apiVer + "/clients/:clientId/identifiers/:id", { clientId: '@clientId', id: '@id' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    clientDocumentTemplateResource: defineResource(apiVer + "/clients/:clientId/documentsuploaded", { clientId: '@clientId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    clientOtherInfoTemplateResource: defineResource(apiVer + "/clients/:clientId/otherInfo/template", { clientId: '@clientId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    clientOtherInfoResource: defineResource(apiVer + "/clients/:clientId/otherInfo", { clientId: '@clientId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                    }),
                    otherInfoResource: defineResource(apiVer + "/clients/:clientId/otherInfo/:otherInfoId", { clientId: '@clientId', otherInfoId: '@otherInfoId' }, {
                        get: { method: 'GET', params: {} },
                        put: { method: 'PUT', params: {} },
                    }),
                    clientOtherInfoEntityResource: defineResource(apiVer + "/clients/:clientId/otherInfo/entity", { clientId: '@clientId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                    }),
                    otherInfoEntityResource: defineResource(apiVer + "/clients/:clientId/otherInfo/entity/:otherInfoId", { clientId: '@clientId', otherInfoId: '@otherInfoId' }, {
                        get: { method: 'GET', params: {} },
                    }),
                    clientRecruitmentSurveyTemplateResource: defineResource(apiVer + "/clients/:clientId/recruitmentSurvey/template", { clientId: '@clientId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    clientRecruitmentSurveyResource: defineResource(apiVer + "/clients/:clientId/recruitmentSurvey/:surveyId", { clientId: '@clientId', surveyId: '@surveyId' }, {
                        get: { method: 'GET', params: {} },
                        put: { method: 'PUT', params: {} },
                    }),
                    recruitmentSurveyResource: defineResource(apiVer + "/clients/:clientId/recruitmentSurvey", { clientId: '@clientId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                    }),
                    surveyResource: defineResource(apiVer + "/surveys/:surveyId", { surveyId: '@surveyId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: { surveyId: '@surveyId' }, isArray: false },
                        update: { method: 'PUT', params: { surveyId: '@surveyId' } },
                        activateOrDeactivate: { method: 'POST', params: { surveyId: '@surveyId', command: '@command' } },
                    }),

                    tasksResource: defineResource(apiVer + "/tasks/:taskId", { taskId: '@taskId' }, {
                        getAll: { method: 'GET', params: { status: '@status' }, isArray: true },
                        get: { method: 'GET', params: { taskId: '@taskId' }, isArray: false },
                        update: { method: 'PUT', params: { surveyId: '@taskId' } },
                    }),
                    surveyScorecardResource: defineResource(apiVer + "/surveys/scorecards/:surveyId", { surveyId: '@surveyId' }, {
                        post: { method: 'POST', params: {}, isArray: false }
                    }),
                    clientSurveyScorecardResource: defineResource(apiVer + "/surveys/scorecards/clients/:clientId", { clientId: '@clientId' }, {
                        get: { method: 'GET', params: { clientId: '@clientId' }, isArray: true }
                    }),
                    groupResource: defineResource(apiVer + "/groups/:groupId/:anotherresource", { groupId: '@groupId', anotherresource: '@anotherresource' }, {
                        get: { method: 'GET', params: {} },
                        getAllGroups: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' }
                    }),
                    groupClients: defineResource(apiVer + "/groups/:groupId", { groupId: '@groupId', associations: '@associations' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    groupSummaryResource: defineResource(apiVer + "/runreports/:reportSource", { reportSource: '@reportSource' }, {
                        getSummary: { method: 'GET', params: {} }
                    }),
                    groupAccountResource: defineResource(apiVer + "/groups/:groupId/accounts", { groupId: '@groupId', fields: '@fields' }, {
                        getAll: { method: 'GET', params: { fields: '@fields' } }
                    }),
                    groupGSIMAccountResource: defineResource(apiVer + "/groups/:groupId/gsimaccounts", {
                        groupId: '@groupId', parentGSIMAccountNo: '@parentGSIMAccountNo',
                        parentGSIMId: '@parentGSIMId'
                    }, {
                        get: { method: 'GET', params: {}, isArray: true },
                        getAllGSimAccountMembersWithOutSavingsAccount: { method: 'GET', params: {}, isArray: true }
                    }),
                    groupGLIMAccountResource: defineResource(apiVer + "/groups/:groupId/glimaccounts", { groupId: '@groupId', parentLoanAccountNo: '@parentLoanAccountNo' }, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    groupNotesResource: defineResource(apiVer + "/groups/:groupId/notes/:noteId", { groupId: '@groupId', noteId: '@noteId' }, {
                        getAllNotes: { method: 'GET', params: {}, isArray: true }
                    }),
                    groupTemplateResource: defineResource(apiVer + "/groups/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    groupMeetingResource: defineResource(apiVer + "/groups/:groupId/meetings/:templateSource", { groupId: '@groupId', templateSource: '@templateSource' }, {
                        getMeetingInfo: { method: 'GET', params: {} }
                    }),
                    attachMeetingResource: defineResource(apiVer + "/:groupOrCenter/:groupOrCenterId/calendars/:templateSource", {
                        groupOrCenter: '@groupOrCenter', groupOrCenterId: '@groupOrCenterId',
                        templateSource: '@templateSource'
                    }, {
                        update: { method: 'PUT' }
                    }),
                    runReportsResource: defineResource(apiVer + "/runreports/:reportSource", { reportSource: '@reportSource' }, {
                        get: { method: 'GET', params: {}, isArray: true },
                        getReport: { method: 'GET', params: {} }
                    }),
                    reportsResource: defineResource(apiVer + "/reports/:id/:resourceType", { id: '@id', resourceType: '@resourceType' }, {
                        get: { method: 'GET', params: { id: '@id' } },
                        getReport: { method: 'GET', params: { id: '@id' }, isArray: true },
                        getReportDetails: { method: 'GET', params: { id: '@id' } },
                        update: { method: 'PUT', params: {} }
                    }),
                    xbrlMixtaxonomyResource: defineResource(apiVer + "/mixtaxonomy", {}, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    xbrlMixMappingResource: defineResource(apiVer + "/mixmapping", {}, {
                        get: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    DataTablesResource: defineResource(apiVer + "/datatables/:datatablename/:entityId/:resourceId", { datatablename: '@datatablename', entityId: '@entityId', resourceId: '@resourceId' }, {
                        getAllDataTables: { method: 'GET', params: {}, isArray: true },
                        getTableDetails: { method: 'GET', params: {} },
                        update: { method: 'PUT' }
                    }),
                    loanProductResource: defineResource(apiVer + "/loanproducts/:loanProductId/:resourceType", { resourceType: '@resourceType', loanProductId: '@loanProductId' }, {
                        getAllLoanProducts: { method: 'GET', params: {}, isArray: true },
                        getProductmix: { method: 'GET', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    chargeResource: defineResource(apiVer + "/charges/:chargeId", { chargeId: '@chargeId' }, {
                        getAllCharges: { method: 'GET', params: {}, isArray: true },
                        getCharge: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    clientcollateralResource: defineResource(apiVer + "/clients/:clientId/collaterals/:collateralParamId", { clientId: '@clientId', collateralParamId: '@collateralParamId' }, {
                        getAllCollaterals: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE' }
                    }),
                    clientcollateralListResource: defineResource(apiVer + "/clients/:clientId/collaterals/list", { clientId: '@clientId' }, {
                        getAllCollaterals: { method: 'GET', params: {}, isArray: true }
                    }),
                    clientcollateralTemplateResource: defineResource(apiVer + "/clients/:clientId/collaterals/template", { clientId: '@clientId', prodId: '@prodId' }, {
                        getAllCollaterals: { method: 'GET', params: { prodId: '@prodId' }, isArray: true },
                    }),
                    clientAdditionalCollateralTemplateResource: defineResource(apiVer + "/clients/:clientId/collaterals/additionalDetailsTemplate", { clientId: '@clientId' }, {
                        template: { method: 'GET', params: {} },
                    }),
                    collateralResource: defineResource(apiVer + "/collateral-management/:collateralId", { collateralId: '@collateralId' }, {
                        getAllCollaterals: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} },
                        save: { method: 'POST', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),
                    collateralTemplateResource: defineResource(apiVer + "/collateral-management/template", {}, {
                        getAllCurrency: { method: 'GET', params: {}, isArray: true },
                    }),
                    chargeTemplateResource: defineResource(apiVer + "/charges/template", {
                        get: { method: 'GET', params: {}, isArray: true },
                        getChargeTemplates: { method: 'GET', params: {} }
                    }),
                    savingProductResource: defineResource(apiVer + "/savingsproducts/:savingProductId/:resourceType", { savingProductId: '@savingProductId', resourceType: '@resourceType' }, {
                        getAllSavingProducts: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    savingProductsFloatingInterestRateResource: defineResource(apiVer + "/savingsproducts/:savingProductId/floatinginterestrates/:floatingInterestRateId", { savingProductId: '@savingProductId', floatingInterestRateId: '@floatingInterestRateId' }, {
                        getAllSavingProductFloatingInterestRates: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: {} },
                        save: { method: 'POST', params: {} },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE' }
                    }),
                    fixedDepositProductResource: defineResource(apiVer + "/fixeddepositproducts/:productId/:resourceType", { productId: '@productId', resourceType: '@resourceType' }, {
                        getAllFixedDepositProducts: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    recurringDepositProductResource: defineResource(apiVer + "/recurringdepositproducts/:productId/:resourceType", { productId: '@productId', resourceType: '@resourceType' }, {
                        getAllRecurringDepositProducts: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),

                    interestRateChartResource: defineResource(apiVer + "/interestratecharts/:chartId/:resourceType", { chartId: '@chartId', resourceType: '@resourceType' }, {
                        getInterestRateChart: { method: 'GET', params: { productId: '@productId', template: '@template', associations: '@chartSlabs' }, isArray: true },
                        update: { method: 'PUT', params: {} },
                        getAllInterestRateCharts: { method: 'GET', params: { productId: '@productId' }, isArray: true }
                    }),
                    batchResource: defineResource(apiVer + "/batches", {}, {
                        post: { method: 'POST', params: {}, isArray: true }
                    }),
                    loanResource: defineResource(apiVer + "/loans/:loanId/:resourceType/:resourceId", { resourceType: '@resourceType', loanId: '@loanId', resourceId: '@resourceId', limit: '@limit', sqlSearch: '@sqlSearch' }, {
                        getAllLoans: { method: 'GET', params: { limit: '@limit', offset: '@offset', sqlSearch: '@sqlSearch' } },
                        getAllNotes: { method: 'GET', params: {}, isArray: true },
                        getAllCollaterals: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    excessRefundResource: defineResource(apiVer + "/excess-refunds/:refundId", { refundId: '@refundId', loanId: '@loanId', status: '@status', batchId: '@batchId', command: '@command' }, {
                        getAll: { method: 'GET', isArray: true },
                        get: { method: 'GET' },
                        save: { method: 'POST' },
                        command: { method: 'POST', params: { command: '@command' } }
                    }),
                    excessRefundTemplateResource: defineResource(apiVer + "/loans/:loanId/excess-refund-template", { loanId: '@loanId' }, {
                        get: { method: 'GET' }
                    }),
                    excessRefundTemplateByAccountResource: defineResource(apiVer + "/loans/by-account/:accountNo/excess-refund-template", { accountNo: '@accountNo' }, {
                        get: { method: 'GET' }
                    }),
                    excessRefundBatchResource: defineResource(apiVer + "/excess-refund-batches/:batchId", { batchId: '@batchId', command: '@command' }, {
                        save: { method: 'POST' },
                        command: { method: 'POST', params: { command: '@command' } }
                    }),
                    loanChargeTemplateResource: defineResource(apiVer + "/loans/:loanId/charges/template", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanChargesResource: defineResource(apiVer + "/loans/:loanId/charges/:chargeId", { loanId: '@loanId', chargeId: '@chargeId' }, {
                        adjust: {
                            method: 'POST',
                            params: { command: 'adjust' }
                        },
                        historicalWaive: {
                            method: 'POST',
                            params: { command: 'historicalwaive' }
                        },
                        get: {
                            method: 'GET'
                        }
                    }),
                    historicalPenaltyWaiverPreviewResource: defineResource(apiVer + "/loans/:loanId/charges/:chargeId/historicalwaiver/preview", { loanId: '@loanId', chargeId: '@chargeId' }, {
                        get: { method: 'GET' }
                    }),
                    historicalPenaltyWaiverResource: defineResource(apiVer + "/loans/historicalpenaltywaivers/:waiverId", { waiverId: '@waiverId' }, {
                        getAll: { method: 'GET', isArray: true },
                        get: { method: 'GET' },
                        approve: { method: 'POST', params: { command: 'approve' } },
                        reject: { method: 'POST', params: { command: 'reject' } }
                    }),
                    historicalPenaltyWaiversByLoanResource: defineResource(apiVer + "/loans/historicalpenaltywaivers/loans/:loanId", { loanId: '@loanId' }, {
                        getAll: { method: 'GET', isArray: true }
                    }),
                    loanCollateralTemplateResource: defineResource(apiVer + "/loans/:loanId/collaterals/template", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanTrxnsTemplateResource: defineResource(apiVer + "/loans/:loanId/transactions/template", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanTemplateResource: defineResource(apiVer + "/loans/:loanId/template", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanTrxnsResource: defineResource(apiVer + "/loans/:loanId/transactions/:transactionId", { loanId: '@loanId', transactionId: '@transactionId' }, {
                        get: { method: 'GET', params: {} },
                        save: { method: 'POST', params: {} },
                        editDisbursementInsurance: { method: 'POST', params: { command: 'editDisbursementInsurance' } }
                    }),
                    loancollateralResource: defineResource(apiVer + "/loan-collateral-management/:collateralId", { collateralId: '@collateralId' }, {
                        get: { method: 'GET', params: {} },
                    }),
                    LoanAccountResource: defineResource(apiVer + "/loans/:loanId/:resourceType/:chargeId", { loanId: '@loanId', resourceType: '@resourceType', chargeId: '@chargeId' }, {
                        getLoanAccountDetails: { method: 'GET', params: {} },
                        update: { method: 'PUT' }
                    }),
                    trancheReleaseReportResource: defineResource(apiVer + "/loans/:loanId/tranche-release-report", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    trancheMilestoneResource: defineResource(apiVer + "/loans/:loanKey/tranche-milestones", { loanKey: '@loanKey' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    trancheMilestoneExceptionResource: defineResource(apiVer + "/loans/:loanKey/tranche-milestones/deadline-exception", { loanKey: '@loanKey' }, {
                        save: { method: 'POST', params: {} }
                    }),
                    trancheMilestoneCancelResource: defineResource(apiVer + "/loans/:loanKey/tranche-milestones/cancel-undisbursed", { loanKey: '@loanKey' }, {
                        save: { method: 'POST', params: {} }
                    }),
                    PaymentHubDisbursementStatusResource: defineResource(apiVer + "/loans/:loanId/paymenthub-disbursement-status", { loanId: '@loanId' }, {
                        check: { method: 'POST' }
                    }),
                    glimLoan: defineResource(apiVer + "/loans/glimAccount/:glimId", { glimId: '@glimId', command: '@command' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    glimLoanTemplate: defineResource(apiVer + "/loans/glimAccount/:glimId", { glimId: '@glimId', isRepayment: '@isRepayment' }, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    LoanEditDisburseResource: defineResource(apiVer + "/loans/:loanId/disbursements/:disbursementId", { loanId: '@loanId', disbursementId: '@disbursementId' }, {
                        getLoanAccountDetails: { method: 'GET', params: {} },
                        update: { method: 'PUT' }
                    }),
                    LoanAddTranchesResource: defineResource(apiVer + "/loans/:loanId/disbursements/editDisbursements", { loanId: '@loanId' }, {
                        update: { method: 'PUT' }
                    }),
                    LoanDocumentResource: defineResource(apiVer + "/loans/:loanId/documents/:documentId", { loanId: '@loanId', documentId: '@documentId' }, {
                        getLoanDocuments: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    RecurringDocumentResource: defineResource(apiVer + "/recurring/:accountId/documents/:documentId", { accountId: '@accountId', documentId: '@documentId' }, {
                        getRecurringDocuments: { method: 'GET', params: {}, isArray: true }
                    }),
                    currencyConfigResource: defineResource(apiVer + "/currencies", {}, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT' },
                        upd: { method: 'PUT', params: {} }
                    }),
                    userListResource: defineResource(apiVer + "/users/:userId", { userId: '@userId' }, {
                        getAllUsers: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' },
                        delete: { method: 'DELETE', hasBody: true }
                    }),
                    userTemplateResource: defineResource(apiVer + "/users/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    employeeResource: defineResource(apiVer + "/staff/:staffId", { staffId: '@staffId', status: "all" }, {
                        getAllEmployees: { method: 'GET', params: {}, isArray: true },
                        getLoanOfficers: {
                            method: 'GET',
                            params: { status: 'active', loanOfficersOnly: true },
                            isArray: true
                        },
                        update: { method: 'PUT' }
                    }),
                    globalSearch: defineResource(apiVer + "/search", { query: '@query', resource: '@resource' }, {
                        search: {
                            method: 'GET',
                            params: { query: '@query', resource: '@resource' },
                            isArray: true
                        }
                    }),
                    globalSearchTemplateResource: defineResource(apiVer + "/search/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    globalAdHocSearchResource: defineResource(apiVer + "/search/advance/", {}, {
                        get: { method: 'GET', params: {} },
                        search: { method: 'POST', isArray: true },
                        getClientDetails: { method: 'POST', params: { clientInfo: true }, isArray: true }
                    }),
                    fundsResource: defineResource(apiVer + "/funds/:fundId", { fundId: '@fundId' }, {
                        getAllFunds: { method: 'GET', params: {}, isArray: true },
                        getFund: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    accountingRulesResource: defineResource(apiVer + "/accountingrules/:accountingRuleId", { accountingRuleId: '@accountingRuleId' }, {
                        getAllRules: { method: 'GET', params: { associations: 'all' }, isArray: true },
                        getById: { method: 'GET', params: { accountingRuleId: '@accountingRuleId' } },
                        get: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' }
                    }),
                    accountingRulesTemplateResource: defineResource(apiVer + "/accountingrules/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    accountCoaResource: defineResource(apiVer + "/glaccounts/:glAccountId", { glAccountId: '@glAccountId' }, {
                        getAllAccountCoas: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' }
                    }),
                    glAccountsResource:defineResource(apiVer + '/glaccounts', {}, {
                        getAll: {
                            method: 'GET',
                            isArray: true
                        }
                    }),
                    accountCoaTemplateResource: defineResource(apiVer + "/glaccounts/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    journalEntriesResource: defineResource(apiVer + "/journalentries/:trxid", { trxid: '@transactionId' }, {
                        get: { method: 'GET', params: { transactionId: '@transactionId' } },
                        reverse: { method: 'POST', params: { command: 'reverse' } },
                        search: { method: 'GET', params: {} }
                    }),
                    accountingClosureResource: defineResource(apiVer + "/glclosures/:accId", { accId: "@accId" }, {
                        get: { method: 'GET', params: {}, isArray: true },
                        getView: { method: 'GET', params: {} }
                    }),
                    periodicAccrualAccountingResource: defineResource(apiVer + "/runaccruals", {}, {
                        run: { method: 'POST', params: {} }
                    }),
                    officeOpeningResource: defineResource(apiVer + "/journalentries/openingbalance", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    codeResources: defineResource(apiVer + "/codes/:codeId", { codeId: "@codeId" }, {
                        getAllCodes: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    codeValueResource: defineResource(apiVer + "/codes/:codeId/codevalues/:codevalueId", { codeId: '@codeId', codevalueId: '@codevalueId' }, {
                        getAllCodeValues: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    hookResources: defineResource(apiVer + "/hooks/:hookId", { hookId: "@hookId" }, {
                        getAllHooks: { method: 'GET', params: {}, isArray: true },
                        getHook: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    hookTemplateResource: defineResource(apiVer + "/hooks/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    entityToEntityResource: defineResource(apiVer + "/entitytoentitymapping/:mappingId/:fromId/:toId", { mappingId: '@mappingId' }, {
                        getAllEntityMapping: { method: 'GET', params: {}, isArray: true },
                        getEntityMapValues: { method: 'GET', params: {} }
                    }),
                    entityMappingResource: defineResource(apiVer + "/entitytoentitymapping/:mapId", { mappingId: '@mappingId' }, {
                        getAllEntityMapping: { method: 'GET', params: {}, isArray: true },
                        getEntityMapValues: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),
                    accountNumberResources: defineResource(apiVer + "/accountnumberformats/:accountNumberFormatId", { accountNumberFormatId: '@accountNumberFormatId' }, {
                        get: { method: 'GET', params: { accountNumberFormatId: '@accountNumberFormatId' } },
                        getAllPreferences: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT' },
                        getPrefixType: { method: 'GET', params: { template: true } },
                        delete: { method: 'DELETE', params: {} }
                    }),
                    accountNumberTemplateResource: defineResource(apiVer + "/accountnumberformats/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    holResource: defineResource(apiVer + "/holidays", {}, {
                        getAllHols: { method: 'GET', params: {}, isArray: true }
                    }),
                    holValueResource: defineResource(apiVer + "/holidays/:holId", { holId: '@holId' }, {
                        getholvalues: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    holidayTemplateResource: defineResource(apiVer + "/holidays/template", {}, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    savingsTemplateResource: defineResource(apiVer + "/savingsaccounts/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    savingsResource: defineResource(apiVer + "/savingsaccounts/:accountId/:resourceType/:chargeId", { accountId: '@accountId', resourceType: '@resourceType', chargeId: '@chargeId' }, {
                        get: { method: 'GET', params: {} },
                        getAllNotes: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' }
                    }),
                    savingsDocumentsResource: defineResource(apiVer + "/savings/:savingsId/documents/:documentId", { savingsId: '@savingsId', documentId: '@documentId' }, {
                        getAllSavingsDocuments: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    gsimResource: defineResource(apiVer + "/savingsaccounts/gsim/:parentAccountId", { parentAccountId: '@parentAccountId' }, {
                        post: { method: 'POST', params: {} },
                        update: { method: 'PUT' }
                    }),
                    addMemberToGsimResource: defineResource(apiVer + "/savingsaccounts/addmember/:parentAccountId", { parentAccountId: '@parentAccountId' }, {
                        addmember: { method: 'POST', params: {} }
                    }),
                    gsimCommandsResource: defineResource(apiVer + "/savingsaccounts/gsimcommands/:parentAccountId", { parentAccountId: '@parentAccountId', command: '@command' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    savingsChargeResource: defineResource(apiVer + "/savingsaccounts/:accountId/charges/:resourceType", { accountId: '@accountId', resourceType: '@resourceType' }, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT' }
                    }),
                    savingsTrxnsTemplateResource: defineResource(apiVer + "/savingsaccounts/:savingsId/transactions/template", { savingsId: '@savingsId' }, {
                        get: { method: 'GET', params: { savingsId: '@savingsId' } }
                    }),
                    savingsTrxnsResource: defineResource(apiVer + "/savingsaccounts/:savingsId/transactions/:transactionId", { savingsId: '@savingsId', transactionId: '@transactionId' }, {
                        get: { method: 'GET', params: { savingsId: '@savingsId', transactionId: '@transactionId' } }
                    }),
                    savingsOnHoldTrxnsResource: defineResource(apiVer + "/savingsaccounts/:savingsId/onholdtransactions", { savingsId: '@savingsId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    savingsAccountBlockResource: defineResource(apiVer + "/savingsaccounts/:savingsId", { savingsId: '@savingsId' }, {
                        post: { method: 'POST', params: { command: 'block' } }
                    }),
                    savingsAccountTransactionBlockResource: defineResource(apiVer + "/savingsaccounts/:savingsId/transactions", { savingsId: '@savingsId', command: '@command' }, {
                        post: { method: 'POST', params: {} },
                    }),
                    savingsAccountReleaseTransactionResource: defineResource(apiVer + "/savingsaccounts/:savingsId/transactions/:transactionId", { savingsId: '@savingsId', transactionId: '@transactionId' }, {
                        post: { method: 'POST', params: { command: 'releaseAmount' } }
                    }),
                    fixedDepositAccountResource: defineResource(apiVer + "/fixeddepositaccounts/:accountId/:resourceType", { accountId: '@accountId', resourceType: '@resourceType' }, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT' }
                    }),
                    fixedDepositAccountTemplateResource: defineResource(apiVer + "/fixeddepositaccounts/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    fixedDepositTrxnsTemplateResource: defineResource(apiVer + "/fixeddepositaccounts/:savingsId/transactions/template", { savingsId: '@savingsId' }, {
                        get: { method: 'GET', params: { savingsId: '@savingsId' } }
                    }),
                    fixedDepositTrxnsResource: defineResource(apiVer + "/fixeddepositaccounts/:savingsId/transactions/:transactionId", { savingsId: '@savingsId', transactionId: '@transactionId' }, {
                        get: { method: 'GET', params: { savingsId: '@savingsId', transactionId: '@transactionId' } }
                    }),
                    recurringDepositAccountResource: defineResource(apiVer + "/recurringdepositaccounts/:accountId/:resourceType", { accountId: '@accountId', resourceType: '@resourceType' }, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT' }
                    }),
                    recurringDepositAccountTemplateResource: defineResource(apiVer + "/recurringdepositaccounts/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    recurringDepositTrxnsTemplateResource: defineResource(apiVer + "/recurringdepositaccounts/:savingsId/transactions/template", { savingsId: '@savingsId' }, {
                        get: { method: 'GET', params: { savingsId: '@savingsId' } }
                    }),
                    recurringDepositTrxnsResource: defineResource(apiVer + "/recurringdepositaccounts/:savingsId/transactions/:transactionId", { savingsId: '@savingsId', transactionId: '@transactionId' }, {
                        get: { method: 'GET', params: { savingsId: '@savingsId', transactionId: '@transactionId' } }
                    }),
                    clientExpensesTemplateResource: defineResource(apiVer + "/clients/:clientId/householdExpenses", { clientId: '@clientId' }, {
                        getOtherExpenses: { method: 'GET' }
                    }),

                    clientExpensesResource: defineResource(apiVer + "/clients/:clientId/householdExpenses", { clientId: '@clientId' }, {
                        save: { method: 'POST' }
                    }),
                    clientExpensesResource: defineResource(apiVer + "/clients/:clientId/householdExpenses/:householdExpensesId", { clientId: '@clientId', householdExpensesId: '@householdExpensesId' }, {
                        deleteExpense: { method: 'DELETE' },
                        update: { method: 'PUT' }
                    }),

                    accountTransferResource: defineResource(apiVer + "/accounttransfers/:transferId", { transferId: '@transferId' }, {
                        get: { method: 'GET', params: { transferId: '@transferId' } }
                    }),
                    accountTransfersTemplateResource: defineResource(apiVer + "/accounttransfers/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    standingInstructionResource: defineResource(apiVer + "/standinginstructions/:standingInstructionId", { standingInstructionId: '@standingInstructionId' }, {
                        get: { method: 'GET', params: { standingInstructionId: '@standingInstructionId' } },
                        getTransactions: { method: 'GET', params: { standingInstructionId: '@standingInstructionId', associations: 'transactions' } },
                        withTemplate: { method: 'GET', params: { standingInstructionId: '@standingInstructionId', associations: 'template' } },
                        search: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: { command: 'update' } },
                        cancel: { method: 'PUT', params: { command: 'delete' } }
                    }),
                    standingInstructionTemplateResource: defineResource(apiVer + "/standinginstructions/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    standingInstructionHistoryResource: defineResource(apiVer + "/standinginstructionrunhistory", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    centerAccountResource: defineResource(apiVer + "/centers/:centerId/accounts", { centerId: '@centerId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    centerResource: defineResource(apiVer + "/centers/:centerId/:anotherresource", { centerId: '@centerId', anotherresource: '@anotherresource' }, {
                        get: { method: 'GET', params: {} },
                        getAllCenters: { method: 'GET', params: {}, isArray: true },
                        getAllMeetingFallCenters: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT' }
                    }),
                    centerMeetingResource: defineResource(apiVer + "/centers/:centerId/meetings/:templateSource", { centerId: '@centerId', templateSource: '@templateSource' }, {
                        getMeetingInfo: { method: 'GET', params: {} }
                    }),
                    centerTemplateResource: defineResource(apiVer + "/centers/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    jobsResource: defineResource(apiVer + "/jobs/:jobId/:resourceType", { jobId: '@jobId', resourceType: '@resourceType' }, {
                        get: { method: 'GET', params: {}, isArray: true },
                        getJobDetails: { method: 'GET', params: {} },
                        getJobHistory: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    schedulerResource: defineResource(apiVer + "/scheduler", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    assignStaffResource: defineResource(apiVer + "/groups/:groupOrCenterId", { groupOrCenterId: '@groupOrCenterId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    configurationResource: defineResource(apiVer + "/configurations/:id", { id: '@id' }, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    configurationResourceByName: defineResource(apiVer + "/configurations/name/:name", { name: '@name' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    cacheResource: defineResource(apiVer + "/caches", {}, {
                        get: { method: 'GET', params: {}, isArray: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    templateResource: defineResource(apiVer + "/templates/:templateId/:resourceType", { templateId: '@templateId', resourceType: '@resourceType' }, {
                        get: { method: 'GET', params: {}, isArray: true },
                        getTemplateDetails: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    loanProductTemplateResource: defineResource(apiVer + "/loanproducts/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanReassignmentResource: defineResource(apiVer + "/loans/loanreassignment/:templateSource", { templateSource: '@templateSource' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanRescheduleResource: defineResource(apiVer + "/rescheduleloans/:scheduleId", { scheduleId: '@scheduleId', command: '@command' }, {
                        get: { method: 'GET', params: {} },
                        getAll: { method: 'GET', params: {}, isArray: true },
                        template: { method: 'GET', params: { loanId: '@loanId' } },
                        preview: { method: 'GET', params: { command: 'previewLoanReschedule' } },
                        put: { method: 'POST', params: { command: 'reschedule' } },
                        reject: { method: 'POST', params: { command: 'reject' } },
                        approve: { method: 'POST', params: { command: 'approve' } }
                    }),
                    bulkLoanRescheduleTemplateResource: defineResource(apiVer + "/bulk-reschedule/template-data", {}, {
                        get: { method: 'GET', params: {}}
                    }),

                    bulkLoanRescheduleResource: defineResource(apiVer + "/bulk-reschedule", {}, {
                        getAll: { method: 'GET', params: {status: '@status', officeId: '@officeId', assignedToMe: '@assignedToMe', dateRange: '@dateRange', limit: '@limit', offset: '@offset'}},
                        preview: { method: 'POST', params: {}}
                    }),

                    bulkLoanRescheduleExecutionResource: defineResource( apiVer + "/bulk-reschedule/:executionId", { executionId: '@executionId'}, {
                        get: { method: 'GET', params: {}},
                        preview: { method: 'GET', url: baseUrl + apiVer + "/bulk-reschedule/:executionId/preview", params: { executionId: '@executionId', page: '@page', size: '@size', status: '@status', sortBy: '@sortBy', sortOrder: '@sortOrder'}},
                        approvers: { method: 'GET', isArray: true, url: baseUrl + apiVer + "/bulk-reschedule/:executionId/approvers", params: { executionId: '@executionId'}},
                        audit: { method: 'GET', isArray: true, url: baseUrl + apiVer + "/bulk-reschedule/:executionId/audit", params: { executionId: '@executionId'}, ignoreErrorBanner: true },
                        cancel: { method: 'DELETE', url: baseUrl + apiVer + "/bulk-reschedule/:executionId", params: { executionId: '@executionId'}},
                        submitForApproval: { method: 'POST', url: baseUrl + apiVer + "/bulk-reschedule/:executionId/submit-for-approval", params: { executionId: '@executionId'}}
                    }),

                    bulkLoanRescheduleCommandResource: defineResource( apiVer + "/bulk-reschedule/:executionId/:command", {executionId: '@executionId', command: '@command'}, {
                        approve: { method: 'POST', params: { command: 'approve' }},
                        reject: { method: 'POST', params: { command: 'reject'}},
                        execute: { method: 'POST', params: { command: 'execute'}},
                        recover: { method: 'POST', params: { command: 'recover'}},
                        rollback: { method: 'POST', params: { command: 'rollback'}}
                    }),
                    auditResource: defineResource(apiVer + "/audits/:templateResource", { templateResource: '@templateResource' }, {
                        get: { method: 'GET', params: {} },
                        search: { method: 'GET', params: {}, isArray: false },
                        searchAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    guarantorResource: defineResource(apiVer + "/loans/:loanId/guarantors/:templateResource", { loanId: '@loanId', templateResource: '@templateResource' }, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: { guarantorFundingId: '@guarantorFundingId' } }
                    }),
                    guarantorAccountResource: defineResource(apiVer + "/loans/:loanId/guarantors/accounts/template", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: { clientId: '@clientId' } },
                        update: { method: 'PUT', params: {} }
                    }),
                    checkerInboxResource: defineResource(apiVer + "/makercheckers/:templateResource", { templateResource: '@templateResource' }, {
                        get: { method: 'GET', params: {} },
                        search: { method: 'GET', params: {}, isArray: true },
                        save: { method: 'POST', params: { command: '@command' } }
                    }),
                    officeToGLAccountMappingResource: defineResource(apiVer + "/financialactivityaccounts/:mappingId", { mappingId: '@mappingId' }, {
                        get: { method: 'GET', params: { mappingId: '@mappingId' } },
                        getAll: { method: 'GET', params: {}, isArray: true },
                        withTemplate: { method: 'GET', params: { mappingId: '@mappingId', template: 'true' } },
                        search: { method: 'GET', params: {} },
                        create: { method: 'POST', params: {} },
                        update: { method: 'PUT', params: { mappingId: '@mappingId' } },
                        delete: { method: 'DELETE', params: { mappingId: '@mappingId' } }
                    }),
                    officeToGLAccountMappingTemplateResource: defineResource(apiVer + "/financialactivityaccounts/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    tellerResource: defineResource(apiVer + "/tellers/:tellerId", { tellerId: "@tellerId" }, {
                        getAllTellers: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: { tellerId: '@tellerId' } },
                        update: { method: 'PUT', params: { tellerId: '@tellerId' } },
                        delete: { method: 'DELETE', params: { tellerId: '@tellerId' } }
                    }),
                    tellerCashierResource: defineResource(apiVer + "/tellers/:tellerId/cashiers/:cashierId", { tellerId: "@tellerId", cashierId: "@cashierId" }, {
                        getAllCashiersForTeller: { method: 'GET', params: { tellerId: "@tellerId" }, isArray: false },
                        getCashier: { method: 'GET', params: { tellerId: "@tellerId", cashierId: "@cashierId" } },
                        update: { method: 'PUT', params: { tellerId: "@tellerId", cashierId: "@cashierId" } },
                        delete: { method: 'DELETE', params: { tellerId: "@tellerId", cashierId: "@cashierId" } }
                    }),
                    tellerCashierTemplateResource: defineResource(apiVer + "/tellers/:tellerId/cashiers/template", { tellerId: "@tellerId" }, {
                        get: { method: 'GET', params: { tellerId: '@tellerId' }, isArray: false }
                    }),
                    tellerCashierTxnsResource: defineResource(apiVer + "/tellers/:tellerId/cashiers/:cashierId/transactions", { tellerId: "@tellerId", cashierId: "@cashierId" }, {
                        getCashierTransactions: { method: 'GET', params: { tellerId: "@tellerId", cashierId: "@cashierId" }, isArray: true }
                    }),
                    tellerCashierSummaryAndTxnsResource: defineResource(apiVer + "/tellers/:tellerId/cashiers/:cashierId/summaryandtransactions", { tellerId: "@tellerId", cashierId: "@cashierId" }, {
                        getCashierSummaryAndTransactions: { method: 'GET', params: { tellerId: "@tellerId", cashierId: "@cashierId" }, isArray: false }
                    }),
                    tellerCashierTxnsAllocateResource: defineResource(apiVer + "/tellers/:tellerId/cashiers/:cashierId/allocate", { tellerId: "@tellerId", cashierId: "@cashierId" }, {
                        allocate: { method: 'POST', params: { tellerId: "@tellerId", cashierId: "@cashierId", command: "allocate" } }
                    }),
                    tellerCashierTxnsSettleResource: defineResource(apiVer + "/tellers/:tellerId/cashiers/:cashierId/settle", { tellerId: "@tellerId", cashierId: "@cashierId" }, {
                        settle: { method: 'POST', params: { tellerId: "@tellerId", cashierId: "@cashierId", command: "settle" } }
                    }),
                    cashierTxnTemplateResource: defineResource(apiVer + "/tellers/:tellerId/cashiers/:cashierId/transactions/template", { tellerId: "@tellerId", cashierId: "@cashierId" }, {
                        get: { method: 'GET', params: { tellerId: "@tellerId", cashierId: "@cashierId" }, isArray: false }
                    }),
                    collectionSheetResource: defineResource(apiVer + "/collectionsheet", {}, {
                    }),
                    workingDaysResource: defineResource(apiVer + "/workingdays", {}, {
                        get: { method: 'GET', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    workingDaysResourceTemplate: defineResource(apiVer + "/workingdays/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    passwordPrefTemplateResource: defineResource(apiVer + "/passwordpreferences/template", {}, {
                        get: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    passwordPrefResource: defineResource(apiVer + "/passwordpreferences", {}, {
                        put: { method: 'PUT', params: {} }
                    }),
                    paymentTypeResource: defineResource(apiVer + "/paymenttypes/:paymentTypeId", { paymentTypeId: "@paymentTypeId" }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: { paymentTypeId: '@paymentTypeId' } },
                        update: { method: 'PUT', params: { paymentTypeId: '@paymentTypeId' } }
                    }),
                    notificationsResource: defineResource(apiVer + "/notifications", {}, {
                        getAllNotifications: { method: 'GET', params: { isRead: true, sqlSearch: '@sqlSearch' } },
                        getAllUnreadNotifications: { method: 'GET', params: { isRead: false, sqlSearch: '@sqlSearch' } },
                        update: { method: 'PUT', params: {} }
                    }),
                    externalServicesS3Resource: defineResource(apiVer + "/externalservice/S3", {}, {
                        get: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    externalServicesSMTPResource: defineResource(apiVer + "/externalservice/SMTP", {}, {
                        get: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    externalServicesNotificationResource: defineResource(apiVer + "/externalservice/NOTIFICATION", {}, {
                        get: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    externalServicesResource: defineResource(apiVer + "/externalservice/:id", { id: '@id' }, {
                        get: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    clientaddressFields: defineResource(apiVer + "/client/addresses/template", {}, {
                        get: { method: 'GET', params: {} }
                    }
                    ),
                    addressFieldConfiguration: defineResource(apiVer + "/fieldconfiguration/:entity", {}, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    clientAddress: defineResource(apiVer + "/client/:clientId/addresses", {}, {

                        post: { method: 'POST', params: { type: '@type' } },
                        get: { method: 'GET', params: { type: '@type', status: '@status' }, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    familyMember: defineResource(apiVer + "/clients/:clientId/familymembers/:clientFamilyMemberId", {}, {

                        get: { method: 'GET', params: {} },
                        delete: { method: 'DELETE', params: {} },
                        put: { method: 'PUT', params: {} }

                    }),
                    familyMembers: defineResource(apiVer + "/clients/:clientId/familymembers/", {}, {

                        get: { method: 'GET', isArray: true },
                        post: { method: 'POST', params: {} }


                    }),
                    familyMemberTemplate: defineResource(apiVer + "/clients/:clientId/familymembers/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    businessOwners: defineResource(apiVer + "/clients/:clientId/businessOwners/", {}, {

                        get: { method: 'GET', isArray: true },
                        post: { method: 'POST', params: {} }

                    }),
                    businessOwner: defineResource(apiVer + "/clients/:clientId/businessOwners/:businessOwnerId", {}, {

                        get: { method: 'GET', params: {} },
                        delete: { method: 'DELETE', params: {} },
                        put: { method: 'PUT', params: {} }

                    }),

                    businessOwnerStatus: defineResource(apiVer + "/clients/:clientId/businessOwners/:businessOwnerId/updateOwnerStatus", {}, {

                        get: { method: 'GET', params: { status: '@status' } },
                    }),
                    businessOwnersTemplate: defineResource(apiVer + "/clients/:clientId/businessOwners/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    employmentInformation: defineResource(apiVer + "/clients/:clientId/employmentInfo/", {}, {

                        get: { method: 'GET', isArray: true },
                        post: { method: 'POST', params: {} }

                    }),
                    employmentInfo: defineResource(apiVer + "/clients/:clientId/employmentInfo/:employmentInfoId", {}, {

                        get: { method: 'GET', params: {} },
                        delete: { method: 'DELETE', params: {} },
                        put: { method: 'PUT', params: {} }

                    }),
                    employmentInfoTemplate: defineResource(apiVer + "/clients/:clientId/employmentInfo/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    employmentInfoStatus: defineResource(apiVer + "/clients/:clientId/employmentInfo/:employmentInfoId/updateInfoStatus", {}, {
                        get: { method: 'GET', params: { status: '@status' } }
                    }),
                    businessOwnersDocumentsResource: defineResource(apiVer + "/business_owners/:ownerId/documents/:documentId", { clientId: '@ownerId', documentId: '@documentId' }, {
                        getAllBusinessOwnerDocuments: { method: 'GET', params: {}, isArray: true }
                    }),
                    clientBusinessDetailResource: defineResource(apiVer + "/clients/:clientId/businessDetail/:businessDetailId/", { clientId: '@clientId', businessDetailId: '@businessDetailId' }, {
                        getAllClientBusinessDetails: { method: 'GET', params: {} },
                        put: { method: 'PUT', params: {} },
                        save: { method: 'POST', params: {} },
                        delete: { method: 'DELETE', params: {} },
                    }),
                    clientBusinessDetailTemplate: defineResource(apiVer + "/clients/:clientId/businessDetail/template", { clientId: '@clientId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanDecisionEngineResource: defineResource(apiVer + "/loans/decision/reviewApplication/:loanId", { loanId: '@loanId' }, {
                        reviewApplication: { method: 'POST', params: {} },
                    }),
                    rejectLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/reviewApplication/reject/:loanId", { loanId: '@loanId' }, {
                        rejectReviewApplication: { method: 'POST', params: {} },
                    }),
                    collateralReviewLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/collateralReview/:loanId", { loanId: '@loanId' }, {
                        collateralReview: { method: 'POST', params: {} },
                    }),
                    rejectCollateralReviewLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/collateralReview/reject/:loanId", { loanId: '@loanId' }, {
                        rejectCollateralReview: { method: 'POST', params: {} },
                    }),
                    approveDueDiligenceLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/dueDiligence/:loanId", { loanId: '@loanId' }, {
                        approveDueDiligence: { method: 'POST', params: {} },
                    }),
                    rejectDueDiligenceLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/dueDiligence/reject/:loanId", { loanId: '@loanId' }, {
                        rejectDueDiligence: { method: 'POST', params: {} },
                    }),
                    dueDiligenceLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/template/:loanId", { loanId: '@loanId' }, {
                        getTemplate: { method: 'GET', params: {} },
                    }),
                    loanDecisionHistoryResource: defineResource(apiVer + "/loans/decision/details/:loanId", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} },
                    }),
                    addApprovalMatrixEngineResource: defineResource(apiVer + "/loans/decision/approvalMatrix/createApprovalMatrix", {}, {
                        save: { method: 'POST', params: {} },
                    }),
                    getApprovalMatrixEngineTemplateResource: defineResource(apiVer + "/loans/decision/template/approvalMatrix", {}, {
                        get: { method: 'GET', params: {} },
                    }),
                    getAllApprovalMatrixEngineResource: defineResource(apiVer + "/loans/decision/getAllApprovalMatrix", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                    }),
                    getAllApprovalMatrixDetailsEngineResource: defineResource(apiVer + "/loans/decision/getApprovalMatrixDetails/:approvalMatrixId", { approvalMatrixId: '@approvalMatrixId' }, {
                        get: { method: 'GET', params: {} },
                    }),
                    deleteApprovalMatrixDetailsEngineResource: defineResource(apiVer + "/loans/decision/approvalMatrix/:approvalMatrixId", { approvalMatrixId: '@approvalMatrixId' }, {
                        delete: { method: 'DELETE', params: {} },
                    }),
                    updateApprovalMatrixDetailsEngineResource: defineResource(apiVer + "/loans/decision/updateApprovalMatrix/:approvalMatrixId", { approvalMatrixId: '@approvalMatrixId' }, {
                        put: { method: 'PUT', params: {} },
                    }),
                    // Dynamic IC Review Level Resources (Levels One through Ten)
                    icReviewLevelOneLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelOne/:loanId", { loanId: '@loanId' }, {
                        acceptIcReviewLevelOne: { method: 'POST', params: {} },
                    }),
                    rejectIcReviewLevelOneLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelOne/reject/:loanId", { loanId: '@loanId' }, {
                        rejectIcReviewLevelOne: { method: 'POST', params: {} },
                    }),
                    icReviewLevelTwoLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelTwo/:loanId", { loanId: '@loanId' }, {
                        acceptIcReviewLevelTwo: { method: 'POST', params: {} },
                    }),
                    rejectIcReviewLevelTwoLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelTwo/reject/:loanId", { loanId: '@loanId' }, {
                        rejectIcReviewLevelTwo: { method: 'POST', params: {} },
                    }),
                    icReviewLevelThreeLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelThree/:loanId", { loanId: '@loanId' }, {
                        acceptIcReviewLevelThree: { method: 'POST', params: {} },
                    }),
                    rejectIcReviewLevelThreeLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelThree/reject/:loanId", { loanId: '@loanId' }, {
                        rejectIcReviewLevelThree: { method: 'POST', params: {} },
                    }),
                    icReviewLevelFourLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelFour/:loanId", { loanId: '@loanId' }, {
                        acceptIcReviewLevelFour: { method: 'POST', params: {} },
                    }),
                    rejectIcReviewLevelFourLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelFour/reject/:loanId", { loanId: '@loanId' }, {
                        rejectIcReviewLevelFour: { method: 'POST', params: {} },
                    }),
                    icReviewLevelFiveLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelFive/:loanId", { loanId: '@loanId' }, {
                        acceptIcReviewLevelFive: { method: 'POST', params: {} },
                    }),
                    rejectIcReviewLevelFiveLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/icReviewDecisionLevelFive/reject/:loanId", { loanId: '@loanId' }, {
                        rejectIcReviewLevelFive: { method: 'POST', params: {} },
                    }),
                    // Dynamic IC Review Levels (6+) - Uses new dynamic endpoint pattern
                    // Accept: POST /loans/decision/icReviewDecision/level/{levelNumber}/{loanId}
                    // Reject: POST /loans/decision/icReviewDecision/level/{levelNumber}/reject/{loanId}
                    icReviewDynamicLevelResource: defineResource(apiVer + "/loans/decision/icReviewDecision/level/:levelNumber/:loanId", { levelNumber: '@levelNumber', loanId: '@loanId' }, {
                        accept: { method: 'POST', params: {} },
                    }),
                    rejectIcReviewDynamicLevelResource: defineResource(apiVer + "/loans/decision/icReviewDecision/level/:levelNumber/reject/:loanId", { levelNumber: '@levelNumber', loanId: '@loanId' }, {
                        reject: { method: 'POST', params: {} },
                    }),
                    prepareAndSignContractLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/prepareAndSignContract/:loanId", { loanId: '@loanId' }, {
                        acceptPrepareAndSignContract: { method: 'POST', params: {} },
                    }),
                    rejectPrepareAndSignContractLoanDecisionEngineResource: defineResource(apiVer + "/loans/decision/prepareAndSignContract/reject/:loanId", { loanId: '@loanId' }, {
                        rejectPrepareAndSignContract: { method: 'POST', params: {} },
                    }),
                    getAllLoansPendingDecisionEngineResource: defineResource(apiVer + "/loans/decision/getAllLoansPendingDecisionEngine/:nextLoanDecisionState", { nextLoanDecisionState: '@nextLoanDecisionState' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                    }),
                    provisioningcriteria: defineResource(apiVer + "/provisioningcriteria/:criteriaId", { criteriaId: '@criteriaId' }, {
                        get: { method: 'GET', params: {} },
                        getAll: { method: 'GET', params: {}, isArray: true },
                        template: { method: 'GET', params: {} },
                        post: { method: 'POST', params: {} },
                        put: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),
                    provisioningCriteriaVersions: defineResource(apiVer + "/provisioningcriteria/:criteriaId/versions/:versionId", {
                        criteriaId: '@criteriaId',
                        versionId: '@versionId'
                    }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + '/provisioningcriteria/:criteriaId/versions', isArray: true },
                        get: { method: 'GET', params: {} }
                    }),
                    provisioningentries: defineResource(apiVer + "/provisioningentries/:entryId", { entryId: '@entryId' }, {
                        get: { method: 'GET', params: {} },
                        getAll: { method: 'GET', params: {} },
                        template: { method: 'GET', params: {} },
                        post: { method: 'POST', params: {} },
                        put: { method: 'PUT', params: {} },
                        createJournals: { method: 'POST', params: { command: 'createjournalentry' } },
                        reCreateProvisioningEntries: { method: 'POST', params: { command: 'recreateprovisioningentry' } },
                        getJournals: { method: 'GET', params: { entryId: '@entryId' } }
                    }),

                    creditBureauSummary: defineResource(apiVer + "/CreditBureauConfiguration/organisationCreditBureau", {}, {
                        get: { method: 'GET', isArray: true },
                        post: { method: 'POST', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    addOrgCreditBureau: defineResource(apiVer + "/CreditBureauConfiguration/organisationCreditBureau/:ocbId", {}, {
                        post: { method: 'POST', params: {} }
                    }),
                    addCreditBureauLoanProductMapping: defineResource(apiVer + "/CreditBureauConfiguration/mappings/:cb_id", {}, {
                        post: { method: 'POST', params: {} }
                    }),
                    creditBureauMapping: defineResource(apiVer + "/CreditBureauConfiguration/mappings", {}, {
                        get: { method: 'GET', isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    creditBureauTemplate: defineResource(apiVer + "/CreditBureauConfiguration/", {}, {
                        get: { method: 'GET', isArray: true }
                    }),
                    addCreditBureauConfiguration: defineResource(apiVer + "/CreditBureauConfiguration/configuration/:creditBureauId", { creditBureauId: '@creditBureauId' }, {
                        post: { method: 'POST', params: {} },
                    }),
                    updateCreditBureauConfiguration: defineResource(apiVer + "/CreditBureauConfiguration/configuration/:configurationId", { configurationId: '@configurationId' }, {
                        put: { method: 'PUT', params: {} }
                    }),
                    fetchCreditBureauConfiguration: defineResource(apiVer + "/CreditBureauConfiguration/config/:organisationCreditBureauId", { organisationCreditBureauId: '@organisationCreditBureauId' }, {
                        get: { method: 'GET', isArray: true }
                    }),
                    creditBureauByCountry: defineResource(apiVer + "/CreditBureauConfiguration/dropdown/:country", { country: '@country' }, {
                        get: { method: 'GET', isArray: true }
                    }),
                    creditBureauProductByCreditBureau: defineResource(apiVer + "/CreditBureauConfiguration/mappings/:credit_bureau_master_id", { credit_bureau_master_id: '@credit_bureau_master_id' }, {
                        get: { method: 'GET', isArray: true }
                    }),
                    equifaxCreditCheck: defineResource(apiVer + "/CreditBureauConfiguration/equifax", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    thitsaworkCreditCheck: defineResource(apiVer + "/creditBureauIntegration/getcreditreport/", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    verifyLoanOnTransUnionRwanda: defineResource(apiVer + "/CreditBureauConfiguration/verifyLoanOnTransUnionRwanda/:loanId", { loanId: '@loanId' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    verifyLoanOnMetropolKenya: defineResource(apiVer + "/CreditBureauConfiguration/verifyLoanOnMetropolKenya/:loanId", { loanId: '@loanId' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    verifyLoanCreditInfoEnhancedOnMetropolKenya: defineResource(apiVer + "/CreditBureauConfiguration/verifyLoanCreditInfoEnhancedOnMetropolKenya/:loanId", { loanId: '@loanId' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    verifyLoanReportJsonOnMetropolKenya: defineResource(apiVer + "/CreditBureauConfiguration/verifyLoanReportJsonOnMetropolKenya/:loanId", { loanId: '@loanId' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    undoForeClosure: defineResource(apiVer + "/loans/undoForeClosure/:loanId", { loanId: '@loanId' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    savedCrbReports: defineResource(apiVer + "/CreditBureauConfiguration/savedCrbReports/:loanId", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {}, ignoreErrorBanner: true }
                    }),
                    fetchCrbReportForTransUnion: defineResource(apiVer + "/CreditBureauConfiguration/crbReportTransUnion/:loanId", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    crbMetropolIdentityVerification: defineResource(apiVer + "/CreditBureauConfiguration/crbMetropolIdentityVerification/:loanId", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    creditBureauGeneric: defineResource(apiVer + "/creditBureauIntegration/creditReport", {}, {
                        post: { method: 'POST' }
                    }),
                    saveCreditReport: defineResource(apiVer + "/creditBureauIntegration/saveCreditReport", { apiRequestBodyAsJson: '@apiRequestBodyAsJson', creditBureauId: '@creditBureauId', nationalId: '@nationalId' }, {
                        post: { method: 'POST' }
                    }),
                    getSavedCreditReportsDetails: defineResource(apiVer + "/creditBureauIntegration/creditReport/:creditBureauId", { creditBureauId: '@creditBureauId' }, {
                        get: { method: 'GET', isArray: true }
                    }),
                    creditBureauByLoanProductId: defineResource(apiVer + "/CreditBureauConfiguration/loanProduct/:loanProductId", { loanProductId: '@loanProductId' }, {
                        get: { method: 'GET', params: {} },
                        probe: { method: 'GET', params: {}, ignoreErrorBanner: true }
                    }),
                    lpdropdown: defineResource(apiVer + "/CreditBureauConfiguration/loanProduct", {}, {
                        get: { method: 'GET', isArray: true }
                    }),
                    provisioningjournals: defineResource(apiVer + "/journalentries/provisioning", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    provisioningJournals: defineResource(apiVer + "/provisioningentries/provisionjournals/:journalId", { journalId: '@journalId' }, {
                        get: { method: 'GET', params: {} },
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    externalOrganizationMappingResource: defineResource(apiVer + "/externalorganizationmappings/:mappingId", { mappingId: '@mappingId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    externalOrganizationMappingImportResource: defineResource(apiVer + "/externalorganizationmappings/import", {}, {
                        post: { method: 'POST' }
                    }),
                    provisioningentriesSearch: defineResource(apiVer + "/provisioningentries/entries", {}, {
                        get: { method: 'GET', params: {} }
                    }),

                    provisioningcategory: defineResource(apiVer + "/provisioningcategory/:categoryId", { categoryId: '@categoryId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: {} },
                        post: { method: 'POST', params: {} },
                        put: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),

                    floatingrates: defineResource(apiVer + "/floatingrates/:floatingRateId", { floatingRateId: '@floatingRateId' }, {
                        get: { method: 'GET', params: {} },
                        getAll: { method: 'GET', params: {}, isArray: true },
                        post: { method: 'POST', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    variableinstallments: defineResource(apiVer + "/loans/:loanId/schedule", { loanId: '@loanId' }, {
                        validate: { method: 'POST', params: { command: 'calculateLoanSchedule' } },
                        addVariations: { method: 'POST', params: { command: 'addVariations' } },
                        deleteVariations: { method: 'POST', params: { command: 'deleteVariations' } }
                    }),
                    taxcomponent: defineResource(apiVer + "/taxes/component/:taxComponentId", { taxComponentId: '@taxComponentId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    taxcomponenttemplate: defineResource(apiVer + "/taxes/component/template", {}, {
                    }),
                    taxgroup: defineResource(apiVer + "/taxes/group/:taxGroupId", { taxGroupId: '@taxGroupId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        put: { method: 'PUT', params: {} }
                    }),
                    taxgrouptemplate: defineResource(apiVer + "/taxes/group/template", {}, {
                    }),

                    productsResource: defineResource(apiVer + "/products/:productType/:resourceType", { productType: '@productType', resourceType: '@resourceType' }, {
                        template: { method: 'GET', params: {} },
                        post: { method: 'POST', params: {} }
                    }),
                    shareProduct: defineResource(apiVer + "/products/share/:shareProductId", { shareProductId: '@shareProductId' }, {
                        post: { method: 'POST', params: {} },
                        getAll: { method: 'GET', params: {} },
                        get: { method: 'GET', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    shareAccountTemplateResource: defineResource(apiVer + "/accounts/share/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    sharesAccount: defineResource(apiVer + "/accounts/share/:shareAccountId", { shareAccountId: '@shareAccountId' }, {
                        get: { method: 'GET', params: {} },
                        post: { method: 'POST', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    shareproductdividendresource: defineResource(apiVer + "/shareproduct/:productId/dividend/:dividendId", { productId: '@productId', dividendId: '@dividendId' }, {
                        get: { method: 'GET', params: {} },
                        getAll: { method: 'GET', params: {} },
                        post: { method: 'POST', params: {} },
                        put: { method: 'PUT', params: {} },
                        approve: { method: 'PUT', params: { command: 'approve' } }
                    }),

                    smsCampaignTemplateResource: defineResource(apiVer + "/smscampaigns/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),

                    smsCampaignResource: defineResource(apiVer + "/smscampaigns/:campaignId/:additionalParam", { campaignId: '@campaignId', additionalParam: '@additionalParam' }, {
                        getAll: { method: 'GET', params: {} },
                        get: { method: 'GET', params: {} },
                        save: { method: 'POST', params: {} },
                        update: { method: 'PUT', params: {} },
                        preview: { method: 'POST', params: {} },
                        withCommand: { method: 'POST', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),

                    whatsAppCampaignTemplateResource: defineResource(apiVer + "/whatsappcampaigns/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),

                    whatsAppCampaignResource: defineResource(apiVer + "/whatsappcampaigns/:campaignId/:additionalParam", { campaignId: '@campaignId', additionalParam: '@additionalParam' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: {} },
                        save: { method: 'POST', params: {} },
                        update: { method: 'PUT', params: {} },
                        preview: { method: 'POST', params: {} },
                        withCommand: { method: 'POST', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),

                    smsResource: defineResource(apiVer + "/sms/:campaignId/messageByStatus", { campaignId: '@campaignId', additionalParam: '@additionalParam' }, {
                        getByStatus: { method: 'GET', params: {} }
                    }),

                    africasTalkingMessageResource: defineResource(apiVer + "/africastalking/messages/:messageId", { messageId: '@resourceId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        get: { method: 'GET', params: {}, headers: { 'Content-Type': undefined } },
                        save: { method: 'POST', params: {} }
                    }),

                    africasTalkingVoiceResource: defineResource(apiVer + "/africastalking/voice/calls/:callId", { callId: '@resourceId' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/africastalking/voice/calls", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        get: { method: 'GET', params: {}, headers: { 'Content-Type': undefined } },
                        save: { method: 'POST', url: baseUrl + apiVer + "/africastalking/voice/calls", params: {} }
                    }),

                    africasTalkingVoiceDashboardResource: defineResource(apiVer + "/africastalking/voice/dashboard", {}, {
                        get: { method: 'GET', params: {}, headers: { 'Content-Type': undefined } }
                    }),

                    africasTalkingTemplateResource: defineResource(apiVer + "/africastalking/template/send", {}, {
                        save: { method: 'POST', params: {} }
                    }),

                    africasTalkingVoiceCallbackResource: defineResource(apiVer + "/africastalking/voice/callbacks/:callbackId", { callbackId: '@callbackId' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/africastalking/voice/callbacks", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        get: { method: 'GET', params: {}, headers: { 'Content-Type': undefined } },
                        dispatch: { method: 'POST', params: {}, url: baseUrl + apiVer + "/africastalking/voice/callbacks/:callbackId/dispatch" }
                    }),

                    africasTalkingVoiceIvrMenuDefinitionResource: defineResource(apiVer + "/africastalking/voice/menus/definitions/:menuKey/:languageCode", { menuKey: '@menuKey', languageCode: '@languageCode' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/africastalking/voice/menus/definitions", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        update: { method: 'PUT', params: {} }
                    }),

                    africasTalkingVoiceIvrMenuOptionResource: defineResource(apiVer + "/africastalking/voice/menus/options/:optionId", { optionId: '@optionId' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/africastalking/voice/menus/options", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        save: { method: 'POST', url: baseUrl + apiVer + "/africastalking/voice/menus/options", params: {} },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),

                    africasTalkingVoiceVoicemailResource: defineResource(apiVer + "/africastalking/voice/voicemails", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true, headers: { 'Content-Type': undefined } }
                    }),

                    africasTalkingVoiceQueueResource: defineResource(apiVer + "/africastalking/voice/queue", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true, headers: { 'Content-Type': undefined } }
                    }),

                    africasTalkingConnectivityResource: defineResource(apiVer + "/africastalking/connectivity", {}, {
                        get: { method: 'GET', params: {}, headers: { 'Content-Type': undefined } }
                    }),

                    whatsAppInteractiveTicketResource: defineResource(apiVer + "/whatsapp/interactive/tickets/:ticketId", { ticketId: '@ticketId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        get: { method: 'GET', params: {}, headers: { 'Content-Type': undefined } },
                        update: { method: 'PUT', params: {} }
                    }),

                    whatsAppInteractiveTicketMessageResource: defineResource(apiVer + "/whatsapp/interactive/tickets/:ticketId/messages", { ticketId: '@ticketId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true, headers: { 'Content-Type': undefined } }
                    }),

                    whatsAppInteractiveBusinessHoursResource: defineResource(apiVer + "/whatsapp/interactive/business-hours/:businessHoursId", { businessHoursId: '@businessHoursId' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/whatsapp/interactive/business-hours", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        update: { method: 'PUT', params: {} }
                    }),

                    whatsAppInteractiveDashboardResource: defineResource(apiVer + "/whatsapp/interactive/dashboard", {}, {
                        get: { method: 'GET', params: {}, headers: { 'Content-Type': undefined } }
                    }),

                    whatsAppInteractiveConversationResource: defineResource(apiVer + "/whatsapp/interactive/conversations/search", {}, {
                        search: { method: 'GET', params: {}, isArray: true, headers: { 'Content-Type': undefined } }
                    }),

                    whatsAppInteractiveConfigResource: defineResource(apiVer + "/whatsapp/interactive/config/:areaCode", { areaCode: '@areaCode' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/whatsapp/interactive/config", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        update: { method: 'PUT', params: {} }
                    }),

                    whatsAppInteractiveMenuDefinitionResource: defineResource(apiVer + "/whatsapp/interactive/menus/definitions/:menuKey/:languageCode", { menuKey: '@menuKey', languageCode: '@languageCode' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/whatsapp/interactive/menus/definitions", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        update: { method: 'PUT', params: {} }
                    }),

                    whatsAppInteractiveMenuOptionResource: defineResource(apiVer + "/whatsapp/interactive/menus/options/:optionId", { optionId: '@optionId' }, {
                        getAll: { method: 'GET', url: baseUrl + apiVer + "/whatsapp/interactive/menus/options", params: {}, isArray: true, headers: { 'Content-Type': undefined } },
                        save: { method: 'POST', url: baseUrl + apiVer + "/whatsapp/interactive/menus/options", params: {} },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),

                    entityDatatableChecksResource: defineResource(apiVer + "/entityDatatableChecks/:entityDatatableCheckId/:additionalParam", { entityDatatableCheckId: '@entityDatatableCheckId', additionalParam: '@additionalParam' }, {
                        getAll: { method: 'GET', params: {} },
                        get: { method: 'GET', params: {} },
                        save: { method: 'POST', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),

                    adHocQueryResource: defineResource(apiVer + "/adhocquery/:adHocId", { adHocId: '@adHocId' }, {
                        getAllAdHocQuery: { method: 'GET', params: {}, isArray: true },
                        disableAdHocQuery: { method: 'POST' },
                        enableAdHocQuery: { method: 'POST' },
                        update: { method: 'PUT' }
                    }),
                    adHocQueryTemplateResource: defineResource(apiVer + "/adhocquery/template", {}, {
                        get: { method: 'GET', params: {} }
                    }),

                    twoFactorResource: defineResource(apiVer + "/twofactor", { deliveryMethod: "@deliveryMethod", extendedToken: "@extendedToken" }, {
                        getDeliveryMethods: { method: 'GET', params: {}, isArray: true },
                        requestOTP: { method: 'POST', params: { deliveryMethod: "@deliveryMethod", extendedToken: "@extendedToken" } }
                    }),
                    twoFactorConfigResource: defineResource(apiVer + "/twofactor/configure", {}, {
                        getAllConfigs: { method: 'GET', params: {} },
                        put: { method: 'PUT', params: {} }
                    }),
                    validationLimitResource: defineResource(apiVer + "/validationlimit/:validationLimitId", { validationLimitId: '@validationLimitId' }, {
                        getAllValidationLimit: { method: 'GET', params: {}, isArray: true },
                        getValidationLimit: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    validationLimitTemplateResource: defineResource(apiVer + "/validationlimit/template", {
                        get: { method: 'GET', params: {}, isArray: true }

                    }),
                    rateResource: defineResource(apiVer + "/rates/:rateId", { rateId: '@rateId' }, {
                        getAllRates: { method: 'GET', params: {}, isArray: true },
                        getRate: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} },
                        save: { method: 'POST', params: {} }
                    }),
                    generateCashFlow: defineResource(apiVer + "/loans/generateCashFlow/:loanId", { loanId: '@loanId' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    retrieveCashFlow: defineResource(apiVer + "/loans/retrieveCashFlow/:loanId", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    retrieveFinancialRatio: defineResource(apiVer + "/loans/retrieveFinancialRatio/:loanId", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    loanDocumentsTemplateResource: defineResource(apiVer + "/loans/:loanId/documents/template", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    generateFinancialRatio: defineResource(apiVer + "/loans/generateFinancialRatio/:loanId", { loanId: '@loanId' }, {
                        post: { method: 'POST', params: {} }
                    }),
                    disbursementReportsResource: defineResource(apiVer + "/reports/jasper/:id", { id: '@id' }, {
                        query: { method: 'GET', isArray: true },
                        get: { method: 'GET' },
                        create: { method: 'POST' },
                        update: { method: 'PUT' },
                        delete: { method: 'DELETE' },
                    }),
                    disbursementReportsApproveResource: defineResource(
                        apiVer + "/reports/jasper/:id/approve",
                        { id: '@id' },
                        {
                            approve: { method: 'POST' }
                        }
                    ),
                    disbursementReportsViewResource: defineResource(
                        apiVer + "/reports/jasper/:id/view",
                        { id: '@id' },
                        {
                            view: { method: 'GET' }
                        }
                    ),
                    runDisbursementReportsResource: defineResource(
                        apiVer + "/reports/jasper/:report_name",
                        { report_name: '@report_name' },
                        {
                            query: { method: 'GET', isArray: true },
                            get: { method: 'GET' }
                        }
                    ),

                    authorizedSignersResource: defineResource(
                        apiVer + "/reports/jasper/approvers",
                        { query: { method: 'GET', isArray: true } }

                    ),

                    reportParamResource: defineResource(apiVer + "/reports/jasper/parameters/:reportName", { reportName: '@reportName' }, {
                        get: { method: 'GET', isArray: true }
                    }),
                    banksResource: defineResource(apiVer + "/banks", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        search: { method: 'GET', params: {}, isArray: true }
                    }),
                    suppliersResource: defineResource(apiVer + "/suppliers/:supplierId", { supplierId: '@supplierId' }, {
                        getAll: { method: 'GET', params: {}, isArray: false },
                        get: { method: 'GET', params: { supplierId: '@supplierId' } },
                        template: { method: 'GET', params: { supplierId: 'template' } }
                    }),
                    crbPostingReportsViewResource: defineResource(
                         apiVer + "/crb/posting-logs",
                        {},
                        { query: { method: 'GET', isArray: true } }
                    ),
                    partnerClientResource: defineResource(apiVer + "/partner/clients/:clientId/:resourceType", { clientId: '@clientId', resourceType: '@resourceType', partnerCode: '@partnerCode', reason: '@reason', phone: '@phone' }, {
                        getAll: { method: 'GET', params: {}, isArray: false },
                        get: { method: 'GET', params: {} },
                        getAssignment: { method: 'GET', params: { resourceType: 'assignment' } },
                        assign: { method: 'POST', params: { resourceType: 'assign' } },
                        remove: { method: 'DELETE', params: { resourceType: 'mapping' } }
                    }),
                    partnerClientHistoryResource: defineResource(apiVer + "/partner/clients/:clientId/history", { clientId: '@clientId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    disbursementProviderResource: defineResource(apiVer + "/disbursement-providers/:providerId", { providerId: '@providerId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true },
                        get: { method: 'GET', params: {} }
                    }),
                    loanClassificationConfigResource: defineResource(apiVer + "/loanclassification/countries/:configId", { configId: '@configId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true, url: baseUrl + apiVer + '/loanclassification/countries' },
                        get: { method: 'GET', params: {} },
                        template: { method: 'GET', params: {}, url: baseUrl + apiVer + '/loanclassification/countries/template' },
                        save: { method: 'POST', params: {}, url: baseUrl + apiVer + '/loanclassification/countries' },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),
                    loanClassificationCodesResource: defineResource(apiVer + "/loanclassification/codes", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    loanClassificationSummaryResource: defineResource(apiVer + "/loanclassification/summary", {}, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    loanClassificationResource: defineResource(apiVer + "/loans/:loanId/classification", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} },
                        override: { method: 'POST', params: {}, url: baseUrl + apiVer + '/loans/:loanId/classification/override' }
                    }),
                    loanClassificationAuditResource: defineResource(apiVer + "/loans/:loanId/classification/audit", { loanId: '@loanId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    creditDecisionCatalogueResource: defineResource(apiVer + "/creditdecision/catalogue", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    creditDecisionProductsResource: defineResource(apiVer + "/creditdecision/products", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    creditDecisionProfileResource: defineResource(apiVer + "/creditdecision/profiles/:profileId", { profileId: '@profileId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true, url: baseUrl + apiVer + '/creditdecision/profiles' },
                        get: { method: 'GET', params: {} },
                        save: { method: 'POST', params: {}, url: baseUrl + apiVer + '/creditdecision/profiles' }
                    }),
                    creditDecisionVersionResource: defineResource(apiVer + "/creditdecision/profiles/:profileId/versions/:versionNo", { profileId: '@profileId', versionNo: '@versionNo' }, {
                        saveDraft: { method: 'PUT', params: {} },
                        newDraft: { method: 'POST', params: {}, url: baseUrl + apiVer + '/creditdecision/profiles/:profileId/versions' },
                        command: { method: 'POST', params: {} }
                    }),
                    creditDecisionModeResource: defineResource(apiVer + "/creditdecision/profiles/:profileId/mode", { profileId: '@profileId' }, {
                        update: { method: 'PUT', params: {} },
                        command: { method: 'POST', params: {} }
                    }),
                    creditDecisionPolicyResource: defineResource(apiVer + "/creditdecision/policy", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    creditDecisionHistoryResource: defineResource(apiVer + "/creditdecision/profiles/:profileId/history", { profileId: '@profileId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    creditDecisionConnectionResource: defineResource(apiVer + "/creditdecision/connection", {}, {
                        get: { method: 'GET', params: {} },
                        update: { method: 'PUT', params: {} }
                    }),
                    creditDecisionConnectionHistoryResource: defineResource(apiVer + "/creditdecision/connection/history", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true }
                    }),
                    creditDecisionLogResource: defineResource(apiVer + "/creditdecision/log", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    creditDecisionExceptionsResource: defineResource(apiVer + "/creditdecision/exceptions", {}, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    creditDecisionLogEntryResource: defineResource(apiVer + "/creditdecision/log/:logId", { logId: '@logId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    creditDecisionProductProfileResource: defineResource(apiVer + "/creditdecision/products/:productId/profile", { productId: '@productId' }, {
                        get: { method: 'GET', params: {} }
                    }),
                    creditDecisionLoanResource: defineResource(apiVer + "/creditdecision/loans/:loanId", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {} },
                        command: { method: 'POST', params: {} }
                    }),
                    creditDecisionLoanHistoryResource: defineResource(apiVer + "/creditdecision/loans/:loanId/history", { loanId: '@loanId' }, {
                        get: { method: 'GET', params: {}, isArray: true }
                    }),
                    creditDecisionLoanFlagResource: defineResource(apiVer + "/creditdecision/loans/:loanId/flag", { loanId: '@loanId' }, {
                        update: { method: 'PUT', params: {} }
                    }),
                    creditDecisionDelegatedAuthorityResource: defineResource(apiVer + "/creditdecision/delegatedauthority/:ruleId", { ruleId: '@ruleId' }, {
                        getAll: { method: 'GET', params: {}, isArray: true, url: baseUrl + apiVer + '/creditdecision/delegatedauthority' },
                        save: { method: 'POST', params: {}, url: baseUrl + apiVer + '/creditdecision/delegatedauthority' },
                        update: { method: 'PUT', params: {} },
                        delete: { method: 'DELETE', params: {} }
                    }),
                    creditDecisionKillSwitchResource: defineResource(apiVer + "/creditdecision/killswitch", {}, {
                        getAll: { method: 'GET', params: {}, isArray: true, ignoreErrorBanner: true },
                        update: { method: 'PUT', params: {} }
                    }),
                    creditDecisionMetricsResource: defineResource(apiVer + "/creditdecision/metrics", {}, {
                        get: { method: 'GET', params: {} }
                    }),
                    creditDecisionExceptionOverrideResource: defineResource(apiVer + "/creditdecision/exceptions/:loanId/override", { loanId: '@loanId' }, {
                        save: { method: 'POST', params: {} }
                    }),
                    creditDecisionExceptionOverrideDecideResource: defineResource(apiVer + "/creditdecision/exceptions/overrides/:overrideId", { overrideId: '@overrideId' }, {
                        command: { method: 'POST', params: {} }
                    })
                };
            }];
        }
    });
    mifosX.ng.services.config(function ($provide) {
        $provide.provider('ResourceFactory', mifosX.services.ResourceFactoryProvider);
    }).run(function ($log) {
        $log.info("ResourceFactory initialized");
    });
}(mifosX.services || {}));
