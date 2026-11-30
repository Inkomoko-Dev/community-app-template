(function (module) {
    mifosX.directives = _.extend(module, {
        /*
         * Loan-level Credit Decision tab (CGLT-884):
         * <credit-decision-record status="creditDecision" loan="loandetails" loading="creditDecisionLoading"
         *     error="creditDecisionError" on-retry="reloadCreditDecision()"></credit-decision-record>
         *
         * Read-only view of the selected loan's credit assessment: summary (decision, recommendedAction,
         * assessmentStatus shown separately), assessment context, rule-level pass/fail/N-A/deferred table,
         * failureReasons, missingFields, expandable 16-parameter metadata + raw payload, and safe read-only retry.
         */
        CreditDecisionRecordDirective: function ($translate) {
            var template =
                '<div class="cd cd-record">' +
                '  <div class="alert alert-info" ng-if="loading && !compact">' +
                '    <i class="fa fa-spinner fa-spin"></i>&nbsp;{{\'label.creditdecision.tab.loading\' | translate}}' +
                '  </div>' +
                '  <div class="alert alert-danger" ng-if="error && !loading && !compact">' +
                '    <span>{{\'label.creditdecision.tab.loaderror\' | translate}}</span>' +
                '    <button type="button" class="btn btn-default btn-xs pull-right" ng-click="retry()" id="cd-record-retry">' +
                '      <i class="fa fa-refresh"></i>&nbsp;{{\'label.creditdecision.tab.retry\' | translate}}' +
                '    </button>' +
                '  </div>' +
                '  <div class="well text-center" ng-if="!loading && !error && !compact && !hasAssessment()" id="cd-record-empty">' +
                '    <i class="fa fa-info-circle fa-2x text-muted"></i>' +
                '    <h4 style="margin-top: 10px;">{{\'label.creditdecision.tab.noassessment\' | translate}}</h4>' +
                '    <p class="text-muted" style="margin-bottom: 0;">{{\'label.creditdecision.tab.noassessment.help\' | translate}}</p>' +
                '  </div>' +

                '  <div ng-if="!compact && hasAssessment()">' +
                '    <div class="alert alert-warning" ng-if="isNonFinalAttempt()">' +
                '      <strong>{{\'label.creditdecision.tab.attempt.status\' | translate}}: {{assessmentStatusLabel()}}</strong>' +
                '      <span ng-if="status.errorMessage"> &mdash; {{status.errorMessage}}</span>' +
                '      <button type="button" class="btn btn-default btn-xs pull-right" ng-click="retry()">' +
                '        <i class="fa fa-refresh"></i>&nbsp;{{\'label.creditdecision.tab.refresh\' | translate}}' +
                '      </button>' +
                '    </div>' +

                '    <div class="panel panel-default">' +
                '      <div class="panel-heading">' +
                '        <strong>{{\'label.creditdecision.tab.summary.heading\' | translate}}</strong>' +
                '        <button type="button" class="btn btn-default btn-xs pull-right" ng-click="retry()" ng-if="!isNonFinalAttempt()">' +
                '          <i class="fa fa-refresh"></i>&nbsp;{{\'label.creditdecision.tab.refresh\' | translate}}' +
                '        </button>' +
                '      </div>' +
                '      <div class="panel-body">' +
                '        <div class="row">' +
                '          <div class="col-sm-4">' +
                '            <div class="text-muted small">{{\'label.creditdecision.page.decision\' | translate}}</div>' +
                '            <div style="margin-top: 4px;">' +
                '              <span class="label cd-decision" ng-class="labelClass()" id="cd-record-decision" ng-if="status.decision">{{decisionKey() | translate}}</span>' +
                '              <span class="label label-default" id="cd-record-decision" ng-if="!status.decision">{{\'label.creditdecision.tab.pendingdecision\' | translate}}</span>' +
                '              <span class="text-muted small" ng-if="status.score !== null && status.score !== undefined">&nbsp;({{\'label.creditdecision.loan.score\' | translate}}: {{status.score}})</span>' +
                '            </div>' +
                '          </div>' +
                '          <div class="col-sm-4">' +
                '            <div class="text-muted small">{{\'label.creditdecision.log.recommendedaction\' | translate}}</div>' +
                '            <div style="margin-top: 4px;"><strong>{{status.recommendedAction || \'-\'}}</strong></div>' +
                '          </div>' +
                '          <div class="col-sm-4">' +
                '            <div class="text-muted small">{{\'label.creditdecision.log.col.assessmentstatus\' | translate}}</div>' +
                '            <div style="margin-top: 4px;">' +
                '              <span class="label" ng-class="assessmentLabelClass()" id="cd-record-assessment-status">{{assessmentStatusLabel()}}</span>' +
                '              <span class="text-muted small" ng-if="status.workflowState"> &middot; {{status.workflowState}}</span>' +
                '            </div>' +
                '          </div>' +
                '        </div>' +
                '      </div>' +
                '    </div>' +

                '    <div class="panel panel-warning" ng-if="status.priorCompleted && isNonFinalAttempt()" id="cd-record-prior">' +
                '      <div class="panel-heading"><strong>{{\'label.creditdecision.tab.prior.heading\' | translate}}</strong></div>' +
                '      <div class="panel-body">' +
                '        <p class="text-muted small" style="margin-top: 0;">{{\'label.creditdecision.tab.prior.note\' | translate}}</p>' +
                '        <table class="table table-bordered table-condensed cd-kv-table" style="margin-bottom: 0;">' +
                '          <tr>' +
                '            <th>{{\'label.creditdecision.page.decision\' | translate}}</th><td>{{status.priorCompleted.decision || \'-\'}}</td>' +
                '            <th>{{\'label.creditdecision.log.recommendedaction\' | translate}}</th><td>{{status.priorCompleted.recommendedAction || \'-\'}}</td>' +
                '          </tr>' +
                '          <tr>' +
                '            <th>Decision ID</th><td><code>{{status.priorCompleted.decisionId || \'-\'}}</code></td>' +
                '            <th>Decision Timestamp</th><td>{{status.priorCompleted.decisionTimestamp || (status.priorCompleted.createdOn | date:\'medium\')}}</td>' +
                '          </tr>' +
                '        </table>' +
                '      </div>' +
                '    </div>' +

                '    <div class="panel panel-default">' +
                '      <div class="panel-heading"><strong>{{\'label.creditdecision.tab.context.heading\' | translate}}</strong></div>' +
                '      <div class="panel-body" style="padding: 0;">' +
                '        <table class="table table-bordered table-condensed cd-kv-table" style="margin-bottom: 0;">' +
                '          <tr>' +
                '            <th>{{\'label.creditdecision.tab.context.scenario\' | translate}}</th><td>{{status.decisionScenario || \'-\'}}</td>' +
                '            <th>{{\'label.creditdecision.log.filter.tranche\' | translate}}</th><td>{{status.trancheNumber !== null && status.trancheNumber !== undefined ? status.trancheNumber : \'-\'}}</td>' +
                '          </tr>' +
                '          <tr>' +
                '            <th>{{\'label.creditdecision.tab.context.previousamount\' | translate}}</th>' +
                '            <td><span ng-if="status.previousLoanAmount !== null && status.previousLoanAmount !== undefined">{{currencyCode()}} {{status.previousLoanAmount | number:2}}</span><span class="text-muted" ng-if="status.previousLoanAmount === null || status.previousLoanAmount === undefined">-</span></td>' +
                '            <th>{{\'label.creditdecision.tab.context.requestedamount\' | translate}}</th>' +
                '            <td><span ng-if="requestedAmount() !== null && requestedAmount() !== undefined">{{currencyCode()}} {{requestedAmount() | number:2}}</span><span class="text-muted" ng-if="requestedAmount() === null || requestedAmount() === undefined">-</span></td>' +
                '          </tr>' +
                '        </table>' +
                '      </div>' +
                '    </div>' +

                '    <div class="panel panel-default">' +
                '      <div class="panel-heading"><strong>{{\'label.creditdecision.tab.rules.heading\' | translate}}</strong></div>' +
                '      <div class="panel-body" style="padding: 0;">' +
                '        <table class="table table-striped table-bordered" style="margin-bottom: 0;" ng-if="ruleRows.length" id="cd-record-rules">' +
                '          <thead><tr class="graybg"><th>{{\'label.creditdecision.tab.rules.check\' | translate}}</th><th>{{\'label.creditdecision.tab.rules.evidence\' | translate}}</th><th style="width: 140px;">{{\'label.creditdecision.tab.rules.status\' | translate}}</th></tr></thead>' +
                '          <tbody>' +
                '            <tr ng-repeat="r in ruleRows track by $index">' +
                '              <td><strong>{{r.name}}</strong></td>' +
                '              <td>{{r.detail || \'-\'}}</td>' +
                '              <td><span class="label" ng-class="r.badge">{{r.status}}</span></td>' +
                '            </tr>' +
                '          </tbody>' +
                '        </table>' +
                '        <div style="padding: 12px;" class="text-muted" ng-if="!ruleRows.length">{{\'label.creditdecision.tab.rules.none\' | translate}}</div>' +
                '      </div>' +
                '    </div>' +

                '    <div class="row">' +
                '      <div class="col-md-6">' +
                '        <div class="panel panel-default">' +
                '          <div class="panel-heading"><strong>{{\'label.creditdecision.tab.failurereasons\' | translate}}</strong> <span class="badge pull-right">{{failureReasons.items.length}}</span></div>' +
                '          <div class="panel-body">' +
                '            <span class="text-muted" ng-if="failureReasons.state == \'missing\'">Not provided by engine</span>' +
                '            <span class="text-muted" ng-if="failureReasons.state == \'empty\'">None</span>' +
                '            <ul class="cd-rule-list" ng-if="failureReasons.state == \'items\'">' +
                '              <li ng-repeat="item in failureReasons.items track by $index">{{item.name}}<span class="text-muted" ng-if="item.detail"> &mdash; {{item.detail}}</span></li>' +
                '            </ul>' +
                '          </div>' +
                '        </div>' +
                '      </div>' +
                '      <div class="col-md-6">' +
                '        <div class="panel panel-default">' +
                '          <div class="panel-heading"><strong>{{\'label.creditdecision.tab.missingfields\' | translate}}</strong> <span class="badge pull-right">{{missingFields.items.length}}</span></div>' +
                '          <div class="panel-body">' +
                '            <span class="text-muted" ng-if="missingFields.state == \'missing\'">Not provided by engine</span>' +
                '            <span class="text-muted" ng-if="missingFields.state == \'empty\'">None</span>' +
                '            <ul class="cd-rule-list" ng-if="missingFields.state == \'items\'">' +
                '              <li ng-repeat="item in missingFields.items track by $index"><code>{{item.name}}</code><span class="text-muted" ng-if="item.detail"> &mdash; {{item.detail}}</span></li>' +
                '            </ul>' +
                '          </div>' +
                '        </div>' +
                '      </div>' +
                '    </div>' +

                '    <div class="cd-record-details" style="margin-bottom: 12px;">' +
                '      <a href="" id="cd-record-details-toggle" ng-click="detailsOpen = !detailsOpen">' +
                '        <i class="fa" ng-class="detailsOpen ? \'fa-caret-down\' : \'fa-caret-right\'"></i> {{\'label.creditdecision.tab.details.toggle\' | translate}}' +
                '      </a>' +
                '      <div ng-if="detailsOpen" style="margin-top: 8px;">' +
                '        <table class="table table-bordered table-condensed cd-kv-table">' +
                '          <tr><th>Decision ID</th><td><code>{{status.decisionId || \'-\'}}</code></td><th>Request ID</th><td><code>{{status.requestId || \'-\'}}</code></td></tr>' +
                '          <tr><th>Loan ID</th><td>{{status.loanId || \'-\'}}</td><th>Decision Scenario</th><td>{{status.decisionScenario || \'-\'}}</td></tr>' +
                '          <tr><th>Tranche Number</th><td>{{status.trancheNumber !== null && status.trancheNumber !== undefined ? status.trancheNumber : \'-\'}}</td><th>Policy Version</th><td>{{status.policyVersion || \'-\'}}</td></tr>' +
                '          <tr><th>Decision</th><td>{{status.decision || \'-\'}}</td><th>Recommended Action</th><td>{{status.recommendedAction || \'-\'}}</td></tr>' +
                '          <tr><th>Decision Timestamp</th><td>{{status.decisionTimestamp || \'-\'}}</td><th>Assessment Status</th><td>{{assessmentStatusLabel()}}</td></tr>' +
                '          <tr ng-if="status.riskTier || status.maxExposure !== null && status.maxExposure !== undefined"><th>{{\'label.creditdecision.page.risktier\' | translate}}</th><td>{{status.riskTier || \'-\'}}</td><th>{{\'label.creditdecision.page.maxexposure\' | translate}}</th><td>{{status.maxExposure !== null && status.maxExposure !== undefined ? (status.maxExposure | number:0) : \'-\'}}</td></tr>' +
                '          <tr><th>{{\'label.creditdecision.page.model\' | translate}}</th><td>{{status.modelVersion || \'-\'}}</td><th>{{\'label.creditdecision.record.profile\' | translate}}</th><td>{{profile()}}</td></tr>' +
                '          <tr><th>{{\'label.creditdecision.loan.verification\' | translate}}</th><td>{{(\'label.creditdecision.loan.verification.\' + status.verificationStatus) | translate}}<span ng-if="status.verifiedBy"> &middot; {{status.verifiedBy}}</span></td><th>{{\'label.creditdecision.record.provider\' | translate}}</th><td>{{status.provider || \'-\'}} &middot; {{seconds()}}</td></tr>' +
                '          <tr ng-if="reasons().length"><th>{{\'label.creditdecision.page.reasons\' | translate}}</th><td colspan="3"><span class="label label-default cd-reason" ng-repeat="r in reasons() track by $index" title="{{r}}">{{reasonText(r)}}</span></td></tr>' +
                '        </table>' +
                '      </div>' +
                '    </div>' +
                '  </div>' +

                '  <div class="cd-record-payload" ng-if="hasAssessment() && (status.requestJson || status.replyJson)">' +
                '    <a href="" id="cd-record-toggle" ng-click="open = !open"><i class="fa" ng-class="open ? \'fa-caret-down\' : \'fa-caret-right\'"></i> {{\'label.creditdecision.record.payload\' | translate}}</a>' +
                '    <div class="row" ng-if="open">' +
                '      <div class="col-md-6"><h5>{{\'label.creditdecision.record.request\' | translate}}</h5><pre id="cd-record-request">{{pretty(status.requestJson)}}</pre></div>' +
                '      <div class="col-md-6"><h5>{{\'label.creditdecision.record.replyjson\' | translate}}</h5><pre id="cd-record-reply">{{pretty(status.replyJson)}}</pre></div>' +
                '    </div>' +
                '  </div>' +
                '</div>';

            return {
                restrict: 'E',
                scope: {
                    status: '=',
                    loan: '=?',
                    loading: '=?',
                    error: '=?',
                    onRetry: '&?'
                },
                template: template,
                link: function (scope, element, attrs) {
                    scope.compact = attrs.compact === 'true';
                    var logic = window.CreditDecisionLoan;
                    var logHelpers = window.CreditDecisionLog;
                    scope.open = false;
                    scope.detailsOpen = false;
                    scope.ruleRows = [];
                    scope.failureReasons = {state: 'missing', items: []};
                    scope.missingFields = {state: 'missing', items: []};

                    function rebuildRules() {
                        var s = scope.status || {};
                        if (!logHelpers || !logHelpers.parseRuleList) {
                            scope.ruleRows = [];
                            return;
                        }
                        var rows = [];
                        function append(json, statusLabel, badgeClass) {
                            var parsed = logHelpers.parseRuleList(json);
                            if (parsed.state === 'items') {
                                parsed.items.forEach(function (item) {
                                    rows.push({name: item.name, detail: item.detail, status: statusLabel, badge: badgeClass});
                                });
                            }
                        }
                        append(s.failedRulesJson, 'FAILED', 'label-danger');
                        append(s.passedRulesJson, 'PASSED', 'label-success');
                        append(s.notApplicableRulesJson, 'NOT APPLICABLE', 'label-default');
                        append(s.deferredRulesJson, 'DEFERRED', 'label-warning');
                        scope.ruleRows = rows;
                        scope.failureReasons = logHelpers.parseRuleList(s.failureReasonsJson);
                        scope.missingFields = logHelpers.parseRuleList(s.missingFieldsJson);
                    }

                    scope.$watch('status', rebuildRules);

                    scope.hasAssessment = function () {
                        var s = scope.status;
                        if (!s) {
                            return false;
                        }
                        return !!(s.decision || s.decisionId || s.assessmentStatus || s.requestStatus === 'DECIDED' || s.requestStatus === 'FAILED' || s.priorCompleted);
                    };
                    scope.isNonFinalAttempt = function () {
                        var s = scope.status;
                        if (!s) {
                            return false;
                        }
                        return s.requestStatus === 'FAILED' || s.assessmentStatus === 'INCOMPLETE' || s.assessmentStatus === 'FAILED';
                    };
                    scope.assessmentStatusLabel = function () {
                        var s = scope.status || {};
                        if (s.assessmentStatus) {
                            return s.assessmentStatus;
                        }
                        if (s.requestStatus === 'DECIDED') {
                            return 'COMPLETED';
                        }
                        if (s.requestStatus === 'FAILED') {
                            return 'FAILED';
                        }
                        return 'PENDING';
                    };
                    scope.assessmentLabelClass = function () {
                        var st = scope.assessmentStatusLabel();
                        if (st === 'COMPLETED') {
                            return 'label-success';
                        }
                        if (st === 'INCOMPLETE') {
                            return 'label-warning';
                        }
                        if (st === 'FAILED') {
                            return 'label-danger';
                        }
                        return 'label-default';
                    };
                    scope.labelClass = function () {
                        return logic.labelClass(scope.status && scope.status.decision);
                    };
                    scope.decisionKey = function () {
                        return logic.decisionKey(scope.status && scope.status.decision);
                    };
                    scope.reasons = function () {
                        return logic.reasonList(scope.status && scope.status.reasonCodes);
                    };
                    scope.reasonText = function (code) {
                        return logic.reasonText(code, function (key) {
                            return $translate.instant(key);
                        });
                    };
                    scope.currencyCode = function () {
                        return (scope.status && scope.status.currencyCode) || (scope.loan && scope.loan.currency && scope.loan.currency.code) || '';
                    };
                    scope.requestedAmount = function () {
                        if (scope.status && scope.status.requestedAmount !== null && scope.status.requestedAmount !== undefined) {
                            return scope.status.requestedAmount;
                        }
                        return scope.loan ? (scope.loan.proposedPrincipal || scope.loan.principal) : null;
                    };
                    scope.retry = function () {
                        if (scope.onRetry) {
                            scope.onRetry();
                        }
                    };
                    scope.pretty = logic.pretty;
                    scope.profile = function () {
                        var s = scope.status || {};
                        var name = s.requestedProfileName || s.profileName;
                        return name ? name + (s.requestedVersionNo ? ' v' + s.requestedVersionNo : '') : '-';
                    };
                    scope.seconds = function () {
                        var ms = scope.status && scope.status.replyMs;
                        return ms === null || ms === undefined ? '-' : (ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' s');
                    };
                }
            };
        }
    });
    mifosX.ng.application.directive('creditDecisionRecord', ['$translate', mifosX.directives.CreditDecisionRecordDirective]).run(function ($log) {
        $log.info('CreditDecisionRecordDirective initialized');
    });
}(mifosX.directives || {}));
