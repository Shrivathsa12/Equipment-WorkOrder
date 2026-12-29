sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox",
    "technicianboard/util/Charts"
], function (Controller, JSONModel, Filter, FilterOperator, MessageBox, Charts) {
    "use strict";

    return Controller.extend("technicianboard.controller.technician", {

        onInit: function () {
            var oDashboardModel = new JSONModel({
                items: [],
                assigned: 0,
                inProgress: 0,
                completed: 0,
                total: 0,
                statusData: [],
                priorityData: []
            });

            this.getView().setModel(oDashboardModel, "dashboard");

            this._loadWorkOrders();
        },

        onRefresh: function () {
            this._loadWorkOrders();
        },

        onNavDashboard: function () {
            var oContent = this.byId("technicianDashboardContent").getDomRef();
            if (oContent) {
                oContent.scrollTop = 0;
            }
            this._loadWorkOrders();
        },

        _loadWorkOrders: async function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();
            var oDashboardModel = oView.getModel("dashboard");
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
                            "orderType",
                            "priority",
                            "status",
                            "plannedStartDate"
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

                var aWorkOrders = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                var iAssigned = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "Assigned" ||
                        oOrder.status === "Released";
                }).length;

                var iInProgress = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "InProgress";
                }).length;

                var iCompleted = aWorkOrders.filter(function (oOrder) {
                    return oOrder.status === "Completed" ||
                        oOrder.status === "Closed";
                }).length;

                // Group statuses the same way as the cards
                var aStatusRows = aWorkOrders.map(function (oOrder) {
                    var oGroups = {
                        Assigned: "Assigned", Released: "Assigned", InProgress: "InProgress",
                        Completed: "Completed", Closed: "Completed"
                    };
                    return { status: oGroups[oOrder.status] || "Other" };
                });

                oDashboardModel.setData({
                    statusData: Charts.count(aStatusRows, "status",
                        ["Assigned", "InProgress", "Completed", "Other"]),
                    priorityData: Charts.count(aWorkOrders, "priority",
                        ["Critical", "High", "Medium", "Low"]),
                    items: aWorkOrders,
                    assigned: iAssigned,
                    inProgress: iInProgress,
                    completed: iCompleted,
                    total: aWorkOrders.length
                });

                this.onFilterWorkOrders();

            } catch (oError) {
                console.error("Failed to load technician work orders:", oError);

                MessageBox.error(
                    "Unable to load assigned work orders. Please try again."
                );

            } finally {
                if (oListBinding) {
                    oListBinding.destroy();
                }

                oView.setBusy(false);
            }
        },

        onFilterWorkOrders: function () {
            var oTable = this.byId("workOrdersTable");
            var oBinding = oTable.getBinding("items");

            if (!oBinding) {
                return;
            }

            var sSearch = this.byId("workOrderSearch").getValue().trim();
            var sStatus = this.byId("workOrderStatusFilter").getSelectedKey();

            var aFilters = [];

            if (sSearch) {
                aFilters.push(new Filter({
                    filters: [
                        new Filter("orderNumber", FilterOperator.Contains, sSearch),
                        new Filter("title", FilterOperator.Contains, sSearch),
                        new Filter("equipment/equipmentName", FilterOperator.Contains, sSearch)
                    ],
                    and: false
                }));
            }

            if (sStatus && sStatus !== "All") {
                aFilters.push(
                    new Filter("status", FilterOperator.EQ, sStatus)
                );
            }

            oBinding.filter(aFilters);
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
                    return "Information";
                case "Assigned":
                    return "Information";
                default:
                    return "None";
            }
        },

        onWorkOrderPress: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("dashboard");

            if (!oContext) {
                return;
            }

            var sWorkOrderId = oContext.getProperty("ID");

            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrderDetail", {
                    workOrderId: sWorkOrderId
                });
        },

        onNavWorkOrders: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMyWorkOrders");
        },
        onNavSparePartConsumption: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteSparePartConsumption");
        }

    });
});