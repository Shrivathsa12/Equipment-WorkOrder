
sap.ui.define([
    "sap/ui/core/format/DateFormat"
], function (DateFormat) {
    "use strict";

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

            return DateFormat.getDateTimeInstance({
                pattern: "dd MMM yyyy, hh:mm a"
            }).format(oDate);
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
        },

        formatDateOnly: function (vDate) {
            if (!vDate) {
                return "-";
            }

            var oDate = new Date(vDate);

            if (isNaN(oDate.getTime())) {
                return "-";
            }

            return DateFormat.getDateInstance({
                pattern: "dd MMM yyyy"
            }).format(oDate);
        },

        formatNumber: function (vNumber) {
            if (vNumber === null || vNumber === undefined || vNumber === "") {
                return "-";
            }

            return Number(vNumber).toLocaleString("en-IN");
        },

        activeText: function (bActive) {
            return bActive ? "Active" : "Inactive";
        },

        activeState: function (bActive) {
            return bActive ? "Success" : "None";
        },

        workOrderStatusText: function (sStatus) {
            return sStatus || "-";
        }

    };
});
