
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageBox) {
    "use strict";

    return Controller.extend("technicianboard.controller.MyWorkOrders", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
                items: [],
                allItems: []
            }), "workOrders");

            this._loadWorkOrders();
        },

        onRefresh: function () {
            this._loadWorkOrders();
        },

        _loadWorkOrders: async function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();
            var oWorkOrdersModel = oView.getModel("workOrders");
            var oListBinding;

            oView.setBusy(true);

            try {
                oListBinding = oModel.bindList(
                    "/WorkOrders",
                    undefined,
                    undefined,
                    undefined,
                    {
                        $select: [
                            "ID",
                            "orderNumber",
                            "title",
                            "description",
                            "orderType",
                            "priority",
                            "status"
                        ],
                        $expand: {
                            equipment: {
                                $select: [
                                    "equipmentCode",
                                    "equipmentName"
                                ]
                            }
                        }
                    }
                );

                var aContexts = await oListBinding.requestContexts(0, 1000);

                var aItems = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                oWorkOrdersModel.setProperty("/allItems", aItems);

                this.onFilterWorkOrders();

            } catch (oError) {
                console.error("Failed to load work orders:", oError);
                MessageBox.error("Unable to load your work orders.");
            } finally {
                if (oListBinding) {
                    oListBinding.destroy();
                }

                oView.setBusy(false);
            }
        },

        onFilterWorkOrders: function () {
            var oSearchField = this.byId("myWorkOrdersSearchInput");
            var oStatusSelect = this.byId("myWorkOrdersStatusSelect");
            var oWorkOrdersModel = this.getView().getModel("workOrders");

            if (!oSearchField || !oStatusSelect || !oWorkOrdersModel) {
                return;
            }

            var sSearch = oSearchField.getValue().trim().toLowerCase();
            var sStatus = oStatusSelect.getSelectedKey();

            var aAllItems = oWorkOrdersModel.getProperty("/allItems") || [];

            var aFilteredItems = aAllItems.filter(function (oItem) {
                var oEquipment = oItem.equipment || {};

                var sOrderNumber = (oItem.orderNumber || "").toLowerCase();
                var sTitle = (oItem.title || "").toLowerCase();
                var sDescription = (oItem.description || "").toLowerCase();
                var sEquipmentCode = (oEquipment.equipmentCode || "").toLowerCase();
                var sEquipmentName = (oEquipment.equipmentName || "").toLowerCase();

                var bSearchMatch = !sSearch ||
                    sOrderNumber.includes(sSearch) ||
                    sTitle.includes(sSearch) ||
                    sDescription.includes(sSearch) ||
                    sEquipmentCode.includes(sSearch) ||
                    sEquipmentName.includes(sSearch);

                var bStatusMatch = sStatus === "All" ||
                    oItem.status === sStatus;

                return bSearchMatch && bStatusMatch;
            });

            oWorkOrdersModel.setProperty("/items", aFilteredItems);
        },

        formatPriorityState: function (sPriority) {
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

        formatStatusState: function (sStatus) {
            switch (sStatus) {
                case "Completed":
                case "Closed":
                    return "Success";
                case "InProgress":
                    return "Warning";
                case "Released":
                case "Assigned":
                    return "Information";
                default:
                    return "None";
            }
        },

        onWorkOrderPress: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("workOrders");

            if (!oContext) {
                return;
            }

            this.getOwnerComponent().getRouter().navTo("RouteWorkOrderDetail", {
                workOrderId: oContext.getProperty("ID")
            });
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("Routetechnician");
        }

    });
});
