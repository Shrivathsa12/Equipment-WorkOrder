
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

    return Controller.extend("managerdashboard.controller.WorkOrderClosure", {

        onInit: function () {
            var oModel = new JSONModel({
                items: [],
                completedCount: 0,
                closedCount: 0,
                selected: {},
                closureCode: "",
                closureRemarks: ""
            });

            this.getView().setModel(oModel, "closure");

            this._mContexts = {};
            this._selectedContext = null;

            this._loadWorkOrders();
        },

        _loadWorkOrders: async function () {
            var oModel = this.getOwnerComponent().getModel();
            var oViewModel = this.getView().getModel("closure");

            try {
                var oCompletedBinding = oModel.bindList(
                    "/WorkOrders",
                    undefined,
                    [new Sorter("modifiedAt", true)],
                    [
                        new Filter(
                            "status",
                            FilterOperator.EQ,
                            "Completed"
                        )
                    ],
                    {
                        $select: "ID,orderNumber,orderType,status,approvalStatus,actualCost,completionRemarks,completedBy,actualEndDate,modifiedAt"
                    }
                );

                var oClosedBinding = oModel.bindList(
                    "/WorkOrders",
                    undefined,
                    [],
                    [
                        new Filter(
                            "status",
                            FilterOperator.EQ,
                            "Closed"
                        )
                    ],
                    {
                        $select: "ID"
                    }
                );

                var aResults = await Promise.all([
                    oCompletedBinding.requestContexts(0, 1000),
                    oClosedBinding.requestContexts(0, 1000)
                ]);

                var aCompletedContexts = aResults[0];
                var aClosedContexts = aResults[1];

                var aItems = [];

                this._mContexts = {};

                aCompletedContexts.forEach(function (oContext) {
                    var oData = oContext.getObject();

                    aItems.push({
                        ID: oData.ID,
                        orderNumber: oData.orderNumber,
                        orderType: oData.orderType,
                        status: oData.status,
                        approvalStatus: oData.approvalStatus,
                        actualCost: oData.actualCost,
                        completionRemarks: oData.completionRemarks,
                        completedBy: oData.completedBy,
                        actualEndDate: oData.actualEndDate,
                        modifiedAt: oData.modifiedAt
                    });

                    this._mContexts[oData.ID] = oContext;

                }.bind(this));

                oViewModel.setProperty("/items", aItems);
                oViewModel.setProperty("/completedCount", aItems.length);
                oViewModel.setProperty("/closedCount", aClosedContexts.length);

                this._clearSelection();

            } catch (oError) {
                MessageBox.error(
                    "Unable to load work orders: " + oError.message
                );
            }
        },

        onWorkOrderSelect: function (oEvent) {
            var oSelectedItem = oEvent.getSource();

            var oSelectedData = oSelectedItem
                .getBindingContext("closure")
                .getObject();

            var oViewModel = this.getView().getModel("closure");

            this._selectedContext = this._mContexts[oSelectedData.ID];

            oViewModel.setProperty("/selected", oSelectedData);
            oViewModel.setProperty("/closureCode", "");
            oViewModel.setProperty("/closureRemarks", "");

            this.byId("closureDialog").open();
        },

        onCloseWorkOrder: async function () {
            var oViewModel = this.getView().getModel("closure");

            var sClosureCode = (
                oViewModel.getProperty("/closureCode") || ""
            ).trim();

            var sRemarks = (
                oViewModel.getProperty("/closureRemarks") || ""
            ).trim();

            if (!this._selectedContext) {
                MessageToast.show("Please select a work order.");
                return;
            }

            if (!sClosureCode) {
                MessageBox.warning("Please select a closure code.");
                return;
            }

            if (!sRemarks) {
                MessageBox.warning("Please enter closure remarks.");
                return;
            }

            var oCloseButton = this.byId("confirmClosureButton");
            oCloseButton.setEnabled(false);

            try {
                await this._executeClosure(sClosureCode, sRemarks);

            } finally {
                oCloseButton.setEnabled(true);
            }
        },


        _executeClosure: async function (sClosureCode, sRemarks) {
            try {
                var oModel = this.getOwnerComponent().getModel();

                // Invoke unbound CAP action
                var oAction = oModel.bindContext(
                    "/closeOrder(...)"
                );

                // Pass WorkOrder ID
                oAction.setParameter(
                    "WorkOrderID",
                    this._selectedContext.getProperty("ID")
                );

                await oAction.execute();

                MessageToast.show("Work order closed successfully.");

                this.byId("closureDialog").close();

                this._clearSelection();

                await this._loadWorkOrders();

            } catch (oError) {
                MessageBox.error(
                    "Work order closure failed: " + oError.message
                );
            }
        },


        _clearSelection: function () {
            var oViewModel = this.getView().getModel("closure");

            oViewModel.setProperty("/selected", {});
            oViewModel.setProperty("/closureCode", "");
            oViewModel.setProperty("/closureRemarks", "");

            this._selectedContext = null;
        },

        onCancelClosure: function () {
            this.byId("closureDialog").close();
            this._clearSelection();
        },

        onRefresh: function () {
            this._loadWorkOrders();
            MessageToast.show("Refreshing work orders...");
        },

        onNavBack: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteManagerDashboard");
        }

    });
});
