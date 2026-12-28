sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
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
                donutHtml: "<div></div>",
                barsHtml: "<div></div>",
                gaugeHtml: "<div></div>"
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

            var countPriority = function (sPriority) {
                return aRequests.filter(function (o) {
                    return (o.priority || o.requestedPriority) === sPriority;
                }).length;
            };

            oDashboardModel.setData({
                donutHtml: this._donut([
                    ["Submitted", iSubmitted, "#e76500"],
                    ["Under Review", iUnderReview, "#0070f2"],
                    ["Converted", iConverted, "#30914c"],
                    ["Rejected", iRejected, "#cc1919"]
                ]),
                barsHtml: this._bars([
                    ["Critical", countPriority("Critical"), "#cc1919"],
                    ["High", countPriority("High"), "#e76500"],
                    ["Medium", countPriority("Medium"), "#0070f2"],
                    ["Low", countPriority("Low"), "#30914c"]
                ]),
                gaugeHtml: this._gauge(iConverted, aRequests.length),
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

        // Donut with the total in the middle and a legend below
        _donut: function (aData) {
            var iTotal = aData.reduce(function (i, d) { return i + d[1]; }, 0);
            var fStart = 0;
            var sArcs = "";
            var sLegend = "";

            aData.forEach(function (d) {
                var fShare = iTotal ? d[1] / iTotal * 100 : 0;
                sArcs += '<circle cx="80" cy="80" r="56" fill="none" stroke="' + d[2] +
                    '" stroke-width="22" pathLength="100" stroke-dasharray="' + fShare + ' ' + (100 - fShare) +
                    '" stroke-dashoffset="' + (-fStart) + '" transform="rotate(-90 80 80)"/>';
                sLegend += '<div class="chartLegendRow"><span><i style="background:' + d[2] + '"></i>' +
                    d[0] + '</span><b>' + d[1] + '</b></div>';
                fStart += fShare;
            });

            return '<div class="chartArea"><svg width="160" height="160" viewBox="0 0 160 160">' +
                '<circle cx="80" cy="80" r="56" fill="none" stroke="#e5eaf0" stroke-width="22"/>' + sArcs +
                '<text x="80" y="89" text-anchor="middle" class="chartCentre">' + iTotal + '</text></svg>' +
                '<div class="chartLegend">' + sLegend + '</div></div>';
        },

        // Vertical columns
        _bars: function (aData) {
            var iMax = Math.max.apply(null, aData.map(function (d) { return d[1]; }).concat(1));
            var sBars = aData.map(function (d) {
                return '<div class="chartColumn"><b>' + d[1] + '</b><div style="height:' +
                    Math.max(d[1] / iMax * 130, 3) + 'px;background:' + d[2] + '"></div><span>' +
                    d[0] + '</span></div>';
            }).join("");

            return '<div class="chartArea"><div class="chartColumns">' + sBars + '</div></div>';
        },

        // Half-circle gauge
        _gauge: function (iDone, iTotal) {
            var iRate = iTotal ? Math.round(iDone / iTotal * 100) : 0;
            var sPath = '<path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke-width="28" ';

            return '<div class="chartArea"><svg width="220" height="128" viewBox="0 0 200 116">' +
                sPath + 'stroke="#e5eaf0"/>' +
                sPath + 'stroke="#30914c" pathLength="100" stroke-dasharray="' + iRate + ' 100"/>' +
                '<text x="100" y="100" text-anchor="middle" class="chartCentre">' + iRate + '%</text></svg>' +
                '<div class="insightSub">' + iDone + ' of ' + iTotal + ' requests converted</div></div>';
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