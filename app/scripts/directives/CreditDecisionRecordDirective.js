(function (module) {
    mifosX.directives = _.extend(module, {
        /*
         * Loan-level Credit Decision tab (CGLT-884):
         * <credit-decision-record status="creditDecision" loading="creditDecisionLoading"
         *     error="creditDecisionError" on-retry="reloadCreditDecision()"></credit-decision-record>
         *
         * Read-only view of the loan's credit assessment. Only a CURRENT assessment is shown as the result. Any other attempt
         * says why it is not current, and the completed assessment it leaves behind is shown as superseded (or, when a held send
         * left it on record, as still on record), with its own rules. Amounts are the ones the assessment was made on.
         */
        CreditDecisionRecordDirective: function ($translate) {
            function rulesTable(rows, id) {
                return '<table class="table table-striped table-bordered" style="margin-bottom: 0;" ng-if="' + rows + '.length" id="' + id + '">' +
                    '  <thead><tr class="graybg"><th>{{\'label.creditdecision.tab.rules.check\' | translate}}</th>' +
                    '    <th>{{\'label.creditdecision.tab.rules.evidence\' | translate}}</th>' +
                    '    <th style="width: 140px;">{{\'label.creditdecision.tab.rules.status\' | translate}}</th></tr></thead>' +
                    '  <tbody>' +
                    '    <tr ng-repeat="r in ' + rows + ' track by $index" ng-class="{\'cd-rule-group\': r.header}">' +
                    '      <td ng-if="r.header" colspan="3"><span class="label {{r.badge}}">{{r.status}}</span>' +
                    '        <span class="text-muted small">&nbsp;{{r.count}}</span></td>' +
                    '      <td ng-if="!r.header"><strong>{{r.name}}</strong></td>' +
                    '      <td ng-if="!r.header">{{r.detail || \'-\'}}</td>' +
                    '      <td ng-if="!r.header"><span class="label" ng-class="r.badge">{{r.status}}</span></td>' +
                    '    </tr>' +
                    '  </tbody>' +
                    '</table>' +
                    '<div style="padding: 12px;" class="text-muted" ng-if="!' + rows + '.length">{{\'label.creditdecision.tab.rules.none\' | translate}}</div>';
            }

            function listPanel(heading, list) {
                return '<div class="panel panel-default">' +
                    '  <div class="panel-heading"><strong>' + heading + '</strong> <span class="badge pull-right">{{' + list + '.items.length}}</span></div>' +
                    '  <div class="panel-body">' +
                    '    <span class="text-muted" ng-if="' + list + '.state == \'missing\'">Not provided by engine</span>' +
                    '    <span class="text-muted" ng-if="' + list + '.state == \'empty\'">None</span>' +
                    '    <ul class="cd-rule-list" ng-if="' + list + '.state == \'items\'">' +
                    '      <li ng-repeat="item in ' + list + '.items track by $index">{{item.name}}<span class="text-muted" ng-if="item.detail"> &mdash; {{item.detail}}</span></li>' +
                    '    </ul>' +
                    '  </div>' +
                    '</div>';
            }

            var template =
                '<div class="cd cd-record">' +
                '  <div class="text-right" ng-if="!compact && status.loanId" style="margin-bottom: 8px;">' +
                '    <a ng-href="#/creditdecision/log?loanId={{status.loanId}}" id="cd-record-log">{{\'label.creditdecision.record.viewlog\' | translate}}</a>' +
                '  </div>' +
                '  <div class="alert alert-info" ng-if="loading && !compact">' +
                '    <i class="fa fa-spinner fa-spin"></i>&nbsp;{{\'label.creditdecision.tab.loading\' | translate}}' +
                '  </div>' +
                '  <div class="alert alert-danger" ng-if="error && !loading && !compact">' +
                '    <span>{{\'label.creditdecision.tab.loaderror\' | translate}}</span>' +
                '    <button type="button" class="btn btn-default btn-xs pull-right" ng-click="retry()" id="cd-record-retry">' +
                '      <i class="fa fa-refresh"></i>&nbsp;{{\'label.creditdecision.tab.retry\' | translate}}' +
                '    </button>' +
                '  </div>' +
                '  <div class="well text-center" ng-if="!loading && !error && !compact && attempt() === \'NONE\'" id="cd-record-empty">' +
                '    <i class="fa fa-info-circle fa-2x text-muted"></i>' +
                '    <h4 style="margin-top: 10px;">{{\'label.creditdecision.tab.noassessment\' | translate}}</h4>' +
                '    <p class="text-muted" style="margin-bottom: 0;">{{\'label.creditdecision.tab.noassessment.help\' | translate}}</p>' +
                '  </div>' +

                '  <div ng-if="!loading && !error && !compact && attempt() !== \'NONE\'">' +
                '    <div class="alert alert-warning" ng-if="noticeKey()" id="cd-record-notice">' +
                '      <strong>{{\'label.creditdecision.tab.attempt.status\' | translate}}: {{attemptLabelKey() | translate}}</strong>' +
                '      <div style="margin-top: 4px;">{{noticeKey() | translate}}</div>' +
                '      <div class="small" ng-if="status.errorMessage" style="margin-top: 4px;">{{status.errorMessage}}</div>' +
                '      <button type="button" class="btn btn-default btn-xs" ng-click="retry()" style="margin-top: 6px;">' +
                '        <i class="fa fa-refresh"></i>&nbsp;{{\'label.creditdecision.tab.refresh\' | translate}}' +
                '      </button>' +
                '    </div>' +

                '    <div ng-if="!compact && isCurrent()">' +
                '      <div class="panel panel-default">' +
                '        <div class="panel-heading">' +
                '          <strong>{{\'label.creditdecision.tab.summary.heading\' | translate}}</strong>' +
                '          <button type="button" class="btn btn-default btn-xs pull-right" ng-click="retry()">' +
                '            <i class="fa fa-refresh"></i>&nbsp;{{\'label.creditdecision.tab.refresh\' | translate}}' +
                '          </button>' +
                '        </div>' +
                '        <div class="panel-body">' +
                '          <div class="row">' +
                '            <div class="col-sm-4">' +
                '              <div class="text-muted small">{{\'label.creditdecision.page.decision\' | translate}}</div>' +
                '              <div style="margin-top: 4px;">' +
                '                <span class="label" ng-class="labelClassOf(status)" id="cd-record-decision">{{decisionKeyOf(status) | translate}}</span>' +
                '                <span class="text-muted small" ng-if="status.score !== null && status.score !== undefined">&nbsp;({{\'label.creditdecision.loan.score\' | translate}}: {{status.score}})</span>' +
                '              </div>' +
                '              <div class="text-muted small" ng-if="routedDiffers()" id="cd-record-routed" style="margin-top: 4px;">' +
                '                {{\'label.creditdecision.tab.routedto\' | translate}}: {{routedKeyOf(status) | translate}}' +
                '              </div>' +
                '            </div>' +
                '            <div class="col-sm-4">' +
                '              <div class="text-muted small">{{\'label.creditdecision.log.recommendedaction\' | translate}}</div>' +
                '              <div style="margin-top: 4px;"><strong>{{status.recommendedAction || \'-\'}}</strong></div>' +
                '            </div>' +
                '            <div class="col-sm-4">' +
                '              <div class="text-muted small">{{\'label.creditdecision.log.col.assessmentstatus\' | translate}}</div>' +
                '              <div style="margin-top: 4px;">' +
                '                <span class="label" ng-class="assessmentLabelClass()" id="cd-record-assessment-status">{{assessmentStatusLabel()}}</span>' +
                '                <span class="text-muted small" ng-if="status.workflowState"> &middot; {{status.workflowState}}</span>' +
                '              </div>' +
                '            </div>' +
                '          </div>' +
                '        </div>' +
                '      </div>' +

                '      <div class="panel panel-default">' +
                '        <div class="panel-heading"><strong>{{\'label.creditdecision.tab.context.heading\' | translate}}</strong></div>' +
                '        <div class="panel-body" style="padding: 0;">' +
                '          <table class="table table-bordered table-condensed cd-kv-table" style="margin-bottom: 0;">' +
                '            <tr>' +
                '              <th>{{\'label.creditdecision.tab.context.scenario\' | translate}}</th><td>{{status.decisionScenario || \'-\'}}</td>' +
                '              <th>{{\'label.creditdecision.log.filter.tranche\' | translate}}</th><td>{{status.trancheNumber !== null && status.trancheNumber !== undefined ? status.trancheNumber : \'-\'}}</td>' +
                '            </tr>' +
                '            <tr>' +
                '              <th>{{\'label.creditdecision.tab.context.requestedamount\' | translate}}</th>' +
                '              <td><span ng-if="status.requestedAmount !== null && status.requestedAmount !== undefined">{{currencyCode()}} {{status.requestedAmount | number:2}}</span><span class="text-muted" ng-if="status.requestedAmount === null || status.requestedAmount === undefined">-</span></td>' +
                '              <th>{{\'label.creditdecision.tab.context.previousamount\' | translate}}</th>' +
                '              <td><span ng-if="status.previousLoanAmount !== null && status.previousLoanAmount !== undefined">{{currencyCode()}} {{status.previousLoanAmount | number:2}}</span><span class="text-muted" ng-if="status.previousLoanAmount === null || status.previousLoanAmount === undefined">-</span></td>' +
                '            </tr>' +
                '          </table>' +
                '        </div>' +
                '      </div>' +

                '      <div class="panel panel-default">' +
                '        <div class="panel-heading"><strong>{{\'label.creditdecision.tab.rules.heading\' | translate}}</strong></div>' +
                '        <div class="panel-body" style="padding: 0;">' +
                rulesTable('ruleRows', 'cd-record-rules') +
                '        </div>' +
                '      </div>' +

                '      <div class="row">' +
                '        <div class="col-md-6">' + listPanel('{{\'label.creditdecision.tab.failurereasons\' | translate}}', 'failureReasons') + '</div>' +
                '        <div class="col-md-6">' + listPanel('{{\'label.creditdecision.tab.missingfields\' | translate}}', 'missingFields') + '</div>' +
                '      </div>' +

                '      <div class="panel panel-default">' +
                '        <div class="panel-heading"><a href="" id="cd-record-details-toggle" ng-click="detailsOpen = !detailsOpen">' +
                '          <i class="fa" ng-class="detailsOpen ? \'fa-caret-down\' : \'fa-caret-right\'"></i> {{\'label.creditdecision.tab.details.toggle\' | translate}}</a></div>' +
                '        <div class="panel-body" style="padding: 0;" ng-if="detailsOpen">' +
                '          <table class="table table-bordered table-condensed cd-kv-table">' +
                '            <tr><th>Decision ID</th><td><code>{{status.decisionId || \'-\'}}</code></td><th>Request ID</th><td><code>{{status.requestId || \'-\'}}</code></td></tr>' +
                '            <tr><th>Loan ID</th><td>{{status.loanId || \'-\'}}</td><th>Decision Scenario</th><td>{{status.decisionScenario || \'-\'}}</td></tr>' +
                '            <tr><th>Tranche Number</th><td>{{status.trancheNumber !== null && status.trancheNumber !== undefined ? status.trancheNumber : \'-\'}}</td><th>Policy Version</th><td>{{status.policyVersion || \'-\'}}</td></tr>' +
                '            <tr><th>{{\'label.creditdecision.tab.engineDecision\' | translate}}</th><td>{{status.engineDecision || \'-\'}}</td><th>{{\'label.creditdecision.tab.routedDecision\' | translate}}</th><td>{{status.decision || \'-\'}}</td></tr>' +
                '            <tr><th>Recommended Action</th><td colspan="3">{{status.recommendedAction || \'-\'}}</td></tr>' +
                '            <tr><th>Decision Timestamp</th><td>{{status.decisionTimestamp || \'-\'}}</td><th>Assessment Status</th><td>{{assessmentStatusLabel()}}</td></tr>' +
                '            <tr ng-if="status.riskTier || status.maxExposure !== null && status.maxExposure !== undefined"><th>{{\'label.creditdecision.page.risktier\' | translate}}</th><td>{{status.riskTier || \'-\'}}</td><th>{{\'label.creditdecision.page.maxexposure\' | translate}}</th><td>{{status.maxExposure !== null && status.maxExposure !== undefined ? (status.maxExposure | number:0) : \'-\'}}</td></tr>' +
                '            <tr><th>{{\'label.creditdecision.page.model\' | translate}}</th><td>{{status.modelVersion || \'-\'}}</td><th>{{\'label.creditdecision.record.profile\' | translate}}</th><td>{{profile()}}</td></tr>' +
                '            <tr><th>{{\'label.creditdecision.loan.verification\' | translate}}</th><td>{{(\'label.creditdecision.loan.verification.\' + status.verificationStatus) | translate}}<span ng-if="status.verifiedBy"> &middot; {{status.verifiedBy}}</span></td><th>{{\'label.creditdecision.record.provider\' | translate}}</th><td>{{status.provider || \'-\'}} &middot; {{seconds()}}</td></tr>' +
                '            <tr ng-if="reasons().length"><th>{{\'label.creditdecision.page.reasons\' | translate}}</th><td colspan="3"><span class="label label-default cd-reason" ng-repeat="r in reasons() track by $index" title="{{r}}">{{reasonText(r)}}</span></td></tr>' +
                '          </table>' +
                '        </div>' +
                '      </div>' +
                '    </div>' +

                '    <div class="panel panel-warning" ng-if="!compact && hasPrior()" id="cd-record-prior">' +
                '      <div class="panel-heading"><strong>{{priorHeadingKey() | translate}}</strong></div>' +
                '      <div class="panel-body">' +
                '        <p class="text-muted small" style="margin-top: 0;">{{priorNoteKey() | translate}}</p>' +
                '        <table class="table table-bordered table-condensed cd-kv-table" style="margin-bottom: 0;">' +
                '          <tr>' +
                '            <th>{{\'label.creditdecision.page.decision\' | translate}}</th>' +
                '            <td><span class="label" ng-class="labelClassOf(status.priorCompleted)">{{decisionKeyOf(status.priorCompleted) | translate}}</span></td>' +
                '            <th>{{\'label.creditdecision.log.recommendedaction\' | translate}}</th><td>{{status.priorCompleted.recommendedAction || \'-\'}}</td>' +
                '          </tr>' +
                '          <tr>' +
                '            <th>Decision ID</th><td><code>{{status.priorCompleted.decisionId || \'-\'}}</code></td>' +
                '            <th>Decision Timestamp</th><td>{{status.priorCompleted.decisionTimestamp || (status.priorCompleted.createdOn | date:\'medium\')}}</td>' +
                '          </tr>' +
                '          <tr>' +
                '            <th>Policy Version</th><td id="cd-record-prior-policy">{{status.priorCompleted.policyVersion || \'-\'}}</td>' +
                '            <th>{{\'label.creditdecision.log.col.assessmentstatus\' | translate}}</th><td>{{status.priorCompleted.assessmentStatus || (\'label.creditdecision.tab.assessment.notrecorded\' | translate)}}</td>' +
                '          </tr>' +
                '        </table>' +
                '        <div style="margin-top: 12px;">' +
                rulesTable('priorRuleRows', 'cd-record-prior-rules') +
                '        </div>' +
                '        <div class="row" style="margin-top: 12px;">' +
                '          <div class="col-md-6">' + listPanel('{{\'label.creditdecision.tab.failurereasons\' | translate}}', 'priorFailureReasons') + '</div>' +
                '          <div class="col-md-6">' + listPanel('{{\'label.creditdecision.tab.missingfields\' | translate}}', 'priorMissingFields') + '</div>' +
                '        </div>' +
                '      </div>' +
                '    </div>' +
                '  </div>' +

                '  <div class="cd-record-payload" ng-if="!compact && attempt() !== \'NONE\' && (status.requestJson || status.replyJson)">' +
                '    <a href="" id="cd-record-toggle" ng-click="open = !open"><i class="fa" ng-class="open ? \'fa-caret-down\' : \'fa-caret-right\'"></i> {{\'label.creditdecision.record.payload\' | translate}}</a>' +
                '    <div class="row" ng-if="open">' +
                '      <div class="col-md-6"><h5>{{\'label.creditdecision.record.request\' | translate}}</h5><pre id="cd-record-request">{{pretty(status.requestJson)}}</pre></div>' +
                '      <div class="col-md-6"><h5>{{\'label.creditdecision.record.replyjson\' | translate}}</h5><pre id="cd-record-reply">{{pretty(status.replyJson)}}</pre></div>' +
                '    </div>' +
                '    <p class="cd-muted cd-small" ng-if="open">{{\'label.creditdecision.record.audithelp\' | translate}}</p>' +
                '  </div>' +
                '</div>';

            return {
                restrict: 'E',
                scope: {
                    status: '=',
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
                    scope.priorRuleRows = [];
                    scope.failureReasons = {state: 'missing', items: []};
                    scope.missingFields = {state: 'missing', items: []};
                    scope.priorFailureReasons = {state: 'missing', items: []};
                    scope.priorMissingFields = {state: 'missing', items: []};

                    // the rules of one assessment, grouped by what they said
                    function rulesOf(source) {
                        var rows = [];
                        if (!source || !logHelpers || !logHelpers.parseRuleList) {
                            return rows;
                        }
                        function append(json, statusLabel, badgeClass) {
                            var parsed = logHelpers.parseRuleList(json);
                            if (parsed.state === 'items') {
                                parsed.items.forEach(function (item) {
                                    rows.push({name: item.name, detail: item.detail, status: statusLabel, badge: badgeClass});
                                });
                            }
                        }
                        append(source.failedRulesJson, 'FAILED', 'label-danger');
                        append(source.passedRulesJson, 'PASSED', 'label-success');
                        append(source.notApplicableRulesJson, 'NOT APPLICABLE', 'label-default');
                        append(source.deferredRulesJson, 'DEFERRED', 'label-warning');
                        return logic.groupRules(rows);
                    }

                    function listOf(json) {
                        return logHelpers && logHelpers.parseRuleList ? logHelpers.parseRuleList(json) : {state: 'missing', items: []};
                    }

                    function rebuild() {
                        var s = scope.status || {};
                        var current = logic.isCurrent(s);
                        scope.ruleRows = current ? rulesOf(s) : [];
                        scope.failureReasons = current ? listOf(s.failureReasonsJson) : {state: 'missing', items: []};
                        scope.missingFields = current ? listOf(s.missingFieldsJson) : {state: 'missing', items: []};
                        var prior = s.priorCompleted || null;
                        scope.priorRuleRows = prior ? rulesOf(prior) : [];
                        scope.priorFailureReasons = prior ? listOf(prior.failureReasonsJson) : {state: 'missing', items: []};
                        scope.priorMissingFields = prior ? listOf(prior.missingFieldsJson) : {state: 'missing', items: []};
                    }

                    scope.$watch('status', rebuild);

                    scope.attempt = function () {
                        return logic.attemptState(scope.status);
                    };
                    scope.isCurrent = function () {
                        return logic.isCurrent(scope.status);
                    };
                    scope.noticeKey = function () {
                        return logic.attemptNoticeKey(scope.status);
                    };
                    scope.attemptLabelKey = function () {
                        var state = scope.attempt();
                        if (state === 'NOT_SENT' && scope.hasPrior()) {
                            return 'label.creditdecision.tab.attempt.REOPENED';
                        }
                        return 'label.creditdecision.tab.attempt.' + state;
                    };
                    scope.hasPrior = function () {
                        return !!(scope.status && scope.status.priorCompleted);
                    };
                    // a held send leaves the completed assessment on record; anything else supersedes it
                    scope.priorHeadingKey = function () {
                        return scope.attempt() === 'HELD_AFTER_DECISION' ? 'label.creditdecision.tab.prior.onrecord.heading'
                            : 'label.creditdecision.tab.prior.heading';
                    };
                    scope.priorNoteKey = function () {
                        return scope.attempt() === 'HELD_AFTER_DECISION' ? 'label.creditdecision.tab.prior.onrecord.note'
                            : 'label.creditdecision.tab.prior.note';
                    };
                    scope.assessmentStatusLabel = function () {
                        var s = scope.status || {};
                        if (s.assessmentStatus) {
                            return s.assessmentStatus;
                        }
                        // decided before the assessment record existed: say so, rather than claim it was completed (CGLT-884 D-03)
                        if (s.requestStatus === 'DECIDED') {
                            return $translate.instant('label.creditdecision.tab.assessment.notrecorded');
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
                    // the engine's recommendation is the headline; the routed decision is shown beside it when it differs
                    scope.labelClassOf = function (source) {
                        return logic.labelClass(logic.engineDecisionOf(source));
                    };
                    scope.decisionKeyOf = function (source) {
                        return logic.decisionKey(logic.engineDecisionOf(source));
                    };
                    scope.routedDiffers = function () {
                        return logic.routedDiffers(scope.status);
                    };
                    scope.routedKeyOf = function (source) {
                        return logic.decisionKey(source && source.decision);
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
                        return (scope.status && scope.status.currencyCode) || '';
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
