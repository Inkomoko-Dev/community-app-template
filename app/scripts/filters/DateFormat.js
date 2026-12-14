(function (module) {
    mifosX.filters = _.extend(module, {
        DateFormat: function (dateFilter, localStorageService) {
            return function (input, format) {
                if (input) {
                    var tDate;
                    if (angular.isArray(input)) {
                        if (input.length >= 3) {
                            tDate = new Date(input[0], input[1] - 1, input[2], input[3] || 0, input[4] || 0, input[5] || 0);
                        }
                    } else {
                        var dateOnly = format && typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input);
                        tDate = new Date(dateOnly ? input + 'T00:00:00' : input);
                    }
                    if (!tDate || isNaN(tDate.getTime())) {
                        return '';
                    }
                    return dateFilter(tDate, format || localStorageService.getFromLocalStorage('dateformat'));
                }
                return '';
            }
        }
    });
    mifosX.ng.application.filter('DateFormat', ['dateFilter', 'localStorageService', mifosX.filters.DateFormat]).run(function ($log) {
        $log.info("DateFormat filter initialized");
    });
}(mifosX.filters || {}));
