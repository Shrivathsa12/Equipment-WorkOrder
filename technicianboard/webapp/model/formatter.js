
sap.ui.define([], function () {
    "use strict";

    return {
        isOperationActionVisible: function (sStatus) {
            return sStatus !== "Completed";
        },

        isCompleteButtonVisible: function (sStatus) {
            return sStatus === "InProgress";
        }
    };
});
