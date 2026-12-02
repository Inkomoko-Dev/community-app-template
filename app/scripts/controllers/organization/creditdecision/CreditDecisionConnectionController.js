(function (module) {
    mifosX.controllers = _.extend(module, {
        CreditDecisionConnectionController: function (scope, resourceFactory, $timeout, $translate) {
            scope.section = 'connection';
            scope.form = null;
            scope.saved = false;
            scope.history = [];

            function show(data) {
                scope.form = {
                    provider: data.provider,
                    enabled: !!data.enabled,
                    endpointUrl: data.endpointUrl || '',
                    timeoutSeconds: data.timeoutSeconds,
                    retries: data.retries,
                    onNoReply: data.onNoReply
                };
                scope.updatedBy = data.updatedBy;
                scope.updatedOn = data.updatedOn;
            }

            function loadHistory() {
                resourceFactory.creditDecisionConnectionHistoryResource.getAll(function (rows) {
                    scope.history = rows || [];
                });
            }

            resourceFactory.creditDecisionConnectionResource.get(show);
            loadHistory();

            scope.save = function () {
                resourceFactory.creditDecisionConnectionResource.update({}, scope.form, function (data) {
                    show(data);
                    loadHistory();
                    scope.saved = true;
                    $timeout(function () {
                        scope.saved = false;
                    }, 3500);
                });
            };

            scope.fieldLabel = function (field) {
                var key = 'label.creditdecision.connection.field.' + field;
                var text = $translate.instant(key);
                return text === key ? field : text;
            };
        }
    });
    mifosX.ng.application.controller('CreditDecisionConnectionController', ['$scope', 'ResourceFactory', '$timeout', '$translate', mifosX.controllers.CreditDecisionConnectionController]).run(function ($log) {
        $log.info('CreditDecisionConnectionController initialized');
    });
}(mifosX.controllers || {}));
