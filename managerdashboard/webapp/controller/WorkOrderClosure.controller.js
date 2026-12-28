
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
                hasSelection: false,
                selected: {},
                closureCode: "",
                closureRemarks: ""
            });

            this.getView().setModel(oModel, "closure");

            this._mContexts = {};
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
            var oSelectedItem = oEvent.getParameter("listItem");
            var oViewModel = this.getView().getModel("closure");

            if (!oSelectedItem) {
                return;
            }

            var oSelectedData = oSelectedItem
                .getBindingContext("closure")
                .getObject();

            oViewModel.setProperty("/selected", oSelectedData);
            oViewModel.setProperty("/hasSelection", true);
            oViewModel.setProperty("/closureCode", "");
            oViewModel.setProperty("/closureRemarks", "");

            this._selectedContext = this._mContexts[oSelectedData.ID];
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
                MessageBox.warning("Please enter a closure code.");
                return;
            }

            if (!sRemarks) {
                MessageBox.warning("Please enter closure remarks.");
                return;
            }

            MessageBox.confirm(
                "Are you sure you want to close this work order?",
                {
                    title: "Confirm Work Order Closure",

                    onClose: async function (sAction) {
                        if (sAction !== MessageBox.Action.OK) {
                            return;
                        }

                        await this._executeClosure(
                            sClosureCode,
                            sRemarks
                        );
                    }.bind(this)
                }
            );
        },

        _executeClosure: async function (sClosureCode, sRemarks) {
            try {
                var oModel = this.getOwnerComponent().getModel();

                var oAction = oModel.bindContext(
                    "EquipmentMaintenance.closeOrder(...)",
                    this._selectedContext
                );

                oAction.setParameter("closureCode", sClosureCode);
                oAction.setParameter("remarks", sRemarks);

                await oAction.execute();

                MessageToast.show("Work order closed successfully.");

                this._clearSelection();
                await this._loadWorkOrders();

            } catch (oError) {
                MessageBox.error(
                    "Work order closure failed: " + oError.message
                );
            }
        },

        _clearSelection: function () {
            var oView = this.getView();
            var oViewModel = oView.getModel("closure");

            oViewModel.setProperty("/hasSelection", false);
            oViewModel.setProperty("/selected", {});
            oViewModel.setProperty("/closureCode", "");
            oViewModel.setProperty("/closureRemarks", "");

            this._selectedContext = null;

            var oTable = oView.byId("completedClosureTable");

            if (oTable) {
                oTable.removeSelections(true);
            }
        },

        onCancelClosure: function () {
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
