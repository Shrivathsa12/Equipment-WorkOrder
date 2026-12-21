
sap.ui.define([
    "sap/ui/core/format/DateFormat"
], function (DateFormat) {
    "use strict";

    var oDateTimeFormat = DateFormat.getDateTimeInstance({
        pattern: "dd MMM yyyy, hh:mm a"
    });

    var oDateFormat = DateFormat.getDateInstance({
        pattern: "dd MMM yyyy"
    });

    return {
   priorityState: function (sPriority) {
    switch (sPriority) {
        case "Critical":
            return "Error";

        case "High":
            return "Warning";

        case "Medium":
            return "Information";

        case "Low":
            return "Success";

        default:
            return "None";
    }
},

        requestStatusText: function (sStatus) {
            switch (sStatus) {
                case "UnderReview":
                    return "Under Review";
                default:
                    return sStatus || "-";
            }
        },

        requestStatusState: function (sStatus) {
            switch (sStatus) {
                case "Submitted":
                    return "Information";
                case "UnderReview":
                    return "Warning";
                case "Converted":
                    return "Success";
                case "Rejected":
                    return "Error";
                default:
                    return "None";
            }
        },

        formatDate: function (vDate) {
            if (!vDate) {
                return "-";
            }

            var oDate = new Date(vDate);

            if (isNaN(oDate.getTime())) {
                return "-";
            }

            return oDateTimeFormat.format(oDate);
        },

        formatDateOnly: function (vDate) {
            if (!vDate) {
                return "-";
            }

            var oDate = new Date(vDate);

            if (isNaN(oDate.getTime())) {
                return "-";
            }

            return oDateFormat.format(oDate);
        },

        formatNumber: function (vValue) {
            if (vValue === null || vValue === undefined || vValue === "") {
                return "-";
            }

            return Number(vValue).toLocaleString();
        },

        activeText: function (bActive) {
            return bActive ? "Active" : "Inactive";
        },

        activeState: function (bActive) {
            return bActive ? "Success" : "None";
        },

        workOrderStatusText: function (sStatus) {
            if (!sStatus) {
                return "-";
            }

            switch (sStatus) {
                case "InProgress":
                    return "In Progress";
                default:
                    return sStatus;
            }
        },

        workOrderStatusState: function (sStatus) {
            switch (sStatus) {
                case "Created":
                case "Closed":
                    return "None";
                case "Planned":
                case "InProgress":
                    return "Information";
                case "Assigned":
                    return "Warning";
                case "Released":
                case "Completed":
                    return "Success";
                default:
                    return "None";
            }
        },

        operationStatusState: function (sStatus) {
            switch (sStatus) {
                case "Pending":
                    return "Warning";
                case "InProgress":
                    return "Information";
                case "Completed":
                    return "Success";
                default:
                    return "None";
            }
        }
    };
});
