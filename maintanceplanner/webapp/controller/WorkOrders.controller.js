
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast,
    MessageBox,
    Fragment
) {
    "use strict";

    return Controller.extend("maintanceplanner.controller.WorkOrders", {

        onInit: function () {
            this.getView().setModel(new JSONModel({
                items: [],
                selectedOrder: null
            }), "workOrders");

            this.getView().setModel(new JSONModel({
                hasSelection: false
            }), "ui");

            this.getView().setModel(new JSONModel({
                items: []
            }), "technicians");

            this.getView().setModel(new JSONModel({
                orderId: "",
                orderNumber: "",
                orderTitle: "",
                technicianId: "",
                isLead: false
            }), "assignment");

            this.getView().setModel(new JSONModel({
                ID: "",
                orderNumber: "",
                equipmentName: "",
                status: "",
                plannedStartDate: null,
                plannedEndDate: null
            }), "schedule");

            this._pScheduleDialog = null;
            this._loadWorkOrders();
        },

        _loadWorkOrders: function () {
            var oModel = this.getOwnerComponent().getModel();

            if (!oModel) {
                MessageBox.error("OData V4 model is not configured.");
                return;
            }

            this.getView().setBusy(true);

            var oBinding = oModel.bindList(
                "/WorkOrders",
                null,
                null,
                null,
                {
                    "$expand": "equipment"
                }
            );

            oBinding.requestContexts(0, 1000)
                .then(function (aContexts) {
                    return Promise.all(
                        aContexts.map(function (oContext) {
                            return oContext.requestObject();
                        })
                    );
                })
                .then(function (aWorkOrders) {
                    var aItems = aWorkOrders.map(function (oOrder) {
                        var oEquipment = oOrder.equipment || {};

                        return {
                            ID: oOrder.ID,
                            orderNumber: oOrder.orderNumber,
                            orderType: oOrder.orderType,
                            title: oOrder.title,
                            description: oOrder.description,
                            priority: oOrder.priority,
                            priorityScore: oOrder.priorityScore,
                            status: oOrder.status,
                            estimatedCost: oOrder.estimatedCost,
                            actualCost: oOrder.actualCost,
                            approvalStatus: oOrder.approvalStatus,
                            plannedStartDate: oOrder.plannedStartDate,
                            plannedEndDate: oOrder.plannedEndDate,
                            createdAt: oOrder.createdAt,
                            equipment_ID: oOrder.equipment_ID,
                            equipmentCode: oEquipment.equipmentCode || "-",
                            equipmentName: oEquipment.equipmentName || "-",
                            searchText: [
                                oOrder.orderNumber,
                                oOrder.orderType,
                                oOrder.title,
                                oOrder.description,
                                oOrder.priority,
                                oOrder.status,
                                oEquipment.equipmentCode,
                                oEquipment.equipmentName
                            ].join(" ").toLowerCase()
                        };
                    });

                    aItems.sort(function (a, b) {
                        return (b.orderNumber || "").localeCompare(
                            a.orderNumber || "",
                            undefined,
                            { numeric: true }
                        );
                    });

                    this.getView()
                        .getModel("workOrders")
                        .setProperty("/items", aItems);

                    this.getView()
                        .getModel("workOrders")
                        .setProperty("/selectedOrder", null);

                    this.getView()
                        .getModel("ui")
                        .setProperty("/hasSelection", false);

                    this.byId("workOrdersTable").removeSelections(true);

                    this._applyFilters();

                }.bind(this))
                .catch(function (oError) {
                    MessageBox.error(
                        "Unable to load work orders: " + oError.message
                    );
                })
                .finally(function () {
                    this.getView().setBusy(false);
                }.bind(this));
        },

        onRefresh: function () {
            this._loadWorkOrders();
            MessageToast.show("Refreshing work orders...");
        },

        onSearch: function () {
            this._applyFilters();
        },

        onFilterChange: function () {
            this._applyFilters();
        },

        onClearFilters: function () {
            this.byId("workOrdersSearchField").setValue("");
            this.byId("workOrdersStatusFilter").setSelectedKey("All");

            this._applyFilters();
        },

        _applyFilters: function () {
            var oTable = this.byId("workOrdersTable");
            var oBinding = oTable.getBinding("items");

            if (!oBinding) {
                return;
            }

            var sSearch = this.byId("workOrdersSearchField")
                .getValue()
                .trim()
                .toLowerCase();

            var sStatus = this.byId("workOrdersStatusFilter")
                .getSelectedKey();

            var aFilters = [];

            if (sSearch) {
                aFilters.push(
                    new Filter({
                        path: "searchText",
                        operator: FilterOperator.Contains,
                        value1: sSearch
                    })
                );
            }

            if (sStatus && sStatus !== "All") {
                aFilters.push(
                    new Filter(
                        "status",
                        FilterOperator.EQ,
                        sStatus
                    )
                );
            }

            oBinding.filter(aFilters);
        },

        onSelectionChange: function () {
            var oTable = this.byId("workOrdersTable");
            var oSelectedItem = oTable.getSelectedItem();
            var oSelectedOrder = null;

            if (oSelectedItem) {
                var oContext = oSelectedItem.getBindingContext("workOrders");

                if (oContext) {
                    oSelectedOrder = oContext.getObject();
                }
            }

            this.getView()
                .getModel("workOrders")
                .setProperty("/selectedOrder", oSelectedOrder);

            this.getView()
                .getModel("ui")
                .setProperty("/hasSelection", !!oSelectedOrder);
        },

        onOpenScheduleDialog: async function () {
            const oSelectedOrder = this.getView()
                .getModel("workOrders")
                .getProperty("/selectedOrder");

            if (!oSelectedOrder) {
                MessageBox.warning("Please select a work order.");
                return;
            }

            if ([
                "Released",
                "InProgress",
                "Completed",
                "Closed"
            ].includes(oSelectedOrder.status)) {
                MessageBox.warning(
                    "Only Created, Planned or Assigned work orders can be scheduled or rescheduled."
                );
                return;
            }

            const oScheduleModel = this.getView().getModel("schedule");

            oScheduleModel.setData({
                ID: oSelectedOrder.ID,
                orderNumber: oSelectedOrder.orderNumber,
                equipmentName: oSelectedOrder.equipmentName || oSelectedOrder.equipmentCode,
                status: oSelectedOrder.status,
                plannedStartDate: oSelectedOrder.plannedStartDate
                    ? new Date(oSelectedOrder.plannedStartDate)
                    : null,
                plannedEndDate: oSelectedOrder.plannedEndDate
                    ? new Date(oSelectedOrder.plannedEndDate)
                    : null
            });

            if (!this._pScheduleDialog) {
                this._pScheduleDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "maintanceplanner.fragments.WorkOrderSchedule",
                    controller: this
                }).then(function (oDialog) {
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }

            const oDialog = await this._pScheduleDialog;
            oDialog.open();
        },

        onSaveWorkOrderSchedule: async function () {
            const oView = this.getView();
            const oSchedule = oView.getModel("schedule").getData();

            const oStartDate = oSchedule.plannedStartDate;
            const oEndDate = oSchedule.plannedEndDate;

            if (!(oStartDate instanceof Date) || isNaN(oStartDate.getTime())) {
                MessageBox.warning(
                    "Please select a valid planned start date and time."
                );
                return;
            }

            if (!(oEndDate instanceof Date) || isNaN(oEndDate.getTime())) {
                MessageBox.warning(
                    "Please select a valid planned end date and time."
                );
                return;
            }

            if (oEndDate <= oStartDate) {
                MessageBox.warning(
                    "Planned end date must be later than planned start date."
                );
                return;
            }

            const oModel = this.getOwnerComponent().getModel();

            try {
                const oBinding = oModel.bindContext(
                    `/WorkOrders(${oSchedule.ID})`,
                    undefined,
                    {
                        $$updateGroupId: "workOrderSchedule"
                    }
                );

                const oContext = oBinding.getBoundContext();

                await oContext.requestObject();

                oContext.setProperty("plannedStartDate", oStartDate);
                oContext.setProperty("plannedEndDate", oEndDate);

                await oModel.submitBatch("workOrderSchedule");

                MessageToast.show(
                    "Work order schedule saved successfully."
                );

                this.byId("workOrderScheduleDialog").close();

                await this._loadWorkOrders();

            } catch (oError) {
                MessageBox.error(
                    oError.message || "Failed to save work order schedule."
                );
            }
        },

        onCancelWorkOrderSchedule: function () {
            this.byId("workOrderScheduleDialog").close();
        },

        onOpenWorkOrderDetails: function (oEvent) {
            var oButton = oEvent.getSource();
            var oContext = oButton.getBindingContext("workOrders");

            if (!oContext) {
                MessageToast.show(
                    "Unable to identify the selected work order."
                );
                return;
            }

            var oWorkOrder = oContext.getObject();

            if (!oWorkOrder.ID) {
                MessageToast.show("Work order ID is missing.");
                return;
            }

            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrderDetails", {
                    workOrderId: oWorkOrder.ID
                });
        },

        onAssignTechnician: async function () {
            var oSelectedOrder = this.getView()
                .getModel("workOrders")
                .getProperty("/selectedOrder");

            if (!oSelectedOrder) {
                MessageBox.warning("Please select a work order.");
                return;
            }

            if ([
                "Completed",
                "Closed"
            ].includes(oSelectedOrder.status)) {
                MessageBox.warning(
                    "Technician cannot be assigned to a completed or closed order."
                );
                return;
            }

            try {
                var oModel = this.getOwnerComponent().getModel();

                // Fetch latest approval details from CAP
                var oBinding = oModel.bindContext(
                    `/WorkOrders(${oSelectedOrder.ID})`
                );

                var oContext = oBinding.getBoundContext();
                var oLatestOrder = await oContext.requestObject();

                var nEstimatedCost = Number(
                    oLatestOrder.estimatedCost || 0
                );

                var sApprovalStatus = oLatestOrder.approvalStatus;

                console.log("Selected Work Order:", oLatestOrder);
                console.log("Estimated Cost:", nEstimatedCost);
                console.log("Approval Status:", sApprovalStatus);

                // Manager approval required above ₹1,00,000
                if (nEstimatedCost > 100000) {

                    if (sApprovalStatus === "Pending") {
                        MessageBox.warning(
                            "Manager approval is required. Please wait for manager approval before assigning a technician."
                        );
                        return;
                    }

                    if (sApprovalStatus === "Rejected") {
                        MessageBox.error(
                            "Manager rejected this work order. Technician assignment is not allowed."
                        );
                        return;
                    }

                    if (sApprovalStatus !== "Approved") {
                        MessageBox.warning(
                            "Manager approval is required before assigning a technician."
                        );
                        return;
                    }
                }

                // Update local selected order
                Object.assign(oSelectedOrder, {
                    estimatedCost: nEstimatedCost,
                    actualCost: oLatestOrder.actualCost,
                    approvalStatus: sApprovalStatus
                });

                this.getView()
                    .getModel("workOrders")
                    .refresh(true);

                this.getView()
                    .getModel("assignment")
                    .setData({
                        orderId: oLatestOrder.ID,
                        orderNumber: oLatestOrder.orderNumber,
                        orderTitle: oLatestOrder.title,
                        technicianId: "",
                        isLead: false
                    });

                // Open dialog only after approval validation
                this._loadTechnicians();

            } catch (oError) {
                MessageBox.error(
                    oError.message || "Unable to verify manager approval."
                );
            }
        },

        _loadTechnicians: function () {
            var oModel = this.getOwnerComponent().getModel();

            this.getView().setBusy(true);

            var oBinding = oModel.bindList(
                "/Technicians",
                null,
                null,
                null,
                {
                    "$select": "ID,name,userId,isActive"
                }
            );

            oBinding.requestContexts(0, 1000)
                .then(function (aContexts) {
                    return Promise.all(
                        aContexts.map(function (oContext) {
                            return oContext.requestObject();
                        })
                    );
                })
                .then(function (aTechnicians) {
                    var aActiveTechnicians = aTechnicians.filter(
                        function (oTechnician) {
                            return oTechnician.isActive === true;
                        }
                    );

                    this.getView()
                        .getModel("technicians")
                        .setProperty("/items", aActiveTechnicians);

                    if (!aActiveTechnicians.length) {
                        MessageToast.show("No active technicians found.");
                        return;
                    }

                    this.byId("workOrdersAssignDialog").open();

                }.bind(this))
                .catch(function (oError) {
                    MessageBox.error(
                        "Unable to load technicians: " + oError.message
                    );
                })
                .finally(function () {
                    this.getView().setBusy(false);
                }.bind(this));
        },

        onConfirmAssignTechnician: function () {
            var oAssignment = this.getView()
                .getModel("assignment")
                .getData();

            if (!oAssignment.technicianId) {
                MessageToast.show("Please select a technician.");
                return;
            }

            var oModel = this.getOwnerComponent().getModel();
            var oAction = oModel.bindContext("/assignTechnician(...)");

            oAction.setParameter("WorkOrderID", oAssignment.orderId);
            oAction.setParameter("TechnicianID", oAssignment.technicianId);
            oAction.setParameter("isLead", oAssignment.isLead === true);

            this.getView().setBusy(true);

            oAction.execute()
                .then(function () {
                    this.byId("workOrdersAssignDialog").close();

                    MessageToast.show(
                        "Technician assigned successfully."
                    );

                    this._loadWorkOrders();

                }.bind(this))
                .catch(function (oError) {
                    MessageBox.error(
                        oError.message || "Unable to assign technician."
                    );
                })
                .finally(function () {
                    this.getView().setBusy(false);
                }.bind(this));
        },

        onCloseAssignDialog: function () {
            this.byId("workOrdersAssignDialog").close();
        },

        onOpenDashboard: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RoutePlannerDashboard");
        },

        onOpenRequests: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteMaintenanceRequests");
        },

        onOpenWorkOrders: function () {
            this.getOwnerComponent()
                .getRouter()
                .navTo("RouteWorkOrder");
        }

    });
});
