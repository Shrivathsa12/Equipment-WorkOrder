sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "maintanceplanner/util/Charts"
], function (Controller, JSONModel, MessageToast, MessageBox, Charts) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.PlannerDashboard", {

        onInit: function () {
            var oDashboardModel = new JSONModel({
                totalRequests: 0,
                pendingReview: 0,
                criticalRequests: 0,
                activeWorkOrders: 0,
                submitted: 0,
                underReview: 0,
                converted: 0,
                rejected: 0,
                recentRequests: [],
                statusData: [],
                priorityData: []
            });

            this.getView().setModel(oDashboardModel, "dashboard");

            this._loadDashboardData();
        },

        onRefreshDashboard: function () {
            this._loadDashboardData();
        },

        _loadDashboardData: function () {
            var oModel = this.getOwnerComponent().getModel();

            if (!oModel) {
                MessageBox.error("Default OData model is not configured in manifest.json.");
                return;
            }

            var oRequestBinding = oModel.bindList(
                "/MaintenanceRequests",
                null,
                null,
                null,
                {
                    $expand: "equipment"
                }
            );

            var oWorkOrderBinding = oModel.bindList("/WorkOrders");

            Promise.all([
                oRequestBinding.requestContexts(0, 1000),
                oWorkOrderBinding.requestContexts(0, 1000)
            ]).then(function (aResults) {
                var aRequests = aResults[0];
                var aWorkOrders = aResults[1];

                var aRequestData = aRequests.map(function (oContext) {
                    return oContext.getObject();
                });

                var aWorkOrderData = aWorkOrders.map(function (oContext) {
                    return oContext.getObject();
                });

                this._updateDashboard(aRequestData, aWorkOrderData);

            }.bind(this)).catch(function (oError) {
                MessageBox.error(
                    "Unable to load dashboard data: " + oError.message
                );
            });
        },

        _updateDashboard: function (aRequests, aWorkOrders) {
            var oDashboardModel = this.getView().getModel("dashboard");

            var iSubmitted = 0;
            var iUnderReview = 0;
            var iConverted = 0;
            var iRejected = 0;
            var iCritical = 0;

            aRequests.forEach(function (oRequest) {
                switch (oRequest.status) {
                    case "Submitted":
                        iSubmitted++;
                        break;

                    case "UnderReview":
                        iUnderReview++;
                        break;

                    case "Converted":
                        iConverted++;
                        break;

                    case "Rejected":
                        iRejected++;
                        break;
                }

                if (
                    oRequest.priority === "Critical" ||
                    oRequest.requestedPriority === "Critical"
                ) {
                    iCritical++;
                }
            });

            var aActiveStatuses = [
                "Created",
                "Planned",
                "Assigned",
                "Released",
                "InProgress"
            ];

            var iActiveWorkOrders = aWorkOrders.filter(function (oWorkOrder) {
                return aActiveStatuses.indexOf(oWorkOrder.status) !== -1;
            }).length;

            var aRecentRequests = aRequests
                .slice()
                .sort(function (a, b) {
                    return new Date(b.reportedAt) - new Date(a.reportedAt);
                })
                .slice(0, 5)
                .map(function (oRequest) {
                    var oEquipment = oRequest.equipment || {};

                    return {
                        requestNumber: oRequest.requestNumber || "-",
                        equipmentCode: oEquipment.equipmentCode || "-",
                        equipmentName: oEquipment.equipmentName ||
                            oEquipment.name || "-",
                        symptom: oRequest.symptom || "-",
                        priority: oRequest.priority ||
                            oRequest.requestedPriority || "-",
                        priorityState: this._getPriorityState(
                            oRequest.priority || oRequest.requestedPriority
                        ),
                        statusText: this._getStatusText(oRequest.status),
                        statusState: this._getStatusState(oRequest.status),
                        reportedAtText: this._formatDate(oRequest.reportedAt)
                    };
                }.bind(this));

            // Some requests only have requestedPriority
            var aPriorityRows = aRequests.map(function (o) {
                return { priority: o.priority || o.requestedPriority };
            });

            oDashboardModel.setData({
                statusData: Charts.count(aRequests, "status",
                    ["Submitted", "UnderReview", "Converted", "Rejected"]),
                priorityData: Charts.count(aPriorityRows, "priority",
                    ["Critical", "High", "Medium", "Low"]),
                totalRequests: aRequests.length,
                pendingReview: iSubmitted + iUnderReview,
                criticalRequests: iCritical,
                activeWorkOrders: iActiveWorkOrders,
                submitted: iSubmitted,
                underReview: iUnderReview,
                converted: iConverted,
                rejected: iRejected,
                recentRequests: aRecentRequests
            });
        },

        _getPriorityState: function (sPriority) {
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

        _getStatusText: function (sStatus) {
            if (!sStatus) {
                return "-";
            }

            return sStatus.replace(/([a-z])([A-Z])/g, "$1 $2");
        },

        _getStatusState: function (sStatus) {
            switch (sStatus) {
                case "Submitted":
                    return "Warning";

                case "UnderReview":
                    return "Information";

                case "Converted":
                    return "Success";

                case "Rejected":
                    return "Error";

                default:
                    return "None";
            }
        },

        _formatDate: function (vDate) {
            if (!vDate) {
                return "-";
            }

            var oDate = new Date(vDate);

            if (isNaN(oDate.getTime())) {
                return "-";
            }

            return oDate.toLocaleDateString();
        },

        onOpenRequests: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMaintenanceRequests");
        },

        onOpenWorkOrders: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrder");
        },
        onOpenMaintenanceManagement: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMaintenanceManagement");
        },

        onNavigateToResourceManagement: function () {
            this.getOwnerComponent().getRouter().navTo(
                "RouteResourceManagement"
            );
        },
        onNavigateToMaintenanceControlCenter: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMaintenanceControlCenter");
        },

        onOpenWorkOrderMonitoring: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrderMonitoring");
        }


    });
});