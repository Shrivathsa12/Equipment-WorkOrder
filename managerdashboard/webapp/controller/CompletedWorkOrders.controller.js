sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    Sorter,
    MessageBox,
    MessageToast
) {
    "use strict";

    return Controller.extend("managerdashboard.controller.CompletedWorkOrders", {

        onInit: function () {
            var oCompletedModel = new JSONModel({
                count: 0,
                items: []
            });

            this.getView().setModel(oCompletedModel, "completed");

            // Reload every time this page is opened
            this.getOwnerComponent()
                .getRouter()
                .getRoute("CompletedWorkOrders")
                .attachPatternMatched(this._loadCompletedWorkOrders, this);
        },

        _loadCompletedWorkOrders: async function () {
            var oModel = this.getOwnerComponent().getModel();
            var oCompletedModel = this.getView().getModel("completed");

            if (!oModel) {
                MessageBox.error("OData V4 model is not configured.");
                return;
            }

            this.getView().setBusy(true);

            try {
                var aFilters = [
                    new Filter("status", FilterOperator.EQ, "Completed")
                ];

                var oListBinding = oModel.bindList(
                    "/WorkOrders",
                    undefined,
                    [new Sorter("modifiedAt", true)],
                    aFilters,
                    {
                        $select: "ID,orderNumber,orderType,status,approvalStatus,estimatedCost,actualCost,modifiedAt"
                    }
                );

                var aContexts = await oListBinding.requestContexts(0, 1000);

                var aWorkOrders = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                oCompletedModel.setData({
                    count: aWorkOrders.length,
                    items: aWorkOrders
                });

            } catch (oError) {
                console.error("Completed Work Orders Error:", oError);

                MessageBox.error(
                    "Failed to load completed work orders. Please check the CAP OData service."
                );

            } finally {
                this.getView().setBusy(false);
            }
        },

        onRefresh: function () {
            this._loadCompletedWorkOrders();
            MessageToast.show("Refreshing completed work orders...");
        },

        onDashboard: function () {
            this.getOwnerComponent().getRouter().navTo("RouteManagerDashboard");
        },

        onPendingApprovals: function () {
            this.getOwnerComponent().getRouter().navTo("PendingApproval");
        },

        onCompletedWorkOrders: function () {
            this._loadCompletedWorkOrders();
        },

        onWorkOrderClosure: function () {
            this.getOwnerComponent().getRouter().navTo("WorkOrderClosure");
        }
    });
});