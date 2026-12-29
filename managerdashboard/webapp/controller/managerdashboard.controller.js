sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "managerdashboard/util/Charts"
], function (Controller, JSONModel, MessageBox, Charts) {
    "use strict";

    return Controller.extend("managerdashboard.controller.managerdashboard", {

        onInit: function () {
            var oManagerModel = new JSONModel({
                pendingApprovals: 0,
                approvedWorkOrders: 0,
                completedWorkOrders: 0,
                closedWorkOrders: 0,
                pendingAmount: "0",
                statusData: [],
                approvalData: [],
                decided: 0,
                recentApprovals: [],
                recentWorkOrders: [],
                recentClosures: []
            });

            this.getView().setModel(oManagerModel, "manager");

            // Loads on first opening and on every return to the dashboard
            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteManagerDashboard")
                .attachPatternMatched(this._loadDashboardData, this);
        },

        _loadDashboardData: async function () {
            var oModel = this.getOwnerComponent().getModel();
            var oManagerModel = this.getView().getModel("manager");

            if (!oModel) {
                MessageBox.error("OData V4 model is not configured.");
                return;
            }

            this.getView().setBusy(true);

            try {
                var oListBinding = oModel.bindList(
                    "/WorkOrders",
                    undefined,
                    undefined,
                    undefined,
                    {
                        $select: "ID,orderNumber,orderType,status,approvalStatus,estimatedCost,actualCost,modifiedAt"
                    }
                );

                var aContexts = await oListBinding.requestContexts(0, 1000);

                var aOrders = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                aOrders.sort(function (a, b) {
                    return new Date(b.modifiedAt || 0) - new Date(a.modifiedAt || 0);
                });

                var countBy = function (sField, sValue) {
                    return aOrders.filter(function (o) {
                        return o[sField] === sValue;
                    }).length;
                };

                var iPending = countBy("approvalStatus", "Pending");
                var iApproved = countBy("approvalStatus", "Approved");
                var iRejected = countBy("approvalStatus", "Rejected");
                var iCompleted = countBy("status", "Completed");
                var iClosed = countBy("status", "Closed");

                var fPendingAmount = aOrders.reduce(function (fSum, o) {
                    return o.approvalStatus === "Pending" ?
                        fSum + Number(o.estimatedCost || 0) : fSum;
                }, 0);

                var aClosedOrders = aOrders.filter(function (o) {
                    return o.status === "Closed";
                });

                // Every work order is Open, Completed or Closed
                var aStatusRows = aOrders.map(function (o) {
                    return { status: o.status === "Completed" || o.status === "Closed" ? o.status : "Open" };
                });

                oManagerModel.setData({
                    pendingApprovals: iPending,
                    approvedWorkOrders: iApproved,
                    completedWorkOrders: iCompleted,
                    closedWorkOrders: iClosed,
                    pendingAmount: fPendingAmount.toLocaleString("en-IN"),
                    statusData: Charts.count(aStatusRows, "status",
                        ["Open", "Completed", "Closed"]),
                    approvalData: Charts.count(aOrders, "approvalStatus",
                        ["Approved", "Pending", "Rejected"]),
                    decided: iApproved + iRejected,
                    recentApprovals: aOrders.filter(function (o) {
                        return o.approvalStatus && o.approvalStatus !== "NotRequired";
                    }).slice(0, 2),
                    recentWorkOrders: aOrders.slice(0, 2),
                    recentClosures: aClosedOrders.slice(0, 2)
                });

            } catch (oError) {
                console.error("Manager Dashboard Error:", oError);

                MessageBox.error(
                    "Failed to load Manager Dashboard. Please check the CAP OData service."
                );

            } finally {
                this.getView().setBusy(false);
            }
        },

        onRefresh: function () {
            this._loadDashboardData();
        },

        onDashboard: function () {
            this.getOwnerComponent().getRouter().navTo("RouteManagerDashboard");
        },

        onPendingApprovals: function () {
            this.getOwnerComponent().getRouter().navTo("PendingApproval");
        },

        onCompletedWorkOrders: function () {
            this.getOwnerComponent().getRouter().navTo("CompletedWorkOrders");
        },

        onWorkOrderClosure: function () {
            this.getOwnerComponent().getRouter().navTo("WorkOrderClosure");
        }
    });
});