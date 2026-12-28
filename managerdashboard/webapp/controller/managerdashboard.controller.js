
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageBox) {
    "use strict";

    return Controller.extend("managerdashboard.controller.managerdashboard", {

        onInit: function () {
            var oManagerModel = new JSONModel({
                pendingApprovals: 0,
                approvedWorkOrders: 0,
                completedWorkOrders: 0,
                closedWorkOrders: 0,
                recentApprovals: [],
                recentWorkOrders: [],
                recentClosures: []
            });

            this.getView().setModel(oManagerModel, "manager");
            this._loadDashboardData();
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
                        $select: "ID,orderNumber,orderType,status,approvalStatus,modifiedAt"
                    }
                );

                var aContexts = await oListBinding.requestContexts(0, 1000);

                var aWorkOrders = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                aWorkOrders.sort(function (a, b) {
                    return new Date(b.modifiedAt || 0) -
                        new Date(a.modifiedAt || 0);
                });

                var aPendingApprovals = aWorkOrders.filter(function (oOrder) {
                    return oOrder.approvalStatus === "Pending";
                });

                var aApprovedOrders = aWorkOrders.filter(function (oOrder) {
                    return oOrder.approvalStatus === "Approved";
                });

                var aCompletedOrders = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "Completed";
                });

                var aClosedOrders = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "Closed";
                });

                var aRecentApprovals = aWorkOrders.filter(function (oOrder) {
                    return oOrder.approvalStatus &&
                        oOrder.approvalStatus !== "NotRequired";
                });

                oManagerModel.setData({
                    pendingApprovals: aPendingApprovals.length,
                    approvedWorkOrders: aApprovedOrders.length,
                    completedWorkOrders: aCompletedOrders.length,
                    closedWorkOrders: aClosedOrders.length,
                    recentApprovals: aRecentApprovals.slice(0, 2),
                    recentWorkOrders: aWorkOrders.slice(0, 2),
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
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteManagerDashboard");
        },

        onPendingApprovals: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("PendingApproval");
        },

        onCompletedWorkOrders: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("CompletedWorkOrders");
        },

        onWorkOrderClosure: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("WorkOrderClosure");
        },
        
        onCompletedWorkOrders: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("CompletedWorkOrders");
        }

    });
});
