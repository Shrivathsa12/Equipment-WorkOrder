sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "productionuser/util/Charts"
], function (Controller, JSONModel, MessageToast, MessageBox, Charts) {
    "use strict";

    return Controller.extend("productionuser.controller.ProductionUser", {

        onInit: function () {
            var oDashboardModel = new JSONModel({
                total: 0,
                submitted: 0,
                underReview: 0,
                converted: 0,
                rejected: 0,
                recentRequests: [],
                statusData: [],
                priorityData: []
            });

            this.getView().setModel(oDashboardModel, "dashboard");

            this._aStatuses = ["Submitted", "UnderReview", "Converted", "Rejected"];
            this._aPriorities = ["Critical", "High", "Medium", "Low"];

            this._oDashboardRoute = this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteProductionUser");

            this._oDashboardRoute.attachPatternMatched(
                this._onDashboardMatched,
                this
            );

            this._loadDashboardData();
        },

        _onDashboardMatched: function () {
            this._loadDashboardData();
        },

        _loadDashboardData: function () {
            var oModel = this.getOwnerComponent().getModel();
            var oDashboardModel = this.getView().getModel("dashboard");

            if (!oModel) {
                MessageBox.error("OData V4 model is not initialized. Please check manifest.json.");
                return;
            }

            var oListBinding = oModel.bindList(
                "/MaintenanceRequests",
                null,
                null,
                null,
                {
                    $select: "ID,requestNumber,symptom,priority,status,reportedAt",
                    $expand: "equipment($select=equipmentCode,equipmentName)"
                }
            );

            this.getView().setBusy(true);

            let lb = oListBinding.requestContexts(0, 1000);

            lb.then(function (aContexts) {

                var aRequests = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });


                var oCounts = {
                    total: aRequests.length,
                    submitted: 0,
                    underReview: 0,
                    converted: 0,
                    rejected: 0
                };

                aRequests.forEach(function (oRequest) {
                    switch (oRequest.status) {
                        case "Submitted":
                            oCounts.submitted++;
                            break;
                        case "UnderReview":
                            oCounts.underReview++;
                            break;
                        case "Converted":
                            oCounts.converted++;
                            break;
                        case "Rejected":
                            oCounts.rejected++;
                            break;
                    }
                });

                aRequests.sort(function (a, b) {
                    return new Date(b.reportedAt) - new Date(a.reportedAt);
                });

                oDashboardModel.setData({
                    statusData: Charts.count(aRequests, "status", this._aStatuses),
                    priorityData: Charts.count(aRequests, "priority", this._aPriorities),
                    total: oCounts.total,
                    submitted: oCounts.submitted,
                    underReview: oCounts.underReview,
                    converted: oCounts.converted,
                    rejected: oCounts.rejected,
                    recentRequests: aRequests.slice(0, 5)
                });

                this.getView().setBusy(false);
                oListBinding.destroy();

            }.bind(this)).catch(function (oError) {
                this.getView().setBusy(false);
                oListBinding.destroy();

                MessageBox.error(
                    oError.message || "Unable to load maintenance requests."
                );
            }.bind(this));
        },

        onRefreshDashboard: function () {
            this._loadDashboardData();
            MessageToast.show("Dashboard refreshed");
        },

        onReportBreakdown: function () {
            this.getOwnerComponent().getRouter().navTo("RouteReportBreakdown");
        },

        onMyRequests: function () {
            this.getOwnerComponent().getRouter().navTo("RouteMyRequests");
        },

        onExit: function () {
            if (this._oDashboardRoute) {
                this._oDashboardRoute.detachPatternMatched(
                    this._onDashboardMatched,
                    this
                );
            }
        }

    });
});