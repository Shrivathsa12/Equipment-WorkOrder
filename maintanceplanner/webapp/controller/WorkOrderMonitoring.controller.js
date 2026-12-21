
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageBox) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.WorkOrderMonitoring", {

        onInit: function () {
            var oModel = new JSONModel({
                total: 0,
                created: 0,
                planned: 0,
                assigned: 0,
                released: 0,
                inProgress: 0,
                overdue: 0,
                pendingApproval: 0,
                allOrders: [],
                filteredOrders: []
            });

            this.getView().setModel(oModel, "monitoring");
            this._loadWorkOrders();
        },

        onRefresh: function () {
            this._loadWorkOrders();
        },

        _loadWorkOrders: function () {
            var oODataModel = this.getOwnerComponent().getModel();

            if (!oODataModel) {
                MessageBox.error("Default OData model is not configured.");
                return;
            }

            var oBinding = oODataModel.bindList(
                "/WorkOrders",
                null,
                null,
                null,
                {
                    $expand: "equipment"
                }
            );

            oBinding.requestContexts(0, 1000).then(function (aContexts) {
                var aOrders = aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

                this._processWorkOrders(aOrders);

            }.bind(this)).catch(function (oError) {
                MessageBox.error(
                    "Unable to load work orders: " + oError.message
                );
            });
        },

        _processWorkOrders: function (aOrders) {
            var oModel = this.getView().getModel("monitoring");
            var oNow = new Date();

            var iCreated = 0;
            var iPlanned = 0;
            var iAssigned = 0;
            var iReleased = 0;
            var iInProgress = 0;
            var iOverdue = 0;
            var iPendingApproval = 0;

            var aProcessedOrders = aOrders.map(function (oOrder) {
                var oEquipment = oOrder.equipment || {};
                var sStatus = oOrder.status || "";
                var sApproval = oOrder.approvalStatus || "";

                switch (sStatus) {
                    case "Created":
                        iCreated++;
                        break;
                    case "Planned":
                        iPlanned++;
                        break;
                    case "Assigned":
                        iAssigned++;
                        break;
                    case "Released":
                        iReleased++;
                        break;
                    case "InProgress":
                        iInProgress++;
                        break;
                }

                if (sApproval === "Pending") {
                    iPendingApproval++;
                }

                var bOverdue = false;

                if (
                    oOrder.plannedEndDate &&
                    sStatus !== "Completed" &&
                    sStatus !== "Closed"
                ) {
                    var oEndDate = new Date(oOrder.plannedEndDate);

                    if (
                        !isNaN(oEndDate.getTime()) &&
                        oEndDate < oNow
                    ) {
                        bOverdue = true;
                        iOverdue++;
                    }
                }

                return {
                    ID: oOrder.ID,
                    orderNumber: oOrder.orderNumber || "-",
                    equipmentCode: oEquipment.equipmentCode || "-",
                    equipmentName: oEquipment.equipmentName ||
                        oEquipment.name || "-",
                    orderType: oOrder.orderType || "-",
                    priority: oOrder.priority || "-",
                    priorityState: this._getPriorityState(oOrder.priority),
                    status: sStatus,
                    statusText: this._getStatusText(sStatus),
                    statusState: this._getStatusState(sStatus),
                    approvalStatus: sApproval,
                    approvalText: this._getApprovalText(sApproval),
                    approvalState: this._getApprovalState(sApproval),
                    plannedStartText: this._formatDate(
                        oOrder.plannedStartDate
                    ),
                    plannedEndText: this._formatDate(
                        oOrder.plannedEndDate
                    ),
                    isOverdue: bOverdue,
                    scheduleText: bOverdue ? "Overdue" : "On Track",
                    scheduleState: bOverdue ? "Error" : "Success"
                };
            }.bind(this));

            oModel.setProperty("/total", aOrders.length);
            oModel.setProperty("/created", iCreated);
            oModel.setProperty("/planned", iPlanned);
            oModel.setProperty("/assigned", iAssigned);
            oModel.setProperty("/released", iReleased);
            oModel.setProperty("/inProgress", iInProgress);
            oModel.setProperty("/overdue", iOverdue);
            oModel.setProperty("/pendingApproval", iPendingApproval);
            oModel.setProperty("/allOrders", aProcessedOrders);

            this._applyFilters();
        },

        onSearch: function (oEvent) {
            this._sSearchValue = oEvent.getParameter("newValue") || "";
            this._applyFilters();
        },

        onFilterChange: function () {
            this._applyFilters();
        },

        _applyFilters: function () {
            var oView = this.getView();
            var oModel = oView.getModel("monitoring");

            var sStatus = oView.byId("workOrderStatusFilter").getSelectedKey();
            var sPriority = oView.byId("workOrderPriorityFilter").getSelectedKey();
            var sType = oView.byId("workOrderTypeFilter").getSelectedKey();
            var sSearch = (this._sSearchValue || "").toLowerCase();

            var aOrders = oModel.getProperty("/allOrders") || [];

            var aFiltered = aOrders.filter(function (oOrder) {
                var bStatus = sStatus === "All" ||
                    oOrder.status === sStatus;

                var bPriority = sPriority === "All" ||
                    oOrder.priority === sPriority;

                var bType = sType === "All" ||
                    oOrder.orderType === sType;

                var sSearchText = [
                    oOrder.orderNumber,
                    oOrder.equipmentCode,
                    oOrder.equipmentName
                ].join(" ").toLowerCase();

                var bSearch = !sSearch ||
                    sSearchText.indexOf(sSearch) !== -1;

                return bStatus && bPriority && bType && bSearch;
            });

            oModel.setProperty("/filteredOrders", aFiltered);
        },

        onOpenWorkOrder: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("monitoring");
            var sWorkOrderID = oContext.getProperty("ID");

            if (!sWorkOrderID) {
                MessageBox.error("Work order ID is not available.");
                return;
            }

            this.getOwnerComponent().getRouter().navTo(
                "RouteWorkOrderDetails",
                {
                    workOrderId: sWorkOrderID
                }
            );
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo(
                "RoutePlannerDashboard"
            );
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
            return sStatus
                ? sStatus.replace(/([a-z])([A-Z])/g, "$1 $2")
                : "-";
        },

        _getStatusState: function (sStatus) {
            switch (sStatus) {
                case "Created":
                    return "Warning";
                case "Planned":
                    return "Information";
                case "Assigned":
                    return "Information";
                case "Released":
                    return "Success";
                case "InProgress":
                    return "Warning";
                case "Completed":
                    return "Success";
                case "Closed":
                    return "None";
                default:
                    return "None";
            }
        },

        _getApprovalText: function (sApproval) {
            return sApproval
                ? sApproval.replace(/([a-z])([A-Z])/g, "$1 $2")
                : "-";
        },

        _getApprovalState: function (sApproval) {
            switch (sApproval) {
                case "Pending":
                    return "Warning";
                case "Approved":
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

            return oDate.toLocaleString();
        }

    });
});
