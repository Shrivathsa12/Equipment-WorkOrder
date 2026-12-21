
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "maintanceplanner/model/formatter"
], function (
    Controller,
    JSONModel,
    MessageBox,
    MessageToast,
    formatter
) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.WorkOrderDetails", {

        formatter: formatter,

        onInit: function () {
            this.getView().setModel(new JSONModel({
                canRelease: false
            }), "ui");

            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteWorkOrderDetails")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            this._sWorkOrderID = oEvent.getParameter("arguments").workOrderId;
            this._loadWorkOrderDetails();
        },

        _loadWorkOrderDetails: function () {
            var oView = this.getView();
            var oModel = oView.getModel();

            if (!this._sWorkOrderID) {
                MessageBox.error("Work order ID is missing.");
                return;
            }

            var sPath = "/WorkOrders(" + this._sWorkOrderID + ")";

            oView.setBusy(true);

            var oBinding = oModel.bindContext(sPath, null, {
                "$expand": "equipment($expand=location),maintenanceRequest,assignments($expand=technician),operations"
            });

            oBinding.requestObject()
                .then(function (oWorkOrder) {
                    oView.setBindingContext(oBinding.getBoundContext());

                    this._setPlannerActions(oWorkOrder);

                }.bind(this))
                .catch(function (oError) {
                    MessageBox.error(
                        "Unable to load work order details.\n" + oError.message
                    );
                })
                .finally(function () {
                    oView.setBusy(false);
                });
        },

        _setPlannerActions: function (oWorkOrder) {
            this.getView()
                .getModel("ui")
                .setProperty(
                    "/canRelease",
                    oWorkOrder.status === "Assigned"
                );
        },

        onReleaseOrder: function () {
            MessageBox.confirm(
                "Are you sure you want to release this work order?",
                {
                    title: "Release Work Order",
                    actions: [
                        MessageBox.Action.YES,
                        MessageBox.Action.NO
                    ],
                    emphasizedAction: MessageBox.Action.YES,

                    onClose: function (sAction) {
                        if (sAction === MessageBox.Action.YES) {
                            this._executeReleaseOrder();
                        }
                    }.bind(this)
                }
            );
        },

        _executeReleaseOrder: function () {
            var oModel = this.getView().getModel();
            var oAction = oModel.bindContext("/releaseOrder(...)");

            oAction.setParameter("WorkOrderID", this._sWorkOrderID);

            this.getView().setBusy(true);

            oAction.execute()
                .then(function () {
                    MessageToast.show("Work order released successfully.");
                    this._loadWorkOrderDetails();

                }.bind(this))
                .catch(function (oError) {
                    MessageBox.error(
                        "Unable to release work order.\n" + oError.message
                    );
                })
                .finally(function () {
                    this.getView().setBusy(false);
                }.bind(this));
        },

        onRefresh: function () {
            this._loadWorkOrderDetails();
        },

        onNavBack: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrder");
        },

        onExit: function () {
            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteWorkOrderDetails")
                .detachPatternMatched(this._onRouteMatched, this);
        }

    });
});
